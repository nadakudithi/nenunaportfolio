import * as THREE from "three";
import { NOISE, T, clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { block, landingPad, metal } from "./props";
import { BOX, decal, detail, hazard, plain, relief, shaft, stencil, throws } from "./surface";

/*
  Home port. A hangar block with its mouth open to space (it faces -z), a
  spindle behind it carrying two turning rings people live in, solar wings,
  dishes, freighters on the docking arms, and traffic. The hangar's the real
  thing inside: deck, gantries, control room, crates, crew droids.
*/
export const DECK = -2.5, MOUTH_Z = -16;
const W = 11, TOP = 6, BACK = 13;

// Plating: seams, rivets, vents, and a second picture of which windows are lit.
const plating = (seed, lit) => {
  const S = 1024, mk = () => { const c = document.createElement("canvas"); c.width = c.height = S; return [c, c.getContext("2d")]; }, [c, g] = mk(), [e, h] = mk(), [z, u] = mk(), [o, q] = mk(), r = (n) => rand(n + seed * 97);
  u.fillStyle = "#303030"; u.fillRect(0, 0, S, S); q.fillStyle = "#fff"; q.fillRect(0, 0, S, S);
  g.fillStyle = "#7c86a0"; g.fillRect(0, 0, S, S); h.fillStyle = "#000"; h.fillRect(0, 0, S, S); let n = 0;
  const cut = (x, y, w, t, d) => { n++; if (d > 0 && (w > 260 || r(n) > .3)) { const k = .3 + r(n + .5) * .4; if (w > t) { cut(x, y, w * k, t, d - 1); cut(x + w * k, y, w * (1 - k), t, d - 1); } else { cut(x, y, w, t * k, d - 1); cut(x, y + t * k, w, t * (1 - k), d - 1); } return; }
    const v = 92 + r(n * 3) * 70; g.fillStyle = r(n * 7) > .95 ? "#b8602e" : "rgb(" + [v, v * 1.05, v * 1.22].map(Math.round) + ")"; g.fillRect(x + 1.5, y + 1.5, w - 3, t - 3); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 1.5, y + 1.5, w - 3, 2); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x, y + t - 3, w, 3);
    // How high each plate stands, its rivets, and how polished it is.
    const up = 96 + r(n * 19) * 110, dull = 105 + r(n * 23) * 140; u.fillStyle = "rgb(" + [up * .8, up * .8, up * .8].map(Math.round) + ")"; u.fillRect(x + 2, y + 2, w - 4, t - 4); u.fillStyle = "rgb(" + [up, up, up].map(Math.round) + ")"; u.fillRect(x + 4, y + 4, w - 8, t - 8); q.fillStyle = "rgb(0," + Math.round(dull) + ",0)"; q.fillRect(x + 2, y + 2, w - 4, t - 4);
    if (w > 44 && t > 40) for (let a = 0; a * 26 < w - 24; a++) [0, 1].forEach((b) => { u.fillStyle = "#f4f4f4"; u.beginPath(); u.arc(x + 12 + a * 26, b ? y + t - 11 : y + 11, 2.3, 0, 7); u.fill(); });
    if (r(n * 11) > .72 && w > 50 && t > 30) for (let i = 0; i < 5; i++) { g.fillStyle = "#1c2233"; g.fillRect(x + 10, y + 8 + i * 7, Math.min(60, w - 20), 3); u.fillStyle = "#101010"; u.fillRect(x + 10, y + 8 + i * 7, Math.min(60, w - 20), 3); }
    if (lit && r(n * 13) > .4 && w > 60 && t > 26) { const cols = Math.floor((w - 20) / 15), rows = Math.min(3, Math.floor((t - 12) / 16)); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const on = r(n * 17 + i * 3 + j * 41); g.fillStyle = "#141a28"; g.fillRect(x + 10 + i * 15, y + 8 + j * 16, 10, 8); u.fillStyle = "#282828"; u.fillRect(x + 10 + i * 15, y + 8 + j * 16, 10, 8); if (on > .42) { h.fillStyle = on > .9 ? "#9fe4ff" : on > .6 ? "#ffd9a0" : "#a87038"; h.fillRect(x + 10 + i * 15, y + 8 + j * 16, 10, 8); } } } };
  cut(0, 0, S, S, 8); for (let i = 0; i < 500; i++) { g.fillStyle = "rgba(0,0,0," + r(i) * .12 + ")"; g.fillRect(r(i + .1) * S, r(i + .2) * S, 1 + r(i + .3) * 4, 10 + r(i + .4) * 90); }
  return [...[c, e].map((k) => { const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }), relief(z, 2.6), plain(o)];
};
const deckArt = () => {
  const mk = (f) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1360; const g = c.getContext("2d"); g.fillStyle = f; g.fillRect(0, 0, 1024, 1360); return [c, g]; }, [c, g] = mk("#000"), [hc, h] = mk("#404040"), [rc, q] = mk("#b0b0b0");
  // Tiles that don't quite sit level, a tread on some, a bolt in each corner; polished where people walk, dull where they don't.
  for (let j = 0; j < 17; j++) for (let i = 0; i < 12; i++) { const n = i * 13 + j * 57, x = i * 86 + 2, y = j * 80 + 2, v = Math.round(130 + rand(n) * 14), s = Math.round(70 + rand(n + 3) * 95); h.fillStyle = "rgb(" + [v, v, v] + ")"; h.fillRect(x + 1, y + 1, 80, 74); q.fillStyle = "rgb(0," + s + ",0)"; q.fillRect(x, y, 82, 76); if (rand(n + 5) > .74) { h.fillStyle = "#c4c4c4"; for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) { h.save(); h.translate(x + 9 + a * 8, y + 8 + b * 8.4); h.rotate((a + b) % 2 ? .78 : -.78); h.fillRect(-3.4, -1, 6.8, 2); h.restore(); } } h.fillStyle = "#5a5a5a"; [[6, 6], [76, 6], [6, 70], [76, 70]].forEach(([a, b]) => { h.beginPath(); h.arc(x + a, y + b, 2.4, 0, 7); h.fill(); }); }
  for (let i = 0; i < 120; i++) { q.fillStyle = "rgba(0," + (rand(i) > .45 ? 30 : 240) + ",0," + (.06 + rand(i + 1) * .16) + ")"; q.beginPath(); q.ellipse(rand(i + 2) * 1024, rand(i + 3) * 1360, 14 + rand(i + 4) * 90, 8 + rand(i + 5) * 60, rand(i + 6) * 3, 0, 7); q.fill(); } g.fillStyle = "#2a3042"; g.fillRect(0, 0, 1024, 1360);
  for (let j = 0; j < 17; j++) for (let i = 0; i < 12; i++) { const v = 38 + rand(i * 7 + j * 31) * 18; g.fillStyle = "rgb(" + [v, v * 1.1, v * 1.4].map(Math.round) + ")"; g.fillRect(i * 86 + 2, j * 80 + 2, 82, 76); }
  g.strokeStyle = "#ffb26b"; g.lineWidth = 9; [300, 724].forEach((x) => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1360); g.stroke(); }); g.strokeStyle = "#dfe7f5"; g.lineWidth = 7; g.setLineDash([46, 34]); g.beginPath(); g.moveTo(512, 0); g.lineTo(512, 760); g.stroke(); g.setLineDash([]);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? "#e8b13a" : "#10131c"; g.beginPath(); g.moveTo(i * 42 - 20, 44); g.lineTo(i * 42 + 22, 44); g.lineTo(i * 42 + 50, 0); g.lineTo(i * 42 + 8, 0); g.fill(); }
  g.fillStyle = "rgba(223,231,245,.75)"; g.font = "800 120px Unbounded, Arial Black, sans-serif"; g.textAlign = "center"; g.fillText("01", 160, 700); g.fillText("01", 864, 700);
  for (let i = 0; i < 260; i++) { g.fillStyle = "rgba(0,0,0," + rand(i) * .22 + ")"; g.fillRect(rand(i + .2) * 1024, rand(i + .4) * 1360, 2 + rand(i + .6) * 7, 20 + rand(i + .8) * 130); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { map: t, normalMap: relief(hc, 1.3), roughnessMap: plain(rc) };
};
const bigSign = (text, w, h, color) => { const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext("2d"); g.fillStyle = color; g.font = "800 " + Math.round(c.height * .62) + "px Unbounded, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 512, c.height * .54, 1000); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); };

export function buildStation() {
  const g = new THREE.Group(), steel = metal("#4a536e", .75, .42), dark = metal("#1d2232", .7, .5), rust = metal("#b8602e", .4, .55), white = metal("#cfd6e6", .35, .45);
  const skins = [plating(1, true), plating(2, false)];
  // Plated boxes: the picture keeps its size however big the box is.
  const skin = (k, lit = 1.5) => detail(new THREE.MeshStandardMaterial({ map: skins[k][0], normalMap: skins[k][2], roughnessMap: skins[k][3], metalness: .6, roughness: .85, emissiveMap: skins[k][1], emissive: "#ffffff", emissiveIntensity: k ? 0 : lit, envMapIntensity: .9 }), { wear: 0, grime: .7, scale: .16 }), hullA = skin(0), hullB = skin(1);
  const plated = (mat, [x, y, z], [w, h, d], s = 15) => { const q = new THREE.BoxGeometry(w, h, d), uv = q.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < uv.count; i++) { const f = dims[i >> 2]; uv.setXY(i, uv.getX(i) * f[0] / s + x * .13, uv.getY(i) * f[1] / s + y * .17); } const m = new THREE.Mesh(q, mat); m.position.set(x, y, z); g.add(m); return m; };

  // ---- Outside ----
  const FRONT = [g.children.length, 0, 0];
  const mid = (BACK + 4 + MOUTH_Z) / 2, deep = BACK + 4 - MOUTH_Z;
  plated(hullA, [0, TOP + 5.6, mid], [28, 11, deep]); plated(hullB, [0, DECK - 4.4, mid], [28, 8.6, deep]);
  [-1, 1].forEach((k) => { plated(hullA, [k * (W + 5.6), 3.2, mid], [11, 11.6, deep]); [TOP + 4.5, DECK - 4.5].forEach((y) => { plated(steel, [k * 15.5, y, mid], [9, 9, deep - .6]).rotation.z = Math.PI / 4; }); plated(hullB, [k * 24, 3, mid + 5], [8, 8, deep - 12]); for (let i = 0; i < 4; i++) g.add(block(dark, [k * 22.2, 3, MOUTH_Z + 6 + i * 3], [.6, 9, 1])); });
  plated(hullA, [0, 3, 25], [34, 22, 16]); plated(hullB, [0, TOP + 13, mid + 5], [20, 4.5, 18]); plated(hullA, [0, TOP + 17, mid + 7], [9, 5, 9], 9);
  // The mouth: a heavy frame, hazard lamps, chevrons pointing home, and the field that holds the air in.
  [[0, TOP + .5, W * 2 + 3, 1.4], [0, DECK - .5, W * 2 + 3, 1]].forEach(([x, y, w, h]) => g.add(block(steel, [x, y, MOUTH_Z - .3], [w, h, 1.4]))); [-1, 1].forEach((k) => g.add(block(steel, [k * (W + .7), (TOP + DECK) / 2, MOUTH_Z - .3], [1.4, TOP - DECK + 2, 1.4])));
  const frame = glow("#7fd4ff", 2.6); [[0, TOP - .16, W * 2, .08], [0, DECK + .06, W * 2, .08]].forEach(([x, y, w, h]) => g.add(block(frame, [x, y, MOUTH_Z - .8], [w, h, .2]))); [-1, 1].forEach((k) => g.add(block(frame, [k * (W - .05), (TOP + DECK) / 2, MOUTH_Z - .8], [.08, TOP - DECK, .2])));
  const field = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, TOP - DECK), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: T, uHit: { value: 0 } }, vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: NOISE + `varying vec2 v; uniform float uT, uHit; void main() { vec2 e = vec2(${W}., ${((TOP - DECK) / 2).toFixed(2)}) - abs(v); float rim = exp(-min(e.x, e.y) * 1.5); float n = ridge(vec3(v * .35, uT * .16)); float r = length(v + vec2(0., .6)); float ring = uHit > 0. && uHit < 1. ? exp(-abs(r - uHit * 13.) * 1.6) * (1. - uHit) * 2.6 : 0.; vec3 c = vec3(.25, .62, 1.) * (rim * .5 + pow(n, 5.) * .3 + ring); gl_FragColor = vec4(c, 1.); }` }));
  field.position.set(0, (TOP + DECK) / 2, MOUTH_Z - .2); g.add(field);
  const name = bigSign("SH PORT 01", 22, 3.2, "#eaf1ff"); name.position.set(0, TOP + 5, MOUTH_Z - .12); name.rotation.y = Math.PI; g.add(name);
  // Greebles, so no wall is ever just a wall.
  g.add(swarm(BOX, steel, 420, (i, o) => { const f = i % 4, a = rand(i), b = rand(i + 7), s = .3 + rand(i + 3) ** 3 * 2.4; if (f === 0) o.position.set(lerp(-13, 13, a), TOP + 11.2, lerp(MOUTH_Z + 1, BACK + 3, b)); else if (f === 1) o.position.set((a > .5 ? 1 : -1) * 22.1, lerp(-2, 8, b), lerp(MOUTH_Z + 1, BACK + 3, (a * 7) % 1)); else if (f === 2) o.position.set(lerp(-13, 13, a), DECK - 8.8, lerp(MOUTH_Z + 1, BACK + 3, b)); else { const x = lerp(-13, 13, a), up = b > .42; o.position.set(x, up ? lerp(TOP + 8, TOP + 10.6, b) : lerp(DECK - 8, DECK - 1.6, b * 2.3), MOUTH_Z - .05); } o.scale.set(s, .3 + rand(i + 9) * .9, .3 + rand(i + 5) * 1.4); }));
  FRONT[1] = g.children.length;
  // Behind it: the spindle, and two rings turning opposite ways.
  g.add(mesh(new THREE.CylinderGeometry(6, 8, 74, 32, 1), hullB, [0, 3, 66], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(9.5, 9.5, 8, 48), steel, [0, 3, 48], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(9, 9, 7, 48), steel, [0, 3, 80], [Math.PI / 2, 0, 0]));
  const spine = g.children.slice(-3), ring = (r, tube, z, spokes) => {
    const h = new THREE.Group(), q = skin(0, 2.2); ["map", "emissiveMap", "normalMap", "roughnessMap"].forEach((k) => { q[k] = q[k].clone(); }); [q.map, q.emissiveMap, q.normalMap, q.roughnessMap].forEach((t) => { t.repeat.set(Math.round(r / 2.4), 2); t.needsUpdate = true; }); h.position.set(0, 3, z);
    h.add(mesh(new THREE.TorusGeometry(r, tube, 20, 160), q)); [-1, 1].forEach((k) => h.add(mesh(new THREE.TorusGeometry(r, tube * .16, 8, 160), steel, [0, 0, k * tube * .98]), mesh(new THREE.TorusGeometry(r - tube * .55, .13, 6, 160), glow("#ffcf96", 2), [0, 0, k * tube * .88])));
    for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2, s = mesh(new THREE.CylinderGeometry(tube * .26, tube * .34, r - tube, 14), hullB, [Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0], [0, 0, a - Math.PI / 2]); h.add(s, mesh(new THREE.BoxGeometry(tube * 2.5, tube * 1.3, tube * 2.6), steel, [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a - Math.PI / 2])); }
    h.add(swarm(BOX, white, 150, (i, o) => { const a = rand(i) * 6.283, p = (rand(i + 4) - .5) * 2.4, d = r + Math.cos(p) * tube; o.position.set(Math.cos(a) * d, Math.sin(a) * d, Math.sin(p) * tube); o.rotation.z = a; o.scale.set(.3 + rand(i + 2) * .8, .5 + rand(i + 5) * 2.4, .4 + rand(i + 6) * 1.6); })); g.add(h); return h;
  };
  const big = ring(50, 4.4, 48, 6), small = ring(33, 3, 80, 4);
  // Solar wings, dishes, and freighters tied up on the arms.
  const TIED = g.children.length;
  const cells = new THREE.MeshStandardMaterial({ color: "#16306e", metalness: .9, roughness: .22, envMapIntensity: 2 }); [-1, 1].forEach((k) => { g.add(block(steel, [k * 46, 3, 104], [76, .7, .7])); for (let i = 0; i < 6; i++) [-1, 1].forEach((j) => g.add(block(cells, [k * (18 + i * 11), 3 + j * 9, 104], [10, 16, .16], [k * .3, 0, 0]), block(white, [k * (18 + i * 11), 3 + j * 9, 104.05], [.16, 16, .3], [k * .3, 0, 0]))); });
  const dish = new THREE.Group(); dish.position.set(7, TOP + 19, mid + 7); dish.add(mesh(new THREE.SphereGeometry(4.2, 36, 12, 0, 6.2832, Math.PI - .8, .8), metal("#d8deea", .3, .45, { side: THREE.DoubleSide }), [0, 4.2, 0]), mesh(new THREE.ConeGeometry(.2, 2.6, 10), steel, [0, 1.6, 0])); dish.rotation.z = -.7; g.add(dish); [[-6, 9], [-3, 6], [2, 11]].forEach(([x, h]) => g.add(mesh(new THREE.CylinderGeometry(.05, .16, h, 8), steel, [x, TOP + 15 + h / 2, mid + 9])));
  [[-1, 2, 10, "#c65a2c"], [1, -3, 4, "#3a6fb8"]].forEach(([k, y, z, tint]) => { g.add(block(steel, [k * 34, y, z], [14, 1.4, 1.8])); const f = new THREE.Group(), paint = metal(tint, .3, .55); f.position.set(k * 46, y, z); f.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 24, 24), hullB, [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.BoxGeometry(5, 4.4, 5), white, [0, .6, -13]), mesh(new THREE.BoxGeometry(4.2, .9, .2), glow("#aee4ff", 2), [0, 1.4, -15.55])); for (let i = 0; i < 4; i++) f.add(mesh(new THREE.BoxGeometry(6.4, 5.4, 4.6), i % 2 ? paint : steel, [0, 0, -7.4 + i * 5.2])); [-1, 1].forEach((j) => f.add(mesh(new THREE.CylinderGeometry(1, 1.5, 3, 20), dark, [j * 1.7, 0, 13.5], [Math.PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(1.2, 24), glow("#ffb26b", 2.2), [j * 1.7, 0, 15.05]))); g.add(f); });
  // Navigation lights, and the lamps floating in two lines off the bow.
  const LAMPS = 44, lamps = swarm(new THREE.SphereGeometry(.17, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff" }), LAMPS, (i, o) => { const j = i >> 1; o.position.set((i % 2 ? 1 : -1) * (7.5 + j * .1), DECK - .4, MOUTH_Z - 5 - j * 4.4); }), blue = col("#7fd4ff"), c = new THREE.Color(); for (let i = 0; i < LAMPS; i++) lamps.setColorAt(i, blue); g.add(lamps);
  const beacons = [[-14, 17, MOUTH_Z, "#ff4a3a"], [14, 17, MOUTH_Z, "#5aff9a"], [-14, -11, MOUTH_Z, "#ff4a3a"], [14, -11, MOUTH_Z, "#5aff9a"], [-6, TOP + 24, mid + 9, "#ff4a3a"], [2, TOP + 26, mid + 9, "#ffffff"], [0, 57.6, 48, "#ffffff"], [0, -51.6, 48, "#ffffff"]].map(([x, y, z, h], i) => { const f = flare(h, 5, 0, .4); f.position.set(x, y, z); g.add(f); return [f, i]; });
  // Traffic, keeping to its lanes.
  const lanes = [[[-150, 26, -60], [160, 40, 10]], [[120, -20, -90], [-140, -8, 30]], [[-60, 60, 130], [50, 18, -160]], [[90, 34, 120], [-90, 48, -120]]].map((l) => l.map((v) => new THREE.Vector3(...v))), CARS = 18, cars = swarm(new THREE.ConeGeometry(.42, 2.1, 5).rotateX(Math.PI / 2), white, CARS), tails = Array.from({ length: CARS }, () => { const f = flare("#8fdcff", 2.6, 1.1); g.add(f); return f; }); g.add(cars);

  // ---- Inside the hangar ----
  FRONT[2] = g.children.length;
  const L = BACK - MOUTH_Z, cz = (BACK + MOUTH_Z) / 2, floor = detail(new THREE.MeshStandardMaterial({ ...deckArt(), metalness: .5, roughness: .74, envMapIntensity: .7 }), { grime: .5, scale: .12, mirror: 1 });
  g.add(mesh(new THREE.PlaneGeometry(W * 2, L), floor, [0, DECK, cz], [-Math.PI / 2, 0, 0])); const wallMat = skin(1); [-1, 1].forEach((k) => { const q = new THREE.PlaneGeometry(L, TOP - DECK), uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 2.6, uv.getY(i) * .8); g.add(mesh(q, wallMat, [k * W, (TOP + DECK) / 2, cz], [0, -k * Math.PI / 2, 0])); });
  g.add(mesh(new THREE.PlaneGeometry(W * 2, TOP - DECK), wallMat, [0, (TOP + DECK) / 2, BACK], [0, Math.PI, 0]), mesh(new THREE.PlaneGeometry(W * 2, L), dark, [0, TOP, cz], [Math.PI / 2, 0, 0]));
  // Ribs, trusses, strips of light, pipes, cable trays.
  const strip = glow("#ffe2bd", 2.3), cool = glow("#9fdcff", 2);
  for (let i = 0; i < 6; i++) { const z = MOUTH_Z + 2.4 + i * 5; [-1, 1].forEach((k) => { g.add(block(steel, [k * (W - .25), 1.7, z], [.5, 8.6, .7]), block(steel, [k * (W - 1.3), TOP - 1.2, z], [2.9, .4, .5], [0, 0, k * -.7]), block(cool, [k * (W - .54), 1.4, z], [.05, 5.4, .1])); }); g.add(block(steel, [0, TOP - .4, z], [W * 2, .45, .5]), block(strip, [0, TOP - .7, z + 2.4], [11, .07, .5]), block(dark, [0, TOP - .55, z + 2.4], [11.4, .24, .8])); }
  [-1, 1].forEach((k) => [0, 1, 2].forEach((i) => g.add(mesh(new THREE.CylinderGeometry(.09 + i * .03, .09 + i * .03, L, 10), i === 1 ? rust : steel, [k * (W - .28), 4.2 - i * .42, cz], [Math.PI / 2, 0, 0])))); [-1, 1].forEach((k) => g.add(block(strip, [k * (W - .1), DECK + .1, cz], [.05, .06, L])));
  // The control room, up on the back wall, with people at the glass.
  g.add(block(steel, [0, 3.7, BACK - .7], [11, 3, 1.6]), block(glow("#ffd9a6", 1.25), [0, 3.9, BACK - 1.52], [9.6, 1.5, .04]), block(steel, [0, 2.1, BACK - 1.3], [11.4, .2, 2.8])); for (let i = 0; i < 7; i++) g.add(block(steel, [-4.8 + i * 1.6, 3.9, BACK - 1.56], [.09, 1.6, .06])); [-3.6, -2.7, .7, 3.4].forEach((x, i) => g.add(mesh(new THREE.CapsuleGeometry(.17, .5, 6, 12), dark, [x, 3.5, BACK - 1.55]), mesh(new THREE.SphereGeometry(.14, 14, 10), dark, [x, 4.02, BACK - 1.55])));
  const bay = bigSign("BAY 01", 7, 1.5, "#ffb26b"); bay.position.set(0, .7, BACK - .06); bay.rotation.y = Math.PI; g.add(bay);
  // Stores: crates, drums, a tool chest, a fuel bowser with its hose, and a parked runabout.
  g.add(throws(swarm(BOX, detail(new THREE.MeshStandardMaterial({ color: "#fff", metalness: .35, roughness: .55 }), { wear: .9, grime: .8, bevel: .035 }), 44, (i, o) => { const s = i % 2 ? 1 : -1, z = 11.5 - Math.floor(i / 6) * 2.7 - rand(i) * .5, lv = i % 6 > 3 ? 1 : 0; o.position.set(s * (8.7 + rand(i + 3) * 1.1), DECK + .45 + lv * .9, z); o.rotation.y = (rand(i + 5) - .5) * .3; o.scale.set(1.1, .86, 1 + rand(i + 1) * .5); }))); const crates = g.children[g.children.length - 1]; ["#b8602e", "#4a536e", "#2f6f8f", "#cfd6e6"].forEach((h, k) => { for (let i = k; i < 44; i += 4) crates.setColorAt(i, col(h)); });
  g.add(swarm(new THREE.CylinderGeometry(.3, .3, .8, 18), rust, 9, (i, o) => o.position.set(-6.8 - (i % 3) * .66, DECK + .4, 9.8 + Math.floor(i / 3) * .66)));
  const chest = new THREE.Group(); chest.position.set(2.9, DECK, 2.6); chest.rotation.y = -.5; chest.add(block(rust, [0, .42, 0], [.95, .62, .5]), block(steel, [0, .75, 0], [1, .04, .54])); for (let i = 0; i < 4; i++) chest.add(block(white, [0, .2 + i * .14, -.255], [.8, .012, .012])); [-1, 1].forEach((k) => [-1, 1].forEach((j) => chest.add(mesh(new THREE.CylinderGeometry(.06, .06, .05, 14), dark, [k * .38, .06, j * .18], [0, 0, Math.PI / 2])))); for (let i = 0; i < 6; i++) chest.add(mesh(new THREE.CylinderGeometry(.012, .012, .26, 6), white, [-.36 + i * .13, .8, (rand(i) - .5) * .3], [Math.PI / 2, 0, rand(i) * 2])); g.add(chest);
  const tank = new THREE.Group(); tank.position.set(4.7, DECK, 5.4); tank.add(mesh(new THREE.CapsuleGeometry(.6, 1.6, 10, 26), white, [0, .95, 0], [0, 0, Math.PI / 2]), block(dark, [0, .22, 0], [2.6, .2, 1]), block(glow("#ff8f5a", 2), [0, .95, -.605], [1.4, .06, .02])); g.add(tank); const hose = new THREE.CatmullRomCurve3([[3.6, .5, 5.2], [2.8, .04, 5], [1.9, .04, 4.5], [1.2, .16, 3.9], [.62, .62, 3.5]].map(([x, y, z]) => new THREE.Vector3(x, DECK + y, z))), line = new THREE.Mesh(new THREE.TubeGeometry(hose, 60, .05, 10), dark); g.add(line);
  const other = new THREE.Group(); other.position.set(-6.4, DECK + .75, 4.4); other.rotation.y = .5; other.add(mesh(new THREE.CapsuleGeometry(.75, 2, 10, 26), white, [0, .2, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(.62, 24, 16), metal("#0a0d15", .4, .08), [0, .38, -1.05]), block(rust, [0, .1, .8], [3.4, .1, .9]), block(rust, [0, .9, 1.3], [.1, 1, .7]), ...[-1, 1].map((k) => mesh(new THREE.CylinderGeometry(.22, .28, 1, 16), dark, [k * .8, .1, 1.2], [Math.PI / 2, 0, 0])), ...[[-.6, -.8], [.6, -.8], [0, 1]].map(([x, z]) => block(steel, [x, -.55, z], [.08, .5, .08]))); g.add(other);
  // The stand it's launched from.
  const pad = landingPad(2.9, "#7fd4ff", [-2.1, 0, -1.4]); pad.scale.y = .16; pad.position.set(0, DECK + .012, 2.2); g.add(pad);
  // Droids, fussing about.
  const droids = Array.from({ length: 4 }, (_, i) => { const o = new THREE.Group(), eye = glow(i % 2 ? "#7fe4ff" : "#ffb26b", 3); o.add(mesh(new THREE.SphereGeometry(.17, 22, 16), white), mesh(new THREE.TorusGeometry(.172, .02, 8, 30), dark, [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.SphereGeometry(.06, 14, 10), eye, [0, .03, -.145]), mesh(new THREE.CylinderGeometry(.006, .006, .16, 6), dark, [.06, .22, 0]), ...[-1, 1].map((k) => mesh(new THREE.CapsuleGeometry(.018, .12, 4, 8), dark, [k * .14, -.17, -.04], [.4, 0, 0]))); const f = flare("#7fd4ff", .5, .8); f.position.y = -.2; o.add(f); g.add(o); return o; });
  // One lamp over the ship does the work and throws the shadows; the others are only there to round things off.
  const key = new THREE.SpotLight("#ffe3c4", 560, 26, .8, .7, 1.7); key.position.set(4.6, 5.3, 6.4); key.target.position.set(0, DECK, .4); key.castShadow = true; key.shadow.bias = -.0003; key.shadow.normalBias = .016; key.shadow.radius = 3; key.shadow.camera.near = 1; key.shadow.camera.far = 18; g.add(key, key.target);
  const beam = shaft("#ffe3c4", .3, 4.2, 8.6, .15), rig = new THREE.Group(); rig.position.copy(key.position); rig.lookAt(key.target.position); rig.rotateX(-Math.PI / 2); rig.add(beam, block(dark, [0, .16, 0], [.9, .34, .7]), block(glow("#ffe9cf", 7), [0, -.03, 0], [.7, .05, .5])); g.add(rig);
  for (let i = 0; i < 6; i++) { const s = shaft(i % 2 ? "#bfe0ff" : "#ffe2bd", .5, 2.1, 7.6, .05); s.scale.x = 3.6; s.position.set(0, TOP - .75, MOUTH_Z + 4.8 + i * 5); g.add(s); }
  // The walls aren't flat: plates bolted over plates, boxes, ducts and a rail; and lettering on all of it.
  const slab = metal("#8a94ae", .55, .5, {}, { wear: .7, grime: .9, bevel: .035, scale: .2 }); g.add(throws(swarm(BOX, slab, 96, (i, o) => { const s = i % 2 ? 1 : -1, j = i >> 1, bay = j % 6, z = MOUTH_Z + 4.9 + bay * 5 + (rand(i) - .5) * 2.6, y = DECK + .7 + Math.floor(rand(i + 3) * 6) * 1.12, t = .06 + rand(i + 5) ** 2 * .42; o.position.set(s * (W - t / 2), y, z); o.scale.set(t, .5 + rand(i + 7) * .95, .6 + rand(i + 9) * 1.7); })), throws(swarm(BOX, steel, 60, (i, o) => { const s = i % 2 ? 1 : -1; o.position.set(s * (W - .3), DECK + .45 + rand(i) * 5.4, MOUTH_Z + 3.4 + rand(i + 2) * (L - 6)); const k = .12 + rand(i + 4) * .2; o.scale.set(.3 + k, k * (1 + rand(i + 6) * 3), k * (1 + rand(i + 8) * 3)); })));
  const stick = (m, p, r) => { m.position.set(...p); m.rotation.set(...r); g.add(m); };
  [-1, 1].forEach((k) => { stick(decal(4.4, 1, stencil(k > 0 ? "FUEL" : "HANGAR 01", "#e9edf7"), { px: 512, power: 1.2 }), [k * (W - .56), DECK + 5.6, -1.6], [0, -k * Math.PI / 2, 0]); stick(decal(L - 4, .34, hazard(), { px: 2048, worn: 2 }), [k * (W - .015), DECK + .46, cz], [0, -k * Math.PI / 2, 0]); });
  stick(decal(3.4, .42, stencil("JET BLAST  STAND CLEAR", "#ffb26b"), { px: 512, power: 1.3 }), [0, DECK + .012, 6.1], [-Math.PI / 2, 0, Math.PI]); stick(decal(2.2, .5, stencil("CREW ONLY", "#e9edf7"), { px: 512 }), [-6.2, DECK + 1.9, BACK - .02], [0, Math.PI, 0]);
  // Dust, going nowhere in particular.
  const motes = swarm(new THREE.IcosahedronGeometry(.011, 0), glow("#ffe9cf", .9), 170, (i, o) => o.position.set((rand(i) - .5) * 15, DECK + .3 + rand(i + 2) * 7, -9 + rand(i + 4) * 19)); g.add(motes);
  const work = [["#ffd9ae", 34, [-4, 4.4, 7]], ["#a9d8ff", 40, [-5, 3.8, -7]], ["#ffb27a", 20, [6, 1.6, -4]]].map(([h, p, at]) => { const l = new THREE.PointLight(h, p, 24, 1.7); l.position.set(...at); g.add(l); return l; });

  // go: how far through the launch we are; hit: the field being crossed.
  g.update = (time, { fuel = 0, hit = 0, go = 0 }) => {
    motes.position.set(Math.sin(time * .07) * .8, Math.sin(time * .05) * .5, Math.cos(time * .06) * .8);
    big.rotation.z = time * .045; small.rotation.z = -time * .07; dish.rotation.y = Math.sin(time * .1) * .8; field.material.uniforms.uHit.value = hit; pad.update(time, 1 - go, 0); line.visible = fuel < .5;
    for (let i = 0; i < LAMPS; i++) lamps.setColorAt(i, c.copy(blue).multiplyScalar(.5 + 3.4 * Math.max(0, Math.sin(time * 2.6 - (i >> 1) * .42)) ** 8 * (.4 + go))); lamps.instanceColor.needsUpdate = true;
    beacons.forEach(([f, i]) => { f.material.uniforms.uP.value = Math.max(0, Math.sin(time * 1.9 + (i % 3) * 2)) ** 12 * 2.2; });
    cars.arrange((i, o) => { const [a, b] = lanes[i % 4], k = (time * (.012 + rand(i) * .008) + rand(i + 3)) % 1; o.position.lerpVectors(a, b, k); o.position.y += (rand(i + 6) - .5) * 8; o.position.x += (rand(i + 8) - .5) * 8; o.lookAt(b.x, o.position.y, b.z); o.scale.setScalar(.8 + rand(i + 2)); tails[i].position.copy(o.position); tails[i].position.addScaledVector(c1.copy(b).sub(a).normalize(), -1.6); });
    // Two at the ship, one with the tools, one on its rounds.
    [[1.6, .95, .7], [-1.5, 1.35, 3.6], [2.5, 1.3, 2.2], [-3.6, 1.5, -1]].forEach(([x, y, z], i) => { const o = droids[i], s = go * (i < 2 ? 1 : .5); o.position.set(x + (x < 0 ? -3 : 3) * s + Math.sin(time * .5 + i * 2) * .3, DECK + y + Math.sin(time * 1.3 + i) * .09, z + Math.cos(time * .4 + i) * .35); o.rotation.y = Math.atan2(o.position.x, o.position.z - 1.6) + Math.sin(time * .8 + i * 3) * .25; });
    work[2].intensity = 60;
  };
  /*
    Under attack (siege.js). k: how much of an alarm there is; dead: how much of
    the power's gone; apart: how far the rings have come off. at: where the big
    lamp in the hangar is pointed, for when what matters isn't the ship.
  */
  const calmKey = key.color.clone(), panic = col("#ff5a3c"), base = [strip, cool, frame].map((m) => m.color.clone()), aim0 = key.target.position.clone(), lit = [...new Set((() => { const l = []; g.traverse((o) => { if (o.material?.emissiveMap) l.push(o.material); }); return l; })())].map((m) => [m, m.emissiveIntensity]), tone = work.map((l) => l.color.clone());
  const den = glow("#ffd9a6", 1); g.traverse((o) => { if (o.material?.isMeshBasicMaterial && o.position.y === 3.9 && o.position.z === BACK - 1.52) { den.copy(o.material); o.material = den; } }); const den0 = den.color.clone();
  g.alarm = (k, time, { dead = 0, apart = 0, at = 0 } = {}) => {
    const beat = .5 + .5 * Math.sin(time * 3.6), bad = Math.max(0, Math.sin(time * 13.7) * Math.sin(time * 5.1 + 1) - .35), on = (1 - dead) * (1 - k * .5 * bad);
    [strip, cool, frame].forEach((m, i) => m.color.copy(base[i]).lerp(c.copy(panic).multiplyScalar(1.7), k * (i === 1 ? .55 + .45 * beat : .15)).multiplyScalar(on * (1 - k * (i === 1 ? .1 : i ? .3 : .78))));
    key.intensity = 560 * (1 - k * .6) * on; key.color.copy(calmKey).lerp(panic, k * .22); key.target.position.copy(aim0); key.target.position.z -= at; key.target.updateMatrixWorld();
    work.forEach((l, i) => { l.color.copy(tone[i]).lerp(panic, k * (.45 + .4 * beat)); }); work[0].intensity = 34 * on; work[1].intensity = 40 * on * (1 + k * .5 * beat); work[2].intensity = 60 * on * (1 + k * .6 * beat);
    lit.forEach(([m, v]) => { m.emissiveIntensity = v * (1 - dead) * (1 - k * .35 * bad); }); den.color.copy(den0).multiplyScalar((1 - k * .82) * on); beacons.forEach(([f]) => { f.material.uniforms.uP.value *= 1 - dead; });
    big.position.set(apart * 9, 3 - apart * 5, 48 - apart * 7); big.rotation.x = apart * .34; big.rotation.y = apart * -.22; small.position.set(-apart * 8, 3 + apart * 9, 80 + apart * 6); small.rotation.x = -apart * .5; small.rotation.y = apart * .3; field.visible = dead < .5;
  };
  const c1 = new THREE.Vector3();
  /*
    And coming to pieces. age: seconds since the hangar went (the spine and the
    rings follow it, as it gets to them). Under the light of it the whole thing's
    swapped for its parts: lumps of the block, lengths of both rings, and the
    bent frame that's left when everything else has gone.
  */
  const front = [...g.children.slice(FRONT[0], FRONT[1]), ...g.children.slice(FRONT[2])].filter((o) => !o.isLight && o !== key.target), slabs = new THREE.BoxGeometry(1, 1, 1), suv = slabs.attributes.uv; for (let i = 0; i < suv.count; i++) suv.setXY(i, suv.getX(i) * .32, suv.getY(i) * .26);
  const CHUNKS = 340, HULL = 250, char = hullB.clone(); char.color.set("#8b8d98"); const embers = glow("#ff6a1e", 1), lumps = swarm(slabs, char, CHUNKS), edges = swarm(BOX, embers, CHUNKS), ribs = swarm(BOX, metal("#1b1a20", .7, .6), 90), hot = glow("#ff5a18", 1), seams = swarm(BOX, hot, 90), wreck = new THREE.Group(), e0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), e1 = new THREE.Euler();
  wreck.add(lumps, edges, ribs, seams); g.add(wreck);
  const part = (i) => { const r = (k) => rand(i * 3.17 + k), late = i >= HULL; const at = late ? [(r(1) - .5) * 13, 3 + (r(2) - .5) * 13, lerp(30, 100, r(3))] : [(r(1) - .5) * 42, lerp(-10, 20, r(2)), lerp(MOUTH_Z, 30, r(3))], c = new THREE.Vector3(...at), way = c.clone().sub(new THREE.Vector3(0, 2, late ? 52 : 2)).normalize().add(new THREE.Vector3(r(4) - .5, r(5) - .5, r(6) - .62)).normalize(), big = .5 + r(7) ** 3 * 4.6; return { at: c, way, v: (7 + r(8) * 26) / (.7 + big * .16), t: late ? .45 + Math.abs(at[2] - 52) * .012 : r(9) * .1, size: [big * (.7 + r(10)), big * (.25 + r(11) * .7), big * (.7 + r(12) * 1.2)], spin: [(r(13) - .5) * 5 / big, (r(14) - .5) * 5 / big, (r(15) - .5) * 4 / big], turn: [r(16) * 6, r(17) * 6, r(18) * 6] }; }, parts = Array.from({ length: CHUNKS }, (_, i) => part(i));
  const lengths = [[big, 50, 4.4, 26, .5], [small, 33, 3, 20, .85]].map(([o, r, tube, n, t0]) => {
    const a = Math.PI * 2 / n, geo = new THREE.TorusGeometry(r, tube, 12, 7, a); geo.rotateZ(-a / 2); geo.translate(-r, 0, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / n); const mat = o.children[0].material.clone(); mat.side = THREE.DoubleSide; mat.emissiveIntensity = 0; const s = swarm(geo, mat, n), h = new THREE.Group(); s.frustumCulled = false; h.add(s); h.visible = false; g.add(h);
    return { o, h, s, r, n, a, t0, held: 0 };
  });
  // What's tied up, or sticks out: each is thrown when the wave gets to it, and put back if we go back.
  const loose = g.children.slice(TIED, FRONT[2]).filter((o) => !o.isLight && !o.isInstancedMesh && !o.isPoints && !o.isSprite).map((o, i) => { const way = o.position.clone().sub(new THREE.Vector3(0, 3, 6)), far = way.length(); return { o, p: o.position.clone(), r: o.rotation.clone(), t: far / 58, way: way.normalize().add(new THREE.Vector3(rand(i) - .5, rand(i + 3) - .5, -rand(i + 5) * .5).multiplyScalar(.6)), v: 6 + rand(i + 7) * 8, spin: [rand(i + 1) - .5, rand(i + 2) - .5, rand(i + 4) - .5] }; });
  let gone = false, flung = false; const shown = new Map(); wreck.visible = false;
  g.wreck = (age) => {
    const off = age >= .1;
    if (off !== gone) { gone = off; if (off) { [...front, ...spine].forEach((o) => shown.set(o, o.visible)); } else [...front, ...spine].forEach((o) => { o.visible = shown.get(o) ?? true; }); wreck.visible = off; }
    if (off) { front.forEach((o) => { o.visible = false; }); spine.forEach((o) => { o.visible = age < .5; }); }
    lengths.forEach((L) => {
      const a0 = age - L.t0; if (a0 < 0) { L.held = L.o.rotation.z; L.o.visible = true; L.h.visible = false; return; } L.o.visible = false; L.h.visible = true; L.h.position.copy(L.o.position); L.h.rotation.set(0, 0, L.held);
      L.s.arrange((i, o) => { const r = (k) => rand(i * 5.3 + k + L.n), w = i * L.a, a = Math.max(0, a0 - r(1) * .5), k = (1 - Math.exp(-a * .22)) / .22, d = L.r + (2 + r(2) * 7) * k; o.position.set(Math.cos(w) * d, Math.sin(w) * d, (r(3) - .56) * 11 * k); o.rotation.set((r(4) - .5) * .5 * k, (r(5) - .5) * .6 * k, w + (r(6) - .5) * .34 * k); });
    });
    if (off || flung) loose.forEach((L) => { const a = Math.max(0, age - L.t), k = (1 - Math.exp(-a * .25)) / .25; L.o.position.copy(L.p).addScaledVector(L.way, L.v * k); L.o.rotation.set(L.r.x + L.spin[0] * k * .9, L.r.y + L.spin[1] * k * .9, L.r.z + L.spin[2] * k * .9); }); flung = off;
    if (!off) return;
    const cool = Math.exp(-age * .42), place = (o, p, a) => { const k = (1 - Math.exp(-a * .3)) / .3; o.position.copy(p.at).addScaledVector(p.way, p.v * k); o.rotation.set(p.turn[0] + p.spin[0] * k, p.turn[1] + p.spin[1] * k, p.turn[2] + p.spin[2] * k); };
    embers.color.set("#ff6a1e").multiplyScalar(4.5 * cool); hot.color.set("#ff5418").multiplyScalar(.35 + 4 * cool);
    lumps.arrange((i, o) => { const p = parts[i], a = age - p.t; if (a < 0) { o.scale.setScalar(0); return; } place(o, p, a); o.scale.set(...p.size); });
    // A torn edge on each, still glowing.
    edges.arrange((i, o) => { const p = parts[i], a = age - p.t; if (a < 0) { o.scale.setScalar(0); return; } place(o, p, a); o.updateMatrix(); q0.setFromEuler(e1.set(o.rotation.x, o.rotation.y, o.rotation.z)); o.position.add(e0.set(p.size[0] * .48, p.size[1] * (i % 2 ? .47 : -.47), 0).applyQuaternion(q0)); const e = Math.min(.16, .05 + p.size[0] * .025); o.scale.set(e, e, p.size[2] * 1.01); });
    [[ribs, 1], [seams, 0]].forEach(([s, w]) => s.arrange((i, o) => { const r = (k) => rand(i * 7.7 + k), f = i % 3, sag = Math.min(1.6, age * .16); o.position.set((f === 0 ? r(1) - .5 : r(1) > .5 ? .5 : -.5) * 30 * (1 + sag * .1), lerp(-8, 14, f === 1 ? r(2) : Math.round(r(2) * 3) / 3) - sag * r(8), lerp(-14, 24, f === 2 ? r(3) : Math.round(r(3) * 4) / 4)); o.rotation.set((r(4) - .5) * (.3 + sag * .5), (r(5) - .5) * (.3 + sag * .5), (r(6) - .5) * (.3 + sag * .5)); const long = 8 + r(7) * 11; o.scale.set(f === 0 ? long : .5, f === 1 ? long : .5, f === 2 ? long : .5).multiplyScalar(1); if (!w) { o.scale.multiplyScalar(1.03); o.scale.x *= f === 0 ? .3 : .5; o.scale.y *= f === 1 ? .3 : .5; o.scale.z *= f === 2 ? .3 : 1; } }));
  };
  return g;
}
