import * as THREE from "three";

/*
  The hero → intro journey.

  The centre of the record's label swells into a chrome ball. The ball dives off
  the record onto a giant, unlit copy of the portrait and traces the silhouette:
  left shoulder light → top of the head → right shoulder light. Wherever it has
  been, the photo's edges light up in neon. Back at the pendant it sinks into the
  picture, a shockwave fills the photo in, and the camera pulls back until the
  canvas fills the screen exactly like the DOM portrait, which then takes over.

  Everything lives in "journey space" (CSS pixels, the portrait lying in the
  z = 0 plane, centred on the origin). A virtual camera moves through that space;
  the group rides on the real camera with the inverse of the virtual camera's
  transform, so the rest of the stage (record, room) is untouched.

  page.js drives it through these numbers in the stage's `p`:
    jGrow   0→1  the ball swells out of the label
    jBall   0→1  the dive from the record onto the portrait
    jPlane  0→1  the portrait canvas fades in
    jTrace  0→1  how far along the silhouette the ball has gone
    jOrbit       extra swing of the follow camera (radians), tweened at stops
    jFollow 0→1  how much the camera chases the ball (0 = framed straight on)
    jCamZ        straight-on camera distance, in D (2 at the record, 1 at the end)
    jSink   0→1  the ball sinks into the picture
    jReveal 0→1.3 shockwave radius (in image heights)
    jFull   0→1  the plane shows the plain photo, for the DOM hand-off
*/

export const ASPECT = 16 / 9;
// The canvas runs this far past the photo, so the chase camera never sees its edge.
const PAD = 2.6;

// The silhouette, in image UV (v from the top). Stops are marked.
export const PATH = [
  [.5, .502, "pendant"],
  [.43, .565],
  [.347, .552, "stop"],   // left shoulder light
  [.372, .43],
  [.43, .372],
  [.463, .332],
  [.448, .262],
  [.446, .2],
  [.462, .128],
  [.498, .098, "stop"],   // top of the head
  [.537, .114],
  [.553, .16],
  [.555, .2],
  [.549, .27],
  [.535, .335],
  [.575, .372],
  [.632, .432],
  [.653, .549, "stop"],   // right shoulder light
  [.585, .592],
  [.5, .502, "join"]      // back to the pendant
];
// UV → image-height units, origin at the picture's centre, y up.
export const toUnit = ([u, v]) => new THREE.Vector3((u - .5) * ASPECT, .5 - v, 0);

export const PALETTE = /* glsl */ `
  vec3 pal(float s){
    s = fract(s);
    vec3 a = vec3(1., .31, .6);    // pink
    vec3 b = vec3(1., .6, .24);    // orange
    vec3 c = vec3(.13, .83, .77);  // teal
    vec3 d = vec3(1., .78, .62);   // peach
    float k = s * 4.;
    vec3 col = mix(a, b, smoothstep(0., 1., k));
    col = mix(col, c, smoothstep(1., 2., k));
    col = mix(col, d, smoothstep(2., 3., k));
    col = mix(col, a, smoothstep(3., 4., k));
    return col;
  }
`;
export const palJS = (s) => {
  const stops = [[1, .31, .6], [1, .6, .24], [.13, .83, .77], [1, .78, .62], [1, .31, .6]];
  const k = (((s % 1) + 1) % 1) * 4;
  const i = Math.min(3, Math.floor(k));
  const f = k - i;
  const e = f * f * (3 - 2 * f);
  return stops[i].map((value, n) => value + (stops[i + 1][n] - value) * e);
};

