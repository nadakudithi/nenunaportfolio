import * as THREE from "three";
import { letters } from "./art";
import { createCabinet } from "./cabinet";
import { arcAt, createLevel1, heightAt, PIECE_X, SHIFT_X, STOPS, worldAt } from "./level1";
import { createPlayer } from "./player";
import { CANVAS, createPortrait, EYES } from "./portrait";

/*
  FIND HARSHA: the loop, the camera and the lens.

  Everything is one 3D scene. "8-bit" is only a way of looking at it: a lens
  with next to no perspective, a frame 200-odd pixels high and a handful of
  colours. When he stomps the Shift key the camera swings round while the lens
  steps up, 8 → 16 → 32 → 64-bit, and the flat game turns out to be a place.

  Scroll says where he should be; he gets there on his own legs, in real time.
  So a jump always finishes, even if the scrolling stops half way over a hole.
*/

// The scroll, in screens: walk up to the cabinet, run the stage, see the piece.
const ENTER = 1;
const ROUTE = [[1.12, 5], [1.85, 24.6], [2.4, 27.4], [3.3, 70.6], [4, 80.4], [4.85, 119], [5.65, 121], [6.6, 167.6], [7.25, 171.6], [7.75, PIECE_X]];
const REVEAL = [7.85, 9.35];
export const SCREENS = 9.8;
export const STAGE_START = 1.12;

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
const placeAt = (s) => {
  if (s <= ROUTE[0][0]) return ROUTE[0][1];
  for (let i = 1; i < ROUTE.length; i++) if (s <= ROUTE[i][0]) {
    const [s0, x0] = ROUTE[i - 1];
    const [s1, x1] = ROUTE[i];
    return x0 + (x1 - x0) * (s - s0) / (s1 - s0);
  }
  return ROUTE[ROUTE.length - 1][1];
};

const SKY = {
  top: ["#3fb4f2", "#ff8f78", "#1238c2", "#0d0932"],
  mid: ["#8fdcf7", "#ffc08f", "#1746d1", "#2a1a68"],
  low: ["#e4fbf3", "#ffedc9", "#1d55e8", "#93449b"]
};
const SKY_BUILT = { top: "#5f5cff", mid: "#b59cff", low: "#ffd6e8" };
const LIGHT = [["#ffffff", "#8fb7c4", 2.3, "#fff4dc", 1.5], ["#fff1e2", "#a06a86", 2.1, "#ffdfb0", 1.6], ["#ffffff", "#a79cf0", 2.2, "#fff6e4", 1.5], ["#b9b4ff", "#3c2a72", 1.9, "#ffcfa8", 1.7]];

