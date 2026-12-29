import * as THREE from "three";
import { clamp, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { BOX } from "./surface";

/*
  The way in. The hull is open over the seat, with a real tub under it: seat,
  harness, dash, stick, throttle, consoles. Over that a bubble canopy (the
  chequered visor from the portrait, with smoked glass above) on two hydraulic
  struts, and a ladder that folds out of the port side.
  Everything's in the ship's own space: nose down -z, port is -x.
*/
export const OPEN = [-1.66, -.7];                                 // where the hull is open, nose to tail
export const FOOT = [-.82, -.6, -1.08], RAIL = [[-.37, .13, -1.08], [-.67, -.6, -1.08]];   // where you stand to climb, and the ladder's two ends
export const SEAT = [0, -.05, -.97];                              // his hips, sitting down
const MID = (OPEN[0] + OPEN[1]) / 2, HALF = (OPEN[1] - OPEN[0]) / 2;
const gap = (z) => { const x = (z - MID) / HALF; return Math.abs(x) >= 1 ? 0 : .74 * (1 - x * x) ** .42; };   // half the angle that's open

const point = (ring, a, k = 1) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / ring.e; return [ring.w * k * Math.sign(c) * Math.abs(c) ** e, ring.y + ring.h * k * Math.sign(s) * Math.abs(s) ** e]; };
const grid = (rows, cols, at, pick = () => true) => {
  const p = [], ix = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) p.push(...at(i / cols, j / rows));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (pick(i, j)) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1; ix.push(a, b, c, b, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};

// The fuselage as one skin with the cockpit left out of it. at(z) gives the section there.
export function hullSkin(at, z0, z1) {
  const zs = [], N = 60, M = 44; for (let i = 0; i <= N; i++) zs.push(lerp(z0, z1, i / N));
  for (let i = 0; i <= M; i++) zs.push(MID - HALF * Math.cos(i / M * Math.PI)); zs.sort((a, b) => a - b);
  const cols = 64, g = grid(zs.length - 1, cols, (u, v) => { const z = zs[Math.round(v * (zs.length - 1))], o = gap(z), [x, y] = point(at(z), Math.PI / 2 + o + u * (Math.PI * 2 - o * 2)); return [x, y, z]; });
  // Where the hull is closed the two edges meet: share their normals so there's no crease.
  const n = g.attributes.normal; zs.forEach((z, j) => { if (gap(z)) return; const a = j * (cols + 1), b = a + cols, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), w = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, w) || 1; [a, b].forEach((i) => n.setXYZ(i, x / l, y / l, w / l)); });
  return g;
}

