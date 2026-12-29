/* Where he is, which way up, and who's filming. All of it hangs off one number, the scroll, so it runs backwards just as well. */
import { THREE, clamp, inn, lerp, out, ramp, smooth } from "./kit";
import { T } from "./times";
import { ARM, BELT, FLOOR, HALLWAY, LONG, MORTAR, NIGHT, O, PILE, SHOULDER, TUBE, claw, deck, height, path, paw, slide, sticks, strikes, stroll, tube } from "./places";

const V = (...a) => new THREE.Vector3(...a), a = V(), b = V(), TAU = Math.PI * 2;
export const pathAt = (u) => { const t = clamp(u); return t * 1.35 - .35 * t * t; };   // quick at first, then easing into the corridor
const tubeSeat = (v, to) => { const r = tube(v), d = slide(v); return to.set(O.jobs[0][0] + TUBE.pivot[0] + Math.cos(r) * d - Math.sin(r) * .55, O.jobs[0][1] + TUBE.pivot[1] + Math.sin(r) * d + Math.cos(r) * .55, O.jobs[0][2] + TUBE.pivot[2]); };
const pile = V(O.jobs[1][0] + PILE[0], O.jobs[1][1] + PILE[1], O.jobs[1][2] + PILE[2]);
const caps = V(O.jobs[2][0] - 2.4, O.jobs[2][1] + 7.35, O.jobs[2][2] + 1);
const stop = (v, to) => { const c = claw(v); return to.set(O.jobs[2][0] + c.x + c.sway, O.jobs[2][1] + c.y - 2.1, O.jobs[2][2] + c.z); };
const plate = (v, to) => { const s = sticks(v); return to.set(O.jobs[4][0] + s.dollX, O.jobs[4][1] + BELT.y + 1.45 + Math.max(0, s.y - 3.05) * (v > T.work[4][0] + 1.78 ? 1 : 0), O.jobs[4][2] + BELT.z); };
const night = V(...O.night), mortar = V(...MORTAR), end = V(...O.end);

// Thrown from one place to another: up a little, then down for a long time, turning over n times.
const toss = (o, from, to, u, lift, n, side = 0) => { u = clamp(u); o.p.set(lerp(from.x, to.x, u), lerp(from.y, to.y, u * u * (.35 + .65 * u)) + lift * 4 * u * (1 - u) * (1 - u), lerp(from.z, to.z, u)); o.roll = TAU * n * (u * (1.25 - .25 * u)); o.lean = Math.sin(u * Math.PI) * side; };
// He can't stay down: every landing ends in a wobble.
const wobble = (o, t, k = 1) => { if (t < 0) return; const e = Math.exp(-t * 3.4) * k; o.lean += Math.sin(t * 17) * .34 * e; o.tip += Math.sin(t * 14 + 1) * .2 * e; o.squash = 1 - .2 * Math.exp(-t * 16) * Math.cos(t * 40) * k; };