export function createGame({ canvas, photo, onState, onSound, reduced = false, coarse = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setClearColor("#0b0820");
  const maxRatio = Math.min(window.devicePixelRatio || 1, 1.5);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#ffffff", 1e4, 2e4);
  const camera = new THREE.PerspectiveCamera(3, 1, 1, 600);

  // ---- Sky -----------------------------------------------------------------------
  // Each world has its own, joined at the borders, so even seen from far off the
  // stage keeps its four skies.
  const colours = (list) => list.map((c) => new THREE.Color(c));
  const planSky = { top: new THREE.Color(SKY.top[2]), mid: new THREE.Color(SKY.mid[2]), low: new THREE.Color(SKY.low[2]) };
  const builtSky = { top: new THREE.Color(SKY_BUILT.top), mid: new THREE.Color(SKY_BUILT.mid), low: new THREE.Color(SKY_BUILT.low) };
  const skyUniforms = {
    uTop: { value: colours(SKY.top) }, uMid: { value: colours(SKY.mid) }, uLow: { value: colours(SKY.low) },
    uX: { value: 0 }, uHalf: { value: new THREE.Vector2(10, 8) }, uY: { value: 8 }, uFlat: { value: 1 }, uPlan: { value: 1 }, uFar: { value: 0 }, uTime: { value: 0 }
  };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: "varying vec2 v; void main() { v = position.xy; gl_Position = vec4(position.xy, 1., 1.); }",
    fragmentShader: `
      uniform vec3 uTop[4], uMid[4], uLow[4];
      uniform float uX, uY, uFlat, uPlan, uTime, uFar;
      uniform vec2 uHalf;
      varying vec2 v;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main() {
        vec2 world = vec2(uX, uY) + v * uHalf;
        float x = mix(uX, world.x, uFlat);
        float y = clamp(mix(v.y * .62 + .3, (world.y - 2.) / 14., uFlat), 0., 1.);
        float a = smoothstep(47., 49., x), b = smoothstep(95., 97., x), c = smoothstep(141., 143., x);
        if (uFlat < .5) { a = smoothstep(44., 52., x); b = smoothstep(92., 100., x); c = smoothstep(134., 150., x); }
        vec3 top = mix(mix(mix(uTop[0], uTop[1], a), uTop[2], b), uTop[3], c);
        vec3 mid = mix(mix(mix(uMid[0], uMid[1], a), uMid[2], b), uMid[3], c);
        vec3 low = mix(mix(mix(uLow[0], uLow[1], a), uLow[2], b), uLow[3], c);
        vec3 colour = y < .45 ? mix(low, mid, y / .45) : mix(mid, top, (y - .45) / .55);
        // Drafting paper under the drawing.
        vec2 cell = abs(fract(world * .5) - .5);
        float rule = step(.468, max(cell.x, cell.y)) * .35;
        vec2 big = abs(fract(world * .125) - .5);
        rule += step(.492, max(big.x, big.y)) * .5;
        colour = mix(colour, vec3(.42, .62, 1.), rule * b * (1. - c) * uPlan * uFlat);
        // Stars over the yard.
        vec2 grid = floor((v * uHalf + vec2(uX * .12, 0.)) * 2.4);
        float star = step(.965, hash(grid)) * step(.4, y) * (.45 + .55 * step(0., sin(uTime * 2. + hash(grid + 3.) * 40.)));
        vec2 spot = abs(fract((v * uHalf + vec2(uX * .12, 0.)) * 2.4) - .5);
        star *= step(max(spot.x, spot.y), .14);
        colour += star * c * vec3(1., .92, .8);
        // From far off there's only the canvas, in the dark.
        float strip = step(0., world.x) * step(world.x, 200.) * step(0., world.y) * step(world.y, 15.);
        colour = mix(colour, vec3(.004, .003, .015), uFar * (1. - strip));
        gl_FragColor = vec4(colour, 1.);
      }`
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // ---- Light ---------------------------------------------------------------------
  const lights = LIGHT.map(([s, g, k, d, dk]) => ({ s: new THREE.Color(s), g: new THREE.Color(g), k, d: new THREE.Color(d), dk }));
  const hemi = new THREE.HemisphereLight("#ffffff", "#8fb7c4", 2.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffffff", 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 80 });
  sun.shadow.bias = -.0006;
  sun.shadow.normalBias = .03;
  scene.add(sun, sun.target);

  // ---- Sparks --------------------------------------------------------------------
  const SPARKS = 320;
  const sparkMaterial = new THREE.MeshBasicMaterial({ fog: false });
  const sparkBox = new THREE.BoxGeometry(1, 1, 1);
  const sparkMesh = new THREE.InstancedMesh(sparkBox, sparkMaterial, SPARKS);
  sparkMesh.frustumCulled = false;
  const sparks = Array.from({ length: SPARKS }, () => ({ life: 0, age: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), size: .1, g: 0 }));
  const tint = new THREE.Color();
  sparks.forEach((_, i) => sparkMesh.setColorAt(i, tint.set("#ffffff")));
  scene.add(sparkMesh);
  let nextSpark = 0;
  const burst = (x, y, z, n, palette, { up = 6, spread = 5, life = .7, size = .16, gravity = -26 } = {}) => {
    for (let i = 0; i < n; i++) {
      const s = sparks[nextSpark];
      const a = Math.random() * Math.PI * 2;
      s.life = life * (.7 + Math.random() * .6);
      s.age = 0;
      s.size = size * (.7 + Math.random() * .7);
      s.g = gravity;
      s.p.set(x, y, z);
      s.v.set(Math.cos(a) * spread * Math.random(), up * (.5 + Math.random() * .7), Math.sin(a) * spread * Math.random());
      sparkMesh.setColorAt(nextSpark, tint.set(palette[Math.floor(Math.random() * palette.length)]));
      nextSpark = (nextSpark + 1) % SPARKS;
    }
    sparkMesh.instanceColor.needsUpdate = true;
  };

  // ---- Cast ----------------------------------------------------------------------
  let vy = 0;
  let hopY = 0;
  let airborne = false;
  const hop = (power = 14.4) => { if (hopY <= .01) { vy = power; hopY = .02; } };
  const level = createLevel1({ burst, emit: onSound });
  scene.add(level.group);
  const player = createPlayer();
  scene.add(player.root);
  const portrait = createPortrait(photo);
  scene.add(portrait.mesh);

  // ---- The name --------------------------------------------------------------------
  const nameMaterial = new THREE.MeshLambertMaterial({ fog: false });
  const nameShade = new THREE.MeshBasicMaterial({ color: "#1b1440", fog: false });
  const nameBits = ["SRI", "HARSHA"].flatMap((word, line) => {
    const { pixels, width } = letters(word);
    return pixels.map((p) => ({ x: p.x + .5 - width / 2, y: p.y + (line ? 0 : 8.4), row: p.y, col: p.x + line * 4 }));
  });
  nameBits.forEach((b) => { b.vx = (Math.random() - .5) * 13; b.vy = 7 + Math.random() * 12; b.wait = Math.random() * .22; b.spin = (Math.random() - .5) * 9; });
  const nameMesh = new THREE.InstancedMesh(sparkBox, nameMaterial, nameBits.length);
  const nameBack = new THREE.InstancedMesh(sparkBox, nameShade, nameBits.length);
  nameMesh.frustumCulled = nameBack.frustumCulled = false;
  const nameRows = ["#ff4f8f", "#ff6a5e", "#ff8a2a", "#ffa93d", "#ffc94d", "#ffe27a", "#fff6df"].map((c) => new THREE.Color(c));
  const white = new THREE.Color("#ffffff");
  nameBits.forEach((b, i) => nameMesh.setColorAt(i, nameRows[b.row]));
  scene.add(nameBack, nameMesh);
  const nameSpot = { x: 10, y: 5.4, size: .5 };
  let nameGone = 0;

  // ---- The lens ---------------------------------------------------------------------
  const lens = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uLevels: { value: 9 }, uScan: { value: 1 },
      uCurve: { value: 0 }, uFlash: { value: 0 }, uDither: { value: 1 }, uSplit: { value: 0 }, uVignette: { value: 1 }
    },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec2 uSize;
      uniform float uLevels, uDither, uScan, uCurve, uFlash, uSplit, uVignette;
      varying vec2 vUv;
      vec3 display(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      float bayer(vec2 p) {
        vec2 q = mod(floor(p), 4.);
        float x = q.x, y = q.y;
        float a = mod(x, 2.), b = mod(y, 2.), c = floor(x / 2.), d = floor(y / 2.);
        return (mod(a + b, 2.) * 8. + b * 4. + mod(c + d, 2.) * 2. + d) / 16.;
      }
      void main() {
        vec2 c = vUv * 2. - 1.;
        vec2 uv = vUv + c * dot(c.yx, c.yx) * .022 * uCurve;
        vec3 colour = uSplit > .001
          ? vec3(texture2D(uMap, uv + vec2(uSplit, 0.)).r, texture2D(uMap, uv).g, texture2D(uMap, uv - vec2(uSplit, 0.)).b)
          : texture2D(uMap, uv).rgb;
        colour = display(clamp(colour, 0., 1.));
        if (uLevels < 60.) colour = floor(colour * uLevels + .28 + mix(.23, bayer(uv * uSize) * .5, uDither)) / uLevels;
        float line = abs(fract(uv.y * uSize.y) - .5) * 2.;
        colour *= 1. - uScan * .13 * smoothstep(.35, 1., line);
        colour *= 1. - uVignette * .32 * pow(length(c) * .72, 3.);
        colour = mix(colour, vec3(1., .97, .9), uFlash);
        vec2 edge = step(vec2(0.), uv) * step(uv, vec2(1.));
        gl_FragColor = vec4(colour * edge.x * edge.y, 1.);
      }`
  });
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lens);
  quad.frustumCulled = false;
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const cabinet = createCabinet(lens);

  // One frame buffer for each generation.
  const LEVELS = [9, 18, 36, 99];
  let targets = [];
  let W = 1;
  let H = 1;
  let view = { h: 16, w: 28, lift: 0 };
  const sizes = [];
  // How far in front of him the camera looks.
  const lead = () => view.w * (view.w > 19 ? .1 : .16);

  const layout = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (w === W && h === H && targets.length) return;
    W = w;
    H = h;
    renderer.setPixelRatio(maxRatio);
    renderer.setSize(W, H, false);
    const pw = Math.round(W * maxRatio);
    const ph = Math.round(H * maxRatio);
    // Whole screen pixels to an art pixel, so nothing shimmers.
    const zoom = Math.max(1, Math.min(Math.floor(ph / 224), Math.floor(pw / 176)));
    targets.forEach((t) => t.dispose());
    targets = [zoom, Math.max(1, zoom / 2), Math.max(1, zoom / 3.2), 1].map((n, i) => {
      const cols = Math.round(pw / n);
      const rows = Math.round(ph / n);
      sizes[i] = [cols, rows];
      const target = new THREE.WebGLRenderTarget(cols, rows, {
        type: THREE.HalfFloatType, samples: i === 3 ? (coarse ? 2 : 4) : 0,
        magFilter: i === 3 ? THREE.LinearFilter : THREE.NearestFilter, minFilter: i === 3 ? THREE.LinearFilter : THREE.NearestFilter
      });
      return target;
    });
    view.h = ph / zoom / 16;
    view.w = pw / zoom / 16;
    view.lift = Math.max(0, view.h - 17) * .34;
    camera.aspect = W / H;
    cabinet.layout(W / H);
    nameSpot.size = view.w > 19 ? 8 / 16 : 5 / 16;
    nameSpot.x = Math.max(view.w / 2, ROUTE[0][1] + lead());
    nameSpot.y = view.w > 19 ? Math.min(5.5, view.h - 9.4) : 8.2;
  };

  // ---- State -------------------------------------------------------------------------
  let scroll = 0;
  let px = ROUTE[0][1];
  let vx = 0;
  let camX = 0;
  let camY = 3;
  let turn = 0;
  let reveal = 0;
  let bits = 0;
  let flash = 0;
  let shake = 0;
  let time = 0;
  let first = true;
  let shifted = false;
  let taken = false;
  let push = 0;
  let climb = 0;
  const pointer = { x: 0, y: 0 };
  const sway = { x: 0, y: 0 };
  let said = "";

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const axis = new THREE.Vector3(.3, .5, 1).normalize();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const target = new THREE.Vector3();
  const mixed = new THREE.Color();

  const moveName = (dt) => {
    const away = scroll > ENTER + .05;
    nameGone = clamp(nameGone + (away ? dt / 1.25 : -dt / .5), 0, 1);
    nameMesh.visible = nameBack.visible = nameGone < 1;
    if (!nameMesh.visible) return;
    const s = nameSpot.size;
    const shine = (Math.floor(time * 12) % 62) - 6;
    nameBits.forEach((b, i) => {
      const t = Math.max(0, nameGone * 1.25 - b.wait);
      const k = Math.max(.001, 1 - Math.max(0, nameGone - .75) * 4);
      const x = nameSpot.x + b.x * s + b.vx * t;
      const y = nameSpot.y + (b.y + .5) * s + b.vy * t - 30 * t * t;
      quaternion.setFromAxisAngle(axis, b.spin * t);
      nameMesh.setMatrixAt(i, matrix.compose(v1.set(x, y, 1), quaternion, v2.set(s * k, s * k, s * 2)));
      nameBack.setMatrixAt(i, matrix.compose(v1.set(x + 2 / 16, y - 2 / 16, -.6), quaternion, v2.set((s + 2 / 16) * k, (s + 2 / 16) * k, s)));
      nameMesh.setColorAt(i, Math.abs(b.col - b.row * .5 - shine) < 1.2 ? white : nameRows[b.row]);
    });
    nameMesh.instanceMatrix.needsUpdate = nameBack.instanceMatrix.needsUpdate = nameMesh.instanceColor.needsUpdate = true;
  };

  const movePlayer = (dt) => {
    let goal = placeAt(scroll);
    if (first) { px = goal; first = false; }
    // Mid-jump there's no stopping: see it through to whichever side is nearer.
    const arc = arcAt(px);
    if (arc && goal > arc.x0 && goal < arc.x1) goal = goal >= px - .3 ? arc.x1 + .05 : arc.x0 - .05;
    const gap = goal - px;
    let speed = clamp(Math.abs(gap) * 5, 0, Math.max(17, Math.abs(gap) * 2.6));
    if (arc) speed = Math.max(speed, 8.5);
    const wanted = Math.abs(gap) < .02 ? 0 : Math.sign(gap) * Math.min(speed, Math.abs(gap) / Math.max(dt, .001));
    vx = Math.abs(gap) < .02 ? 0 : wanted;
    px += vx * dt;

    if (hopY > 0) {
      vy -= 60 * dt;
      hopY = Math.max(0, hopY + vy * dt);
      if (hopY === 0) vy = 0;
    }
    const inAir = !!arcAt(px) || hopY > 0;
    if (airborne && !inAir) {
      player.land(.8);
      if (Math.abs(vx) < 40) {
        onSound("land");
        burst(px, heightAt(px) + .1, .4, 5, ["#ffffff", "#e4dcf4"], { up: 2.4, spread: 4, life: .35, size: .13, gravity: -6 });
      }
    } else if (!airborne && inAir && Math.abs(vx) < 40 && scroll > ENTER) onSound("jump");
    airborne = inAir;
    return heightAt(px) + hopY;
  };

  const say = () => {
    const stop = STOPS.findIndex((s, i) => px >= s.from && px <= s.to && (i !== 2 || turn > .55));
    const phase = scroll < ENTER ? "title" : reveal > .8 ? "end" : reveal > .02 ? "reveal" : "play";
    const next = { phase, stop: phase === "play" ? stop : -1, world: worldAt(px), bits, coins: score, piece: reveal > .55, moving: Math.abs(vx) > .5, brief: phase === "play" && px < 13 };
    const mark = JSON.stringify(next);
    if (mark !== said) { said = mark; onState(next); }
  };
  let score = 0;

  const frame = (dt) => {
    // (A frame can be stamped a hair before the loop began.)
    dt = clamp(dt, 0, .05);
    time += dt;
    layout();
    const py = movePlayer(dt);

    // The turn: stomp, and it plays out by itself.
    const now = px > 118.62 && !(hopY > 0 && px < 118.9);
    if (now !== shifted) {
      shifted = now;
      if (now && Math.abs(vx) < 40) {
        shake = 1;
        onSound("shift");
        burst(120, 3.2, 1, 26, ["#ffd84d", "#ff4f8f", "#37e0ee", "#ffffff"], { up: 11, spread: 11, life: .9 });
      }
    }
    turn = clamp(turn + (shifted ? dt : -dt * 1.8) / (reduced ? .01 : 2.7), 0, 1);
    const e = smooth(turn);
    const gen = e < .1 ? 0 : e < .36 ? 1 : e < .66 ? 2 : 3;
    if (gen !== bits) {
      if (gen > bits) { flash = reduced ? 0 : .55; onSound("bits", gen); }
      bits = gen;
    }

    // The reveal belongs to the scroll, once he's at the piece.
    const asked = px > PIECE_X - 1.2 ? clamp((scroll - REVEAL[0]) / (REVEAL[1] - REVEAL[0]), 0, 1) : 0;
    reveal += (asked - reveal) * (1 - Math.exp(-dt * 7));
    if (reveal < .0005) reveal = 0;
    const has = reveal > .015;
    if (has !== taken) {
      taken = has;
      if (has) { onSound("piece"); burst(PIECE_X + 1.6, 4.6, 0, 30, ["#6fd0ff", "#ffffff", "#2f7bff"], { up: 9, spread: 9, life: 1 }); }
    }

    const quiet = Math.abs(vx) > 45;
    score = level.update(dt, time, { px, py, camX, bits, shifted, taken, hop, quiet });
    moveName(dt);

    // In 8-bit he's side-on, always; in 3D he faces where he's going, and turns
    // to the viewer when he's standing around.
    const resting = Math.abs(vx) < .4 && !airborne;
    const facing = bits < 2 ? (vx < -.3 ? Math.PI : vx > .3 ? 0 : player.root.rotation.y > 1.6 ? Math.PI : 0) : resting ? -1.9 : vx < -.3 ? Math.PI : 0;
    player.root.position.set(px, py, 0);
    player.update(dt, { vx, air: airborne, face: facing, cheer: taken, smooth: bits < 2 ? 0 : 1, time });

    sparks.forEach((s, i) => {
      if (s.age >= s.life) { if (s.life > 0) { s.life = 0; sparkMesh.setMatrixAt(i, matrix.makeScale(0, 0, 0)); sparkMesh.instanceMatrix.needsUpdate = true; } return; }
      s.age += dt;
      s.v.y += s.g * dt;
      s.p.addScaledVector(s.v, dt);
      const k = s.size * Math.max(.001, 1 - Math.pow(s.age / s.life, 3));
      sparkMesh.setMatrixAt(i, matrix.makeScale(k, k, k).setPosition(s.p));
      sparkMesh.instanceMatrix.needsUpdate = true;
    });

    // ---- Camera --------------------------------------------------------------------
    const wantX = Math.max(view.w / 2, px + lead());
    camX = Math.abs(camX - wantX) > 60 || time < .1 ? wantX : THREE.MathUtils.damp(camX, wantX, 7, dt);
    camY = THREE.MathUtils.damp(camY, Math.max(2, heightAt(px) + hopY * .3), 5, dt);

    const pull = smooth(reveal / .52);
    const zoom = smooth((reveal - .6) / .4);
    const narrow = view.w < 19;
    const flatY = view.h / 2 - view.lift;
    // The flat lens stays on whole art pixels.
    const snap = e < .001 && pull === 0;
    const grid = (value) => (snap ? Math.round(value * 16) / 16 : value);
    const ship = STOPS[3];
    const gaze = clamp((px - 160) / 5, 0, 1) * clamp((ship.to + 4 - px) / 6, 0, 1);

    climb = THREE.MathUtils.damp(climb, Math.min(1.5, level.rise() * .2), 2.5, dt);
    let fov = lerp(3, 44, e);
    let yaw = lerp(0, -.95 + gaze * .4, e);
    let pitch = lerp(0, .3 - gaze * .1, e);
    let high = lerp(view.h, narrow ? 17 : 11.4 + gaze * 2.6, e);
    target.set(lerp(grid(camX), px + (narrow ? 1.2 : 2.6), e), lerp(flatY, camY + (narrow ? 3.2 : 2.3) + gaze * (.8 + climb), e), lerp(0, -1 - gaze, e));

    if (pull > 0) {
      const whole = Math.max(CANVAS.height * 1.05, Math.min(narrow ? 250 : 400, CANVAS.width * 1.05 / camera.aspect));
      const eyes = Math.max(44, EYES.width / camera.aspect);
      const wide = lerp(Math.log(whole), Math.log(eyes), zoom);
      high = Math.exp(lerp(Math.log(high), wide, pull));
      fov = lerp(fov, 26, pull);
      yaw *= 1 - pull;
      pitch *= 1 - pull;
      // Slide across later than it pulls away, so he shrinks into his place first.
      const across = smooth((pull - .15) / .85);
      target.x = lerp(target.x, lerp(narrow ? 118 : 100, EYES.x, zoom), across);
      target.y = lerp(target.y, lerp(CANVAS.midY, EYES.y - (narrow ? 14 : 4), zoom), across);
      target.z = lerp(target.z, 5, pull);
    }
    shake *= Math.exp(-dt * 6);
    if (!reduced && shake > .01) target.y += Math.sin(time * 90) * shake * .35;

    const distance = high / 2 / Math.tan(fov * Math.PI / 360);
    camera.fov = fov;
    camera.near = Math.max(.2, distance - 70);
    camera.far = distance + 190;
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * distance, target.y + Math.sin(pitch) * distance, target.z + Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    // ---- Air and light ----------------------------------------------------------------
    const flat = Math.max(1 - smooth(turn * 1.6), pull);
    skyUniforms.uX.value = target.x;
    skyUniforms.uY.value = lerp(target.y, flatY, 0);
    skyUniforms.uHalf.value.set(high * camera.aspect / 2, high / 2);
    skyUniforms.uFlat.value = flat;
    skyUniforms.uPlan.value = 1 - e;
    skyUniforms.uFar.value = smooth((pull - .35) / .5);
    skyUniforms.uTime.value = time;
    ["top", "mid", "low"].forEach((part) => skyUniforms["u" + part[0].toUpperCase() + part.slice(1)].value[2].copy(planSky[part]).lerp(builtSky[part], e));
    const lamp = lights[worldAt(px)];
    const slow = 1 - Math.exp(-dt * 3);
    hemi.color.lerp(lamp.s, slow);
    hemi.groundColor.lerp(lamp.g, slow);
    hemi.intensity = lerp(hemi.intensity, lamp.k, slow);
    sun.color.lerp(lamp.d, slow);
    sun.intensity = lerp(sun.intensity, lamp.dk, slow);
    sun.position.set(px - 9, 24, 17);
    sun.target.position.set(px + 6, 2, -2);
    sun.shadow.intensity = e * (1 - pull);
    mixed.copy(skyUniforms.uLow.value[2]).lerp(skyUniforms.uLow.value[3], smooth((px - 134) / 16));
    scene.fog.color.copy(mixed);
    const thin = (1 - e) * 4000 + pull * 4000;
    scene.fog.near = distance + 16 + thin;
    scene.fog.far = distance + 74 + thin;

    portrait.update(time, clamp((reveal - .1) / .45, 0, 1), clamp((reveal - .46) / .36, 0, 1));

    // ---- Draw ------------------------------------------------------------------------
    push = THREE.MathUtils.damp(push, clamp(scroll / ENTER, 0, 1), 14, dt);
    if (scroll >= ENTER && push > .997) push = 1;
    sway.x = THREE.MathUtils.damp(sway.x, reduced ? 0 : pointer.x, 3, dt);
    sway.y = THREE.MathUtils.damp(sway.y, reduced ? 0 : pointer.y, 3, dt);
    flash *= Math.exp(-dt * 8);
    renderer.shadowMap.needsUpdate = e > .02 && pull < .9;
    const buffer = targets[bits];
    lens.uniforms.uMap.value = buffer.texture;
    lens.uniforms.uSize.value.set(...sizes[bits]);
    lens.uniforms.uLevels.value = LEVELS[bits];
    // (On a phone the cabinet's screen is too small for scanlines: they'd ripple.)
    lens.uniforms.uScan.value = [1, .6, .25, 0][bits] * (narrow ? smooth(push) : 1);
    lens.uniforms.uDither.value = narrow ? smooth(push) : 1;
    lens.uniforms.uCurve.value = 1 - smooth(push);
    lens.uniforms.uFlash.value = flash;
    lens.uniforms.uSplit.value = reduced ? 0 : flash * .012 + shake * .004;
    lens.uniforms.uVignette.value = lerp(1, .5, e);
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    if (push < 1) {
      cabinet.update(time, push, sway);
      renderer.render(cabinet.scene, cabinet.camera);
    } else renderer.render(quadScene, quadCamera);
    say();
  };

  layout();
  // Have every shader ready before it's needed, not on the frame the world turns.
  // (For the buffers it draws into, which want different ones than the screen.)
  renderer.setRenderTarget(targets[3]);
  renderer.compile(scene, camera);
  renderer.setRenderTarget(null);

  return {
    frame,
    layout,
    setScroll: (s) => { scroll = s; },
    setPointer: (x, y) => { pointer.x = x; pointer.y = y; },
    jump: () => { if (scroll > ENTER && reveal < .02 && !arcAt(px) && hopY <= .01) hop(17.2); },
    coins: level.coins,
    debug: () => ({ px, hop: hopY, camX, turn, reveal, bits, push, scroll, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      level.dispose();
      player.dispose();
      portrait.dispose();
      cabinet.dispose();
      targets.forEach((t) => t.dispose());
      [sky.geometry, sky.material, sparkBox, sparkMaterial, sparkMesh, nameMaterial, nameShade, nameMesh, nameBack, lens, quad.geometry].forEach((d) => d.dispose());
      sun.shadow.dispose?.();
      renderer.dispose();
    }
  };
}