export function glowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(.18, "rgba(255,255,255,.55)");
  grad.addColorStop(.45, "rgba(255,255,255,.14)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createJourney({ renderer, env, calm, coarse }) {
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;

  // ---- The path -------------------------------------------------------------
  const curve = new THREE.CatmullRomCurve3(PATH.map(toUnit), false, "centripetal", .5);
  const samples = curve.getSpacedPoints(600);
  // Arc-length position of each waypoint, so page.js can stop the ball there.
  const waypointS = [];
  {
    let from = 0;
    PATH.forEach((point) => {
      const target = toUnit(point);
      let best = from;
      let bestD = Infinity;
      for (let i = from; i < samples.length; i++) {
        const d = samples[i].distanceToSquared(target);
        if (d < bestD) { bestD = d; best = i; }
        if (d > bestD * 4 && bestD < 1e-4) break;
      }
      waypointS.push(best / (samples.length - 1));
      from = best;
    });
  }
  waypointS[waypointS.length - 1] = 1;
  const stops = PATH.map((point, i) => (point[2] === "stop" || point[2] === "join" ? waypointS[i] : null)).filter((s) => s !== null);

  // ---- Distance field: for every texel, how far to the path and where along it.
  // Baked once (in idle time) so the shader only does one lookup.
  const FW = coarse ? 224 : 320;
  const FH = Math.round(FW / ASPECT);
  const fieldData = new Uint16Array(FW * FH * 4);
  const fieldTexture = new THREE.DataTexture(fieldData, FW, FH, THREE.RGBAFormat, THREE.HalfFloatType);
  fieldTexture.magFilter = THREE.LinearFilter;
  fieldTexture.minFilter = THREE.LinearFilter;
  let fieldReady = false;
  const bakeField = () => {
    const MAX = .25;
    const dist = new Float32Array(FW * FH).fill(MAX);
    const along = new Float32Array(FW * FH).fill(1);
    const seg = curve.getSpacedPoints(260);
    const toTexX = (x) => (x / ASPECT + .5) * FW - .5;
    const toTexY = (y) => (y + .5) * FH - .5;
    const ax = ASPECT / FW;   // image-height units per texel, x
    const ay = 1 / FH;
    for (let k = 0; k < seg.length - 1; k++) {
      const a = seg[k];
      const b = seg[k + 1];
      const minX = Math.max(0, Math.floor(toTexX(Math.min(a.x, b.x) - MAX)));
      const maxX = Math.min(FW - 1, Math.ceil(toTexX(Math.max(a.x, b.x) + MAX)));
      const minY = Math.max(0, Math.floor(toTexY(Math.min(a.y, b.y) - MAX)));
      const maxY = Math.min(FH - 1, Math.ceil(toTexY(Math.max(a.y, b.y) + MAX)));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1e-9;
      for (let j = minY; j <= maxY; j++) {
        const py = (j + .5) * ay - .5;
        for (let i = minX; i <= maxX; i++) {
          const px = (i + .5) * ax - ASPECT / 2;
          const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
          const ex = px - (a.x + dx * t);
          const ey = py - (a.y + dy * t);
          const d = Math.sqrt(ex * ex + ey * ey);
          const index = j * FW + i;
          if (d < dist[index]) {
            dist[index] = d;
            along[index] = (k + t) / (seg.length - 1);
          }
        }
      }
    }
    for (let i = 0; i < FW * FH; i++) {
      fieldData[i * 4] = THREE.DataUtils.toHalfFloat(dist[i]);
      fieldData[i * 4 + 1] = THREE.DataUtils.toHalfFloat(along[i]);
      fieldData[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
    fieldTexture.needsUpdate = true;
    fieldReady = true;
  };
  const bakeTimer = window.requestIdleCallback ? window.requestIdleCallback(bakeField, { timeout: 1500 }) : setTimeout(bakeField, 200);

  // ---- The portrait canvas --------------------------------------------------
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const planeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: blank },
      uField: { value: fieldTexture },
      uTexel: { value: new THREE.Vector2(1 / 1600, 1 / 900) },
      uTrace: { value: 0 },
      uReveal: { value: 0 },
      uJoin: { value: toUnit(PATH[0]) },
      uBall: { value: new THREE.Vector3() },
      uA: { value: 0 },
      uFull: { value: 0 },
      uTime: { value: 0 },
      uField0: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap, uField;
      uniform vec2 uTexel;
      uniform vec3 uJoin, uBall;
      uniform float uTrace, uReveal, uA, uFull, uTime, uField0;
      varying vec2 vUv;
      ${PALETTE}
      float lum(vec2 uv){ return dot(texture2D(uMap, uv).rgb, vec3(.299, .587, .114)); }
      void main(){
        // The mesh is PAD× the photo; outside the photo it's dark canvas.
        vec2 uv = (vUv - .5) * ${PAD.toFixed(2)} + .5;
        float inPhoto = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        vec3 img = texture2D(uMap, clamp(uv, 0., 1.)).rgb * inPhoto;
        vec2 p = vec2((uv.x - .5) * ${ASPECT.toFixed(6)}, uv.y - .5);
        float edgeA = smoothstep(0., .12, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)));
        float alpha = uA * mix(edgeA, 1., uFull);
        if (uFull > .999) { gl_FragColor = vec4(img, alpha); return; }

        // Where the ball has already been.
        vec4 field = texture2D(uField, clamp(uv, 0., 1.));
        float d = mix(.25, field.r, uField0 * inPhoto);
        float s = field.g;
        float lit = smoothstep(uTrace + .004, uTrace - .012, s);
        float fresh = exp(-max(uTrace - s, 0.) * 14.);
        float band = smoothstep(.085, .012, d) * lit;
        float halo = smoothstep(.16, .0, d) * lit;

        // Neon edges of the photo (Sobel on luminance).
        vec2 o = uTexel * 1.6;
        float tl = lum(uv + vec2(-o.x, o.y)), tc = lum(uv + vec2(0., o.y)), tr = lum(uv + o);
        float ml = lum(uv - vec2(o.x, 0.)), mr = lum(uv + vec2(o.x, 0.));
        float bl = lum(uv - o), bc = lum(uv - vec2(0., o.y)), br = lum(uv + vec2(o.x, -o.y));
        float gx = (tr + 2. * mr + br) - (tl + 2. * ml + bl);
        float gy = (tl + 2. * tc + tr) - (bl + 2. * bc + br);
        float edge = smoothstep(.05, .42, length(vec2(gx, gy))) * inPhoto;

        vec3 tint = pal(s * 1.1 + .02);
        vec3 col = img * (band * (.28 + .5 * fresh) + halo * .07);
        col += tint * edge * band * (1.1 + 2.6 * fresh);
        col += tint * band * fresh * .05;

        // A faint blueprint grid over the dark canvas.
        vec2 g = abs(fract(p * 22.) - .5);
        float grid = smoothstep(.47, .5, max(g.x, g.y));
        col += vec3(1., .35, .62) * grid * .011 * (1. - band);

        // The ball lights the picture beneath it.
        vec2 bd = p - uBall.xy;
        float near = exp(-dot(bd, bd) * 160.) * uBall.z;
        col += img * near * .7 + tint * edge * near * .8;

        // The shockwave from the pendant fills the photo in.
        float r = length(p - uJoin.xy);
        float inside = smoothstep(uReveal, uReveal - .18, r);
        float wave = uReveal > .001 ? smoothstep(.07, 0., abs(r - uReveal)) * (1. - smoothstep(.85, 1.3, uReveal)) : 0.;
        col = mix(col, img, inside);
        col += pal(r * 1.4 - uTime * .25) * wave * (.9 + edge * 2.);

        col = mix(col, img, uFull);
        gl_FragColor = vec4(clamp(col, 0., 8.), alpha);
      }
    `
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), planeMaterial);
  plane.renderOrder = 3;
  group.add(plane);

  // ---- The neon wire the ball leaves behind ----------------------------------
  const TUBE_SEGS = coarse ? 360 : 600;
  const TUBE_RADIAL = 6;
  const tubeGeometry = new THREE.TubeGeometry(curve, TUBE_SEGS, .0032, TUBE_RADIAL, false);
  const tubeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTrace: { value: 0 }, uA: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vS;
      void main(){ vS = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTrace, uA, uTime;
      varying float vS;
      ${PALETTE}
      void main(){
        float age = max(uTrace - vS, 0.);
        float head = exp(-age * 40.);
        float pulse = .55 + .45 * sin(vS * 160. - uTime * 9.);
        vec3 col = pal(vS * 1.1 + .02) * (.45 + pulse * .4 + head * 1.4);
        gl_FragColor = vec4(col * uA * step(vS, uTrace + .001), 1.);
      }
    `
  });
  const tube = new THREE.Mesh(tubeGeometry, tubeMaterial);
  tube.renderOrder = 5;
  tube.frustumCulled = false;
  group.add(tube);

  // ---- Beacons at the stops: sonar rings on the canvas -----------------------
  const beaconMaterial = (s) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uS: { value: s } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOn, uTime, uS;
      varying vec2 vUv;
      ${PALETTE}
      void main(){
        float r = length(vUv - .5) * 2.;
        float acc = 0.;
        for (int i = 0; i < 3; i++) {
          float ph = fract(uTime * .55 + float(i) / 3.);
          acc += smoothstep(.035, 0., abs(r - ph)) * (1. - ph) * (1. - ph);
        }
        float dot_ = smoothstep(.09, .05, r) * .9;
        float ring = smoothstep(.02, 0., abs(r - .16)) * .8;
        vec3 col = pal(uS * 1.1 + .02) * (acc * 1.3 + ring + dot_);
        gl_FragColor = vec4(col * uOn * (1. - smoothstep(.9, 1., r)), 1.);
      }
    `
  });
  const beacons = stops.map((s) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beaconMaterial(s));
    mesh.renderOrder = 4;
    mesh.userData.s = s;
    mesh.userData.point = curve.getPointAt(s);
    group.add(mesh);
    return mesh;
  });

  // ---- The ball ---------------------------------------------------------------
  const ballRig = new THREE.Group();
  group.add(ballRig);
  const ballMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 1,
    roughness: .07,
    envMap: env,
    envMapIntensity: 1.9,
    iridescence: 1,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [180, 620],
    emissive: new THREE.Color(1, .31, .6),
    emissiveIntensity: .18,
    clearcoat: 1,
    clearcoatRoughness: .05
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, coarse ? 40 : 64, coarse ? 28 : 48), ballMaterial);
  ball.renderOrder = 6;
  ballRig.add(ball);

  // A fresnel shell: the rim glows in the colour of the part being traced.
  const rimMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: { uColor: { value: new THREE.Color(1, .31, .6) }, uA: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN, vV;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uA;
      varying vec3 vN, vV;
      void main(){
        float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2);
        gl_FragColor = vec4(uColor * f * 1.1 * uA, 1.);
      }
    `
  });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(1.32, 48, 32), rimMaterial);
  rim.renderOrder = 7;
  ballRig.add(rim);

  const glowMap = glowTexture();
  const glowMaterial = new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, .31, .6) });
  const glow = new THREE.Sprite(glowMaterial);
  glow.renderOrder = 8;
  ballRig.add(glow);

  // Three little moons orbiting the ball on tilted rings.
  const moonMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 1.8), transparent: true });
  const moons = [0, 1, 2].map((i) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(.9 + i * .7, i * 2.1, .3 * i);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), moonMaterial);
    pivot.add(moon);
    ballRig.add(pivot);
    return { pivot, moon, speed: 2.4 + i * .9, phase: i * 2.1 };
  });

  // ---- Sparks -------------------------------------------------------------------
  const SPARKS = coarse ? 220 : 420;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkVel = new Float32Array(SPARKS * 3);
  const sparkLife = new Float32Array(SPARKS);
  const sparkMax = new Float32Array(SPARKS).fill(1);
  const sparkHue = new Float32Array(SPARKS);
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeometry.setAttribute("aLife", new THREE.BufferAttribute(sparkLife, 1).setUsage(THREE.DynamicDrawUsage));
  sparkGeometry.setAttribute("aHue", new THREE.BufferAttribute(sparkHue, 1).setUsage(THREE.DynamicDrawUsage));
  const sparkMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 10 }, uA: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aLife, aHue;
      uniform float uSize;
      varying float vLife, vHue;
      void main(){
        vLife = aLife; vHue = aHue;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = aLife > 0. ? uSize * (.35 + aLife) / max(-mv.z, 1.) : 0.;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vLife, vHue;
      ${PALETTE}
      void main(){
        float r = length(gl_PointCoord - .5) * 2.;
        float a = smoothstep(1., 0., r);
        a *= a;
        gl_FragColor = vec4(mix(pal(vHue), vec3(1.), .35) * a * vLife * 1.7 * uA, 1.);
      }
    `
  });
  const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
  sparks.frustumCulled = false;
  sparks.renderOrder = 9;
  group.add(sparks);
  let sparkNext = 0;
  let sparkCarry = 0;
  const emit = (pos, dir, speed, spread, hue, life) => {
    const i = sparkNext;
    sparkNext = (sparkNext + 1) % SPARKS;
    sparkPos[i * 3] = pos.x; sparkPos[i * 3 + 1] = pos.y; sparkPos[i * 3 + 2] = pos.z;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 2 - 1);
    const sx = Math.sin(ph) * Math.cos(th), sy = Math.sin(ph) * Math.sin(th), sz = Math.abs(Math.cos(ph));
    const v = speed * (.4 + Math.random() * .8);
    sparkVel[i * 3] = dir.x * v + sx * spread;
    sparkVel[i * 3 + 1] = dir.y * v + sy * spread;
    sparkVel[i * 3 + 2] = dir.z * v + sz * spread;
    sparkLife[i] = 1;
    sparkMax[i] = life * (.6 + Math.random() * .7);
    sparkHue[i] = hue + (Math.random() - .5) * .12;
  };

  // ---- Layout -----------------------------------------------------------------
  const size = { W: 1, H: 1, D: 1, ih: 1, iw: 1, rb: 40 };
  const layout = ({ W, H, D, vs }) => {
    const cover = Math.max(W / ASPECT, H);
    size.W = W; size.H = H; size.D = D;
    size.ih = cover;
    size.iw = cover * ASPECT;
    size.rb = vs * .075;
    plane.scale.set(size.iw * PAD, size.ih * PAD, 1);
    tube.scale.setScalar(size.ih);
    beacons.forEach((mesh) => {
      mesh.scale.setScalar(size.rb * 7);
      mesh.position.copy(mesh.userData.point).multiplyScalar(size.ih);
      mesh.position.z = 1.5;
    });
    // A world size s at depth z covers s·D/z CSS pixels.
    sparkMaterial.uniforms.uSize.value = size.rb * .16 * D * renderer.getPixelRatio();
  };

  let photo = null;
  const setImage = (img) => {
    if (!img || photo?.image === img) return;
    photo?.dispose();
    photo = new THREE.Texture(img);
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const done = () => {
      if (!photo || photo.image !== img) return;
      photo.needsUpdate = true;
      planeMaterial.uniforms.uMap.value = photo;
      planeMaterial.uniforms.uTexel.value.set(1 / (img.naturalWidth || 1600), 1 / (img.naturalHeight || 900));
      // Upload now, in idle time, rather than on the frame the dive starts.
      const upload = () => { try { renderer.initTexture(photo); } catch { /* uploads on first draw */ } };
      window.requestIdleCallback ? window.requestIdleCallback(upload, { timeout: 1200 }) : setTimeout(upload, 100);
    };
    if (img.complete && img.naturalWidth) done();
    else img.addEventListener("load", done, { once: true });
  };

  // ---- Per frame ----------------------------------------------------------------
  const ballPos = new THREE.Vector3();
  const lastBall = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const start = new THREE.Vector3();
  const onPath = new THREE.Vector3();
  const basePos = new THREE.Vector3();
  const followPos = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const up = new THREE.Vector3();
  const baseQuat = new THREE.Quaternion();
  const followQuat = new THREE.Quaternion();
  const camQuat = new THREE.Quaternion();
  const lookMatrix = new THREE.Matrix4();
  const camMatrix = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const outward = new THREE.Vector3();
  const color = new THREE.Color();
  const tmpA = new THREE.Vector3();
  const screen = { x: 0, y: 0, r: 0, on: false, body: { x: 0, y: 0 } };
  const zAxis = new THREE.Vector3(0, 0, 1);
  // Roughly the middle of the figure, in image-height units.
  const BODY = new THREE.Vector2(0, .04);
  let lastReveal = 0;
  let firstFrame = true;

  const ease = (x) => x * x * (3 - 2 * x);

  const update = (p, dt, time) => {
    const on = p.jGrow > .001 || p.jPlane > .001;
    group.visible = on;
    if (!on) { firstFrame = true; screen.on = false; return; }
    const { H, D, ih, rb } = size;

    // Where the ball is.
    const trace = THREE.MathUtils.clamp(p.jTrace, 0, 1);
    curve.getPointAt(trace, onPath).multiplyScalar(ih);
    curve.getTangentAt(Math.min(trace, .999), tangent);
    const hover = rb * 1.45 + Math.sin(time * 2.6) * rb * .08 * (calm ? 0 : 1);
    onPath.z = hover * (1 - p.jSink) - rb * 1.6 * p.jSink;

    // Before the dive the ball sits on the record's label (camera-relative).
    const depth = p.recDepth * D;
    const k = depth / D;
    start.set(0, -p.recY * H * k, p.jCamZ * D - depth + rb * .55 * k);
    const b = ease(THREE.MathUtils.clamp(p.jBall, 0, 1));
    ballPos.lerpVectors(start, onPath, b);
    // A corkscrew on the way down.
    const swirl = Math.sin(Math.PI * b) * rb * 3.2;
    ballPos.x += Math.cos(b * Math.PI * 3) * swirl;
    ballPos.y += Math.sin(b * Math.PI * 3) * swirl;

    const scale = rb * Math.max(.0001, p.jGrow) * (1 - p.jSink * .7);
    ballRig.position.copy(ballPos);
    ballRig.scale.setScalar(scale);
    ballRig.visible = p.jGrow > .001 && p.jSink < .995;
    ball.rotation.y += dt * (calm ? .3 : 1.6);
    ball.rotation.x += dt * .4;
    const hue = trace * 1.1 + .02;
    const [cr, cg, cb] = palJS(hue);
    color.setRGB(cr, cg, cb);
    ballMaterial.emissive.copy(color);
    ballMaterial.emissiveIntensity = .1 + .08 * p.jBall;
    rimMaterial.uniforms.uColor.value.copy(color);
    rimMaterial.uniforms.uA.value = p.jGrow;
    glowMaterial.color.copy(color);
    glowMaterial.opacity = .42 * p.jGrow * (1 - p.jSink);
    glow.scale.setScalar(3.4 + .5 * Math.sin(time * 4));
    moons.forEach((item, i) => {
      item.pivot.rotation.z = time * item.speed + item.phase;
      item.moon.position.set(1.75 + .1 * i, 0, 0);
      item.moon.scale.setScalar(.07 + .02 * i);
    });
    moonMaterial.opacity = p.jGrow * (1 - p.jSink);

    // The canvas.
    const u = planeMaterial.uniforms;
    u.uTrace.value = trace * Math.min(1, p.jBall * 4);
    u.uReveal.value = p.jReveal;
    u.uA.value = p.jPlane;
    u.uFull.value = p.jFull;
    u.uTime.value = time;
    u.uField0.value = fieldReady ? 1 : 0;
    u.uBall.value.set(ballPos.x / ih, ballPos.y / ih, p.jPlane * b * (1 - p.jSink));
    plane.visible = p.jPlane > .001;

    const tu = tubeMaterial.uniforms;
    tu.uTrace.value = u.uTrace.value;
    tu.uA.value = p.jPlane * (1 - THREE.MathUtils.smoothstep(p.jReveal, .2, .9));
    tu.uTime.value = time;
    tube.position.z = hover;
    tube.visible = tu.uA.value > .001 && trace > .001;
    const shown = Math.floor(u.uTrace.value * TUBE_SEGS) * TUBE_RADIAL * 6;
    tubeGeometry.setDrawRange(0, Math.max(0, shown));

    beacons.forEach((mesh) => {
      const reached = THREE.MathUtils.smoothstep(trace, mesh.userData.s - .006, mesh.userData.s + .002);
      mesh.material.uniforms.uOn.value = reached * p.jPlane * (1 - THREE.MathUtils.smoothstep(p.jReveal, .1, .6));
      mesh.material.uniforms.uTime.value = time;
      mesh.visible = mesh.material.uniforms.uOn.value > .001;
    });

    // Sparks: shed while the ball moves, a burst when it joins the picture.
    if (!calm) {
      const moved = firstFrame ? 0 : ballPos.distanceTo(lastBall);
      outward.copy(ballPos).sub(lastBall).normalize().multiplyScalar(-1);
      sparkCarry += Math.min(40, moved / rb * 9 + (p.jPlane > .5 && p.jSink < .5 ? dt * 14 : 0));
      while (sparkCarry >= 1) {
        sparkCarry -= 1;
        emit(ballPos, outward, rb * 2.2, rb * 1.6, hue, 1.1);
      }
      if (p.jReveal > .02 && lastReveal <= .02) {
        for (let i = 0; i < SPARKS * .6; i++) {
          const a = Math.random() * Math.PI * 2;
          offset.set(Math.cos(a), Math.sin(a), .6 + Math.random());
          emit(start.set(onPath.x, onPath.y, 1), offset, rb * 14, rb * 2, Math.random(), 1.6);
        }
      }
    }
    lastReveal = p.jReveal;
    lastBall.copy(ballPos);
    firstFrame = false;
    const drag = Math.exp(-dt * 1.6);
    for (let i = 0; i < SPARKS; i++) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] -= dt / sparkMax[i];
      sparkVel[i * 3] *= drag; sparkVel[i * 3 + 1] *= drag; sparkVel[i * 3 + 2] *= drag;
      sparkVel[i * 3 + 1] -= rb * 1.2 * dt;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] = Math.max(.5, sparkPos[i * 3 + 2] + sparkVel[i * 3 + 2] * dt);
    }
    sparkGeometry.attributes.position.needsUpdate = true;
    sparkGeometry.attributes.aLife.needsUpdate = true;
    sparkGeometry.attributes.aHue.needsUpdate = true;
    sparkMaterial.uniforms.uA.value = Math.max(p.jPlane, p.jGrow);

    // ---- The virtual camera --------------------------------------------------
    // Straight on: the canvas framed like the DOM portrait at jCamZ = 1.
    basePos.set(0, 0, p.jCamZ * D);
    baseQuat.identity();

    // Chasing: the camera hangs outside the silhouette, looking back in past
    // the ball towards the body, so the part being traced fills the frame.
    // It swings round a little at each stop (jOrbit).
    outward.set(ballPos.x / ih - BODY.x, ballPos.y / ih - BODY.y, 0);
    const reach = Math.min(1, outward.length() / .22);
    outward.normalize().multiplyScalar(reach).applyAxisAngle(zAxis, p.jOrbit * .5);
    const dist = D * (.66 + .08 * Math.sin(trace * Math.PI * 3));
    offset.set(outward.x * .62, outward.y * .62 - .12, 1).normalize().multiplyScalar(dist);
    followPos.copy(ballPos).add(offset);
    look.set(BODY.x * ih, BODY.y * ih, 0).sub(ballPos).multiplyScalar(.28 * reach).add(ballPos);
    look.addScaledVector(tangent, rb * 1.2 * Math.min(1, p.jBall * 2));
    if (p.jBall < 1) look.lerp(ballPos, 1 - p.jBall);
    const roll = -outward.x * .16 + Math.sin(trace * Math.PI * 4) * .05;
    up.set(Math.sin(roll), Math.cos(roll), 0);
    lookMatrix.lookAt(followPos, look, up);
    followQuat.setFromRotationMatrix(lookMatrix);

    const f = ease(THREE.MathUtils.clamp(p.jFollow, 0, 1));
    camPos.lerpVectors(basePos, followPos, f);
    camQuat.slerpQuaternions(baseQuat, followQuat, f);
    // A jolt as the shockwave leaves.
    const shake = calm ? 0 : Math.max(0, 1 - Math.abs(p.jReveal - .18) / .18) * rb * .35;
    if (shake > 0) camPos.add(offset.set(Math.sin(time * 61) * shake, Math.cos(time * 53) * shake, 0));
    camMatrix.compose(camPos, camQuat, one);
    group.matrix.copy(camMatrix).invert();
    group.matrixWorldNeedsUpdate = true;

    // Where the ball and the body land on screen, for the page's captions.
    const project = (point, out) => {
      point.applyMatrix4(group.matrix);
      const z = Math.max(1, -point.z);
      out.x = size.W / 2 + point.x * D / z;
      out.y = size.H / 2 - point.y * D / z;
      return D / z;
    };
    const ppx = project(tmpA.copy(ballPos), screen);
    screen.r = rb * p.jGrow * ppx;
    project(tmpA.set(BODY.x * ih, BODY.y * ih, 0), screen.body);
    screen.on = on;
  };

  return {
    group,
    stops,
    screen,
    // The neon colour the trace has at each stop.
    colors: stops.map((s) => "#" + new THREE.Color(...palJS(s * 1.1 + .02)).getHexString()),
    layout,
    setImage,
    update,
    dispose() {
      if (window.cancelIdleCallback) window.cancelIdleCallback(bakeTimer);
      clearTimeout(bakeTimer);
      photo?.dispose();
      blank.dispose();
      fieldTexture.dispose();
      glowMap.dispose();
      sparkGeometry.dispose();
      sparkMaterial.dispose();
    }
  };
}