const start = path.getPointAt(0).add(V(0, 1, 0)), last = V(0, FLOOR + 1, HALLWAY[1]);
export function pose(v, o) {
  o.roll = o.lean = o.tip = o.yaw = 0; o.squash = 1; o.falling = 0;
  if (v < T.off) { o.p.set(0, height(v) + 1, 0); for (const h of T.hits) wobble(o, (v - h) * 1.1, .55 * (v > h)); return o; }
  if (v < T.gates[0]) { toss(o, a.set(0, height(T.off) + 1, 0), start, (v - T.off) / (T.gates[0] - T.off), 7, -3, .5); return o; }
  if (v < T.gates[1]) { const u = ramp(v, ...T.gates), s = pathAt(u); path.getPointAt(s, o.p); path.getTangentAt(s, a); o.p.y += 1 + Math.abs(Math.sin(u * 34)) * .5 * (1 - u * .8) * (1 - Math.exp(-u * 30)); o.yaw = Math.atan2(-a.x, -a.z); o.roll = -TAU * Math.round(LONG / 6.7) * s; return o; }
  if (v < T.doors[1]) { const u = ramp(v, ...T.doors), L = HALLWAY[0] - HALLWAY[1]; o.p.set(Math.sin(u * 15) * 1.5 * Math.sin(u * Math.PI), FLOOR + 1, HALLWAY[0] - L * u); o.roll = -TAU * Math.round(L / 6.7) * u; return o; }
  const J = T.work;
  if (v < J[0][0]) { toss(o, last, tubeSeat(J[0][0], b), (v - T.doors[1]) / (J[0][0] - T.doors[1]), 3, -3, .4); return o; }
  if (v < J[0][1]) { tubeSeat(v, o.p); o.lean = .2 - tube(v) + 1.1 * ramp(slide(v), TUBE.reach, TUBE.reach + 5.5); wobble(o, v - J[0][0], .6); return o; }
  if (v < J[1][0]) { toss(o, tubeSeat(J[0][1], b), pile, (v - J[0][1]) / (J[1][0] - J[0][1]), 2, -2, -1.6); o.lean += (1.3 - tube(J[0][1])) * (1 - ramp(v, J[0][1], J[1][0])) ** 2; return o; }
  if (v < J[1][1]) { const t = v - J[1][0], hit = inn(ramp(t, 2.2, 2.3)); o.p.copy(pile); o.p.x -= hit * 2.6; o.p.y += hit * .4; o.lean = -hit * .9; wobble(o, t); return o; }
  if (v < J[2][0]) { toss(o, a.copy(pile).add(b.set(-2.6, .4, 0)), caps, (v - J[1][1]) / (J[2][0] - J[1][1]), 9, 3, 1.4); o.p.z += 40 * Math.sin(ramp(v, J[1][1], J[2][0]) * Math.PI); o.lean -= .9 * (1 - ramp(v, J[1][1], J[2][0])) ** 2; return o; }
  if (v < J[2][1]) { const t = v - J[2][0], up = smooth(t, 1.3, 1.46); o.p.copy(caps); if (up > 0) { stop(v, a); if (t < 1.42) a.y = caps.y; o.p.lerp(a, up); } wobble(o, t); o.lean += claw(v).sway * 1.4; return o; }
  if (v < J[3][0]) { toss(o, stop(J[2][1], b), stroll(J[3][0], a).add(night4), (v - J[2][1]) / (J[3][0] - J[2][1]), 1, -3, .7); return o; }
  if (v < J[3][1]) { const t = v - J[3][0]; stroll(v, o.p); const x0 = o.p.x; o.p.add(night4); o.yaw = Math.PI / 2; o.roll = TAU * 4 * ramp(t, 0, 2.3); o.squash = 1; if (t < .3) o.p.y += Math.abs(Math.sin(t / .3 * Math.PI)) * .9 * (1 - t / .3); return o; }
  if (v < J[4][0]) { const u = ramp(v, J[3][1], J[4][0]); toss(o, stroll(J[3][1], a).add(night4), plate(J[4][0], b), u, 7.5, 2, 0); o.yaw = Math.PI / 2 * (1 - smooth(u, .3, 1)); return o; }
  if (v < J[4][1]) { const t = v - J[4][0], s = sticks(v); plate(v, o.p); wobble(o, t); o.lean += Math.sin(t * 11) * .06 * smooth(t, 1.85, 2); o.squash *= 1 - .05 * s.grip; return o; }
  if (v < T.night[0]) { toss(o, plate(J[4][1], b), a.set(night.x, night.y + 1 + deck(0), night.z), (v - J[4][1]) / (T.night[0] - J[4][1]), 1, -3, .6); return o; }
  if (v < T.night[1]) { const u = ramp(v, ...T.night), k = u, z = NIGHT * k; o.p.set(night.x + Math.sin(u * 11) * .8 * Math.sin(u * Math.PI), night.y + 1 + deck(z), night.z - z); o.roll = -TAU * Math.round(NIGHT / 6.7) * k; return o; }
  if (v < T.fuse) { const u = ramp(v, T.night[1], T.night[1] + .32); toss(o, a.set(night.x, night.y + 1, night.z - NIGHT), b.copy(mortar).setY(mortar.y + 3.7), u, 5.5, -1); o.p.y = lerp(night.y + 1, mortar.y + 3.7, u) + 5 * Math.sin(u * Math.PI); wobble(o, v - T.night[1] - .32, .5); o.tip += Math.sin(v * 160) * .02 * smooth(v, T.fuse - .22, T.fuse - .02); return o; }
  const top = b.copy(mortar).setY(mortar.y + 112);
  if (v < T.drop) { const u = out(ramp(v, T.fuse, T.drop)); o.p.set(mortar.x, lerp(mortar.y + 3.7, top.y, u), mortar.z); o.roll = 0; o.yaw = TAU * 2 * u; return o; }
  if (v < T.land) { toss(o, a.copy(top), b.copy(end).setY(end.y + 1.62), (v - T.drop) / (T.land - T.drop), 0, 4, .8); { const u = ramp(v, T.drop, T.land); o.p.y = lerp(mortar.y + 112, end.y + 1.62, u * (.55 + .45 * u)); } return o; }
  o.p.copy(end); o.p.y += 1.62; wobble(o, (v - T.land) * 1.4, 1.5); return o;
}
const night4 = V(...O.jobs[3]);

