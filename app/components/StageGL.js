import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/*
  The stage's WebGL layer.

  Everything is measured in CSS pixels: the camera sits exactly far enough back
  that one world unit at depth D equals one pixel on screen, so the record can
  hand off to the DOM portrait without a seam.

  Objects that must stay framed (record, disco ball, beams) ride on the camera;
  only the dance floor lives in the world, so pitching the camera is a real tilt
  that drops the floor out of view and brings it back for the finale.

  page.js tweens the numbers in `p` from its scroll timeline.
*/

const FOV = 35;
const INK = "#07080c";
const PAPER = "#edebe6";
const BLUE = "#6e7fe0";
const RED = "#b33b4e";

const HASH = /* glsl */ `
  float hash1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
  float hash2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

// Reflections thrown by a turning mirror ball: they all sweep the same way.
const SPOTS = /* glsl */ `
  vec3 discoSpots(vec2 uv, float aspect, float time, float count){
    vec3 acc = vec3(0.);
    for (int i = 0; i < 34; i++) {
      float fi = float(i);
      if (fi >= count) break;
      float sx = hash1(fi * 1.71 + .3), sy = hash1(fi * 3.17 + 1.9), sz = hash1(fi * 7.3 + 4.1);
      vec2 c = vec2(fract(sx + time * (.028 + .01 * sz)) * 1.5 - .25, .06 + sy * .9);
      vec2 d = (uv - c) * vec2(aspect, 1.);
      d.x *= .8;
      float r = .012 + sz * .02;
      float s = smoothstep(r, r * .2, length(d));
      float flick = .55 + .45 * sin(time * (1.3 + sz * 2.) + fi * 2.1);
      vec3 tint = sz < .18 ? vec3(.55, .62, 1.) : (sz > .86 ? vec3(1., .55, .68) : vec3(1.));
      acc += tint * s * flick;
    }
    return acc;
  }
