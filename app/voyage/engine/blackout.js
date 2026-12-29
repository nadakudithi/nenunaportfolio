import * as THREE from "three";
import { clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { HOME, along, key } from "./flight";
import { WHEN, footOf } from "./pilot";
import { block, landingPad, metal } from "./props";
import { galaxy } from "./sky";
import { decal, stencil, throws } from "./surface";
import { BANK, BURST, DECK, F, HUE, SOURCE, WATER, billboard, buildCity } from "./city";
import { items } from "./worlds";
import { raid } from "./raid";
import * as fight from "./raid";
import { EXTRA, LONG, fightLater, projects, raid as RAID } from "../content";

/*
  Work, as a city with the power off. Out of the wormhole, down through the clouds
  and along the canal without stopping: water in the canal, a coin in the meter,
  paint for the grey end of town, a beacon on the control tower (he gets out for
  that one) and dinner for the floating market. Each parcel turns its part of
  the city on, and we leave over the top of all of it.

  Times here are r, stretches of route since the story starts (or, with
  ?raid=work, since the raid lets go of us). content.js
  has when each project's words are up.
*/
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const T = (r) => (EXTRA + r) / LONG, R = (t) => t * LONG - EXTRA;
const bump = (a, b, c, d, x) => smooth(a, b, x) * smooth(d, c, x), DOOR = -1040;
const END = LONG - EXTRA;

// The control tower's roof. Everything on it is laid out facing back the way we came, over what's already lit.
const ROOF = [SOURCE[3][0], F + 84, SOURCE[3][1]], SHIP = [1.75, .6, -1], YAW = 2.2, SOCKET = [-1.5, 0, 1.1];
const onRoof = ([x, y, z]) => [ROOF[0] - x, ROOF[1] + y, ROOF[2] - z];
// The errand's own clock (pilot.js), against ours: out, over, down, a good look, and back in.
const ERRAND = [[12.4, 0], [13.45, .283], [13.5, .289], [14.15, .4585], [14.75, .59], [16.05, .775], [16.35, .8285], [16.95, .957], [18, 1.1]], BACKWARDS = ERRAND.map(([a, b]) => [b, a]), one = new Float32Array(1);
const uOf = (r) => along(ERRAND, clamp(r, 12.4, 18), one)[0], rOf = (u) => along(BACKWARDS, u, one)[0];
// When each thing's let go of, and when it lands.
const FALL = [[3.62, 3.98], [6.95, 7.25], [9.95, 10.35], [14.75, 14.8], [18.45, 18.82]], LIT = FALL.map(([, b]) => b);
const JOBS = ["drop", "coin", "paint", "beacon", "basket"], BIG = [5, 8, 6, 1, 6];
const METER = [SOURCE[1][0], F + 30, SOURCE[1][1]], BARGE = [SOURCE[4][0], WATER + 1.5, SOURCE[4][1]];
const spread = (x) => (x <= 0 ? 0 : Math.min(620, 105 * x ** 1.5 + 20 * Math.min(1, x * 3)));

const PEACE = { group: new THREE.Group(), cues: [], on: () => false, update() {}, act: () => false };

export function blackout(lights, exit) {
  const g = new THREE.Group(), sun = [-.5, .62, .55], path = fightLater ? [key(0, HOME), key(fight.take[0], [0, HOME[1], -32]), key(fight.take[1], [0, HOME[1], -98])] : [key(0, [0, HOME[1], -78])], shots = [], cues = [], gentle = [], spot = new Float32Array(6);
  // ---- The way through ----
  const p = (r, q, yaw = 0, hover = 0) => path.push(key(T(r), q, yaw, hover));
  p(.6, [2, -5, -132]); p(1.2, [4, -28, -166]); p(1.8, [3, -72, -212]); p(2.4, [0, -120, -264]); p(3, [0, -160, -318]); p(3.5, [0, -176, -356]); p(4.1, [0, -177, -378]); p(4.7, [-1, -176, -392]); p(5.8, [-2, -174, -416]);
  p(6.3, [8, -160, -446]); p(6.75, [22, -149, -472], -.3, .4); p(7.05, [32, -147, -484], -.35, .8); p(8.6, [27, -142, -496], .3, .7); p(9.05, [-6, -140, -532], .3, .15); p(9.4, [-17, -138, -560], 0, 0); p(9.9, [-20, -135, -592]); p(11.9, [-10, -120, -634], -.1, .25);
  p(12.6, [16, -100, -672], -.2, .3); p(13.1, [ROOF[0] - SHIP[0] - 1, ROOF[1] + 4, ROOF[2] - SHIP[2] + 5], YAW - Math.PI + .3, .9); [13.45, 16.95].forEach((r) => p(r, onRoof(SHIP), YAW - Math.PI, 1)); p(17.25, [27.4, ROOF[1] + 4, -705], -.35, 1); p(17.75, [18, -110, -735], .2, .3); p(18.15, [6, -142, -766], .1, 0); p(18.5, [0, -171, -791], 0, .3); p(19.4, [0, -171, -803], 0, .5); p(20.3, [3, -160, -826], 0, .1);
  p(20.9, [9, -122, -866]); p(21.5, [6, -70, -915]); p(22.1, [1, -20, -968]); path.push(key(1, [HOME[0], HOME[1], DOOR + 9.5 + HOME[2]]));

  // ---- The camera: a is anywhere, s goes along with the ship, o is on the roof ----
  const a = (r, x, y, z, lx, ly, lz) => shots.push([T(r), x, y, z, lx, ly, lz]), o = (r, x, y, z, lx, ly, lz) => shots.push([T(r), ...onRoof([x, y, z]), ...onRoof([lx, ly, lz])]);
  const s = (r, x, y, z, lx, ly, lz) => { const [i, j, k] = along(path, T(r), spot); a(r, i + x, j + y, k + z, i + lx, j + ly, k + lz); };
  s(3, 0, 1.7, 8, 0, -1.6, -12); s(3.5, -2.4, 1.5, 7.4, .4, -2.6, -12); s(3.98, -3.6, 2.6, 10, 1, -5, -14); s(4.5, 2, 4.6, 14, 3.4, -.8, -14); s(5.8, 3.4, 4.6, 14, 4.4, .6, -14);
  s(6.4, -4, 3.4, 12, 2.6, .4, -10); a(6.9, 16, -141, -458, 35, -155, -488); a(7.25, 14, -143, -456, 36, -156, -490); a(7.75, 5, -139, -448, 54, -142, -536); a(8.7, 1, -133, -452, 55, -134, -538);
  a(9, -6, -133.5, -494, 12, -138, -566); a(9.38, -12.5, -133, -538, -20, -138, -592); a(9.95, -13, -130, -566, -36, -140, -612); a(10.4, -11, -127, -560, -37, -141, -618); a(11, -10, -119, -547, -37, -146, -628); a(11.95, -9, -111, -552, -30, -144, -634);
  a(12.45, 18, -94, -622, 24, -103, -684); a(12.9, 45, -96, -666, 30, -104, -702); a(13.2, 50, -99.5, -688, 29.5, -104.6, -703.5); a(13.48, 44, -102.6, -704, 29, -104.9, -703.4); a(13.78, 38, -103.8, -709.4, 29, -105.1, -703.6); o(13.98, -2.1, 1.5, 4.4, -.2, .75, 0); o(14.13, -.7, 1.15, 2.9, .05, .5, 0); o(rOf(.54), -2, 1, 3.4, -1.75, .42, .5); o(14.78, -2.2, 1, 3.6, -1.9, .46, .5);
  o(15.2, -2.1, 1.4, 4.9, -.8, 1.15, -6); o(16, -3.2, 2.3, 7.4, -.4, 1, -6); o(16.4, -2.8, 2.1, 7.2, -1.2, .95, 0); a(16.68, 38.5, -103.4, -710, 29, -105, -703.2); a(16.95, 43.5, -102.4, -703, 28.4, -104.3, -703.2); a(17.3, 41, -99, -692, 26, -103, -710); a(17.72, 26, -101, -712, 16, -112, -740);
  a(18.12, 6, -131, -749, 3, -162, -786); a(18.5, -9, -175, -768, 1, -187, -800); a(18.85, -9, -177, -767, 2, -187, -802); a(19.4, -8, -180, -765, 6, -174, -806); a(19.95, -7, -178, -774, 7, -162, -822); s(20.45, -3, 1.4, 16, 2, .6, -16); s(20.9, -1, 2.4, 10, 0, 0, -12); s(END, 0, 1.6, 9, 0, 0, -12);
  const hold = [[T(2.6), T(3.4), T(20.73), T(20.74)]];
  // And looking back over the lot, on the way up. It ends inside the cloud.
  const OUT = 20.72, GONE = 21.52, film = [{ id: 72, from: T(OUT), to: T(GONE), hard: true, near: true, both: true, wide: .5, fov: 58, keys: [[T(OUT), 9, 8, -15, -1, -9, 24], [T(GONE), 5, 5, -17, -1, -8, 24]] }];

  // ---- The case studies, each on a screen the size of a building ----
  const MID = [5.1, 8.3, 11.4, 15.6, 19.9], FAR = [92, 84, 96, 78, 66], UP_ = [[4.3, 6.15], [7.6, 9.2], [10.8, 12.2], [15, 16.3], [19.15, 20.6]];
  const boards = projects.map((q, i) => { const b = billboard(q.thumb, HUE[i]); [, b.from, b.look] = (([x, y, z, u, v, w]) => [0, V(x, y, z), V(u, v, w)])([...along(shots, T(MID[i]), spot)]); g.add(b.group); return b; }); let hung = null;
  const hang = (n) => { if (n === hung) return; hung = n; boards.forEach((b, i) => b.hang(b.from, b.look, n, FAR[i])); }; hang(0);

  // ---- The city, kept out of our way: how tall anything may be, anywhere ----
  const ways = [], way = (x, y, z, r) => ways.push([x, y - F, z, r]);
  for (let r = .8; r < END; r += .05) { const q = along(path, T(r), spot); way(q[0], q[1], q[2], 7); if (r > 2.6 && r < 20.8) { const c = [...along(shots, T(r), spot)]; way(c[0], c[1], c[2], 6); [.25, .5, .75, 1].forEach((k) => way(lerp(c[0], c[3], k), lerp(c[1], c[4], k), lerp(c[2], c[5], k), 5)); } }
  for (let i = 0; i <= 6; i++) { const r = lerp(OUT, GONE, i / 6), q = along(path, T(r), spot); for (let k = 0; k < 14; k++) way(q[0] + 6 - k * 3, q[1] + 6 - k * 4.4, q[2] - 16 + k * 11, 4); }
  [0, 1].forEach((n) => { hang(n); boards.forEach((b, i) => { for (let r = UP_[i][0]; r < UP_[i][1]; r += .2) { const c = [...along(shots, T(r), spot)], at = b.group.position, w = b.group.scale.x * 2.3; for (let k = 1; k <= 14; k++) way(lerp(c[0], at.x, k / 14), lerp(c[1], at.y - w, k / 14), lerp(c[2], at.z, k / 14), w * k / 14 + 1); } }); }); hang(0);
  const clear = (x, z, half) => {
    if (Math.abs(x - ROOF[0]) < half + 9 && Math.abs(z - ROOF[2]) < half + 9 || Math.abs(x - METER[0]) < half + 9 && Math.abs(z - METER[2]) < half + 9) return 0; if (x > 28 - half && x < 83 + half && z > -577 - half && z < -507 + half) return 0;
    let room = 999; for (const [wx, wy, wz, r] of ways) if (Math.abs(x - wx) < half * 1.2 + r && Math.abs(z - wz) < half * 1.2 + r) room = Math.min(room, wy - 5); return room;
  };
  const city = buildCity(clear, [[ROOF[0], F, ROOF[2], 9, 78, 9, 3, 1, 3], [ROOF[0], F, ROOF[2], 15, 16, 15, 5, 4, 3], [METER[0], F, METER[2], 9, 26, 9, 4, 5, 1], [METER[0], F, METER[2], 13, 5, 13, 6, 4, 1]]); g.add(city);
  const under = city.under;

  // The control tower: a glass room, and a roof big enough to land on.
  const dark = metal("#1d2434", .7, .5), steel = metal("#4a546e", .75, .42), pad = landingPad(3.3, HUE[3], SOCKET), top = new THREE.Group(); top.position.set(...ROOF); pad.rotation.y = Math.PI; under.add(top); top.add(pad);
  const glass = new THREE.MeshBasicMaterial({ color: "#0a0f1a" }), warm = col("#ffd9a0"), night = col("#0a1020");
  top.add(mesh(new THREE.CylinderGeometry(6.4, 5.2, .7, 48), dark, [0, -.47, 0]), mesh(new THREE.CylinderGeometry(5.1, 4.4, 3.4, 40, 1, true), glass, [0, -2.5, 0]), mesh(new THREE.CylinderGeometry(5.6, 6, .7, 48), dark, [0, -4.5, 0]), mesh(new THREE.CylinderGeometry(4.6, 3.6, 2.4, 40), steel, [0, -6, 0]), mesh(new THREE.TorusGeometry(6.35, .06, 8, 90), glow(HUE[3], 1.4), [0, -.16, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 20; i++) { const q = i / 20 * Math.PI * 2; top.add(block(dark, [Math.cos(q) * 4.8, -2.5, Math.sin(q) * 4.8], [.14, 3.5, .14])); }
  [[-5.2, 2.4, 5], [-5.8, .4, 3.4]].forEach(([x, z, h]) => top.add(block(steel, [x, h / 2, z], [.14, h, .14]), block(steel, [x, h * .7, z], [1.1, .06, .06]), block(glow("#ff3b2f", 3), [x, h + .08, z], [.14, .14, .14])));
  const beam = mesh(new THREE.CylinderGeometry(1.6, .12, 90, 40, 1, true).translate(0, 45, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uC: { value: col(HUE[3]) } }, vertexShader: `varying vec2 v; varying vec3 vN, vV; void main() { v = uv; vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: `varying vec2 v; varying vec3 vN, vV; uniform float uK; uniform vec3 uC; void main() { float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * pow(f, 2.) * pow(1. - v.y, 1.6) * uK, 1.); }` }), [-SOCKET[0], .6, -SOCKET[2]]); top.add(throws(beam, false)); const lampB = flare("#ffce7a", 7, 0, .6); lampB.position.set(-SOCKET[0], .75, -SOCKET[2]); top.add(lampB);

  // The meter the whole place runs on.
  const meter = new THREE.Group(), slot = new THREE.MeshBasicMaterial({ color: "#fff" }), rim = new THREE.MeshBasicMaterial({ color: "#fff" }); meter.position.set(...METER); under.add(meter);
  meter.add(mesh(new THREE.CylinderGeometry(4.4, 5, 3.4, 48), steel, [0, -2.2, 0]), mesh(new THREE.CylinderGeometry(3.7, 4.3, .5, 48), dark, [0, -.3, 0]), throws(block(slot, [0, -.02, 0], [4.6, .1, .9]), false), mesh(new THREE.TorusGeometry(4.35, .13, 10, 80), rim, [0, -.62, 0], [Math.PI / 2, 0, 0]));
  const says = [["INSERT COIN", "#ff5a48"], ["PAID UP", "#7dffb0"]].map(([text, hex]) => { const q = new THREE.Group(); [0, 1, 2, 3].forEach((i) => { const m = decal(8.6, 1.9, stencil(text, hex), { px: 1024, power: 3, worn: 0 }), y = i * Math.PI / 2; m.position.set(Math.sin(y) * 4.62, -6.6, Math.cos(y) * 4.62); m.rotation.y = y; q.add(m); }); meter.add(q); return q; });

  // The market: boats, tied up in the dark, with nothing to sell.
  const BOATS = 44, boatAt = (i) => (i ? [(rand(i) - .5) * 30 + Math.sign(rand(i) - .5) * 2.6, BARGE[2] + 26 - (i / BOATS) * 92 + rand(i + 3) * 3, .8 + rand(i + 5) * .5, (rand(i + 7) - .5) * .7] : [0, BARGE[2], 1.7, 0]), wood = metal("#5a3b28", .05, .8), cloth = new THREE.MeshStandardMaterial({ color: "#fff", roughness: .9, side: THREE.DoubleSide, emissive: "#ff9a4a", emissiveIntensity: 0 });
  const hull = swarm(new THREE.CapsuleGeometry(.8, 4.4, 4, 14).rotateX(Math.PI / 2).scale(1, .62, 1), wood, BOATS), deckOf = swarm(new THREE.BoxGeometry(1.3, .16, 4.2), metal("#8a6240", .05, .8), BOATS), roofs = swarm(new THREE.CylinderGeometry(1.05, 1.05, 2.6, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), cloth, BOATS), goods = swarm(new THREE.SphereGeometry(.17, 10, 8), new THREE.MeshStandardMaterial({ color: "#fff", roughness: .5, emissive: "#fff", emissiveIntensity: .02 }), BOATS * 12); [hull, deckOf, roofs, goods].forEach((m) => under.add(throws(m, false)));
  const cloths = ["#d8452e", "#e8a13a", "#2f8f83", "#c23a6a", "#ece0c8"].map(col), fruit = ["#e8322a", "#ff8a1f", "#b6e03a", "#ffd83a", "#8a3ac0"].map(col); for (let i = 0; i < BOATS; i++) roofs.setColorAt(i, cloths[i % 5]); for (let i = 0; i < BOATS * 12; i++) goods.setColorAt(i, fruit[(i + Math.floor(i / 12)) % 5]);
  const LAMPS = 520, lamps = swarm(new THREE.CylinderGeometry(.34, .26, .62, 10), new THREE.MeshBasicMaterial({ color: "#fff" }), LAMPS), tone = new THREE.Color(), amber = ["#ff9a3c", "#ffb85a", "#ff7a3a", "#ffd08a"].map(col); lamps.frustumCulled = false; g.add(throws(lamps, false));

  // ---- What we've brought, a blaze for when it lands, and paint in the air ----
  const parcels = JOBS.map((name) => { const q = items[name](); q.visible = false; q.traverse((m) => throws(m)); g.add(q); return q; }), blaze = flare("#ffffff", 22, 0, .5); g.add(blaze);
  const drops = swarm(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff" }), 320, (i, q) => q.scale.setScalar(.0001)), inks = ["#ff295f", "#0fc0d0", "#ffb80f", "#7a3aff", "#f6ead0"].map(col); for (let i = 0; i < 320; i++) drops.setColorAt(i, inks[i % 5]); g.add(throws(drops, false));
  const wash = new THREE.PointLight("#fff", 0, 60, 1.4), wash2 = new THREE.PointLight("#fff", 0, 46, 1.5); g.add(wash, wash2); const hues = HUE.map(col);

  const battle = !fightLater ? PEACE : raid((q) => { const w = new Float32Array(5); along(path, fight.at(q), w); return V(w[0], w[1], w[2]); }, sun); g.add(battle.group); film.push(...(battle.film || [])); cues.push(...battle.cues);
  const door = exit(DOOR, "#ffb36b"); g.add(door);
  const far = galaxy({ radius: 80, count: 16000, inner: "#d9fff4", outer: "#4f8cff", spark: "#ffd36b", twist: 7 }); far.position.set(-190, 170, -760); far.rotation.set(1.1, 0, .5); const star = flare("#fff1d6", 110, 1.2, .5); star.position.set(-190, 150, 60); g.add(far, star);
  lights(g, sun, "#e6ecff", 3.2, "#7fc4ff", "#3a2a5a", .8);

  // ---- When you hear what ----
  const cue = (r, name, n, back) => cues.push({ at: T(r), name, n, back: back && T(back) });
  cue(1.35, "dive"); cue(FALL[0][0], "fall"); cue(LIT[0], "flood"); cue(LIT[0] + .5, "district", { n: 0 });
  cue(FALL[1][0], "fall"); cue(LIT[1] - .02, "coinDrop"); cue(LIT[1] + .18, "grow"); cue(LIT[1] + .4, "district", { n: 1 });
  cue(FALL[2][0], "fall"); cue(LIT[2], "paint"); cue(LIT[2] + .4, "district", { n: 2 });
  cue(13.05, "retro"); cue(13.44, "touchdown"); cue(rOf(.293), "hatch", 0, rOf(.336)); cue(rOf(.31), "ladder", 0, rOf(.331)); cue(rOf(.4595), "locker"); cue(rOf(.47), "chirp"); cue(rOf(.556), "lower"); cue(rOf(.583), "place"); cue(LIT[3], "beacon"); cue(LIT[3] + .4, "district", { n: 3 }); cue(LIT[3] + .75, "traffic");
  cue(rOf(.9255), "hatchShut", 0, rOf(.953)); cue(rOf(.931), "ladderUp", 0, rOf(.949)); cue(16.97, "ignite"); cue(17.3, "whoosh");
  cue(FALL[4][0], "fall"); cue(LIT[4], "harvest"); cue(LIT[4] + .4, "district", { n: 4 }); cue(LIT[4] + .75, "lanterns"); cue(20.6, "launchOut"); cue(21.35, "dive");
  UP_.forEach(([r]) => cue(r + .12, "tvOn"));
  const takes = [...(fightLater ? [fight.take] : []), [T(13.5), T(14.15), 5.2], [T(16.35), T(16.95), 5]];
  [[6.6, 7.1, 1.8], [12.5, 13.45, 4.4], [14.15, 14.62, 2.9], [14.62, 14.82, 1], [14.85, 15.3, 2.6], [16.05, 16.35, 2.2], [16.97, 17.3, 1.8], [OUT, GONE, 4.6]].forEach(([x, y, q]) => gentle.push([T(x), T(y), q]));

  const from = V(), to = V(), foot = footOf(onRoof(SHIP), YAW - Math.PI), v = (q) => V(...onRoof(q)), legs = { foot, a: v([.5, 0, 1]), b: v([-1.02, 0, 1.16]), socket: v(SOCKET), rest: v([SOCKET[0], .17, SOCKET[2]]), item: parcels[3] };
  const seen = (t) => !fightLater || t >= RAID.b, power = [0, 0, 0, 0, 0], watching = (raycaster, t) => (battle.on(t) ? -1 : boards.findIndex((b) => b.group.visible && b.on > .7 && raycaster.intersectObject(b.face).length)), subject = V();
  const SUBJECT = [[2.6, 0, -170, -350], [3.5, 0, -178, -360], [3.98, 0, -183, -384], [4.6, 0, -170, -430], [5.8, 0, -168, -450], [6.9, 33, -154, -486], [7.25, 33, -154, -486], [7.8, 54, -136, -540], [8.7, 54, -130, -540], [9.9, -36, -141, -612], [11, -46, -138, -624], [11.95, -40, -138, -630], [13, 30, -104, -704], [13.45, ...onRoof([1.1, .9, -.6])], [13.85, ...onRoof([1, .9, -.4])], [14.15, ...onRoof([.05, .6, 0])], [14.8, ...onRoof([-1.5, .5, 1])], [15.3, ...onRoof([-1.5, 0, -4])], [16, ...onRoof([-1.5, 0, -4])], [16.4, ...onRoof([.4, .8, 0])], [16.95, ...onRoof([1.6, 1.2, -.9])], [17.25, 27, -104, -708], [17.5, 17, -114, -740], [18.5, 0, -186, -800], [18.9, 0, -186, -800], [19.6, 0, -168, -806], [20.4, 0, -156, -826]];

  return {
    group: g, door, shift: 0, life: "blackout", sees: 330, film, room: battle.room, heart: battle.heart, push: (t) => battle.push?.(t) ?? null, blades: battle.hum, movers: (t) => (battle.on(t) ? battle.movers?.(t) : null), rush: (t) => (battle.on(t) ? battle.rush?.(t) : undefined), flash: battle.flash, sharp: (t) => (battle.on(t) ? battle.sharp?.(t) : null), clock: (t) => (battle.on(t) ? fight.seconds(t) : null),
    shake: (t) => { if (battle.on(t)) return battle.shake(t); const r = R(t); return .16 * bump(1.5, 1.8, 1.9, 2.3, r) + .14 * bump(3.98, 4.1, 4.4, 5.6, r) + .1 * bump(7.4, 7.6, 8, 8.8, r) + .24 * bump(10.34, 10.38, 10.5, 11, r) + .14 * bump(21, 21.4, 21.6, 21.9, r); },
    says: (t) => { const r = R(t); return r > .1 ? 100 + r * 10 : null; },
    nebula: { a: "#0e4a6b", b: "#2d5ad0", c: "#7dffd8", seed: 23.4, density: .5 }, env: 1.15, gloom: (t) => (battle.on(t) ? 1 : lerp(1, .5, bump(1.5, 2, 21.3, 21.8, R(t)))), grade: { lift: [.004, .012, .026], gain: [1, 1.01, 1.02], sat: 1.08, con: .16 },
    span: (t) => (battle.on(t) ? 5.5 : 7), radius: () => .7, brisk: (t) => { const r = R(t); return battle.on(t) ? undefined : r > 14.9 && r < 16.4 ? 12 : 44; },
    mirror: (t) => { if (battle.on(t)) return battle.mirror(t); const r = R(t); return r > 3.9 && r < 6.5 || r > 17.7 && r < 20.7 ? WATER : r > 13.2 && r < 14.9 || r > 16.1 && r < 17 ? ROOF[1] + .004 : undefined; },
    path, shots, hold, parks: [[T(13.45), T(16.95)]], cues, gentle, takes, catch: T(END - .35),
    focus: (t) => { const q = along(SUBJECT, clamp(R(t), 2.6, 20.4), spot); return subject.set(q[0], q[1], q[2]); },
    update(t, time, { camera, play }) {
      battle.update(t, time); const r = R(t), on = seen(t); city.visible = on; lamps.visible = drops.visible = false; if (!on) { boards.forEach((b) => { b.group.visible = false; }); wash.intensity = wash2.intensity = 0; return; }
      far.rotation.z = .5 + time * .01; LIT.forEach((q, i) => { power[i] = spread(r - q - (i ? .1 : .25)); });
      const run = clamp((r - LIT[0]) / 3.6), done = LIT.map((q) => smooth(q, q + 1.6, r)), lit = done.reduce((m, q) => m + q, 0) / 5;
      const below = city.update(time, camera, { pow: power, front: SOURCE[0][1] - 590 * (run * .75 + run * run * .25), back: SOURCE[0][1] + 150 * smooth(0, .55, r - LIT[0]), tide: r > LIT[0] ? 1 - smooth(6.4, 8.6, r) * .9 : 0, paint: r > LIT[2] ? 150 * (1 - Math.exp(-(r - LIT[2]) * 1.5)) + (r - LIT[2]) * 14 : -30, money: clamp((r - LIT[1] - .15) / 1.25), flow: smooth(LIT[3] + .3, LIT[3] + 1, r), glow: .1 * smooth(4, 5, r) + lit * .9 });
      door.visible = below < .5 && door.visible; far.visible = star.visible = below < .98;
      hang(clamp((1.35 - camera.aspect) / .8)); boards.forEach((b, i) => { const [x, y] = UP_[i]; b.group.visible = city.under.visible && r > (i ? x - 2.5 : 2.75) && r < Math.min(y + 2.4, i === 4 ? OUT : 99) && !(r > 17.2 && i < 4); b.set(smooth(x, x + .3, r), time); });
      // The meter: a red light until somebody pays.
      const paid = r > LIT[1], ask = paid ? 0 : .35 + .65 * (time % 1.2 < .8 ? 1 : 0); says[0].visible = ask > .5; says[1].visible = paid; tone.set(paid ? "#ffc04a" : "#ff4a38"); slot.color.copy(tone).multiplyScalar(paid ? 2 + 7 * Math.exp(-(r - LIT[1]) * 6) : .4 + ask * 1.6); rim.color.copy(tone).multiplyScalar(paid ? 2.4 : .3 + ask);
      // The roof.
      const set = smooth(LIT[3] - .02, LIT[3] + .05, r), flick = set * (.7 + .3 * Math.max(0, Math.sin(time * 2.6)) ** 3); pad.visible = top.visible = r > 8; pad.update(time, smooth(12.2, 12.9, r) * (1 - smooth(14.7, 14.8, r)), set); glass.color.copy(night).lerp(warm, smooth(LIT[3] + .1, LIT[3] + .3, r) * .9); beam.material.uniforms.uK.value = flick * .55 * (1 - .62 * smooth(14.95, 15.35, r)); beam.visible = lampB.visible = set > 0; lampB.material.uniforms.uP.value = flick * .5 + 3 * bump(LIT[3], LIT[3] + .05, LIT[3] + .1, LIT[3] + .5, r);
      // Boats: afloat once there's something to float on.
      const market = r > 16 && city.under.visible; [hull, deckOf, roofs, goods].forEach((m) => { m.visible = market; }); const open = smooth(LIT[4], LIT[4] + .5, r); cloth.emissiveIntensity = open * .32; cloth.color.setScalar(.22 + open * .78);
      if (market) { const lay = (m, y, dz = 0) => m.arrange((i, q) => { const [x, z, k, yaw] = boatAt(i); q.position.set(x + Math.sin(yaw) * dz * k, WATER + .25 + y * k + Math.sin(time * .9 + i) * .09, z + Math.cos(yaw) * dz * k); q.rotation.set(Math.sin(time * .7 + i) * .02, yaw, Math.sin(time * .8 + i * 2) * .04); q.scale.setScalar(k); }); lay(hull, 0); lay(deckOf, .42); lay(roofs, .75, .7); goods.arrange((n, q) => { const i = Math.floor(n / 12), j = n % 12, [x, z, k, yaw] = boatAt(i), dx = (j % 3 - 1) * .33, dz = -.7 - Math.floor(j / 3) * .36, up = smooth(LIT[4] + rand(n) * .3, LIT[4] + .12 + rand(n) * .3, r); q.position.set(x + (dx * Math.cos(yaw) + dz * Math.sin(yaw)) * k, WATER + .25 + (.62 + rand(n + 1) * .1) * k + Math.sin(time * .9 + i) * .09, z + (dz * Math.cos(yaw) - dx * Math.sin(yaw)) * k); q.scale.setScalar(Math.max(1e-4, k * up)); }); }
      // Lanterns: one on every boat, then hundreds, then they let go of them.
      lamps.visible = r > LIT[4] && r < 22.4; if (lamps.visible) { const age = r - LIT[4]; lamps.arrange((i, q) => { const late = .1 + rand(i) * .55, glowing = smooth(late, late + .12, age), go = Math.max(0, age - .5 - rand(i + 1) * 1.1), [bx, bz] = boatAt(i % BOATS), wide = 1 + go * .3; q.position.set((bx + (rand(i + 2) - .5) * 5) * wide + Math.sin(time * .5 + i) * .5, WATER + 2.6 + rand(i + 3) * 1.4 + go * (24 + rand(i + 4) * 17) + go * go * 8, bz + (rand(i + 5) - .5) * 8 - go * 10 * rand(i + 6)); q.rotation.set(Math.sin(time + i) * .1, i, Math.cos(time * .8 + i) * .1); q.scale.setScalar(Math.max(1e-4, glowing * (.8 + rand(i + 7) * .6))); lamps.setColorAt(i, tone.copy(amber[i % 4]).multiplyScalar(1.5 + .5 * Math.sin(time * 3 + i * 4))); }); lamps.instanceColor.needsUpdate = true; }
      // Paint in the air.
      const wave = (r - LIT[2]) * 3.4; drops.visible = wave > 0 && wave < 4; if (drops.visible) drops.arrange((i, q) => { const u = rand(i) * 2 - 1, n = rand(i + 300) * 6.283, w = Math.sqrt(1 - u * u), k = (6 + rand(i + 600) ** 2 * 40) * (1 - Math.exp(-wave * 1.1)); q.position.set(BURST[0] + Math.cos(n) * w * k, BURST[1] + u * k * .8 - wave * wave * 1.6, BURST[2] + Math.sin(n) * w * k); q.scale.setScalar(Math.max(1e-4, (.12 + rand(i + 900) ** 3 * 1.1) * smooth(0, .06, wave) * smooth(4, 1.6, wave))); });
      // And whatever's just come on, on us.
      const near = r < 6.6 ? 0 : r < 9.6 ? 1 : r < 12.6 ? 2 : r < 17.6 ? 3 : 4; wash.color.copy(hues[near]); wash2.color.copy(hues[near]); wash.intensity = done[near] * (near === 3 ? 60 : near === 4 ? 420 : 240) * (1 - smooth(21.2, 21.6, r)) + (near === 2 ? 900 * bump(0, .15, .3, 2.4, wave) : 0); wash2.intensity = done[near] * (near === 4 ? 300 : 90); const [x, y, z] = along(path, t, spot); if (near === 3) { wash.position.set(...onRoof([-3, 4, 4])); wash2.position.set(...onRoof([SOCKET[0], 1, SOCKET[2]])); } else { wash.position.set(x + [0, 9, -12, 0, 0][near], y - 6, z + [-6, -4, 4, 0, 4][near]); wash2.position.set(x, near === 4 ? WATER + 5 : y - 3, near === 4 ? BARGE[2] : z - 9); }
    },
    act(t, time, { ship, pilot, play }) {
      parcels.forEach((q, i) => { if (i !== 3 || battle.on(t)) q.visible = false; }); blaze.visible = false; if (battle.act(t, time, { ship, pilot, play })) return;
      const r = R(t), u = uOf(r); ship.hatch(smooth(...WHEN.open, u) * (1 - smooth(...WHEN.shut, u)), time); ship.steps(smooth(.31, .333, u) * (1 - smooth(.93, .95, u)));
      pilot.errand(u, legs, ship.group, time, play); if (u > WHEN.set[1]) { parcels[3].visible = r < 19; parcels[3].position.copy(legs.rest); }
      // Let go, and down it goes.
      FALL.forEach(([x, y], i) => {
        if (i === 3) return; const q = parcels[i], k = (r - x) / (y - x), hit = r - y; to.set(...[[SOURCE[0][0], WATER - 3, SOURCE[0][1]], [METER[0], METER[1] + .6, METER[2]], BURST, 0, [BARGE[0], BARGE[1] + .4, BARGE[2]]][i]);
        if (k > 0 && k < 1) { along(path, T(x), spot); from.set(spot[0], spot[1] - .9, spot[2] - .6); const fall = i === 2 ? k : k * (.35 + .65 * k); q.visible = true; q.position.lerpVectors(from, to, fall); if (i === 2) q.position.y += Math.sin(k * Math.PI) * 7; q.scale.setScalar(lerp(.6, BIG[i], smooth(0, .5, k))); q.rotation.set(i === 1 ? 0 : i === 2 ? -k * 9 : k * 1.2, i === 1 ? k * Math.PI * 4 : k * 2, 0); }
        else if (i === 1 && hit >= 0 && hit < .12) { q.visible = true; q.position.copy(to); q.position.y -= hit / .12 * 3.4; q.scale.setScalar(BIG[1]); q.rotation.set(0, 0, 0); } else if (i === 4 && hit >= 0 && r < 21) { q.visible = true; q.position.copy(to); q.scale.setScalar(BIG[4]); q.rotation.set(0, .3, 0); }
        if (hit > -.01 && hit < .5) { blaze.visible = true; blaze.position.copy(to); blaze.position.y += 1.5; blaze.material.uniforms.uP.value = bump(-.01, .02, .05, .5, hit) * [1.1, 1.3, 2.6, 0, .8][i]; }
      });
    },
    over: (raycaster, t) => watching(raycaster, t) >= 0,
    tap(raycaster, t) { const on = watching(raycaster, t); return on >= 0 ? { open: on } : false; }
  };
}