// The camera: a list of shots. Each is so far from him ("doll"), from a place, or from a point just ahead on the path.
const D = "doll", A = "ahead", h = O.hall, [j0, j1, j2, j3, j4] = O.jobs, m = MORTAR, e = O.end;
const SHOTS = [
  // v, from, eye, at, looking, lens, to one side
  [0, h, [.1, 7.5, 8.4], h, [0, 7.42, 0], 23, .2], [.55, h, [1.5, 7.9, 6.6], h, [.12, 7.55, 0], 23, .2], [1.05, h, [.9, 7.7, 6.4], h, [.1, 7.5, 0], 23, .2],
  [2, h, [-6, 10, 20], h, [0, 4.1, 0], 28, .19], [3.6, h, [-2, 5.4, 19], h, [0, 4, 0], 28, .19], [5.2, h, [2, 4.8, 18], h, [0, 3.4, 0], 28, .19], [6.8, h, [-2, 3.8, 17], h, [0, 2.6, 0], 28, .19], [8.3, h, [1.6, 2.7, 15], h, [0, 1.8, 0], 28, .19], [8.95, h, [-.4, 1.9, 11], h, [0, 1.4, 0], 30, .1],
  [9.35, D, [-2, 3, 13], D, [0, 0, 0], 38, 0], [9.85, D, [5, 4.5, 11], D, [0, -1, 0], 42, 0], [10.15, D, [7, 3, 1], D, [0, 0, 0], 48, 0],
  [10.5, A, [1.6, 1.6, 0], D, [0, .7, 0], 48, 0], [11.4, A, [-1.7, 1.1, 0], D, [0, .9, 0], 50, 0], [12.1, A, [1, 2.2, 0], D, [0, .8, 0], 48, 0], [12.45, D, [2.6, 7, -8], D, [0, .6, 1], 48, 0], [12.8, D, [5.6, 12, -4], D, [0, 0, 2], 48, 0],
  [13.12, D, [5.4, 9, 5], D, [0, .4, -1], 46, 0], [13.4, D, [4, 3.4, 8.6], D, [0, 1.6, -4], 44, .08], [13.8, D, [.5, 2.7, 11], D, [0, 3, -8], 42, .17], [14.4, D, [-.4, 2.5, 11], D, [0, 3, -8], 42, .17], [15.5, D, [-1.6, 2.2, 11], D, [.4, 3.2, -8], 42, 0], [17.6, D, [1.6, 3, 11], D, [-.4, 3.1, -8], 42, 0], [19.6, D, [0, 2.6, 11], D, [0, 2.4, -8], 42, 0],
  [20.25, D, [-3, 4.5, 11], D, [0, -.5, 0], 42, 0], [20.75, D, [3, 5, 13], D, [0, -1, 0], 38, 0],
  [21.2, j0, [-2, 9, 30], j0, [0, 6.4, 0], 32, .19], [22.8, j0, [2.5, 7, 28], j0, [.6, 6, 0], 32, .19], [23.3, j0, [4, 6, 25], j0, [2, 4, 0], 34, .12],
  [23.75, D, [-3, 4, 13], D, [0, -.6, 0], 40, 0], [24.05, D, [-4, 5, 15], D, [0, 0, 0], 38, 0],
  [24.5, j1, [3, 11, 34], j1, [.4, 7.9, 0], 32, -.19], [26, j1, [-2.5, 8.5, 32], j1, [.4, 7.7, 0], 32, -.19], [26.55, j1, [-4, 7, 28], j1, [1, 6, 0], 34, -.08],
  [26.95, D, [4, 1, 14], D, [0, .6, 0], 40, 0], [27.3, D, [2, 5, 16], D, [0, -1, 0], 38, 0],
  [27.7, j2, [-4, 12, 36], j2, [.6, 9, 0], 32, .19], [29.2, j2, [2, 9.5, 35], j2, [1, 9.2, 0], 32, .19], [30, j2, [7, 9, 30], j2, [4.5, 9, 0], 34, .1],
  [30.4, D, [-3, 4, 13], D, [0, -.6, 0], 42, 0], [30.7, D, [-2, 9, 17], D, [0, -1, 0], 40, 0],
  [31.2, j3, [-6, 20, 45], j3, [0, 9.6, 0], 32, -.19], [32.7, j3, [5, 15, 45], j3, [.5, 10, 0], 32, -.19], [33.2, j3, [15, 9, 32], j3, [17, 3.4, 3], 36, 0],
  [33.5, D, [-3, 4, 14], D, [0, 0, 0], 38, 0], [34.05, j4, [-3, 10, 30], j4, [0, 6.3, 0], 32, .19], [35.6, j4, [3, 8, 29], j4, [.4, 6.3, 0], 32, .19], [36.25, j4, [6, 9, 25], j4, [3.5, 7, 0], 36, .08],
  [36.65, D, [-3, 4, 12], D, [0, -.6, 0], 42, 0], [37, D, [1, 5, 13], D, [0, 0, -3], 44, 0],
  [37.4, D, [1, 2.8, 11], D, [0, 3.6, -9], 44, .17], [38, D, [.2, 2.6, 11], D, [0, 3.7, -9], 44, .15], [38.6, D, [-1.4, 2.2, 11], D, [0, 4, -9], 44, 0], [39.9, D, [1.4, 3, 11], D, [0, 3.8, -9], 44, 0], [40.8, D, [0, 3, 12], D, [0, 3, -9], 44, 0],
  [41.2, m, [-7, 5, 17], m, [0, 3.4, 0], 38, 0], [41.58, m, [-4, 1.6, 13], m, [0, 4.2, 0], 40, 0],
  [41.68, D, [-3, -5, 14], D, [0, .6, 0], 44, 0], [41.9, D, [-1, -9, 17], D, [0, 1, 0], 46, 0], [42.4, D, [0, -5, 24], D, [0, 1, 0], 48, 0], [42.85, D, [2, 0, 30], D, [0, 2, 0], 50, 0], [43.2, D, [1, 2, 26], D, [0, 1, 0], 48, 0], [43.7, D, [-2, 4, 13], D, [0, -.4, 0], 42, 0], [44.1, D, [2, 5, 13], D, [0, -.6, 0], 40, 0], [44.44, D, [0, 4, 13], D, [0, -.5, 0], 36, .06],
  [44.66, e, [-1.4, 3.4, 13], e, [0, 1.5, 0], 28, .2], [45.3, e, [.7, 2.1, 10.4], e, [0, 1.62, 0], 26, .2], [46, e, [.1, 1.9, 9.3], e, [0, 1.66, 0], 25, .2]
];
const ahead = V(), base = (from, o, v) => from === D ? o.steady : from === A ? path.getPointAt(clamp(pathAt(ramp(v, ...T.gates)) + 9.6 / LONG), ahead) : null;
const eyes = [0, 1, 2, 3].map(() => V()), looks = [0, 1, 2, 3].map(() => V()), q = V();
const hermite = (p, x, k, t, n) => { const [x0, x1, x2, x3] = x, d = x2 - x1, m1 = (p[2] - p[0]) / (x2 - x0 || 1) * d, m2 = (p[3] - p[1]) / (x3 - x1 || 1) * d, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p[2] + (t3 - t2) * m2; };
export function shoot(v, o, cam) {
  let k = 0; while (k < SHOTS.length - 2 && v >= SHOTS[k + 1][0]) k++;
  const ids = [Math.max(0, k - 1), k, k + 1, Math.min(SHOTS.length - 1, k + 2)], xs = ids.map((i) => SHOTS[i][0]), t = clamp((v - xs[1]) / (xs[2] - xs[1]));
  ids.forEach((id, i) => { const s = SHOTS[id], f = (from, by, to) => { const at = base(from, o, v); if (at) to.copy(at); else to.set(...from); to.add(q.set(...by)); }; f(s[1], s[2], eyes[i]); f(s[3], s[4], looks[i]); });
  // A shot tied to him and one tied to a place can be far apart in the middle of a fall. Don't let the curve swing past them.
  for (const c of ["x", "y", "z"]) { for (const [set, to] of [[eyes, cam.eye], [looks, cam.look]]) { const p = set.map((e_) => e_[c]), lo = Math.min(p[1], p[2]), hi = Math.max(p[1], p[2]), room = (hi - lo) * .12; p[0] = clamp(p[0], lo - (hi - lo) - 3, hi + (hi - lo) + 3); p[3] = clamp(p[3], lo - (hi - lo) - 3, hi + (hi - lo) + 3); to[c] = hermite(p, xs, c, t); } }
  const e_ = t * t * (3 - 2 * t); cam.fov = lerp(SHOTS[k][5], SHOTS[k + 1][5], e_); cam.side = lerp(SHOTS[k][6], SHOTS[k + 1][6], e_); return cam;
}