const screens = () => {
  const c = document.createElement("canvas"); c.width = 768; c.height = 224; const g = c.getContext("2d"); g.fillStyle = "#03080f"; g.fillRect(0, 0, 768, 224);
  const box = (x, w) => { g.strokeStyle = "#1c5570"; g.lineWidth = 3; g.strokeRect(x + 6, 8, w - 12, 208); };
  box(0, 220); box(220, 328); box(548, 220); g.strokeStyle = "#58dcff"; g.lineWidth = 3; [26, 52, 78].forEach((r) => { g.beginPath(); g.arc(110, 112, r, 0, 7); g.stroke(); }); g.beginPath(); g.moveTo(110, 112); g.lineTo(168, 60); g.stroke(); g.fillStyle = "#ffb26b"; [[84, 90], [138, 134], [150, 92]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); });
  g.fillStyle = "#aef0ff"; g.font = "800 40px Unbounded, Arial Black, sans-serif"; g.fillText("SH-01", 248, 62); g.strokeStyle = "#ffb26b"; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 40; i++) g.lineTo(244 + i * 7, 150 - Math.sin(i * .5) * 16 - i * .8); g.stroke(); g.fillStyle = "#3aa7c8"; for (let i = 0; i < 14; i++) g.fillRect(246 + i * 20, 206 - rand(i) * 30, 12, rand(i) * 30);
  for (let i = 0; i < 7; i++) { g.fillStyle = "#123c50"; g.fillRect(570, 28 + i * 26, 176, 12); g.fillStyle = i % 3 ? "#58dcff" : "#7dffb8"; g.fillRect(570, 28 + i * 26, 50 + rand(i + 4) * 120, 12); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const reticle = () => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.strokeStyle = "#7df0ff"; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 54, 0, 7); g.stroke(); [[128, 20, 128, 64], [128, 192, 128, 236], [20, 128, 64, 128], [192, 128, 236, 128]].forEach(([a, b, x, y]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); }); [70, 100].forEach((d) => [-1, 1].forEach((k) => { g.beginPath(); g.moveTo(98, 128 + k * d); g.lineTo(158, 128 + k * d); g.stroke(); })); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function buildCockpit(at, { hull, plate, chrome, bronze }) {
  const inside = new THREE.Group(), put = (m, p, s, r) => { const o = mesh(BOX, m, p, r, s); inside.add(o); return o; };
  const lining = new THREE.MeshStandardMaterial({ color: "#20263a", metalness: .4, roughness: .7, side: THREE.DoubleSide }), pad = new THREE.MeshStandardMaterial({ color: "#6b3a22", roughness: .62, metalness: .05 }), rubber = new THREE.MeshStandardMaterial({ color: "#0c0e15", roughness: .85 }), strap = new THREE.MeshStandardMaterial({ color: "#d8dfec", roughness: .8 });
  const cyan = glow("#7fe4ff", 2.4), amber = glow("#ffb26b", 2.2);
  const edge = (z) => point(at(z), Math.PI / 2 - gap(z)), top = (z) => { const s = at(z), x = clamp((z - MID) / HALF, -1, 1); return s.y + s.h + .2 * (1 - x * x) ** .8; };

  // The tub, its two ends, and the sill you climb over.
  inside.add(mesh(grid(24, 40, (u, v) => { const z = lerp(OPEN[0] - .02, OPEN[1] + .02, v), o = Math.max(.02, gap(z)), [x, y] = point(at(z), Math.PI / 2 + o + u * (Math.PI * 2 - o * 2), .95); return [x, Math.max(-.155, y), z]; }), lining));
  [OPEN[0], OPEN[1]].forEach((z) => { const s = at(z); inside.add(mesh(new THREE.CircleGeometry(1, 40), lining, [0, s.y, z], [0, 0, 0], [s.w * .95, s.h * .95, 1])); });
  const sill = []; for (let i = 0; i <= 40; i++) { const z = MID - HALF * Math.cos(i / 40 * Math.PI) * .999, [x, y] = edge(z); sill.push(new THREE.Vector3(x, y, z)); } for (let i = 39; i > 0; i--) sill.push(sill[i].clone().setX(-sill[i].x));
  const lip = new THREE.CatmullRomCurve3(sill, true); inside.add(mesh(new THREE.TubeGeometry(lip, 180, .016, 8, true), rubber), mesh(new THREE.TubeGeometry(lip, 180, .006, 6, true), chrome, [0, .014, 0]));

  // Seat, harness, headrest.
  put(pad, [0, -.1, -.97], [.2, .05, .22]); put(pad, [0, .06, -.83], [.19, .3, .05], [.16, 0, 0]); [1, -1].forEach((k) => { put(pad, [k * .1, -.075, -.97], [.03, .06, .22]); put(pad, [k * .1, .05, -.845], [.03, .26, .07], [.16, 0, 0]); put(strap, [k * .045, .07, -.862], [.022, .25, .008], [.16, 0, k * .05]); put(chrome, [k * .11, -.03, -.8], [.012, .36, .02], [.16, 0, 0]); });
  for (let i = 0; i < 5; i++) put(rubber, [0, -.05 + i * .055, -.862 + i * .009], [.18, .004, .006], [.16, 0, 0]);
  inside.add(mesh(new THREE.CapsuleGeometry(.035, .09, 6, 14), pad, [0, .235, -.8], [0, 0, Math.PI / 2])); put(bronze, [0, -.02, -.875], [.05, .035, .012], [.16, 0, 0]);
  // Dash, with the glass above it.
  put(plate, [0, .055, -1.45], [.44, .13, .11], [-.35, 0, 0]); put(rubber, [0, .128, -1.45], [.46, .02, .15], [-.1, 0, 0]);
  inside.add(mesh(new THREE.PlaneGeometry(.36, .105), new THREE.MeshBasicMaterial({ map: screens(), color: new THREE.Color(1.7, 1.7, 1.7) }), [0, .06, -1.39], [-.35, 0, 0]));
  inside.add(mesh(new THREE.PlaneGeometry(.12, .12), new THREE.MeshBasicMaterial({ map: reticle(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [0, .195, -1.41], [-.2, 0, 0]));
  // Consoles either side: switches, dials, the throttle, and the stick between his knees.
  const tint = ["#7fe4ff", "#ffb26b", "#7dffb8", "#ff5a5a", "#e9f1ff"].map((h) => new THREE.Color(h).multiplyScalar(1.7));
  [1, -1].forEach((k) => { put(plate, [k * .215, -.02, -1.1], [.085, .07, .52], [0, 0, k * .2]); put(k > 0 ? cyan : amber, [k * .165, -.05, -1.1], [.004, .006, .5]); for (let i = 0; i < 3; i++) inside.add(mesh(new THREE.CylinderGeometry(.02, .022, .014, 18), chrome, [k * .215, .022, -.92 - i * .055], [0, 0, k * .2])); });
  const keys = swarm(new THREE.BoxGeometry(.012, .008, .012), new THREE.MeshBasicMaterial({ color: "#fff" }), 72, (i, o) => { const k = i % 2 ? 1 : -1, j = i >> 1; o.position.set(k * (.19 + (j % 3) * .022), .019 + (j % 3) * .0045, -1.1 - Math.floor(j / 3) * .019); o.rotation.z = k * .2; });
  for (let i = 0; i < 72; i++) keys.setColorAt(i, tint[Math.floor(rand(i + 3) * 5)]); inside.add(keys);
  const lever = new THREE.Group(); lever.position.set(-.2, .01, -1.02); lever.add(mesh(new THREE.CylinderGeometry(.006, .006, .08, 8), chrome, [0, .04, 0]), mesh(new THREE.CapsuleGeometry(.013, .035, 6, 12), rubber, [0, .085, 0], [0, 0, Math.PI / 2])); inside.add(lever);
  const stick = new THREE.Group(); stick.position.set(0, -.14, -1.2); stick.add(mesh(new THREE.CylinderGeometry(.007, .012, .13, 10), chrome, [0, .065, 0]), mesh(new THREE.CapsuleGeometry(.014, .05, 6, 12), rubber, [0, .15, 0], [-.15, 0, 0]), mesh(new THREE.SphereGeometry(.007, 8, 6), glow("#ff5a4a", 3), [0, .182, -.006])); inside.add(stick);
  // Behind his head: the box everything plugs into.
  put(plate, [0, .12, -.755], [.26, .12, .06]); for (let i = 0; i < 6; i++) put(i % 2 ? cyan : amber, [-.1 + i * .04, .15, -.786], [.014, .01, .004]);
  [1, -1].forEach((k) => inside.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[k * .1, .1, -.77], [k * .16, .02, -.8], [k * .19, -.02, -.88]].map((v) => new THREE.Vector3(...v))), 18, .009, 7), rubber)));
  const lamp = new THREE.PointLight("#ffc48f", 0, 1.6, 1.8); lamp.position.set(0, .2, -1.25); inside.add(lamp);

  // ---- The canopy ----
  const HINGE = [0, .245, -.69], lid = new THREE.Group(); lid.position.set(...HINGE);
  const COLS = 14, ROWS = 48, dome = (u, v) => { const z = MID - HALF * Math.cos(v * Math.PI) * .998, [w, y] = edge(z), a = u * Math.PI; return [-w * Math.cos(a) * 1.02 - HINGE[0], y + (top(z) - y) * Math.sin(a) ** .85 + .012 - HINGE[1], z - HINGE[2]]; };
  const low = (i) => i < 3 || i > COLS - 4, dark = (i, j) => (Math.min(i, COLS - 1 - i) + (j >> 2)) % 2;
  const black = new THREE.MeshPhysicalMaterial({ color: "#05060a", metalness: .4, roughness: .05, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 2 }), white = new THREE.MeshPhysicalMaterial({ color: "#e9f1ff", metalness: .4, roughness: .1, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 1.4 });
  const smoke = new THREE.MeshPhysicalMaterial({ color: "#0c1a2a", metalness: .2, roughness: .03, clearcoat: 1, transparent: true, opacity: .34, side: THREE.DoubleSide, envMapIntensity: 2.6, depthWrite: false });
  lid.add(mesh(grid(ROWS, COLS, dome, (i, j) => low(i) && dark(i, j)), black), mesh(grid(ROWS, COLS, dome, (i, j) => low(i) && !dark(i, j)), white)); const glass = mesh(grid(ROWS, COLS, dome, (i) => !low(i)), smoke); glass.renderOrder = 3; lid.add(glass);
  const run = (u) => { const p = []; for (let i = 0; i <= 40; i++) p.push(new THREE.Vector3(...dome(u, .03 + i / 40 * .94))); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 90, .007, 6); }, over = (v, r) => { const p = []; for (let i = 0; i <= 24; i++) p.push(new THREE.Vector3(...dome(i / 24, v))); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, r, 7); };
  const bar = glow("#8fdcff", 4.6); lid.add(mesh(run(3 / COLS), bar), mesh(run(1 - 3 / COLS), bar), mesh(over(.33, .011), hull), mesh(over(.7, .013), hull), mesh(over(.335, .004), bronze));
  [1, -1].forEach((k) => lid.add(mesh(new THREE.CylinderGeometry(.02, .02, .05, 16), chrome, [k * .1, 0, 0], [0, 0, Math.PI / 2])));
  // The struts that push it up.
  const struts = [1, -1].map((k) => { const g = new THREE.Group(), rod = mesh(new THREE.CylinderGeometry(.007, .007, 1, 10).translate(0, .5, 0), chrome), tube = mesh(new THREE.CylinderGeometry(.013, .013, .14, 12).translate(0, .07, 0), plate); g.position.set(k * .15, .14, -.78); g.add(rod, tube); inside.add(g); return { g, rod, to: new THREE.Vector3(k * .17, .02, -.3) }; });
  const locks = [1, -1].map((k) => { const m = glow("#ff6a4a", 3), z = -1.42, [x, y] = edge(z); inside.add(mesh(new THREE.SphereGeometry(.009, 10, 8), m, [k * (x + .012), y + .006, z])); return m; });
  const vapour = Array.from({ length: 8 }, (_, i) => { const f = flare("#cfe6ff", .5, 0), z = lerp(-1.5, -.85, (i >> 1) / 3), [x, y] = edge(z); f.userData = { x: (i % 2 ? 1 : -1) * x, y, z, s: i % 2 ? 1 : -1 }; inside.add(f); return f; });

  // ---- The ladder ----
  const ladder = new THREE.Group(), LEN = Math.hypot(RAIL[1][0] - RAIL[0][0], RAIL[1][1] - RAIL[0][1]), tiltZ = Math.atan2(RAIL[1][0] - RAIL[0][0], -(RAIL[1][1] - RAIL[0][1]));
  ladder.position.set(...RAIL[0]); ladder.rotation.z = tiltZ;
  const rails = [1, -1].map((k) => { const m = mesh(new THREE.CylinderGeometry(.011, .011, LEN, 10).translate(0, -LEN / 2, 0), chrome, [0, 0, k * .085]); ladder.add(m); return m; });
  const rungs = Array.from({ length: 6 }, () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.01, .01, .17, 10), plate, [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(BOX, amber, [-.011, 0, 0], [0, 0, 0], [.003, .004, .11])); ladder.add(g); return g; });
  [1, -1].forEach((k) => ladder.add(mesh(new THREE.TorusGeometry(.035, .009, 8, 16, Math.PI), chrome, [.03, 0, k * .085])));
  const flap = mesh(BOX, hull, [-.385, .03, -1.08], [0, 0, 0], [.012, .13, .22]);
  const tip = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), hot = new THREE.Color();
  return {
    inside, lid, ladder: [ladder, flap],
    // 0 shut, 1 open: it lifts off its seal first, breathes out, then swings.
    hatch(k, time = 0) {
      const seal = smooth(0, .14, k), swing = smooth(.12, 1, k), a = swing * 1.02 + Math.sin(clamp((k - .8) / .2) * Math.PI) * .025;
      lid.rotation.x = a; lid.position.y = HINGE[1] + seal * .018; lamp.intensity = seal * .9;
      struts.forEach(({ g, rod, to }) => { tip.copy(to).applyAxisAngle(new THREE.Vector3(1, 0, 0), a).add(lid.position).sub(g.position); rod.scale.y = tip.length(); g.quaternion.setFromUnitVectors(UP, tip.normalize()); g.visible = k > .01; });
      const c = hot.set(k > .02 && k < .98 ? "#ffb23a" : k >= .98 ? "#5affa0" : "#ff6a4a"); locks.forEach((m) => m.color.copy(c).multiplyScalar(k > .02 && k < .98 ? 1 + 3 * (Math.sin(time * 14) > 0) : 2.6));
      const puff = Math.sin(clamp(k / .42) * Math.PI); vapour.forEach((f, i) => { const d = f.userData, q = clamp(k / .42); f.position.set(d.x + d.s * q * .3, d.y + q * .16 + Math.sin(i * 3 + time) * .02, d.z); f.material.uniforms.uP.value = puff * .42; f.material.uniforms.uSize.value = .18 + q * .55; f.visible = puff > .01; });
    },
    steps(k) { ladder.visible = k > .01; if (ladder.visible) { rails.forEach((r) => { r.scale.y = k; }); rungs.forEach((r, i) => { r.position.y = -LEN * clamp(k * 1.02 - .02) * (i + .55) / 6; }); } flap.rotation.z = -1.5 * smooth(0, .3, k); flap.position.y = .03 + .05 * smooth(0, .3, k); },
    fly(push, x = 0, y = 0) { lever.rotation.x = -.5 + push * -.7; stick.rotation.set(y * .2, 0, -x * .25); }
  };
}
