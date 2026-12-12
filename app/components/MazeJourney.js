import * as THREE from "three";
import { createTown } from "./Town";
import { ASPECT, toUnit, PALETTE, palJS, glowTexture } from "./Journey";
import { play, setRoll } from "./sfx";

/*
  The hero → intro journey, "maze" version (Journey.js is the neon-trace one).

  A groove runs round the outline of the portrait: two glass rails following the
  silhouette from the jacket hem up the left sleeve, over the head and down to
  the right hem. It's a mystery until the end: the canvas is dark, and the
  groove only exists where the ball has been (it is laid just ahead of it as it
  rolls), lit with neon behind it but with nothing of the photo showing. The
  ball drops off the record into its start and rolls along the outline. At the
  end the outline is sealed along the bottom and the silhouette fills with
  shadow from the hem up. Only then does the photo show: with a boom, a wave
  runs out from the figure uncovering it, the rails sink away and the camera
  pulls back to frame it exactly like the DOM portrait.

  Same interface and the same `p` numbers as Journey.js, plus:
    jFill   0→1  the outline seals and the silhouette fills from the bottom up
*/

// The silhouette, traced on the 1600×900 photo (pixels). Stops are marked.
const OUTLINE = [
  [604, 900], [603, 820], [596, 768], [560, 740], [522, 716], [508, 680], [507, 620], [520, 560],
  [545, 505, "stop"],   // left shoulder light
  [568, 460], [592, 425], [622, 395], [665, 368], [715, 345], [748, 325], [752, 300], [736, 268],
  [718, 238], [712, 190], [722, 130], [748, 100],
  [800, 86, "stop"],    // top of the head
  [852, 98], [878, 128], [890, 188], [884, 236], [866, 268], [852, 300], [858, 325], [900, 345],
  [948, 370], [992, 400], [1022, 440],
  [1043, 495, "stop"],  // right shoulder light
  [1066, 560], [1088, 630], [1098, 690], [1090, 722], [1045, 742], [990, 762], [982, 820],
  [981, 900, "join"]    // the right hem: the outline is sealed from here
].map(([x, y, tag]) => [x / 1600, y / 900, tag]);

const PAD = 2.6;          // the canvas runs this far past the photo
const GROOVE = .017;      // half-width of the groove, in image heights
const RAIL_R = .0042;     // rail radius
const BALL_R = .78;       // ball radius, × GROOVE
const BODY = new THREE.Vector2(0, .04);

// ---- The groove --------------------------------------------------------------
function buildGroove() {
  const curve = new THREE.CatmullRomCurve3(OUTLINE.map(toUnit), false, "centripetal", .5);
  const samples = curve.getSpacedPoints(800);
  const last = samples.length - 1;

  // Stops: where the groove passes closest to each marked point.
  const stops = [];
  let from = 0;
  OUTLINE.forEach((point) => {
    if (point[2] === "join") { stops.push(1); return; }
    if (point[2] !== "stop") return;
    const target = toUnit(point);
    let best = from;
    let bestD = Infinity;
    for (let k = from; k <= last; k++) {
      const d = samples[k].distanceToSquared(target);
      if (d < bestD) { bestD = d; best = k; }
    }
    stops.push(best / last);
    from = best;
  });

  // Segments for the distance field: the groove (s 0→1), then the seal along
  // the bottom edge back to the start (s 1→1.3, lit only when jFill runs).
  const segs = [];
  for (let k = 1; k <= last; k++) {
    const a = samples[k - 1];
    const b = samples[k];
    segs.push([a.x, a.y, b.x, b.y, (k - 1) / last, k / last]);
  }
  const end = samples[last];
  const start = samples[0];
  const SEAL = 24;
  for (let k = 1; k <= SEAL; k++) {
    const t0 = (k - 1) / SEAL;
    const t1 = k / SEAL;
    segs.push([end.x + (start.x - end.x) * t0, end.y, end.x + (start.x - end.x) * t1, end.y, 1 + .3 * t0, 1 + .3 * t1]);
  }

  // The two rails: the outline offset to either side, in the canvas plane.
  const tangent = new THREE.Vector3();
  const rail = (side) => new THREE.CatmullRomCurve3(samples.filter((_, k) => k % 4 === 0 || k === last).map((point, i, list) => {
    const k = Math.min(last, i * 4);
    curve.getTangentAt(k / last, tangent);
    return new THREE.Vector3(point.x - tangent.y * GROOVE * side, point.y + tangent.x * GROOVE * side, 0);
  }), false, "centripetal", .5);

  // The silhouette as a filled shape, for the final fill.
  const outline = samples.map((point) => [point.x / ASPECT + .5, .5 - point.y]);

  const route = { at: (s, out) => curve.getPointAt(THREE.MathUtils.clamp(s, 0, 1), out) };
  return { route, stops, segs, rails: [rail(1), rail(-1)], outline };
}

