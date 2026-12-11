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
    parallax: 1,
    reelA: 0,          // the film drum
    reelX: 0,          // strip position at screen centre (px along the strip)
    reelBend: 0,       // 0 flat → 1 wrapped round the drum
    reelVel: 0,        // scroll speed, −1…1
    tint: 0,           // how much the playing clip lights the room
    workA: 0,          // the record crate
    workX: 0,          // crate centre, px from screen centre
    workF: -1          // which sleeve is pulled out (fractional while flipping)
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
      uHorizon: { value: .44 },
      uTint: { value: color(BLUE) },
      uTintA: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uPaper, uGlow, uSpots, uPointerA, uHorizon, uTintA;
      uniform vec2 uRes, uPointer;
      uniform vec3 uInk, uPaperC, uBlue, uRed, uTint;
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

        // Light spilling off the clip that's playing.
        vec2 td = vec2((uv.x - .5) * aspect, uv.y - .5);
        col += uTint * (.05 * exp(-(td.x * td.x * .9 + td.y * td.y * 4.) * 1.5) + .007 * exp(-(td.x * td.x * .25 + td.y * td.y))) * uTintA * ink;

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
      uPool: { value: new THREE.Vector3(0, 0, 0) },
      uTint: { value: color(BLUE) },
      uTintA: { value: 0 },
      uTintZ: { value: 1000 }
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
      uniform float uTime, uA, uCell, uFar, uSpots, uTintA, uTintZ;
      uniform vec3 uInk, uBlue, uRed, uPool, uTint;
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

        // The film's light on the floor in front of the drum.
        vec2 td = (vWorld.xz - vec2(0., -uTintZ)) / vec2(uCell * 9., uCell * 5.);
        col += uTint * .14 * exp(-dot(td, td)) * uTintA;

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

  // ---- The reel: the film strip wrapped round a drum (rides the camera) -----
  // Strip coordinates are pixels along the film, with frame 0 centred at s = 0.
  // The vertex shader rolls them onto a drum whose front touches depth D, so
  // with no bend the strip sits flat and lines up with the DOM conveyor.
  const BEND = /* glsl */ `
    uniform float uOffset, uBend;
    varying float vTh;
    vec3 bendStrip(float s, float y){
      float x = s - uOffset;
      vTh = x * uBend;
      if (uBend < 1e-7) return vec3(x, y, 0.);
      return vec3(sin(vTh) / uBend, y, (cos(vTh) - 1.) / uBend);
    }
  `;
  // Faces turned more than ~70° away fade out; nothing wraps round the back.
  const DRUM = /* glsl */ `
    float drumVis(float th){ return 1. - smoothstep(1.05, 1.5, abs(th)); }
    float drumSheen(float th){ return pow(max(0., cos(th * 1.7 + .6)), 36.); }
  `;
  const reelRig = new THREE.Group();
  reelRig.visible = false;
  camera.add(reelRig);
  const reelU = { uOffset: { value: 0 }, uBend: { value: 0 }, uA: { value: 0 }, uPaper: { value: 0 } };

  const bandMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...shared,
      ...reelU,
      uMid: { value: 0 }, uLen: { value: 1 }, uHalf: { value: 1 },
      uLeft: { value: 0 }, uRight: { value: 1 },
      uBand: { value: 20 }, uFh: { value: 100 }, uFw: { value: 100 }, uStep: { value: 100 },
      uRows: { value: 1 }, uCapW: { value: 100 }, uCapH: { value: 10 }, uCaps: { value: null },
      uGold: { value: color("#d9a441") },
      uBack: { value: new THREE.Color(.78, .6, .4) }
    },
    vertexShader: /* glsl */ `
      ${BEND}
      uniform float uMid, uLen, uHalf;
      varying vec2 vL;
      void main(){
        float s = uMid + position.x * uLen;
        float y = position.y * uHalf * 2.;
        vL = vec2(s, y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(bendStrip(s, y), 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA, uPaper, uLeft, uRight, uBand, uFh, uFw, uStep, uRows, uCapW, uCapH;
      uniform sampler2D uCaps;
      uniform vec3 uGold, uBack;
      varying vec2 vL;
      varying float vTh;
      ${DRUM}
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main(){
        float edgeY = uFh * .5 + uBand;
        float ay = abs(vL.y);

        // Sprocket holes, lit from behind like a projector gate.
        float pitch = uBand * .84;
        vec2 hp = vec2(mod(vL.x - uLeft, pitch) - pitch * .25, ay - (edgeY - uBand * .41));
        float hd = box(hp, vec2(uBand * .21, uBand * .15), uBand * .05);
        float hole = 1. - smoothstep(-.6, .6, hd / max(fwidth(hd), 1e-3) * .5);

        vec3 col = vec3(.011, .0105, .013);
        col += vec3(.05, .048, .055) * drumSheen(vTh) * smoothstep(edgeY, edgeY - uBand * .2, ay);
        col += vec3(.025) * smoothstep(1.2, 0., abs(ay - edgeY + .6));

        // Edge print under each frame.
        float idx = floor((vL.x + uStep * .5) / uStep);
        float lx = vL.x - (idx * uStep - uFw * .5) - 6.;
        float cy = -(uFh * .5 + uBand * .22);
        float v = (vL.y - (cy - uCapH * .5)) / uCapH;
        if (idx >= 0. && idx < uRows && lx >= 0. && lx < uCapW && v >= 0. && v <= 1.) {
          float t = texture2D(uCaps, vec2(lx / uCapW, 1. - (idx + 1. - v) / uRows)).a;
          col = mix(col, uGold * .8, t * .9);
        }

        float flick = .92 + .08 * sin(vL.x * .013 + vTh * 9.);
        col = mix(col, uBack * flick * (1. - uPaper), hole);
        float ends = smoothstep(uLeft, uLeft + 2., vL.x) * (1. - smoothstep(uRight - 2., uRight, vL.x));
        float a = uA * drumVis(vTh) * ends * mix(1., 1. - uPaper, hole);
        gl_FragColor = vec4(col, a);
      }
    `
  });

  const frameGeometry = new THREE.PlaneGeometry(1, 1, 40, 1);
  const makeFrameMaterial = () => new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...shared,
      ...reelU,
      uS: { value: 0 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uMap: { value: null },
      uMedia: { value: 16 / 9 },
      uContain: { value: 0 },
      uHas: { value: 0 },
      uDecode: { value: 0 },
      uFocus: { value: 0 }
    },
    vertexShader: /* glsl */ `
      ${BEND}
      uniform float uS;
      uniform vec2 uSize;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(bendStrip(uS + position.x * uSize.x, position.y * uSize.y), 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uSize;
      uniform float uA, uMedia, uContain, uHas, uFocus, uDecode;
      varying vec2 vUv;
      varying float vTh;
      ${DRUM}
      void main(){
        vec2 p = (vUv - .5) * uSize;
        vec2 q = abs(p) - (uSize * .5 - 4.);
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 4.;
        float mask = 1. - smoothstep(-.5, .5, d / max(fwidth(d), 1e-3));

        // object-fit: cover, or contain for the portrait clips.
        vec2 uv = vUv - .5;
        float ratio = uMedia / (uSize.x / uSize.y);
        if (uContain > .5) { if (ratio > 1.) uv.y *= ratio; else uv.x /= ratio; }
        else { if (ratio > 1.) uv.x /= ratio; else uv.y *= ratio; }
        uv += .5;
        float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        vec3 tex = texture2D(uMap, clamp(uv, 0., 1.)).rgb;
        // Video textures arrive sRGB-encoded; the portrait canvas is already linear.
        if (uDecode > .5) tex = mix(tex / 12.92, pow((tex + .055) / 1.055, vec3(2.4)), step(.04045, tex));
        // Peak just under the bloom threshold: bright UI clips stay crisp, not haloed.
        vec3 col = mix(vec3(.007, .007, .009), tex * .86, inside * uHas);

        // The clip in the gate is lit; the rest wait in the dark.
        col *= mix(.2, 1., uFocus);
        col *= mix(.15, 1., smoothstep(.05, 1., cos(vTh)));
        col += vec3(.8, .84, 1.) * drumSheen(vTh) * .05;
        gl_FragColor = vec4(col, mask * uA * drumVis(vTh));
      }
    `
  });

  // Media textures are made once per element and kept across rebuilds.
  const mediaTextures = new Map();
  const mediaFor = (el) => {
    let entry = mediaTextures.get(el);
    if (entry) return entry;
    if (el.tagName === "VIDEO") {
      entry = { video: el, texture: new THREE.VideoTexture(el), last: -1, ready: false };
    } else {
      const canvas = document.createElement("canvas");
      entry = { img: el, canvas, texture: new THREE.CanvasTexture(canvas), ready: false };
    }
    entry.texture.colorSpace = THREE.SRGBColorSpace;
    entry.texture.minFilter = THREE.LinearFilter;
    entry.texture.generateMipmaps = false;
    mediaTextures.set(el, entry);
    return entry;
  };
  const refreshMedia = (entry) => {
    if (entry.video) {
      const video = entry.video;
      if (video.readyState < 2) return;
      if (!entry.ready || (!video.paused && video.currentTime !== entry.last)) {
        entry.last = video.currentTime;
        entry.texture.needsUpdate = true;
        entry.ready = true;
      }
    } else if (!entry.ready && entry.img.complete && entry.img.naturalWidth) {
      // The portrait is huge; a 1600px copy is plenty for one frame.
      const { img, canvas } = entry;
      canvas.width = 1600;
      canvas.height = Math.round(1600 * img.naturalHeight / img.naturalWidth);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      entry.texture.needsUpdate = true;
      entry.ready = true;
    }
  };
  const mediaAspect = (entry, fallback) => {
    if (entry.video) return entry.video.videoWidth ? entry.video.videoWidth / entry.video.videoHeight : fallback;
    return entry.canvas.width > 300 ? entry.canvas.width / entry.canvas.height : fallback;
  };

  let reel = null;
  let captionTexture = null;
  const setReel = ({ items, centres, fw, fh, band, left, right, captions, R }) => {
    if (reel) {
      reelRig.remove(reel.band);
      reel.band.geometry.dispose();
      reel.frames.forEach((item) => { reelRig.remove(item.mesh); item.mesh.material.dispose(); });
    }
    const step = centres.length > 1 ? centres[1] - centres[0] : fw;

    // Edge-print captions, one row each, drawn once into an atlas.
    const fontPx = 26;
    const rowH = 40;
    const atlas = document.createElement("canvas");
    atlas.width = 1024;
    atlas.height = rowH * captions.length;
    const g = atlas.getContext("2d");
    g.fillStyle = "#fff";
    g.textBaseline = "middle";
    g.font = `500 ${fontPx}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
    if ("letterSpacing" in g) g.letterSpacing = fontPx * .14 + "px";
    captions.forEach((text, index) => g.fillText(text, 2, index * rowH + rowH / 2 + 1));
    captionTexture?.dispose();
    captionTexture = new THREE.CanvasTexture(atlas);
    captionTexture.anisotropy = 4;
    const capFont = Math.max(8, band * .21);

    const length = right - left;
    const bandMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, Math.min(1400, Math.ceil(length / 22)), 1), bandMaterial);
    bandMesh.frustumCulled = false;
    bandMesh.renderOrder = 3;
    reelRig.add(bandMesh);
    const bu = bandMaterial.uniforms;
    bu.uMid.value = (left + right) / 2;
    bu.uLen.value = length;
    bu.uHalf.value = fh / 2 + band;
    bu.uLeft.value = left;
    bu.uRight.value = right;
    bu.uBand.value = band;
    bu.uFh.value = fh;
    bu.uFw.value = fw;
    bu.uStep.value = step;
    bu.uRows.value = captions.length;
    bu.uCapW.value = atlas.width * capFont / fontPx;
    bu.uCapH.value = rowH * capFont / fontPx;
    bu.uCaps.value = captionTexture;

    const frames = items.map((item, index) => {
      const material = makeFrameMaterial();
      const mesh = new THREE.Mesh(frameGeometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      const entry = mediaFor(item.el);
      material.uniforms.uS.value = centres[index];
      material.uniforms.uSize.value.set(fw, fh);
      material.uniforms.uMap.value = entry.texture;
      material.uniforms.uContain.value = item.contain ? 1 : 0;
      material.uniforms.uDecode.value = entry.video ? 1 : 0;
      reelRig.add(mesh);
      return { mesh, entry, centre: centres[index] };
    });
    reel = { band: bandMesh, frames, fw, fh, step, R };
  };

  // The room takes its colour from whatever is in the gate.
  const tintCanvas = document.createElement("canvas");
  tintCanvas.width = tintCanvas.height = 6;
  const tintContext = tintCanvas.getContext("2d", { willReadFrequently: true });
  const tintNow = color(BLUE);
  const tintGoal = color(BLUE);
  const blue = color(BLUE);
  let tintTick = 0;
  const sampleTint = (entry) => {
    try {
      tintContext.drawImage(entry.video || entry.canvas, 0, 0, 6, 6);
      const data = tintContext.getImageData(0, 0, 6, 6).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
      const n = data.length / 4 * 255;
      r /= n; g /= n; b /= n;
      const top = Math.max(r, g, b, .05);
      tintGoal.setRGB(r / top, g / top, b / top, THREE.SRGBColorSpace).lerp(blue, .45);
    } catch {
      // A frame that can't be read just keeps the last colour.
    }
  };

  // ---- Side B: a crate of record sleeves (rides the camera) -----------------
  // Sleeves stand in a lacquered crate. The one being played is lifted out and
  // turned to face you, its record sliding out the side; the ones already
  // played lean forward against the front of the crate.
  const crateRig = new THREE.Group();
  crateRig.visible = false;
  camera.add(crateRig);
  const crateParts = new THREE.Group();
  crateRig.add(crateParts);
  const crateMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.035, .036, .045), metalness: .55, roughness: .32, envMap: env, envMapIntensity: 1.1, transparent: true });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.8, .82, .9), metalness: 1, roughness: .3, envMap: env, envMapIntensity: .75, transparent: true });
  const plateMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .4, roughness: .4, envMap: env, envMapIntensity: .9, transparent: true });
  const edgeMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .05, .055), transparent: true });
  const backMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.018, .018, .021), transparent: true });
  const crateMaterials = [crateMaterial, trimMaterial, plateMaterial, edgeMaterial, backMaterial];

  const makePlate = (fontFamily) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const g = canvas.getContext("2d");
    g.fillStyle = "#17181f";
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "#cfcdc6";
    g.textBaseline = "middle";
    g.font = `600 54px ${fontFamily}`;
    if ("letterSpacing" in g) g.letterSpacing = "10px";
    g.fillText("SIDE B", 64, 128);
    g.globalAlpha = .55;
    g.font = `500 34px ${fontFamily}`;
    if ("letterSpacing" in g) g.letterSpacing = "7px";
    g.textAlign = "right";
    g.fillText("SELECTED WORK · 05", 960, 130);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };

  const coverVertex = /* glsl */ `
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
  `;
  const coverFragment = /* glsl */ `
    uniform sampler2D uMap;
    uniform float uA, uLight, uHas, uTime, uSheen;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    void main(){
      vec3 tex = mix(vec3(.03), texture2D(uMap, vUv).rgb, uHas);
      vec3 col = tex * mix(.18, .8, uLight);
      // Gloss on the sleeve's laminate: a soft band that travels as it turns.
      float facing = max(dot(normalize(vN), normalize(vV)), 0.);
      float band = exp(-pow((vUv.x * .8 + vUv.y * .5 - uSheen) * 5., 2.));
      col += vec3(.85, .88, 1.) * band * .05 * uLight;
      col *= .55 + .45 * facing;
      // Worn edges.
      vec2 e = min(vUv, 1. - vUv);
      col *= .75 + .25 * smoothstep(0., .015, min(e.x, e.y));
      gl_FragColor = vec4(col, uA);
    }
  `;
  const discFragment = /* glsl */ `
    uniform float uA, uLight, uSpin;
    uniform vec3 uTone;
    varying vec2 vUv;
    void main(){
      vec2 q = vUv * 2. - 1.;
      float r = length(q);
      float a = atan(q.y, q.x);
      float fwr = fwidth(r) * 380.;
      float fine = mix(.5, .5 + .5 * sin(r * 380.), 1. - smoothstep(.5, 2., fwr));
      float gaps = smoothstep(.008, 0., abs(r - .62)) + smoothstep(.008, 0., abs(r - .8));
      float s = abs(cos(a - .9));
      vec3 col = vec3(.006, .006, .008) + vec3(.008) * fine;
      col += vec3(.8, .84, 1.) * (pow(s, 60.) * .45 + pow(s, 8.) * .04) * smoothstep(.36, .5, r) * (.7 + .3 * fine) * (1. - gaps * .6);
      col += vec3(.12, .125, .15) * smoothstep(.975, .995, r);
      // Label, turning.
      float t = fract((a + uSpin) / 6.28318);
      vec3 label = uTone * (.45 + .55 * smoothstep(0., 1., abs(t - .5) * 2.));
      label = mix(label, vec3(.9, .9, .88), step(abs(t - .25), .006) * step(.2, r) * step(r, .3));
      col = mix(col, label, 1. - smoothstep(.335, .34, r));
      col = mix(col, vec3(.85, .85, .82), 1. - smoothstep(.04, .045, r));
      col = mix(col, vec3(.02), 1. - smoothstep(.022, .026, r));
      col *= mix(.35, 1., uLight);
      gl_FragColor = vec4(col, uA * (1. - smoothstep(.995, 1., r)));
    }
  `;
  const discGeometry = new THREE.PlaneGeometry(1, 1);
  const sleeveGeometry = new THREE.BoxGeometry(1, 1, 1);

  const coverFor = (img) => {
    const canvas = document.createElement("canvas");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { img, canvas, texture, ready: false };
  };
  const refreshCover = (cover) => {
    if (cover.ready || !cover.img.complete || !cover.img.naturalWidth) return;
    cover.canvas.width = cover.canvas.height = 1024;
    const g = cover.canvas.getContext("2d");
    // object-fit: cover into a square.
    const { naturalWidth: w, naturalHeight: h } = cover.img;
    const side = Math.min(w, h);
    g.drawImage(cover.img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 1024, 1024);
    cover.texture.needsUpdate = true;
    cover.ready = true;
  };
  const coverCache = new Map();

  let crate = null;
  let plateFont = "";
  const setWork = ({ covers, tones, S }) => {
    crateParts.children.forEach((part) => { if (part.geometry !== sleeveGeometry) part.geometry.dispose(); });
    crateParts.clear();
    crate?.sleeves.forEach((sleeve) => {
      crateRig.remove(sleeve.group);
      sleeve.coverMaterial.dispose();
      sleeve.disc.material.dispose();
    });

    const n = covers.length;
    const thick = Math.max(3, S * .014);
    const gap = S * .13;
    const wall = S * .028;
    const inner = S * 1.08;
    const front = S * .1;
    const back = -(n + .6) * gap - S * .02;
    const depth = front - back;
    const floorY = -S / 2 - S * .02;
    const box = (material, w, h, d, x, y, z) => {
      const mesh = new THREE.Mesh(sleeveGeometry, material);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      mesh.renderOrder = 5;
      crateParts.add(mesh);
      return mesh;
    };
    const lip = S * .34;
    const rear = S * .62;
    // Floor, front, back, sides (the sides slope from the back down to the lip).
    box(crateMaterial, inner + wall * 2, wall, depth + wall * 2, 0, floorY - wall / 2, (front + back) / 2);
    box(crateMaterial, inner + wall * 2, lip, wall, 0, floorY + lip / 2, front + wall / 2);
    box(crateMaterial, inner + wall * 2, rear, wall, 0, floorY + rear / 2, back - wall / 2);
    [-1, 1].forEach((side) => {
      const panel = box(crateMaterial, wall, (lip + rear) / 2, depth, side * (inner / 2 + wall / 2), floorY + (lip + rear) / 4, (front + back) / 2);
      panel.userData.side = side;
      box(trimMaterial, wall * 1.3, wall * .5, depth + wall, side * (inner / 2 + wall / 2), floorY + (lip + rear) / 2, (front + back) / 2);
    });
    box(trimMaterial, inner + wall * 2.6, wall * .5, wall * 1.4, 0, floorY + lip, front + wall / 2);
    box(trimMaterial, inner + wall * 2.6, wall * .5, wall * 1.4, 0, floorY + rear, back - wall / 2);
    // Name plate on the front.
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    if (family !== plateFont || !plateMaterial.map) {
      plateFont = family;
      plateMaterial.map?.dispose();
      plateMaterial.map = makePlate(family);
      plateMaterial.needsUpdate = true;
    }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(inner * .62, inner * .62 / 4), plateMaterial);
    plate.position.set(0, floorY + lip * .5, front + wall + .5);
    plate.renderOrder = 6;
    crateParts.add(plate);

    const sleeves = covers.map((img, index) => {
      if (!coverCache.has(img)) coverCache.set(img, coverFor(img));
      const coverTex = coverCache.get(img);
      const group = new THREE.Group();
      const coverMaterial = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { ...shared, uMap: { value: coverTex.texture }, uA: { value: 1 }, uLight: { value: 0 }, uHas: { value: 0 }, uSheen: { value: 0 } },
        vertexShader: coverVertex,
        fragmentShader: coverFragment
      });
      // Box faces: +x, −x, +y, −y, +z (cover), −z.
      const cover = new THREE.Mesh(sleeveGeometry, [edgeMaterial, edgeMaterial, edgeMaterial, edgeMaterial, coverMaterial, backMaterial]);
      cover.scale.set(S, S, thick);
      cover.position.y = S / 2;
      cover.renderOrder = 7;
      const discMaterial = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { ...shared, uA: { value: 1 }, uLight: { value: 0 }, uSpin: { value: 0 }, uTone: { value: color(tones[index]) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: discFragment
      });
      const disc = new THREE.Mesh(discGeometry, discMaterial);
      disc.scale.set(S * .94, S * .94, 1);
      disc.position.set(0, S / 2, -thick * .6);
      disc.renderOrder = 6;
      group.add(disc, cover);
      crateRig.add(group);
      return { group, cover, coverMaterial, disc, coverTex, spin: Math.random() * 6 };
    });
    crate = { sleeves, S, gap, front, floorY, thick };
  };

  const lerp = THREE.MathUtils.lerp;
  const ease = (x) => x * x * (3 - 2 * x);
  const placeCrate = (W, H, D, px, py, dt, time) => {
    const { sleeves, S, gap, front, floorY } = crate;
    const tilt = .4;
    const yaw = -.46;
    // On phones the record needs room to slide out, and the caption sits below.
    crateRig.position.set(p.workX - (view.narrow ? S * .24 : 0), view.narrow ? -H * .02 : -H * .13, -D - S * .1);
    crateRig.rotation.set(tilt + py * .04, yaw - px * .07, 0);
    const sway = p.reelVel * .04;
    const clamp01 = (v) => THREE.MathUtils.clamp(v, 0, 1);
    const phase = (v, a, b) => ease(clamp01((v - a) / (b - a)));

    // Poses, all hinged at the sleeve's bottom edge.
    // In the crate: slot s from the front, leaning back a touch.
    const restY = floorY + S * .02;
    const slotZ = (slot) => -slot * gap - gap * .4;
    const slotRx = (slot) => -.1 - slot * .015 + sway;
    // Held up to play: clear of the lip, just in front of the crate, turned
    // only partly towards you so the record's far edge stays in front of the
    // stack instead of swinging back through it.
    const showY = floorY + S * .5;
    const showZ = front + S * .2;
    const showRx = -tilt * .8;
    const showRy = -yaw * .45;
    // Carried back: high enough to clear the tops of the stack.
    const carryY = floorY + S * 1.06;

    sleeves.forEach((sleeve, index) => {
      const d = index - p.workF;
      let x, y, z, rx, ry, held, lift;
      if (d >= 0) {
        // Next up: lift straight up out of the crate, then come forward over
        // the lip and turn to face you. Starts once the last one has cleared.
        const u = 1 - Math.min(1, d);
        const up = phase(u, .45, .78);
        const forward = phase(u, .68, 1);
        x = lerp(0, -S * .05, forward);
        y = lerp(restY, showY, up);
        z = lerp(slotZ(d), showZ, forward);
        rx = lerp(slotRx(d), showRx, forward);
        ry = lerp(0, showRy, forward);
        held = phase(u, .9, 1);
        lift = phase(u, .5, 1);
      } else {
        // Played: record in, rise over the stack, carry to the back, drop in.
        const t = Math.min(1, -d);
        const slot = sleeves.length + Math.max(d, -sleeves.length + 1);
        const rise = phase(t, .08, .22);
        const back = phase(t, .2, .4);
        const drop = phase(t, .38, .5);
        x = lerp(-S * .05, 0, back);
        y = lerp(lerp(showY, carryY, rise), restY, drop);
        z = lerp(showZ, slotZ(slot), back);
        rx = lerp(showRx, slotRx(slot), back);
        ry = lerp(showRy, 0, back);
        held = 1 - phase(t, 0, .1);
        lift = 1 - phase(t, .05, .4);
      }
      sleeve.group.position.set(x, y, z);
      sleeve.group.rotation.set(rx, ry, 0, "YXZ");
      sleeve.group.scale.setScalar(1 + held * .04);

      // The record slides out only once the sleeve is clear of the crate.
      const out = held;
      sleeve.disc.visible = out > .002;
      sleeve.disc.position.x = S * .5 * out;
      sleeve.spin += dt * (calm ? .3 : 1.6) * out;
      const cu = sleeve.coverMaterial.uniforms;
      refreshCover(sleeve.coverTex);
      cu.uHas.value = sleeve.coverTex.ready ? 1 : 0;
      cu.uLight.value = .3 + .7 * lift;
      cu.uA.value = p.workA;
      cu.uSheen.value = 1.6 - lift * 1.2 + Math.sin(time * .4 + index) * .05;
      const du = sleeve.disc.material.uniforms;
      du.uLight.value = .4 + .6 * out;
      du.uA.value = p.workA;
      du.uSpin.value = sleeve.spin;
    });
    crateMaterials.forEach((material) => { material.opacity = p.workA; });
  };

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

    // Reel: roll the strip round the drum, light the clip in the gate.
    const reelOn = !!reel && p.reelA > .002;
    reelRig.visible = reelOn;
    if (reelOn) {
      const v = p.reelVel;
      const k = p.reelBend * (1 + Math.abs(v) * .4) / reel.R;
      reelU.uOffset.value = p.reelX;
      reelU.uBend.value = k;
      reelU.uA.value = p.reelA;
      reelU.uPaper.value = p.paper;
      reelRig.position.set(0, 0, -D);
      reelRig.rotation.set(p.reelBend * .07 - py * .02 * p.reelBend, -v * .08 + px * .03 * p.reelBend, -p.reelBend * .014);
      let lit = null;
      let litFocus = .4;
      reel.frames.forEach((item) => {
        const x = Math.abs(item.centre - p.reelX);
        const visible = x - reel.fw / 2 < W * .8 && x * k - reel.fw / 2 * k < 1.55;
        item.mesh.visible = visible;
        if (!visible) return;
        const u = item.mesh.material.uniforms;
        const focus = 1 - THREE.MathUtils.smoothstep(x / reel.step, .1, .75);
        refreshMedia(item.entry);
        u.uFocus.value = focus;
        u.uHas.value = item.entry.ready ? 1 : 0;
        u.uMedia.value = mediaAspect(item.entry, reel.fw / reel.fh);
        if (item.entry.ready && focus > litFocus) { lit = item.entry; litFocus = focus; }
      });
      if (lit && ++tintTick % 6 === 0) sampleTint(lit);
    }
    // Crate: placed every frame; the room takes the colour of the record's label.
    const crateOn = !!crate && p.workA > .002;
    crateRig.visible = crateOn;
    if (crateOn) {
      placeCrate(W, H, D, px, py, dt, time);
      const playing = crate.sleeves[THREE.MathUtils.clamp(Math.round(p.workF), 0, crate.sleeves.length - 1)];
      tintGoal.copy(playing.disc.material.uniforms.uTone.value);
      floorMaterial.uniforms.uPool.value.set(p.workX, -D * 1.15, p.workA * .9);
    }

    tintNow.lerp(tintGoal, .045);
    const tintA = p.tint * (1 - p.paper);
    bgU.uTint.value.copy(tintNow);
    bgU.uTintA.value = tintA;
    floorMaterial.uniforms.uTint.value.copy(tintNow);
    floorMaterial.uniforms.uTintA.value = tintA;
    floorMaterial.uniforms.uTintZ.value = D;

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
    setReel,
    setWork,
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
      mediaTextures.forEach((entry) => entry.texture.dispose());
      captionTexture?.dispose();
      coverCache.forEach((cover) => cover.texture.dispose());
      envTarget.dispose();
      target.dispose();
      composer.dispose();
      renderer.dispose();
    }
  };
}