`;

function makeLabelTexture(fontFamily) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const c = size / 2;
  g.save();
  g.beginPath();
  g.arc(c, c, c, 0, Math.PI * 2);
  g.clip();
  if (g.createConicGradient) {
    const conic = g.createConicGradient(200 * Math.PI / 180, c, c);
    [["#6e7fe0", 0], ["#b8c1ff", .25], ["#8c99f0", .5], ["#3d4796", .75], ["#6e7fe0", 1]].forEach(([color, stop]) => conic.addColorStop(stop, color));
    g.fillStyle = conic;
  } else {
    g.fillStyle = BLUE;
  }
  g.fillRect(0, 0, size, size);
  // Paper grain.
  const grain = g.getImageData(0, 0, size, size);
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = (Math.random() - .5) * 14;
    grain.data[i] += n; grain.data[i + 1] += n; grain.data[i + 2] += n;
  }
  g.putImageData(grain, 0, 0);
  g.strokeStyle = "rgba(255,255,255,.22)";
  g.lineWidth = 3;
  g.beginPath(); g.arc(c, c, c * .92, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(10,10,15,.18)";
  g.beginPath(); g.arc(c, c, c * .3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#0a0a0f";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `600 ${size * .062}px ${fontFamily}`;
  if ("letterSpacing" in g) g.letterSpacing = size * .015 + "px";
  g.fillText("SRI HARSHA", c, c - size * .28);
  g.globalAlpha = .7;
  g.font = `500 ${size * .042}px ${fontFamily}`;
  g.fillText("SIDE A · 33⅓", c, c + size * .28);
  g.globalAlpha = 1;
  // Spindle hole.
  g.fillStyle = "#0b0b0e";
  g.beginPath(); g.arc(c, c, size * .075, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e9e8e3";
  g.beginPath(); g.arc(c, c, size * .045, 0, Math.PI * 2); g.fill();
  g.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeEnvironment(renderer) {
  // A dark club with a few hard lights: what the mirror tiles reflect.
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(.03, .034, .06), side: THREE.BackSide })));
  const lamp = (color, x, y, z, w, h = w) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    env.add(mesh);
  };
  lamp(new THREE.Color(5, 5, 5), -14, 18, 26, 4);
  lamp(new THREE.Color(4, 4, 4.3), 22, 10, 18, 3);
  lamp(new THREE.Color(1.6, 2, 7), -30, -4, 4, 5, 9);
  lamp(new THREE.Color(1.8, 2.2, 8), 26, -10, -18, 6);
  lamp(new THREE.Color(7, 1.6, 2.6), 6, 24, -26, 5);
  lamp(new THREE.Color(6, 1.4, 2.4), -18, -20, -20, 4);
  lamp(new THREE.Color(.25, .3, .8), 0, -40, 0, 60, 60);
  lamp(new THREE.Color(5, 5, 5), 0, 40, 10, 3);
  lamp(new THREE.Color(.5, .52, .65), 0, 30, 30, 40, 22);
  lamp(new THREE.Color(.3, .32, .5), 0, 0, 45, 60, 14);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, y = ((i * 37) % 26) / 26 * 60 - 30;
    const tone = i % 5 === 0 ? new THREE.Color(1.2, 1.5, 5) : i % 7 === 0 ? new THREE.Color(5, 1.4, 2.4) : new THREE.Color(4, 4, 4.2);
    lamp(tone, Math.cos(a) * 40, y, Math.sin(a) * 40, 1.4);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0);
  pmrem.dispose();
  env.traverse((child) => {
    child.geometry?.dispose();
    child.material?.dispose();
  });
  return target;
}

export function createStageGL(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  if (!renderer.getContext()) return null;

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(INK, 1);

  // Numbers the scroll timeline drives.
  const p = {
    paper: 0,          // 0 ink → 1 paper
    glow: 1,           // horizon glow
    pointer: 1,        // cursor light on the background
    spots: .2,        // disco reflections on the walls
    pitch: .038,       // camera tilt (radians, + looks up)
    floorH: .2,       // camera height above the floor (× H)
    floorA: 1,
    recDepth: 3.2,     // record distance (× D)
    recY: .07,         // record centre below screen centre (× H)
    recScale: .78,
    recTilt: -.12,     // lean back (radians)
    recA: 1,
    recSheen: 1,
    discoY: -.42,      // ball offset from its rest spot (× H, + down)
    discoA: 1,
    rays: 0,
    dust: .25,
    bloom: .95,
    parallax: 1
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 4, 1);
  scene.add(camera);

  const envTarget = makeEnvironment(renderer);
  const env = envTarget.texture;

  const color = (hex) => new THREE.Color(hex);
  const shared = {
    uTime: { value: 0 },
    uInk: { value: color(INK) },
    uPaperC: { value: color(PAPER) },
    uBlue: { value: color(BLUE) },
    uRed: { value: color(RED) }
  };

  // ---- Background: ink ↔ paper, horizon glow, wall reflections, grain ------
  const bgMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...shared,
      uRes: { value: new THREE.Vector2(1, 1) },
      uPaper: { value: 0 },
      uGlow: { value: 1 },
      uSpots: { value: 0 },
      uPointerA: { value: 1 },
      uPointer: { value: new THREE.Vector2(.5, .5) },
      uHorizon: { value: .44 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uPaper, uGlow, uSpots, uPointerA, uHorizon;
      uniform vec2 uRes, uPointer;
      uniform vec3 uInk, uPaperC, uBlue, uRed;
      varying vec2 vUv;
      ${HASH}
      ${SPOTS}
      void main(){
        vec2 uv = vUv;
        float aspect = uRes.x / uRes.y;
        float ink = 1. - uPaper;
        vec3 col = mix(uInk, uPaperC, uPaper);

        // Glow sitting on the horizon, cooler in the middle, warmer at the sides.
        vec2 g = vec2((uv.x - .5) * aspect, uv.y - uHorizon);
        float glow = exp(-(g.x * g.x * 1.4 + g.y * g.y * 40.) * 2.4);
        float wide = exp(-(g.x * g.x * .3 + g.y * g.y * 18.) * 2.);
        col += (uBlue * .13 * glow + mix(uBlue, uRed, smoothstep(.1, .9, abs(g.x))) * .035 * wide) * uGlow * ink;

        // Cursor light.
        vec2 pd = (uv - uPointer) * vec2(aspect, 1.);
        col += uBlue * .07 * exp(-dot(pd, pd) * 16.) * uPointerA * ink;

        // Mirror-ball reflections: bright on ink, a soft warm dapple on paper.
        vec3 s = discoSpots(uv, aspect, uTime, mix(34., 18., uPaper));
        col += s * uSpots * mix(.09, .035, uPaper) * mix(vec3(1.), vec3(1., .93, .82), uPaper);

        // Vignette and grain.
        float v = length((uv - .5) * vec2(aspect * .8, 1.));
        col *= 1. - mix(.55, .08, uPaper) * smoothstep(.35, 1.1, v);
        col += (hash2(uv * uRes + fract(uTime * 7.) * 400.) - .5) * mix(.0035, .05, uPaper);
        gl_FragColor = vec4(max(col, 0.), 1.);
      }
    `
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMaterial);
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  scene.add(bg);

  // ---- Dance floor (world space) -------------------------------------------
  const floorMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      ...shared,
      uA: { value: 1 },
      uCell: { value: 100 },
      uFar: { value: 10000 },
      uSpots: { value: 0 },
      uPool: { value: new THREE.Vector3(0, 0, 0) }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uCell, uFar, uSpots;
      uniform vec3 uInk, uBlue, uRed, uPool;
      varying vec3 vWorld;
      ${HASH}
      ${SPOTS}
      void main(){
        float dist = length(vWorld.xz);
        vec2 q = vWorld.xz / uCell;
        q.y += uTime * .35;
        vec2 w = fwidth(q);
        vec2 grid = abs(fract(q - .5) - .5) / max(w, 1e-4);
        float line = 1. - min(min(grid.x, grid.y) / 1.1, 1.);
        float near = exp(-dist / (uCell * 16.));
        float lod = 1. - smoothstep(.18, .5, max(w.x, w.y));
        vec3 col = uInk * .6;
        col += uBlue * line * lod * (.035 + .34 * near);

        // Light pooling where the record stands.
        vec2 pd = (vWorld.xz - uPool.xy) / vec2(uCell * 4.5, uCell * 7.);
        col += mix(uBlue, uRed, .25) * .16 * exp(-dot(pd, pd)) * uPool.z;

        // Ball reflections skating across the floor.
        vec2 fuv = vec2(vWorld.x / (uCell * 30.) + .5, fract(-vWorld.z / (uCell * 26.)));
        col += discoSpots(fuv, 1., uTime, 24.) * uSpots * .12 * near;

        float fade = 1. - smoothstep(uFar * .04, uFar * .7, dist);
        gl_FragColor = vec4(col, uA * fade);
      }
    `
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -5;
  scene.add(floor);

  // ---- The record (rides the camera) ---------------------------------------
  const recordRig = new THREE.Group();     // position / scale / tilt
  const recordSpin = new THREE.Group();    // spins about the disc axis
  recordRig.add(recordSpin);
  camera.add(recordRig);

  const grooveMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      ...shared,
      uOpacity: { value: 1 },
      uSheen: { value: 1 },
      uLight: { value: -.7 },
      uCenter: { value: new THREE.Vector3() },
      uAxisX: { value: new THREE.Vector3(1, 0, 0) },
      uAxisY: { value: new THREE.Vector3(0, 1, 0) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main(){
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uSheen, uLight, uTime;
      uniform vec3 uCenter, uAxisX, uAxisY;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main(){
        vec2 pq = vUv * 2. - 1.;
        float r = length(pq);
        // Angle measured in the non-spinning frame so the sheen stays put.
        vec3 d = vWorld - uCenter;
        float phi = atan(dot(d, uAxisY), dot(d, uAxisX));

        float fw = fwidth(r) * 1400.;
        float fine = mix(.5, .5 + .5 * sin(r * 1400.), 1. - smoothstep(.6, 2.2, fw));
        float wobble = .5 + .5 * sin(r * 170. + 1.3);
        float gaps = 0.;
        gaps += smoothstep(.007, 0., abs(r - .5));
        gaps += smoothstep(.006, 0., abs(r - .61));
        gaps += smoothstep(.007, 0., abs(r - .71));
        gaps += smoothstep(.006, 0., abs(r - .8));
        gaps += smoothstep(.008, 0., abs(r - .89));
        float lead = smoothstep(.945, .955, r) * (1. - smoothstep(.975, .985, r));

        float a = abs(cos(phi - uLight));
        float sheen = pow(a, 90.) * .5 + pow(a, 14.) * .05 + pow(a, 2.) * .005;
        float grooves = mix(.7, 1.2, fine) * mix(.85, 1.1, wobble) * (1. - gaps * .7);
        vec3 tint = mix(vec3(.82, .86, 1.), vec3(1., .78, .9), smoothstep(.5, .95, r));
        vec3 col = vec3(.005, .005, .007) + vec3(.003) * wobble;
        col += tint * sheen * grooves * uSheen * smoothstep(.36, .5, r);
        col += vec3(.03, .033, .05) * (gaps + lead * .6) * (.2 + pow(a, 4.) * 1.5);
        col += vec3(.1, .105, .13) * smoothstep(.982, .996, r) * (.4 + pow(a, 3.));
        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });
  const sideMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.01, .01, .013), transparent: true });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .012, 160, 1), [sideMaterial, grooveMaterial, grooveMaterial]);
  disc.rotation.x = Math.PI / 2;
  disc.renderOrder = 1;
  recordSpin.add(disc);
  const labelMaterial = new THREE.MeshBasicMaterial({ transparent: true, color: new THREE.Color(.92, .92, .92) });
  const label = new THREE.Mesh(new THREE.CircleGeometry(.18, 96), labelMaterial);
  label.position.z = .0065;
  label.renderOrder = 2;
  recordSpin.add(label);
  let labelFont = "";

  // ---- Mirror ball (rides the camera) --------------------------------------
  const discoRig = new THREE.Group();
  const ball = new THREE.Group();
  discoRig.add(ball);
  camera.add(discoRig);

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
  normals.forEach((normal, index) => {
    dummy.position.copy(normal);
    dummy.lookAt(normal.clone().multiplyScalar(2));
    dummy.updateMatrix();
    tiles.setMatrixAt(index, dummy.matrix);
    const roll = Math.random();
    if (roll < .12) tint.setRGB(.62, .68, 1);
    else if (roll < .2) tint.setRGB(1, .66, .78);
    else tint.setScalar(.72 + Math.random() * .28);
    tiles.setColorAt(index, tint);
  });
  ball.add(tiles);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.006, .006, .01), transparent: true });
  const core = new THREE.Mesh(new THREE.SphereGeometry(.97, 32, 16), coreMaterial);
  ball.add(core);

  const wireMaterial = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, metalness: 1, roughness: .35, envMap: env, transparent: true });
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8), wireMaterial);
  discoRig.add(wire);

  // Glints: star flashes pinned to tiles, only when facing us.
  const glintCount = coarse ? 10 : 16;
  const glintPositions = new Float32Array(glintCount * 3);
  const glintSeeds = new Float32Array(glintCount);
  for (let i = 0; i < glintCount; i++) {
    const normal = normals[Math.floor(Math.random() * normals.length)];
    glintPositions.set([normal.x * 1.02, normal.y * 1.02, normal.z * 1.02], i * 3);
    glintSeeds[i] = Math.random();
  }
  const glintGeometry = new THREE.BufferGeometry();
  glintGeometry.setAttribute("position", new THREE.BufferAttribute(glintPositions, 3));
  glintGeometry.setAttribute("seed", new THREE.BufferAttribute(glintSeeds, 1));
  const glintMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uSize: { value: 40 }, uA: { value: 1 } },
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
  ball.add(glints);

  // Beams of light falling from the ball.
  const beamColors = [color("#ffffff"), color(BLUE), color("#e88aa6"), color("#c8d0ff"), color(BLUE)];
  const beams = beamColors.map((beamColor, index) => {
    const pivot = new THREE.Group();
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: beamColor }, uA: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main(){
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uA;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main(){
          float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
          float along = smoothstep(0., .85, vUv.y) * (1. - smoothstep(.96, 1., vUv.y) * .6);
          gl_FragColor = vec4(uColor * core * along * uA * .16, 1.);
        }
      `
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), material);
    pivot.add(cone);
    pivot.userData = { cone, material, angle: (index - 2) * .36, seed: index * 1.7 };
    discoRig.add(pivot);
    return pivot;
  });

  // Dust in the air, visible where light is.
  const dustCount = coarse ? 140 : 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) dustPositions.set([Math.random() - .5, Math.random() - .5, Math.random()], i * 3);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uBox: { value: new THREE.Vector3(1, 1, 1) }, uA: { value: 0 }, uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uPx;
      uniform vec3 uBox;
      varying float vTw;
      void main(){
        vec3 q = position;
        q.y = fract(q.y + .5 + uTime * (.006 + q.z * .01)) - .5;
        q.x += sin(uTime * .3 + q.z * 20.) * .02;
        vec3 world = vec3(q.x * uBox.x, q.y * uBox.y, -uBox.z * (.55 + q.z * .9));
        vec4 mv = modelViewMatrix * vec4(world, 1.);
        vTw = .5 + .5 * sin(uTime * 2. + q.z * 40.);
        gl_PointSize = (1.2 + q.z * 2.4) * uPx;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vTw;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, 0., d) * uA * (.35 + .65 * vTw);
        gl_FragColor = vec4(vec3(.85, .88, 1.) * a, a);
      }
    `
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  camera.add(dust);

  // A light that follows the cursor, for highlights on the ball.
  const cursorLight = new THREE.PointLight(0xdfe4ff, .45, 0, 0);
  camera.add(cursorLight);
  scene.add(new THREE.AmbientLight(0xffffff, .05));

  // ---- Post ------------------------------------------------------------------
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .9, .42, .9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- Layout ----------------------------------------------------------------
  const view = { W: 1, H: 1, D: 1, vs: 1, ball: 80, narrow: false };
  const pointer = { x: .5, y: .5, sx: .5, sy: .5 };

  const layout = ({ W, H, vs, narrow }) => {
    view.W = W; view.H = H; view.vs = vs; view.narrow = narrow;
    view.D = (H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    view.ball = Math.min(Math.max(70, W * .064), 116) * (narrow ? 1.05 : 1.15);
    camera.aspect = W / H;
    camera.near = view.D * .05;
    camera.far = view.D * 30;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    bloom.resolution.set(W, H);
    bgMaterial.uniforms.uRes.value.set(W, H);
    floor.scale.set(H * 60, H * 60, 1);
    floorMaterial.uniforms.uCell.value = Math.max(56, H * .085);
    floorMaterial.uniforms.uFar.value = view.D * 22;
    glintMaterial.uniforms.uSize.value = view.ball * .34 * renderer.getPixelRatio();
    dustMaterial.uniforms.uPx.value = renderer.getPixelRatio();
    dustMaterial.uniforms.uBox.value.set(W * 1.4, H * 1.6, view.D * 1.2);

    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    if (family !== labelFont) {
      labelFont = family;
      labelMaterial.map?.dispose();
      labelMaterial.map = makeLabelTexture(family);
      labelMaterial.needsUpdate = true;
    }
  };

  const setPointer = (x, y) => {
    pointer.x = x;
    pointer.y = y;
  };

  // ---- Frame -----------------------------------------------------------------
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  let spin = 0;
  let ballTurn = 0;
  let raf = 0;
  let running = true;

  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (!running || document.hidden) return;
    const dt = Math.min(clock.getDelta(), .05);
    const time = clock.elapsedTime;
    const { W, H, D } = view;
    shared.uTime.value = time;

    pointer.sx += (pointer.x - pointer.sx) * .06;
    pointer.sy += (pointer.y - pointer.sy) * .06;
    const px = (pointer.sx - .5) * 2;
    const py = (pointer.sy - .5) * 2;

    // Camera: real pitch for the floor, a breath of pointer parallax.
    camera.position.set(0, 0, 0);
    camera.rotation.set(p.pitch - py * .012 * p.parallax, -px * .02 * p.parallax, 0, "YXZ");

    // Background.
    const bgU = bgMaterial.uniforms;
    bgU.uPaper.value = p.paper;
    bgU.uGlow.value = p.glow;
    bgU.uSpots.value = p.spots;
    bgU.uPointerA.value = p.pointer;
    bgU.uPointer.value.set(pointer.sx, 1 - pointer.sy);
    bgU.uHorizon.value = .5 - (D * Math.tan(p.pitch)) / H;

    // Floor.
    const floorVisible = p.floorA > .002 && p.pitch < .5;
    floor.visible = floorVisible;
    floor.position.set(0, -p.floorH * H, -H * 28);
    floorMaterial.uniforms.uA.value = p.floorA;
    floorMaterial.uniforms.uSpots.value = p.spots;
    floorMaterial.uniforms.uPool.value.set(0, -p.recDepth * D, p.recA);

    // Record: screen-space placement at any depth.
    const depth = p.recDepth * D;
    const k = depth / D;
    recordRig.visible = p.recA > .002;
    recordRig.position.set(0, -p.recY * H * k, -depth);
    recordRig.scale.setScalar(view.vs * p.recScale * k);
    recordRig.rotation.set(p.recTilt + py * .06 * p.parallax, px * .1 * p.parallax, 0);
    spin -= dt * (calm ? .15 : .55);
    recordSpin.rotation.z = spin;
    grooveMaterial.uniforms.uOpacity.value = p.recA;
    sideMaterial.opacity = p.recA;
    labelMaterial.opacity = p.recA;
    grooveMaterial.uniforms.uSheen.value = p.recSheen;
    grooveMaterial.uniforms.uLight.value = -.75 + px * .55 + Math.sin(time * .35) * .12;
    recordRig.updateWorldMatrix(true, false);
    recordRig.getWorldPosition(grooveMaterial.uniforms.uCenter.value);
    grooveMaterial.uniforms.uAxisX.value.setFromMatrixColumn(recordRig.matrixWorld, 0).normalize();
    grooveMaterial.uniforms.uAxisY.value.setFromMatrixColumn(recordRig.matrixWorld, 1).normalize();

    // Mirror ball: hangs from the top, behind the record.
    const ballDepth = D * 1.25;
    const kb = ballDepth / D;
    const radius = view.ball / 2;
    const restY = H / 2 - (H * .09 + radius);
    discoRig.visible = p.discoA > .002;
    discoRig.position.set(0, (restY - p.discoY * H) * kb, -ballDepth);
    discoRig.scale.setScalar(kb);
    ball.scale.setScalar(radius);
    ballTurn += dt * (calm ? .08 : .32);
    ball.rotation.set(.18, ballTurn, 0);
    wire.scale.set(radius, H * 2, radius);
    wire.position.y = radius + H;
    tileMaterial.opacity = p.discoA;
    coreMaterial.opacity = p.discoA;
    wireMaterial.opacity = p.discoA;
    glintMaterial.uniforms.uA.value = p.discoA;
    beams.forEach((pivot) => {
      const { cone, material, angle, seed } = pivot.userData;
      const lengthPx = H * 1.25;
      cone.scale.set(H * .2, lengthPx, H * .2);
      cone.position.y = -lengthPx / 2;
      pivot.rotation.set(Math.sin(time * .27 + seed) * .25, 0, angle + Math.sin(time * .35 + seed) * .14);
      material.uniforms.uA.value = p.rays * p.discoA;
      pivot.visible = p.rays > .002;
    });

    dustMaterial.uniforms.uA.value = p.dust * (1 - p.paper);
    dust.visible = dustMaterial.uniforms.uA.value > .002;

    tmp.set((pointer.sx - .5) * W * 1.4 - W * .3, (.5 - pointer.sy) * H * 1.4 + H * .4, -D * .3);
    cursorLight.position.copy(tmp);

    bloom.strength = p.bloom;
    bloom.enabled = p.bloom > .01;
    composer.render(dt);
  };
  raf = requestAnimationFrame(frame);

  const visibility = () => { if (!document.hidden) clock.getDelta(); };
  document.addEventListener("visibilitychange", visibility);

  return {
    p,
    layout,
    setPointer,
    pause: (value) => { running = !value; },
    dispose() {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visibility);
      scene.traverse((child) => {
        child.geometry?.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          material?.map?.dispose();
          material?.dispose();
        });
      });
      envTarget.dispose();
      target.dispose();
      composer.dispose();
      renderer.dispose();
    }
  };
}