function maskTexture(outline) {
  const W = 512;
  const H = 288;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff";
  g.beginPath();
  outline.forEach(([u, v], i) => (i ? g.lineTo(u * W, v * H) : g.moveTo(u * W, v * H)));
  g.lineTo(outline[outline.length - 1][0] * W, H + 4);
  g.lineTo(outline[0][0] * W, H + 4);
  g.closePath();
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

// The stage's mirror ball, rebuilt here so it can leave its string: rows of
// mirror tiles round a dark core, with star glints that flash when they face us.
function makeMirrorBall(env, coarse) {
  const group = new THREE.Group();
  const rows = coarse ? 16 : 22;
  const normals = [];
  for (let i = 0; i < rows; i++) {
    const lat = -Math.PI / 2 + (i + .5) / rows * Math.PI;
    const count = Math.max(5, Math.round(rows * 2 * Math.cos(lat)));
    for (let j = 0; j < count; j++) {
      const lon = (j + (i % 2) * .5) / count * Math.PI * 2;
      normals.push(new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)));
    }
  }
  const tile = Math.PI / rows * .9;
  const tileMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .13, envMap: env, envMapIntensity: 1.5, transparent: true });
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(tile, tile, tile * .18), tileMaterial, normals.length);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let seed = 3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  normals.forEach((normal, index) => {
    dummy.position.copy(normal);
    dummy.lookAt(normal.clone().multiplyScalar(2));
    dummy.updateMatrix();
    tiles.setMatrixAt(index, dummy.matrix);
    const roll = rand();
    if (roll < .12) tint.setRGB(.62, .68, 1);
    else if (roll < .2) tint.setRGB(1, .66, .78);
    else tint.setScalar(.72 + rand() * .28);
    tiles.setColorAt(index, tint);
  });
  group.add(tiles);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.006, .006, .01), transparent: true });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(.97, 32, 16), coreMaterial));

  const glintCount = coarse ? 10 : 16;
  const glintPositions = new Float32Array(glintCount * 3);
  const glintSeeds = new Float32Array(glintCount);
  for (let i = 0; i < glintCount; i++) {
    const normal = normals[Math.floor(rand() * normals.length)];
    glintPositions.set([normal.x * 1.02, normal.y * 1.02, normal.z * 1.02], i * 3);
    glintSeeds[i] = rand();
  }
  const glintGeometry = new THREE.BufferGeometry();
  glintGeometry.setAttribute("position", new THREE.BufferAttribute(glintPositions, 3));
  glintGeometry.setAttribute("seed", new THREE.BufferAttribute(glintSeeds, 1));
  const glintMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSize: { value: 40 }, uA: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime, uSize;
      varying float vPulse;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * position);
        float facing = smoothstep(.15, .6, dot(n, normalize(-mv.xyz)));
        float phase = fract(uTime * (.18 + seed * .22) + seed * 7.);
        vPulse = pow(max(0., sin(phase * 3.14159)), 14.) * facing;
        gl_PointSize = uSize * (.6 + seed * .7) * vPulse;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vPulse;
      void main(){
        vec2 c = gl_PointCoord - .5;
        float core = exp(-dot(c, c) * 90.);
        float streak = exp(-abs(c.x) * 55.) * exp(-abs(c.y) * 5.) + exp(-abs(c.y) * 55.) * exp(-abs(c.x) * 5.);
        float a = (core * 1.4 + streak * .9) * vPulse * uA;
        gl_FragColor = vec4(vec3(1., .97, .95) * a * 1.15, a);
      }
    `
  });
  const glints = new THREE.Points(glintGeometry, glintMaterial);
  glints.frustumCulled = false;
  group.add(glints);
  return { group, tileMaterial, coreMaterial, glintMaterial };
}

// ratio: the resolution the stage draws at (it can drop on a slow GPU).
export function createMazeJourney({ renderer, env, calm, coarse, ratio }) {
  const pixelRatio = () => (ratio ? ratio() : renderer.getPixelRatio());
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;

  const maze = buildGroove();
  const mask = maskTexture(maze.outline);
  const { route, stops } = maze;

  // ---- Distance field: distance to the nearest corridor centreline, and how
  // far along the maze that corridor is. Baked once, in idle time.
  const FW = coarse ? 384 : 512;
  const FH = Math.round(FW / ASPECT);
  const MAX = .26;
  const fieldData = new Uint16Array(FW * FH * 4);
  const fieldTexture = new THREE.DataTexture(fieldData, FW, FH, THREE.RGBAFormat, THREE.HalfFloatType);
  fieldTexture.magFilter = THREE.LinearFilter;
  fieldTexture.minFilter = THREE.LinearFilter;
  let fieldReady = false;
  const bakeField = () => {
    const dist = new Float32Array(FW * FH).fill(MAX);
    const along = new Float32Array(FW * FH).fill(2);
    const toTexX = (x) => (x / ASPECT + .5) * FW - .5;
    const toTexY = (y) => (y + .5) * FH - .5;
    const ax = ASPECT / FW;
    const ay = 1 / FH;
    for (const [x0, y0, x1, y1, s0, s1] of maze.segs) {
      const minX = Math.max(0, Math.floor(toTexX(Math.min(x0, x1) - MAX)));
      const maxX = Math.min(FW - 1, Math.ceil(toTexX(Math.max(x0, x1) + MAX)));
      const minY = Math.max(0, Math.floor(toTexY(Math.min(y0, y1) - MAX)));
      const maxY = Math.min(FH - 1, Math.ceil(toTexY(Math.max(y0, y1) + MAX)));
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len2 = dx * dx + dy * dy || 1e-9;
      for (let j = minY; j <= maxY; j++) {
        const py = (j + .5) * ay - .5;
        for (let i = minX; i <= maxX; i++) {
          const px = (i + .5) * ax - ASPECT / 2;
          const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / len2));
          const ex = px - (x0 + dx * t);
          const ey = py - (y0 + dy * t);
          const d = Math.sqrt(ex * ex + ey * ey);
          const index = j * FW + i;
          if (d < dist[index]) {
            dist[index] = d;
            along[index] = s0 + (s1 - s0) * t;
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
    town.build(dist, along, FW, FH);
  };
  const bakeTimer = window.requestIdleCallback ? window.requestIdleCallback(bakeField, { timeout: 1500 }) : setTimeout(bakeField, 200);

  // ---- The canvas: dark, except where the maze floor is lit -------------------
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
      uFill: { value: 0 },
      uReveal: { value: 0 },
      uBall: { value: new THREE.Vector3() },
      uBody: { value: BODY.clone() },
      uA: { value: 0 },
      uFull: { value: 0 },
      uTime: { value: 0 },
      uField0: { value: 0 },
      uCW: { value: GROOVE },
      uMask: { value: mask }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap, uField, uMask;
      uniform vec2 uTexel, uBody;
      uniform vec3 uBall;
      uniform float uTrace, uFill, uReveal, uA, uFull, uTime, uField0, uCW;
      varying vec2 vUv;
      ${PALETTE}
      float lum(vec2 uv){ return dot(texture2D(uMap, uv).rgb, vec3(.299, .587, .114)); }
      void main(){
        vec2 uv = (vUv - .5) * ${PAD.toFixed(2)} + .5;
        float inPhoto = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        vec3 img = texture2D(uMap, clamp(uv, 0., 1.)).rgb * inPhoto;
        vec2 p = vec2((uv.x - .5) * ${ASPECT.toFixed(6)}, uv.y - .5);
        float edgeA = smoothstep(0., .12, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)));
        float alpha = uA * mix(edgeA, 1., uFull);
        if (uFull > .999) { gl_FragColor = vec4(img, alpha); return; }

        vec4 field = texture2D(uField, clamp(uv, 0., 1.));
        float d = mix(${MAX.toFixed(2)}, field.r, uField0 * inPhoto);
        float s = field.g;
        // The groove is laid just ahead of the ball; none of it shows beyond.
        float laid = smoothstep(uTrace + .016, uTrace + .004, s);
        float corridor = smoothstep(uCW, uCW * .82, d) * laid;
        float lit = smoothstep(uTrace + .003, uTrace - .008, s) * corridor;
        // Nothing of the photo shows until the reveal: a wave from the figure
        // outwards (jReveal) uncovers it, starting the moment it's set off.
        float r = length(p - uBody);
        float front = uReveal * 1.5 - .05;
        float inside = uReveal > .001 ? smoothstep(front, front - .25, r) : 0.;
        float photo = inside;
        float fresh = exp(-max(uTrace - s, 0.) * 24.);
        float rim = smoothstep(uCW * .3, uCW * .95, d) * corridor;

        // Edges of the photo. Up close the camera blows the photo up several
        // times, and edges found one texel apart are its pixels and JPEG blocks:
        // jagged, blocky streaks. So the step grows with the magnification,
        // faint edges (compression noise) are ignored, and in a real close-up
        // the outlines fade out and only the lit photo shows.
        float tpp = fwidth(uv.x) / uTexel.x;   // photo texels per screen pixel
        if (isnan(tpp) || isinf(tpp)) tpp = 1.;
        float magnify = clamp(1.1 / max(tpp, .01), 1., 4.);
        vec2 o = uTexel * 1.6 * magnify;
        float tl = lum(uv + vec2(-o.x, o.y)), tc = lum(uv + vec2(0., o.y)), tr = lum(uv + o);
        float ml = lum(uv - vec2(o.x, 0.)), mr = lum(uv + vec2(o.x, 0.));
        float bl = lum(uv - o), bc = lum(uv - vec2(0., o.y)), br = lum(uv + vec2(o.x, -o.y));
        float gx = (tr + 2. * mr + br) - (tl + 2. * ml + bl);
        float gy = (tl + 2. * tc + tr) - (bl + 2. * bc + br);
        float edge = smoothstep(.05 + .05 * magnify, .42 + .1 * magnify, length(vec2(gx, gy))) * inPhoto * (1. - smoothstep(1.2, 2.2, magnify));

        vec3 tint = pal(fract(min(s, 1.) * 1.1 + .02 + max(s - 1., 0.) * 2.));
        // Unlit corridor (just ahead of the ball): a dark floor.
        vec3 col = vec3(.008, .005, .012) * corridor + img * corridor * .05 * photo;
        // Lit corridor: a floor of neon light behind the ball (the photo
        // shows through it once the silhouette fills).
        vec2 bq = p - uBall.xy;
        float prox = mix(max(.14, exp(-dot(bq, bq) * 45.)), 1., max(uFill, 1. - step(.001, uBall.z)));
        col += lit * prox * ((img * (.62 + .3 * fresh) + tint * edge * (.8 + 1.4 * fresh)) * photo + tint * (.06 + .3 * fresh + uFill * .04 + .2 * (1. - photo)) + tint * rim * (.3 + uFill * .15));

        // The town's streets (Town.js): dashed lines down the middle.
        vec2 lane = abs(fract(p * 44. + .5) - .5) / 44.;
        vec2 dash = step(.55, fract(p.yx * 176.));
        float marks = max(smoothstep(.0003, .0001, lane.x) * dash.x, smoothstep(.0003, .0001, lane.y) * dash.y);
        marks *= step(abs(p.x), 1.25) * step(abs(p.y), .82);
        col += vec3(1., .78, .45) * marks * .035 * (1. - corridor);

        // The ball lights the floor around it.
        vec2 bd = p - uBall.xy;
        float near = exp(-dot(bd, bd) * 900.) * uBall.z;
        col += (img * .6 * photo + pal(uTrace) * (.05 + .2 * (1. - photo))) * near * corridor;

        // The silhouette fills with shadow from the hem up (jFill), a neon
        // surface rising through it; then the reveal wave uncovers the photo,
        // the silhouette first and on out to the edges (jReveal).
        float shape = texture2D(uMask, clamp(uv, 0., 1.)).r * inPhoto;
        float level = uFill * 1.08 - .02;
        float filled = shape * smoothstep(level, level - .025, uv.y);
        float surface = shape * smoothstep(.007, 0., abs(uv.y - level)) * step(.001, uFill) * (1. - step(1.04, level));
        vec3 liquid = pal(uv.y * .9 + uTime * .05);
        vec3 shadow = vec3(.003, .0018, .006) + liquid * .018 * smoothstep(level - .25, level, uv.y);
        col = mix(col, shadow, filled);
        col += liquid * surface * 1.6;
        float ring = uReveal > .001 ? smoothstep(.06, 0., abs(r - front)) * (1. - smoothstep(.9, 1.3, uReveal)) * step(.0, front) : 0.;
        col = mix(col, img, inside);
        col += pal(r * 1.4 - uTime * .25) * ring * (.7 + edge * 1.5);

        col = mix(col, img, uFull);
        gl_FragColor = vec4(clamp(col, 0., 8.), alpha);
      }
    `
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), planeMaterial);
  plane.renderOrder = 3;
  group.add(plane);

  // ---- The neon night town round the route (Town.js) ------------------------------
  const town = createTown({ route, stops, segs: maze.segs, uniforms: planeMaterial.uniforms, coarse, calm, body: BODY });
  group.add(town.group);

  // ---- The rails: dark glass tubes either side of the groove ---------------------
  const mazeRig = new THREE.Group();
  group.add(mazeRig);
  const railMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTrace: { value: 0 }, uFill: { value: 0 }, uA: { value: 0 }, uTime: { value: 0 }, uBall: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */ `
      varying float vS;
      varying vec2 vP;
      varying vec3 vN, vV;
      void main(){
        vS = uv.x;
        vP = position.xy;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTrace, uFill, uA, uTime;
      uniform vec3 uBall;
      varying vec2 vP;
      varying float vS;
      varying vec3 vN, vV;
      ${PALETTE}
      void main(){
        // Laid just ahead of the ball as it rolls; none of the outline beyond.
        float laid = max(smoothstep(uTrace + .016, uTrace + .004, vS), step(.001, uFill));
        if (laid < .01) discard;
        float lit = max(smoothstep(uTrace + .003, uTrace - .01, vS), uFill);
        float fresh = exp(-max(uTrace - vS, 0.) * 30.) * (1. - uFill);
        vec3 neon = pal(vS * 1.1 + .02);
        float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.);
        float pulse = .85 + .15 * sin(uTime * 3. - vS * 60.);
        // Bright round the ball, barely there further off (all of it once it fills).
        vec2 bq = vP - uBall.xy;
        float prox = mix(max(.1, exp(-dot(bq, bq) * 45.)), 1., max(uFill, 1. - uBall.z));
        vec3 col = vec3(.008, .005, .012) + vec3(.03, .024, .045) * f * prox;
        col += neon * (.012 + f * .07) * prox;
        col += neon * lit * (.45 + f * .9 + fresh * 1.2) * pulse * prox;
        gl_FragColor = vec4(col, uA * laid);
      }
    `
  });
  const rails = maze.rails.map((curve) => {
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, coarse ? 360 : 640, RAIL_R, 10, false), railMaterial);
    mesh.position.z = RAIL_R;
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    mazeRig.add(mesh);
    return mesh;
  });

  // ---- Beacons at the stops ------------------------------------------------------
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
        vec3 col = pal(uS * 1.1 + .02) * acc * 1.3;
        gl_FragColor = vec4(col * uOn * (1. - smoothstep(.9, 1., r)), 1.);
      }
    `
  });
  const beacons = stops.map((s) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beaconMaterial(s));
    mesh.renderOrder = 5;
    mesh.userData.s = s;
    mesh.userData.point = route.at(s, new THREE.Vector3());
    group.add(mesh);
    return mesh;
  });

  // ---- The ball: the stage's mirror ball, once it drops ----------------------------
  const ballRig = new THREE.Group();
  group.add(ballRig);
  const mirror = makeMirrorBall(env, coarse);
  const ball = mirror.group;
  ball.renderOrder = 6;
  ballRig.add(ball);
  const glowMap = glowTexture();
  const glowMaterial = new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, .31, .6) });
  const glow = new THREE.Sprite(glowMaterial);
  glow.renderOrder = 8;
  ballRig.add(glow);

  // The string it hung from: it snaps and whips up out of frame.
  const wireMaterial = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, metalness: 1, roughness: .35, envMap: env, transparent: true });
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), wireMaterial);
  wire.renderOrder = 6;
  group.add(wire);

  // ---- Confetti: a party popper going off where it lands ---------------------------
  // Paper squares and long streamer strips, shot up and out of the groove. They
  // tumble (catching the light as they turn), float down, and settle on the floor.
  const CONFETTI = coarse ? 160 : 300;
  const PARTY = ["#ff4f9a", "#5ff6ff", "#ffd84a", "#a970ff", "#9dff6a", "#ff8a3d", "#ffffff"].map((c) => new THREE.Color(c).multiplyScalar(.85));
  const confettiMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), confettiMaterial, CONFETTI);
  confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  confetti.frustumCulled = false;
  confetti.renderOrder = 9;
  group.add(confetti);
  const cPos = new Float32Array(CONFETTI * 3);
  const cVel = new Float32Array(CONFETTI * 3);
  const cAxis = new Float32Array(CONFETTI * 3);
  const cAng = new Float32Array(CONFETTI);
  const cSpin = new Float32Array(CONFETTI);
  const cLife = new Float32Array(CONFETTI);   // seconds left (≤0: unused)
  const cMax = new Float32Array(CONFETTI);
  const cW = new Float32Array(CONFETTI);
  const cH = new Float32Array(CONFETTI);
  const cPhase = new Float32Array(CONFETTI);
  const cColor = new Array(CONFETTI).fill(PARTY[0]);
  const cMatrix = new THREE.Matrix4();
  const cQuat = new THREE.Quaternion();
  const cAxisV = new THREE.Vector3();
  const cPosV = new THREE.Vector3();
  const cScale = new THREE.Vector3();
  const cTint = new THREE.Color();
  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CONFETTI; i++) {
    confetti.setMatrixAt(i, zeroMatrix);
    confetti.setColorAt(i, PARTY[0]);
  }
  let confettiNext = 0;
  let confettiLive = false;
  // power: 1 for the landing, less for the bounces.
  const pop = (x, y, unit, power) => {
    const n = Math.round(CONFETTI * .8 * power);
    for (let k = 0; k < n; k++) {
      const i = confettiNext;
      confettiNext = (confettiNext + 1) % CONFETTI;
      const a = Math.random() * Math.PI * 2;
      const up = THREE.MathUtils.lerp(.85, 1.35, Math.random());   // steep: up more than out
      const v = unit * THREE.MathUtils.lerp(14, 30, Math.random()) * (.55 + .45 * power);
      cPos[i * 3] = x + Math.cos(a) * unit * .6;
      cPos[i * 3 + 1] = y + Math.sin(a) * unit * .6;
      cPos[i * 3 + 2] = unit * 1.2;
      cVel[i * 3] = Math.cos(a) * Math.cos(up) * v;
      cVel[i * 3 + 1] = Math.sin(a) * Math.cos(up) * v;
      cVel[i * 3 + 2] = Math.sin(up) * v;
      cAxisV.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
      cAxis[i * 3] = cAxisV.x; cAxis[i * 3 + 1] = cAxisV.y; cAxis[i * 3 + 2] = cAxisV.z;
      cAng[i] = Math.random() * Math.PI * 2;
      cSpin[i] = (Math.random() < .5 ? -1 : 1) * THREE.MathUtils.lerp(5, 13, Math.random());
      const streamer = Math.random() < .14;
      // (Small: the camera closes in on the ball while it is still falling.)
      cW[i] = unit * (streamer ? .15 : THREE.MathUtils.lerp(.3, .46, Math.random()));
      cH[i] = unit * (streamer ? THREE.MathUtils.lerp(1.2, 1.9, Math.random()) : THREE.MathUtils.lerp(.2, .33, Math.random()));
      cPhase[i] = Math.random() * Math.PI * 2;
      cMax[i] = cLife[i] = THREE.MathUtils.lerp(2.6, 3.8, Math.random());
      cColor[i] = PARTY[Math.floor(Math.random() * PARTY.length)];
    }
    confettiLive = true;
  };
  const runConfetti = (dt, unit, alpha) => {
    if (!confettiLive) return;
    let any = false;
    const g = unit * 55;            // gravity
    const flutter = unit * 3.2;     // the slowest it falls once it's paper in air
    const drag = Math.exp(-dt * 2.4);
    for (let i = 0; i < CONFETTI; i++) {
      if (cLife[i] <= 0) continue;
      cLife[i] -= dt;
      if (cLife[i] <= 0) { confetti.setMatrixAt(i, zeroMatrix); continue; }
      any = true;
      const age = cMax[i] - cLife[i];
      const z = cPos[i * 3 + 2];
      const floor = unit * .15;
      if (z > floor) {
        cVel[i * 3] *= drag; cVel[i * 3 + 1] *= drag;
        cVel[i * 3 + 2] = Math.max(-flutter, cVel[i * 3 + 2] - g * dt);
        // Drifting side to side as it flutters down.
        const sway = cVel[i * 3 + 2] < 0 ? unit * 2.2 : 0;
        cPos[i * 3] += (cVel[i * 3] + Math.sin(age * 4 + cPhase[i]) * sway) * dt;
        cPos[i * 3 + 1] += (cVel[i * 3 + 1] + Math.cos(age * 3.3 + cPhase[i]) * sway) * dt;
        cPos[i * 3 + 2] = Math.max(floor, z + cVel[i * 3 + 2] * dt);
        cAng[i] += cSpin[i] * dt;
      } else {
        // Landed: lies on the floor, almost flat.
        cAng[i] += (Math.round(cAng[i] / Math.PI) * Math.PI - cAng[i]) * Math.min(1, dt * 6);
      }
      cAxisV.set(cAxis[i * 3], cAxis[i * 3 + 1], cAxis[i * 3 + 2]);
      cQuat.setFromAxisAngle(cAxisV, cAng[i]);
      // Pops in, shrinks away at the end of its life.
      const k = Math.min(1, age / .06) * Math.min(1, cLife[i] / .5);
      cScale.set(cW[i] * k, cH[i] * k, 1);
      cPosV.set(cPos[i * 3], cPos[i * 3 + 1], cPos[i * 3 + 2]);
      cMatrix.compose(cPosV, cQuat, cScale);
      confetti.setMatrixAt(i, cMatrix);
      // Catches the light as it turns.
      const glint = .45 + .55 * Math.abs(Math.cos(cAng[i]));
      confetti.setColorAt(i, cTint.copy(cColor[i]).multiplyScalar(glint));
    }
    confetti.instanceMatrix.needsUpdate = true;
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
    confettiMaterial.opacity = alpha;
    confettiLive = any;
  };

  // ---- Sparks -----------------------------------------------------------------------
  const SPARKS = coarse ? 200 : 380;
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

  // ---- Layout -------------------------------------------------------------------------
  const size = { W: 1, H: 1, D: 1, ih: 1, iw: 1, rb: 40, rbM: 10, zoom: 1 };
  const layout = ({ W, H, D, vs }) => {
    const cover = Math.max(W / ASPECT, H);
    size.W = W; size.H = H; size.D = D;
    size.ih = cover;
    size.iw = cover * ASPECT;
    size.rb = vs * .075;
    size.rbM = GROOVE * BALL_R * cover;
    // Portrait screens are narrow: stand a little further back.
    size.zoom = W / H < .8 ? 1.45 : 1;
    plane.scale.set(size.iw * PAD, size.ih * PAD, 1);
    mazeRig.scale.setScalar(size.ih);
    town.group.scale.setScalar(size.ih);
    town.setScale(size.ih * D * pixelRatio(), size.ih);
    beacons.forEach((mesh) => {
      mesh.scale.setScalar(size.rbM * 9);
      mesh.position.copy(mesh.userData.point).multiplyScalar(size.ih);
      mesh.position.z = 1;
    });
    sparkMaterial.uniforms.uSize.value = size.rbM * .45 * D * pixelRatio();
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
      const upload = () => { try { renderer.initTexture(photo); } catch { /* uploads on first draw */ } };
      window.requestIdleCallback ? window.requestIdleCallback(upload, { timeout: 1200 }) : setTimeout(upload, 100);
    };
    if (img.complete && img.naturalWidth) done();
    else img.addEventListener("load", done, { once: true });
  };

  // ---- Per frame --------------------------------------------------------------------------
  const ballPos = new THREE.Vector3();
  const lastBall = new THREE.Vector3();
  const start = new THREE.Vector3();
  const onPath = new THREE.Vector3();
  const basePos = new THREE.Vector3();
  const followPos = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const up = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  const baseQuat = new THREE.Quaternion();
  const followQuat = new THREE.Quaternion();
  const camQuat = new THREE.Quaternion();
  const lookMatrix = new THREE.Matrix4();
  const camMatrix = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const outward = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const color = new THREE.Color();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpC = new THREE.Vector3();
  const screen = { x: 0, y: 0, r: 0, on: false, body: { x: 0, y: 0 }, marks: stops.map(() => ({ x: 0, y: 0, r: 0, on: false })) };
  const land = new THREE.Vector3();
  const hang = new THREE.Vector3(0, 400, 600);
  const euler = new THREE.Euler(0, 0, 0, "XYZ");
  const yAxis = new THREE.Vector3(0, 1, 0);
  let lastT = 0;
  let jolt = 0;
  // The ball's speed (ball sizes a second) that rolls at full volume.
  const ROLL_FAST = 150;
  let ppxLast = 1;
  let lastReveal = 0;
  let firstFrame = true;
  const ease = (x) => x * x * (3 - 2 * x);

  // disco: where the stage's mirror ball hangs (camera space), its radius and turn.
  const update = (p, dt, time, disco) => {
    const on = (p.jGrow > .001 || p.jPlane > .001) && !(p.jHand > .999);
    group.visible = on;
    if (!on) { firstFrame = true; screen.on = false; return; }
    const { H, D, ih, rb, rbM } = size;

    const trace = THREE.MathUtils.clamp(p.jTrace, 0, 1);
    route.at(trace, onPath).multiplyScalar(ih);
    route.at(0, land).multiplyScalar(ih);

    // ---- The drop (jBall 0→1): the mirror ball leaves its string, falls into
    // the groove at the hem and bounces twice before it settles.
    const t = THREE.MathUtils.clamp(p.jBall, 0, 1);
    const FALL = .5, B1 = .76, B2 = .9;
    const landed = THREE.MathUtils.smoothstep(t, FALL - .04, FALL);
    // Size: the stage ball's, shrinking into the groove as it falls.
    const r = THREE.MathUtils.lerp(disco ? disco.r : rb, rbM, ease(Math.min(1, t / FALL)));
    // Where it hung, in journey space (the base camera sits at jCamZ·D).
    if (disco) hang.set(disco.pos.x, disco.pos.y, disco.pos.z + p.jCamZ * D);
    let height = 0;
    if (t < FALL) {
      ballPos.lerpVectors(hang, land, t / FALL);
    } else {
      ballPos.copy(onPath);
      if (t < B1) { const k = (t - FALL) / (B1 - FALL); height = rbM * 7 * 4 * k * (1 - k); }
      else if (t < B2) { const k = (t - B1) / (B2 - B1); height = rbM * 2.2 * 4 * k * (1 - k); }
      else height = 0;
    }
    // Falling: height drops with the square of time (gravity); then the bounces.
    ballPos.z = t < FALL ? THREE.MathUtils.lerp(hang.z, r, (t / FALL) * (t / FALL)) : r + height;
    ballPos.z = ballPos.z * (1 - p.jSink) - r * 1.8 * p.jSink;

    // Squash on each impact.
    const hit = (at, power) => power * Math.exp(-Math.pow((t - at) / .02, 2));
    const squash = calm ? 0 : Math.max(hit(FALL, 1), hit(B1, .55), hit(B2, .25));
    const scale = r * (p.jGrow > .001 ? 1 : 0) * (1 - p.jSink * .7);
    ballRig.position.copy(ballPos);
    ballRig.scale.set(scale * (1 + squash * .16), scale * (1 + squash * .16), scale * (1 - squash * .32));
    ballRig.visible = p.jGrow > .001 && p.jSink < .995;

    // Spin: the stage ball's slow turn while it hangs and falls; once on the
    // ground it rolls, turned by the distance travelled over its radius.
    if (t <= 0 && disco) {
      ball.quaternion.setFromEuler(euler.set(.18, disco.turn, 0));
    } else if (!firstFrame && landed > .99) {
      const dx = ballPos.x - lastBall.x;
      const dy = ballPos.y - lastBall.y;
      const moved = Math.hypot(dx, dy);
      if (moved > 1e-4) {
        axis.set(-dy / moved, dx / moved, 0);
        roll.setFromAxisAngle(axis, moved / Math.max(scale, 1e-3));
        ball.quaternion.premultiply(roll);
      }
    } else {
      roll.setFromAxisAngle(yAxis, dt * (calm ? .08 : .32 + t * 2));
      ball.quaternion.multiply(roll);
    }
    mirror.glintMaterial.uniforms.uTime.value = time;
    // The stage sizes glints at a third of the ball's on-screen diameter.
    mirror.glintMaterial.uniforms.uSize.value = r * 2 * ppxLast * .34 * pixelRatio();

    const hue = trace * 1.1 + .02;
    const [cr, cg, cb] = palJS(hue);
    color.setRGB(cr, cg, cb);
    glowMaterial.color.copy(color);
    glowMaterial.opacity = .3 * landed * (1 - p.jSink);
    glow.scale.setScalar(3 + .4 * Math.sin(time * 4));

    // The string: attached until the drop starts, then it whips up and away.
    const snap = Math.min(1, t / .2);
    wire.visible = p.jGrow > .001 && t < .2 && !!disco;
    if (wire.visible) {
      const top = hang.y + H * 2;
      const bottom = hang.y + (disco ? disco.r : rb) + snap * snap * H * 1.2;
      wire.position.set(hang.x, (top + bottom) / 2, hang.z);
      wire.scale.set((disco ? disco.r : rb) * .035, Math.max(1, top - bottom), (disco ? disco.r : rb) * .035);
      wireMaterial.opacity = 1 - snap;
    }

    // The sound of it: a thud on each impact, a rumble while it rolls (by its
    // speed across the floor, in ball sizes a second), and a burst as the
    // photo breaks through.
    if (!firstFrame) {
      [[FALL, 1], [B1, .55], [B2, .25]].forEach(([at, power]) => { if (lastT < at && t >= at) play("thud", { power }); });
      const across = landed > .99 && p.jSink < .5 ? Math.hypot(ballPos.x - lastBall.x, ballPos.y - lastBall.y) / (rbM * Math.max(dt, 1e-3)) : 0;
      setRoll(across / ROLL_FAST);
      if (p.jReveal > .02 && lastReveal <= .02) play("reveal");
    }
    // Impacts: a burst of sparks, confetti popping, and a jolt for the camera.
    if (!calm && !firstFrame) {
      [[FALL, 1], [B1, .55], [B2, .25]].forEach(([at, power]) => {
        if (lastT < at && t >= at) {
          jolt = Math.max(jolt, power);
          pop(land.x, land.y, rbM, at === FALL ? 1 : power * .35);
          for (let i = 0; i < 60 * power; i++) {
            const a = Math.random() * Math.PI * 2;
            offset.set(Math.cos(a), Math.sin(a), .4 + Math.random() * .8);
            emit(tmpA.set(land.x, land.y, 2), offset, rbM * 9 * power, rbM * 2, Math.random(), 1);
          }
        }
      });
    }
    jolt *= Math.exp(-dt * 9);
    // Scrolled back up past the drop: no confetti left lying around.
    if (t <= 0 && confettiLive) { cLife.fill(0); for (let i = 0; i < CONFETTI; i++) confetti.setMatrixAt(i, zeroMatrix); confetti.instanceMatrix.needsUpdate = true; confettiLive = false; }
    runConfetti(Math.min(dt, .05), rbM, Math.max(p.jPlane, p.jGrow) * (1 - p.jSink));
    lastT = t;
    const b = landed;

    // Floor and rails.
    const reach = trace + Math.min(1, p.jFill * 3) * .3;
    const u = planeMaterial.uniforms;
    u.uTrace.value = reach * Math.min(1, p.jBall * 4);
    u.uFill.value = p.jFill;
    u.uReveal.value = p.jReveal;
    u.uA.value = p.jPlane;
    u.uFull.value = p.jFull;
    u.uTime.value = time;
    u.uField0.value = fieldReady ? 1 : 0;
    u.uBall.value.set(ballPos.x / ih, ballPos.y / ih, p.jPlane * b * (1 - p.jSink));
    plane.visible = p.jPlane > .001;
    town.group.visible = plane.visible;
    if (plane.visible) town.update(p, dt, time, trace);

    // The rails sink into the picture as it fills in.
    const ru = railMaterial.uniforms;
    ru.uTrace.value = trace * Math.min(1, p.jBall * 4);
    ru.uFill.value = p.jFill;
    ru.uA.value = p.jPlane * (1 - THREE.MathUtils.smoothstep(p.jReveal, .05, .4));
    ru.uTime.value = time;
    ru.uBall.value.set(ballPos.x / ih, ballPos.y / ih, b);
    mazeRig.position.z = -RAIL_R * 2.2 * ih * THREE.MathUtils.smoothstep(p.jReveal, 0, .35);
    mazeRig.visible = ru.uA.value > .002;

    beacons.forEach((mesh) => {
      const reached = THREE.MathUtils.smoothstep(trace, mesh.userData.s - .006, mesh.userData.s + .002);
      mesh.material.uniforms.uOn.value = reached * p.jPlane * (1 - THREE.MathUtils.smoothstep(p.jReveal, .05, .3));
      mesh.material.uniforms.uTime.value = time;
      mesh.visible = mesh.material.uniforms.uOn.value > .001;
    });

    // Sparks: a trickle while it rolls, a burst when the maze closes.
    if (!calm) {
      const moved = firstFrame ? 0 : ballPos.distanceTo(lastBall);
      outward.copy(ballPos).sub(lastBall).normalize().multiplyScalar(-1);
      sparkCarry += landed > .99 ? Math.min(30, moved / Math.max(r, 1) * 2.5 + (p.jPlane > .5 && p.jSink < .5 ? dt * 8 : 0)) : 0;
      while (sparkCarry >= 1) {
        sparkCarry -= 1;
        emit(ballPos, outward, r * 3, r * 2.5, hue, 1);
      }
      if (p.jReveal > .02 && lastReveal <= .02) {
        // One short kick as it bursts open (it dies away in time, so pausing
        // the scroll here never leaves the camera shaking).
        jolt = Math.max(jolt, .5);
        for (let i = 0; i < SPARKS * .7; i++) {
          const a = Math.random() * Math.PI * 2;
          offset.set(Math.cos(a), Math.sin(a), .5 + Math.random());
          emit(start.set(onPath.x, onPath.y, 1), offset, rb * 10, rb * 1.5, Math.random(), 1.6);
        }
      }
    }
    lastReveal = p.jReveal;
    lastBall.copy(ballPos);
    firstFrame = false;
    const drag = Math.exp(-dt * 1.8);
    for (let i = 0; i < SPARKS; i++) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] -= dt / sparkMax[i];
      sparkVel[i * 3] *= drag; sparkVel[i * 3 + 1] *= drag; sparkVel[i * 3 + 2] *= drag;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] = Math.max(.5, sparkPos[i * 3 + 2] + sparkVel[i * 3 + 2] * dt);
    }
    sparkGeometry.attributes.position.needsUpdate = true;
    sparkGeometry.attributes.aLife.needsUpdate = true;
    sparkGeometry.attributes.aHue.needsUpdate = true;
    sparkMaterial.uniforms.uA.value = Math.max(p.jPlane, p.jGrow);

    // ---- The virtual camera ------------------------------------------------------
    basePos.set(0, 0, p.jCamZ * D);
    baseQuat.identity();

    // Close over the ball, tilted in from outside the silhouette so the maze
    // ahead and the figure beyond it are both in view.
    outward.set(ballPos.x / ih - BODY.x, ballPos.y / ih - BODY.y, 0);
    const far = Math.min(1, outward.length() / .22);
    outward.normalize().multiplyScalar(far).applyAxisAngle(zAxis, p.jOrbit * .5);
    const dist = D * size.zoom * THREE.MathUtils.lerp(.62, .17 + .02 * Math.sin(trace * Math.PI * 3), ease(THREE.MathUtils.clamp(p.jZoom, 0, 1)));
    // Close in, it leans lower, so the town's buildings stand up in view.
    const lean = THREE.MathUtils.lerp(.32, .95, ease(THREE.MathUtils.clamp(p.jZoom, 0, 1)));
    offset.set(outward.x * .55, outward.y * .55 - lean, 1).normalize().multiplyScalar(dist);
    // Until it has landed, frame the landing spot rather than the falling ball.
    tmpB.copy(ballPos).lerp(tmpC.set(land.x, land.y, rbM), 1 - b);
    followPos.copy(tmpB).add(offset);
    look.set(BODY.x * ih, BODY.y * ih, 0).sub(tmpB).multiplyScalar(.12 * far).add(tmpB);
    const tilt = -outward.x * .12;
    up.set(Math.sin(tilt), Math.cos(tilt), 0);
    lookMatrix.lookAt(followPos, look, up);
    followQuat.setFromRotationMatrix(lookMatrix);

    const f = ease(THREE.MathUtils.clamp(p.jFollow * (p.jPull ?? 1), 0, 1));
    camPos.lerpVectors(basePos, followPos, f);
    camQuat.slerpQuaternions(baseQuat, followQuat, f);
    const shake = calm ? 0 : jolt * rbM * .9;
    if (shake > 0) camPos.add(offset.set(Math.sin(time * 61) * shake, Math.cos(time * 53) * shake, 0));
    camMatrix.compose(camPos, camQuat, one);
    town.setFog(camPos.distanceTo(tmpB) / ih);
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
    screen.r = r * (p.jGrow > .001 ? 1 : 0) * ppx;
    ppxLast = ppx;
    project(tmpA.set(BODY.x * ih, BODY.y * ih, 0), screen.body);
    // Each stop's landmark (its top), for that stop's card; r: its size on screen.
    screen.marks.forEach((mark, i) => {
      mark.on = plane.visible && town.anchor(i, tmpA);
      if (mark.on) mark.r = project(tmpA.multiplyScalar(ih), mark) * town.foot(i) * ih;
    });
    screen.on = on;
  };

  return {
    group,
    stops,
    screen,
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
      town.dispose();
      mask.dispose();
      glowMap.dispose();
      wire.geometry.dispose();
      sparkGeometry.dispose();
      sparkMaterial.dispose();
      confetti.geometry.dispose();
      confettiMaterial.dispose();
      confetti.dispose();
    }
  };
}
