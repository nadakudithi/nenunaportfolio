import * as THREE from "three";
import { BLUE, RED, blade, bolts, fires, flying, raider, reach } from "./arms";
import { hulk, shrike } from "./shrike";
import { bake } from "./bake";
import { clamp, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { giant, rocks } from "./life";
import { SIZE } from "./pilot";
import { metal } from "./props";
import { BOX, decal, hazard, shaft, throws } from "./surface";
import { raid as WHEN } from "../content";

/*
  The raid. He's barely out of the wormhole with five deliveries on board when
  somebody comes to take them off him: three fighters, then the ship they came
  from. It catches him and pulls him in, so he settles it in their hangar.

  A film of eighteen shots on its own clock of seconds (content.js has which of
  those seconds we keep: seconds(t) is the clock everybody moves by, clock(t) how
  long we've really been watching). The first and last few
  seconds are filmed by the usual camera, on the usual path, so there's no join
  either side of it. Everybody's movements are worked out from the clock alone:
  where they stand, where their blade is, and where every bolt starts and ends.
*/

const OPEN = 5.6, SHUT = 56.4, { from: FROM, a: T1, b: T2, to: TO, keep: KEEP } = WHEN;
const PIECES = []; KEEP.reduce((x, [a, b]) => { PIECES.push([x, a, b]); return x + b - a; }, 0);
export const LONG = KEEP.reduce((x, [a, b]) => x + b - a, 0);
const seenAt = (s) => { const p = PIECES.find(([, , b]) => s < b); return p ? p[0] + Math.max(0, s - p[1]) : LONG; }, kept = (s) => KEEP.some(([a, b]) => s >= a && s <= b);
const MARKS = [[FROM, 0], [T1, seenAt(OPEN)], [T2, seenAt(SHUT)], [TO, LONG]];
const table = (k, x, p, q) => { let i = 0; while (i < k.length - 2 && x >= k[i + 1][p]) i++; const a = k[i], b = k[i + 1]; return a[q] + (b[q] - a[q]) * clamp((x - a[p]) / (b[p] - a[p])); };
export const at = (s) => table(MARKS, seenAt(s), 1, 0);
export const clock = (t) => table(MARKS, t, 0, 1);
export const seconds = (t) => { const x = clock(t); let i = PIECES.length - 1; while (i > 0 && x < PIECES[i][0]) i--; const [x0, a, b] = PIECES[i]; return Math.min(b, a + x - x0); };
export const take = [FROM, TO, LONG, MARKS, .2];

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), bump = (a, b, c, d, s) => smooth(a, b, s) * smooth(d, c, s);
// Smoothly through [time, a, b, c…].
const keyed = (k, s) => { let i = 0; while (i < k.length - 2 && s >= k[i + 1][0]) i++; const a = k[i], b = k[i + 1], u = smooth(a[0], b[0], s); return a.slice(1).map((v, n) => lerp(v, b[n + 1], u)); };

// Three places, well away from the route and from each other.
const SKY = V(-60, 190, -60), DEEP = V(-60, 250, -300), HALL = V(-60, 330, -60);
const hall = (x, y, z) => V(x, y, z).add(HALL), deep = (x, y, z) => V(x, y, z).add(DEEP);

// ---- In the air ----
const SPEED = 24, CHASE = [OPEN, 9.2, 11.2, 15, 18.4], GATE = 12.7, HIT1 = 13.7, HIT2 = 17.25, HIT3 = 17.8;
const line = (s) => V(4 * Math.sin((s - 5.6) * .8) + 1.5 * Math.sin(s * 1.7), 2 * Math.sin(s * 1.1 + 1) + .8 * Math.sin(s * 2.3), -SPEED * (s - 5.6)).add(SKY);
const heading = (path, s, roll, e = .05) => { const p = path(s), a = path(s - e), b = path(s + e), f = b.clone().sub(a).normalize(), side = (a.x + b.x - 2 * p.x) / (e * e), m = new THREE.Matrix4().lookAt(a, b, UP), q = new THREE.Quaternion().setFromRotationMatrix(m); return { p, f, q: q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), clamp(-side * .085, -1.1, 1.1) + roll)) }; };
// Over once on the way, then on its side to get between two rocks.
const mine = (s) => heading(line, s, -Math.PI * 2 * smooth(7, 8.3, s) + 1.5 * bump(12.05, 12.5, 12.85, 13.4, s));
// How far behind him each of them is, in seconds; he brakes, and they aren't behind him any more.
const LAG = [.5, .72, .9], SIDE = [[-1.9, .9], [2.3, 1.5], [-.4, 2.9]];
const theirs = (k, s) => { const lag = k ? lerp(LAG[k], k === 1 ? -.85 : -1.15, smooth(15.45, 16.75, s)) : LAG[0], [x, y] = SIDE[k], pass = k ? bump(15.4, 16, 16.3, 17, s) : 0, off = k === 2 ? smooth(17.1, 18.2, s) : 0, o = V(x * (1 + pass * .35) + Math.sin(s * 1.9 + k * 2) * .5 - off * 9, y + pass * .8 + Math.sin(s * 2.3 + k) * .35 + off * 6, 0); const path = (q) => line(q - lag).add(o); return heading(path, s, k === 1 ? .5 * pass : -off * 1.4); };

// ---- The ship, wherever it isn't on the route ----
const BELLY = 9, NOSE = (s) => lerp(12, -64, 1 - (1 - clamp((s - 18.7) / 4.1)) ** 1.8), MOUTH = 31;     // their ship: how high over us, where its nose has got to, and the way in
const caught = (s) => { const u = clamp((s - 18.4) / 3.9), z = lerp(5, NOSE(23) + MOUTH, 1 - (1 - u) ** 1.7), k = smooth(21.1, 23.2, s); return V(1.3 * (1 - u) + Math.sin(s * 9) * .12 * bump(20.4, 20.8, 22, 22.6, s), 2.2 + 3.4 * k + Math.sin(s * 1.5) * .3 * (1 - k), z).add(DEEP); };
const away = (s) => { const u = clamp((s - 53.1) / 2.9), k = u * u * (1.6 - .6 * u); return V(lerp(0, 5.2, k), lerp(BELLY + 2, .9, Math.min(1, k * 1.5)), lerp(NOSE(23) + MOUTH, NOSE(23) - 24, k)).add(DEEP); };
const PARKED = hall(.5, .6, 8.6);

// ---- On foot ----
/*
  The duel is danced round a point: [when, where the point is, how far apart they
  are, and which way round they've got to].
*/
const RING = [[38.8, 0, -1.9, 2.2, 0], [40.1, 0, -2, .86, .05], [40.95, 0, -1.75, .83, .3], [41.55, .1, -1.75, .84, .5], [42.15, .1, -2.1, .85, .75], [43.1, .1, -2.3, .72, .85], [45.5, .1, -2.35, .68, 1.35], [45.95, .1, -2.3, 1.3, 1.45], [46.6, .05, -2.3, 1.05, 1.75], [47.35, 0, -2.2, .86, 2.2], [47.95, 0, -2, .84, 2.55], [48.45, 0, -1.75, .84, 2.85], [49.05, 0, -1.55, .84, 3.05], [49.75, 0, -1.3, 1.3, 3.12], [53.2, 0, -1.3, 1.32, 3.14]];
const HIS = [[22, 0, 4], [29.2, 0, 4], [31.8, -.1, 3.2], [34.6, 0, 2.5], [38.8, 0, 2]], CHIEF = [[34.6, 0, -14.4], [35.4, 0, -14.2], [37, 0, -11.6], [38.8, 0, -9.8]];
const BIG = SIZE * 1.17, tall = [SIZE, BIG];
const stand = (i, s) => {
  if (s < 38.8) { const [x, z] = keyed(i ? CHIEF : HIS, s), way = i ? 1 : -1; return { p: hall(x, 0, z), f: V(0, 0, way), r: V(-way, 0, 0), yaw: i ? Math.PI : 0 }; }
  const [x, z, d, turn] = keyed(RING, s), k = i ? 1 : -1, f = V(Math.sin(turn), 0, -Math.cos(turn)); return { p: hall(x, i ? 0 : .34 * Math.sin(Math.PI * clamp((s - 46.2) / 1.15)), z).addScaledVector(f, k * d / 2), f: f.clone().multiplyScalar(-k), r: V(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(-k), yaw: -turn + (i ? Math.PI : 0) };
};
const middle = (s) => { const [x, z, , turn] = keyed(RING, s); return { p: hall(x, 0, z), f: V(Math.sin(turn), 0, -Math.cos(turn)), r: V(Math.cos(turn), 0, Math.sin(turn)) }; };
// From somebody's own right, up and forward to the world, and back.
const out = (w, k, [r, u, f]) => w.p.clone().addScaledVector(w.r, r * k).addScaledVector(UP, u * k).addScaledVector(w.f, f * k);

/*
  Where the blades are. Every blow is worked out from where the two of them
  meet: each one's hilt is held somewhere sensible and its blade is pointed
  through that spot, so they really do cross there. In between, wind-ups.
*/
const BLOWS = [
  { t: 40.3, by: 1, how: "high" }, { t: 40.95, by: 1, how: "right" }, { t: 41.55, by: 0, how: "left" }, { t: 42.15, by: 0, how: "right" }, { t: 43.1, by: 1, how: "high", till: 45.5 },
  { t: 46.6, by: 1, how: "low", miss: true }, { t: 47.35, by: 0, how: "high" }, { t: 47.95, by: 0, how: "right" }, { t: 48.45, by: 0, how: "left" }, { t: 49.05, by: 0, how: "rise" }
];
const WIND = { high: [[.07, .9, .0], [.12, .45, -.88]], right: [[.2, .66, .05], [.86, .42, -.3]], left: [[-.13, .68, .07], [-.86, .42, -.3]], low: [[.19, .46, .06], [.88, -.3, -.35]], rise: [[.17, .44, .04], [.6, -.55, -.58]] };
const MEET = { high: [0, .67, .0], right: [.13, .52, 0], left: [-.13, .52, 0], low: [-.1, .1, .3], rise: [.03, .47, .13] };
const HOLD = [[.03, .6, .17], [-.12, .92, .36]];
const cross = (e) => { const m = middle(e.t), way = e.by ? -1 : 1, [r, u, f] = MEET[e.how]; return m.p.clone().addScaledVector(UP, u).addScaledVector(m.r, r * way).addScaledVector(m.f, f * way); };
const aimed = (i, s, hilt, point) => { const w = stand(i, s), d = point.clone().sub(out(w, tall[i], hilt)).normalize(); return [d.dot(w.r), d.y, d.dot(w.f)]; };

// What's shot at him, when it gets to him, and what he does with it. to: a machine by number, or somewhere in the hall.
const POST = [[-2.7, -3.9], [-1.25, -4.7], [.35, -4.2], [1.7, -4.8], [2.9, -3.8]];
const SHOTS = [
  { t: 29.85, by: 1, at: [.2, .72, .3], to: [3.4, 5, -7] }, { t: 30.3, by: 3, at: [-.2, .62, .3], to: 3 }, { t: 30.75, by: 0, at: [.17, .9, .27], to: [-7.6, 2.4, -3] }, { t: 31.15, by: 4, at: [-.12, .5, .32], to: 4 }, { t: 31.6, by: 2, at: [.22, .6, .3], to: [2.2, .02, -2.6] },
  { t: 32.35, by: 0, at: [-.2, .84, .28], to: 0 }, { t: 32.75, by: 1, at: [.2, .66, .3], to: [7.1, 1.7, -6.4] }, { t: 33.15, by: 2, at: [-.16, .56, .32], to: [-3.6, 5.2, -5] }, { t: 33.55, by: 1, at: [.14, .92, .26], to: 1 }, { t: 34, by: 2, at: [-.22, .68, .28], to: 2 }
];
const BACK = 17, REPLY = 21, muzzle = (k) => hall(POST[k][0], .43, POST[k][1] + .36), struck = (k) => hall(POST[k][0], .36, POST[k][1]);
const parry = (q) => out(stand(0, q.t), SIZE, q.at), answers = SHOTS.map((q) => { const from = parry(q), to = typeof q.to === "number" ? struck(q.to) : hall(...q.to); return { ...q, from, to, end: q.t + from.distanceTo(to) / REPLY }; });
const DOWN = POST.map((_, k) => answers.find((a) => a.to.equals(struck(k)))?.end ?? 99);
const wild = Array.from({ length: 13 }, (_, i) => { const t = 28.95 + i * .43, k = [0, 2, 4, 1, 3][i % 5]; return { t, k, from: muzzle(k), to: hall((rand(i + 3) > .5 ? 1 : -1) * (.45 + rand(i) * 1.6), .1 + rand(i + 7) * 1.7, 5.4 + rand(i + 9) * 2) }; }).filter((b) => b.t < DOWN[b.k] - .15);

const KEYS = [0, 1].map((i) => {
  const k = i ? [[34, [.17, .43, .03], [.3, -.88, .36]], [37.9, [.17, .43, .03], [.3, -.88, .36]], [38.6, [.13, .58, .15], [.28, .92, -.2]], [39.3, ...HOLD]] : [[22, [.17, .42, .05], [.3, -.8, .5]], [26.4, [.17, .42, .05], [.3, -.8, .5]], [27.1, [.14, .56, .17], [.16, .97, .16]], [28.2, [.13, .57, .17], [.14, .97, .18]], [28.8, ...HOLD]];
  if (!i) { SHOTS.forEach((q) => { const h = [q.at[0] * .3, .58, .16]; k.push([q.t, h, aimed(0, q.t, h, parry(q)), "hit"]); }); k.push([34.9, ...HOLD], [35.6, [.15, .48, .14], [.5, .78, .38]], [38.2, [.15, .48, .14], [.5, .78, .38]], [39, ...HOLD]); }
  BLOWS.forEach((e, n) => {
    const last = k[k.length - 1][0], C = cross(e), wind = Math.max(e.t - .3, last + .12);
    if (e.by === i) { k.push([wind, ...WIND[e.how]]); const h = { high: [.01, .72, .2], right: [.1, .6, .17], left: [-.07, .6, .18], low: [.02, .42, .18], rise: [.05, .56, .19] }[e.how], d = aimed(i, e.t, h, C); k.push([e.t, h, d, "hit"], [e.till || e.t + .07, h, e.till ? aimed(i, e.till, h, middle(e.till).p.addScaledVector(UP, .67)) : d]); if (e.how === "low") k.push([e.t + .2, [-.14, .5, .1], [-.9, .1, -.35]]); }
    else if (!e.miss) { const h = e.how === "high" ? [-.02, .66, .18] : e.how === "rise" ? HOLD[0] : [e.how === "right" ? -.06 : .07, .58, .17], d = e.how === "rise" ? [0, .97, .22] : aimed(i, e.t, h, C); k.push([Math.max(e.t - .24, last + .1), h, [d[0] * .4, .9, .1]], [e.t, h, d], [e.till || e.t + .07, h, e.till ? aimed(i, e.till, h, middle(e.till).p.addScaledVector(UP, .67)) : d]); }
    const next = BLOWS[n + 1]; if (!next || next.t - (e.till || e.t) > .8) k.push([(e.till || e.t) + .4, ...HOLD]);
  });
  if (!i) { k.pop(); k.push([49.3, [.09, .84, .08], [-.1, .97, -.2]], [49.8, [.1, .7, .14], [.2, .9, .3]], [50.3, [.13, .63, .2], [-.12, -.04, 1]], [52.4, [.13, .63, .2], [-.12, -.04, 1]], [53.2, [.17, .46, .06], [.3, .7, .5]]); }
  else { k.pop(); k.push([49.5, [.1, .52, .12], [.4, .8, .2]], [53.2, [.12, .4, .08], [.5, .6, .4]]); }
  return k;
});
const hA = V(0, 0, 0), dA = V(0, 0, 0), hB = V(0, 0, 0), dB = V(0, 0, 0);
const sword = (i, s) => { const K = KEYS[i]; let n = 0; while (n < K.length - 2 && s >= K[n + 1][0]) n++; const a = K[n], b = K[n + 1], x = clamp((s - a[0]) / Math.max(.001, b[0] - a[0])), u = b[3] === "hit" ? x ** 2.1 : x * x * (3 - 2 * x), mix = (p, q) => p.map((v, j) => lerp(v, q[j], u)); return { h: mix(a[1], b[1]), d: mix(a[2], b[2]) }; };
const swords = [0, 1].map((i) => (s, h, d) => { const { h: hl, d: dl } = sword(i, s), w = stand(i, s), k = tall[i], shake = bump(43.12, 43.3, 45.3, 45.5, s) * .012; h.copy(w.p).addScaledVector(w.r, hl[0] * k).addScaledVector(UP, hl[1] * k).addScaledVector(w.f, hl[2] * k); d.set(0, 0, 0).addScaledVector(w.r, dl[0] + Math.sin(s * 61 + i) * shake).addScaledVector(UP, dl[1] + Math.sin(s * 47) * shake).addScaledVector(w.f, dl[2]).normalize(); });
const drawn = (i, s) => (i ? smooth(37.25, 37.65, s) * smooth(49.2, 49.06, s) : smooth(27.4, 27.75, s) * smooth(52.75, 52.45, s));

// How far each has walked, so their feet keep up with them.
const walked = [0, 1].map((i) => { const N = 1700, a = new Float32Array(N + 1); let p = stand(i, 22).p, z = 0; for (let j = 1; j <= N; j++) { const q = stand(i, 22 + j * .02).p, d = Math.hypot(q.x - p.x, q.z - p.z); z += d > .5 ? 0 : d; a[j] = z; p = q; } return (s) => { const x = clamp((s - 22) / .02, 0, N - 1.001), j = Math.floor(x); return { gone: lerp(a[j], a[j + 1], x - j), pace: (a[Math.min(N, j + 8)] - a[Math.max(0, j - 8)]) / .32 }; }; });

// Each time a foot comes down: his, the captain's (heavier), and the crew's as they line up.
const FEET = [0, 1].flatMap((i) => { const list = [], long = [.24, .3][i]; let n = Math.floor(walked[i](23).gone / long); for (let s = 25.8; s < 53; s += .02) { const { gone, pace } = walked[i](s), k = Math.floor(gone / long); if (k !== n) { n = k; if (pace > .12 && !(i === 0 && s > 46.2 && s < 47.3) && !(i && s < 35)) list.push([s, "step", i ? { on: "polished", heavy: 1, far: s < 38.8 ? .5 : .1, pan: .2 } : { on: "polished", pan: -.08 }]); } } return list; }).concat(Array.from({ length: 16 }, (_, k) => [23.55 + k * .125 + rand(k) * .04, "step", { on: "polished", heavy: .3, far: .6, pan: (k % 4 - 1.5) * .3 }]));

// ---- Every bolt there is ----
const bent = (o) => V(...o), hits = [], booms = [];
const air = [], ours = [], floor = [], back = [];
const schedule = (route) => {
  // From behind, over our heads, while the usual camera's still watching.
  [1.35, 1.5, 1.95, 2.1, 2.5, 2.65, 3.2, 3.4, 3.9, 4.35, 4.5, 4.85, 5.05, 5.3].forEach((t, i) => { const p = route(t), side = i % 4 < 2 ? 1 : -1; air.push({ t, from: p.clone().add(bent([side * (3.2 + rand(i) * 4.5), 2.6 + rand(i + 5) * 3, 11])), to: p.clone().add(bent([-side * (2 + rand(i + 2) * 9), (rand(i + 8) - .7) * 9, -80])), v: 80 }); });
  { const t = 4.62, p = route(t + .16); air.push({ t, from: p.clone().add(bent([2.6, 2.4, 13])), to: p.clone().add(bent([1.05, .1, .4])), v: 80 }); hits.push({ t: t + .17, at: p.clone().add(bent([1.05, .1, .4])), size: 1.5, way: V(.4, .5, .6) }); }
  // Through the rocks.
  for (let s = 5.75, i = 0; s < 15.3; s += .19 + rand(i) * .12, i++) { const k = i % 3; if (k === 0 && s > HIT1 - .1) continue; const g = theirs(k, s), v = 95, aim = mine(s + g.p.distanceTo(line(s)) / v), a = rand(i + 4) * 6.283, miss = .8 + rand(i + 6) * 1.1, to = aim.p.add(bent([Math.cos(a) * miss, Math.sin(a) * miss, 0])), from = g.p.clone().addScaledVector(g.f, 1.6).add(bent([(i % 2 ? 1.02 : -1.02), -.07, 0])), way = to.clone().sub(from).normalize(); air.push({ t: s, from, to: to.addScaledVector(way, 34), v }); }
  // His go.
  for (let j = 0; j < 9; j++) { const t = 16.72 + j * .1, m = mine(t), tgt = theirs(j < 6 ? 1 : 2, t + .24), wing = V((j % 2 ? 1 : -1) * 1.5, 0, -.2).applyQuaternion(m.q).add(m.p), to = tgt.p.clone().add(bent([(rand(j) - .5) * .7, (rand(j + 3) - .5) * .7, 0])); ours.push({ t, from: wing, to: j === 5 || j === 8 ? to : to.add(to.clone().sub(wing).normalize().multiplyScalar(30)), v: 105 }); }
  booms.push({ t: HIT1, at: theirs(0, HIT1).p, size: 2.6, long: 1.7 }, { t: HIT2, at: theirs(1, HIT2).p, size: 2.7, long: 1.6, ring: true }, { t: HIT3 + .05, at: theirs(2, HIT3 + .05).p, size: 2.3, long: 1.6 });
  // In the hall.
  SHOTS.forEach((q) => { const to = parry(q), from = muzzle(q.by); floor.push({ t: q.t - from.distanceTo(to) / BACK, from, to, v: BACK, by: q.by }); hits.push({ t: q.t, at: to, size: .42, glow: .8, way: V(0, .3, -.8) }); });
  answers.forEach((a) => { back.push({ t: a.t, from: a.from, to: a.to, v: REPLY }); hits.push({ t: a.end, at: a.to, size: .6 }); }); wild.forEach((b) => { floor.push({ t: b.t, from: b.from, to: b.to, v: BACK, by: b.k }); hits.push({ t: b.t + b.from.distanceTo(b.to) / BACK, at: b.to, size: .5 }); });
  BLOWS.forEach((e) => { if (e.miss) return; const at_ = cross(e); hits.push({ t: e.t, at: at_, size: e.how === "rise" ? .8 : .55, way: V(0, .5, 0), glow: 1.2 }); if (e.till) for (let s = e.t + .14, i = 0; s < e.till; s += .15, i++) hits.push({ t: s, at: middle(s).p.addScaledVector(UP, .67), size: .3 + rand(i) * .16, way: V((rand(i + 1) - .5) * 1.4, .4, (rand(i + 2) - .5) * 1.4), glow: .7 }); });
  // What he's started: a pipe in the wall, and then everything that pipe was for.
  booms.push({ t: answers[6].end, at: hall(7, 1.7, -6.4), size: 1.1, long: 1.5 }, { t: 49.9, at: hall(6.6, 2.2, -8.5), size: 1.3, long: 1.6 }, { t: 51.2, at: hall(-6.6, 2.6, -9.4), size: 1.7, long: 1.7 }, { t: 52, at: hall(3, 3.4, -12), size: 2.2, long: 1.7 }, { t: 52.6, at: hall(-3, 1.4, -11.4), size: 1.9, long: 1.6 });
  const n = NOSE(23); [[53.2, 7, 12, 70, 5], [53.6, -11, 11, 48, 6], [54, 10, 10, 26, 6], [54.5, -6, 11, 88, 8], [54.9, 3, 9, 52, 8], [55.4, -9, 10, 22, 8], [55.7, 9, 12, 62, 11], [56, 0, 12, 40, 15]].forEach(([t, x, y, z, size], i) => booms.push({ t, at: deep(x, y, n + z), size, long: 2.2, ring: i === 7 }));
  hits.sort((a, b) => a.t - b.t); booms.sort((a, b) => a.t - b.t);
};

// ---- The cameras ----
const CUTS = [];
const filming = () => {
  const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), arr = (v) => v.toArray();
  const shot = (a, b, f, { steps = 1, ...rest } = {}) => { const bit = KEEP.map(([p, q]) => [Math.max(a, p), Math.min(b, q)]).find(([p, q]) => q - p > .05); if (!bit) return null; const keys = []; for (let i = 0; i <= steps; i++) { const s = lerp(bit[0], bit[1], i / steps), u = (s - a) / (b - a), [c, l] = f(u, s); keys.push([at(s), ...(c.isVector3 ? arr(c) : c), ...(l.isVector3 ? arr(l) : l)]); } CUTS.push(a); return { id: CUTS.length, from: at(bit[0]), to: at(bit[1]), keys, hard: true, wide: .3, floor: a >= 23 && a < 53 ? HALL.y + .09 : undefined, ...rest }; };
  const by = (s, o, t = 0) => line(s + t).add(V(...o)), H = (a, b, la, lb, o) => (k) => [hall(...mix(a, b, k)), hall(...mix(la, lb, k))];
  const ring = (s, side, on, up) => { const m = middle(s); return m.p.addScaledVector(m.r, side).addScaledVector(m.f, on).addScaledVector(UP, up); };
  const inside = (s, o) => { const m = mine(s); return V(...o).applyQuaternion(m.q).add(m.p); }, tilt = NOSE(23);
  return [
    // Backing away in front of him, with all three behind.
    shot(OPEN, 9.2, (k, s) => [by(s, mix([2.4, .5, -5.4], [1.1, 1, -4.6], k)), by(s, mix([-.5, .5, 4], [-.4, .7, 4], k))], { steps: 24, fov: 46 }),
    shot(9.2, 11.2, (k, s) => [inside(s, mix([.16, .66, -2.05], [.06, .62, -1.9], k)), inside(s, mix([.0, .36, -.6], [0, .36, -.6], k))], { steps: 22, fov: 32 }),
    // In among them.
    shot(11.2, 15, (k, s) => [by(s, mix([1.6, 2.5, 0], [.4, 2, 0], k), -.86), by(s, [0, .5, 0], .25)], { steps: 26, fov: 58 }),
    shot(15, 18.4, (k, s) => [by(s, mix([1.9, 1.3, 6.2], [.9, 1.5, 6.4], k)), by(s, mix([-.2, .5, -6], [0, .9, -10], smooth(0, .5, k)))], { steps: 24, fov: 52 }),
    // And then the sky goes dark.
    shot(18.4, 23, (k, s) => { const p = caught(s), z = p.z + lerp(5, 11.5, k); return [V(DEEP.x + lerp(-1, -2.6, k), DEEP.y + lerp(1.6, -.4, k), z), V(lerp(p.x, DEEP.x, .4), p.y + lerp(1.2, 2.6, smooth(.05, .6, k)), p.z - 3)]; }, { steps: 14, fov: 58 }),
    shot(23, 25.7, H([-3.5, 1.3, -8.8], [-2.7, .82, -7.7], [.1, 1.05, 6], [0, .72, 6]), { steps: 6, fov: 40 }),
    shot(25.7, 29.2, H([.75, .1, 2.15], [.42, .2, 2.5], [.02, .52, 4], [.02, .46, 4]), { steps: 6, fov: 38 }),
    shot(29.2, 32, H([1.15, .66, -6.7], [.72, .6, -6.3], [-.02, .47, 3.3], [-.08, .45, 3]), { steps: 4, fov: 21 }),
    shot(32, 33.4, H([.85, .42, 1.15], [.62, .4, 1.4], [-.02, .5, 2.9], [-.05, .5, 2.8]), { steps: 4, fov: 38 }),
    shot(33.4, 34.6, H([-.55, .24, -1.7], [-.2, .28, -2.1], [-.25, .42, -4.6], [-.1, .36, -4.6]), { steps: 4, fov: 36 }),
    shot(34.6, 37, H([-.5, .5, 3.9], [-.36, .5, 3.3], [.02, .72, -12], [-.02, .5, -12]), { steps: 4, fov: 18 }),
    shot(37, 38.8, H([.7, .2, -8.5], [.5, .3, -8.2], [.02, .55, -11.2], [.04, .56, -10]), { steps: 4, fov: 36 }),
    // The duel. Always from the same side of the two of them, however far round they go.
    shot(38.8, 43.1, (k, s) => [ring(lerp(38.8, s, .8), lerp(2.35, 1.75, k), .1, lerp(.62, .46, k)), ring(s, 0, .02, .43)], { steps: 24, fov: 38 }),
    shot(43.1, 45.55, (k, s) => [ring(s, lerp(1.05, .82, k), lerp(-.22, .16, k), .54), ring(s, 0, .02, .56)], { steps: 12, fov: 34 }),
    shot(45.55, 47.2, (k, s) => [ring(s - .12, 1.9, lerp(.5, .1, k), .14), ring(s, 0, -.05, lerp(.44, .56, k))], { steps: 16, fov: 46 }),
    shot(47.2, 49.35, (k, s) => [ring(s - .15, lerp(1.6, 1.35, k), lerp(-.5, -.2, k), lerp(.8, .5, k)), ring(s, 0, 0, .44)], { steps: 20, fov: 42 }),
    shot(49.35, 51.1, (k, s) => [ring(s, lerp(1.75, 1.5, k), lerp(-.7, -.5, k), .5), ring(s, 0, .06, .36)], { steps: 6, fov: 38 }),
    shot(51.1, 53.1, (k, s) => [ring(s, lerp(.5, .42, k), lerp(1.2, 1.05, k), .34), ring(s, -.02, -.6, .5)], { steps: 4, fov: 36 }),
    shot(53.1, SHUT, (k) => [deep(...mix([10.5, -1.5, tilt - 22], [8.6, -3, tilt - 27], k)), deep(...mix([0, 7.5, tilt + 26], [1, 6, tilt + 18], k))], { steps: 5, fov: 50 })
  ].filter(Boolean);
};

// ---- Their hangar ----
function hangar() {
  const g = new THREE.Group(), W = 8, H = 5.6, Z0 = -13, Z1 = 15, mid = (Z0 + Z1) / 2, long = Z1 - Z0, floorM = metal("#15171e", .55, .3, {}, { wear: 0, grime: .5, scale: .16, mirror: 1 }), wall = metal("#2c2f39", .7, .45, {}, { wear: .7, grime: .9, scale: .22 }), dark = metal("#14161d", .7, .5, {}, { grime: .8, scale: .25 }), t = new THREE.Group(), box = (mat, at_, size, rot) => mesh(BOX, mat, at_, rot, size);
  const ground = box(floorM, [0, -.1, mid], [W * 2, .2, long]); g.add(ground);
  g.add(swarm(BOX, metal("#0b0c11", .4, .8), 34, (i, o) => { const across = i < 14; o.position.set(across ? 0 : (i - 24) * 1.6, .001, across ? Z0 + 1 + i * 2 : mid); o.scale.set(across ? W * 2 : .022, .004, across ? .022 : long); }));
  [-1, 1].forEach((k) => { t.add(box(dark, [k * (W + .4), H / 2, mid], [.6, H, long]), box(wall, [k * (W - .1), .3, mid], [.6, .6, long]), box(wall, [k * (W - .35), H - .4, mid], [1, .7, long])); for (let i = 0; i < 8; i++) t.add(box(wall, [k * (W - .2), H / 2, Z0 + 1.6 + i * 3.5], [.8, H, .5]), box(wall, [k * (W - 1), H - .75, Z0 + 1.6 + i * 3.5], [1.5, .3, .5], [0, 0, k * -.6])); for (let i = 0; i < 3; i++) t.add(mesh(new THREE.CylinderGeometry(.1, .1, long, 14), i === 1 ? metal("#6b1b14", .5, .45) : wall, [k * (W - .28), 1.1 + i * .3, mid], [Math.PI / 2, 0, 0])); });
  t.add(box(dark, [0, H + .2, mid], [W * 2, .5, long])); for (let i = 0; i < 7; i++) t.add(box(wall, [0, H - .2, Z0 + 2.6 + i * 4], [W * 2, .5, .5]));
  // The far wall, with a door in the middle of it, and what's on the other side.
  t.add(box(wall, [-5, H / 2, Z0 - .2], [6.2, H, .7]), box(wall, [5, H / 2, Z0 - .2], [6.2, H, .7]), box(wall, [0, 4.4, Z0 - .2], [4, 2.6, .7]), box(dark, [-2, 1.5, Z0 + .2], [.4, 3.2, .3]), box(dark, [2, 1.5, Z0 + .2], [.4, 3.2, .3]), box(dark, [0, 3.2, Z0 + .2], [4.4, .4, .3]), box(dark, [0, 1.5, Z0 - 6], [4.4, 3.4, .3]), box(dark, [-2.1, 1.5, Z0 - 3], [.3, 3.2, 6]), box(dark, [2.1, 1.5, Z0 - 3], [.3, 3.2, 6]), box(dark, [0, -.1, Z0 - 3], [4.2, .2, 6]), box(dark, [0, 3.16, Z0 - 3], [4.4, .2, 6.2]));
  // Things left about.
  [[-6.4, .5, -9.4, 1.4, 1, 1.6], [-6.1, 1.3, -9.6, .9, .6, 1], [6.3, .45, -10.4, 1.5, .9, 1.4], [6.4, .5, 1.5, 1.2, 1, 2], [-6.5, .4, 4.2, 1.1, .8, 1.5], [-6.4, .45, 6.4, 1.3, .9, 1.2], [6.5, .35, 5, 1, .7, 1]].forEach(([x, y, z, a, b, c], i) => t.add(box(i % 3 === 2 ? metal("#6b1b14", .5, .5, {}, { wear: 1, grime: 1 }) : dark, [x, y, z], [a, b, c], [0, rand(i) * .4 - .2, 0])));
  t.add(mesh(new THREE.CapsuleGeometry(.42, 1.6, 8, 20), wall, [7, 1.7, -6.4], [Math.PI / 2, 0, 0])); bake(t).forEach(([m, geometry]) => g.add(throws(new THREE.Mesh(geometry, m), false)));
  g.add(swarm(BOX, wall, 126, (i, o) => { const k = i % 2 ? 1 : -1, j = Math.floor(i / 2), c = Math.floor(j / 9), r = j % 9; o.position.set(k * (W + .02 - rand(i) * .12), 2.25 + Math.floor(r / 3) * .95, Z0 + 2.5 + c * 3.5 + (r % 3) * .86); o.scale.set(.14, .9, .8); }));
  // Lights: cold ones overhead and down the sides, red for the way they're going.
  g.add(swarm(BOX, glow("#cfe2ff", 3.4), 30, (i, o) => { if (i < 16) { const k = i % 2 ? 1 : -1; o.position.set(k * (W - .63), 2.6, Z0 + 1.6 + Math.floor(i / 2) * 3.5); o.scale.set(.05, 2.6, .06); } else { o.position.set(((i - 16) % 2 ? 1 : -1) * 2.7, H - .5, Z0 + 4.6 + Math.floor((i - 16) / 2) * 4); o.scale.set(1.5, .05, .22); if (i > 27) o.scale.setScalar(.0001); } }));
  const red = glow(RED, 2.6); g.add(swarm(BOX, red, 22, (i, o) => { if (i < 20) { o.position.set((i % 2 ? 1 : -1) * 3.6, .006, Z0 + 2 + Math.floor(i / 2) * 2.6); o.scale.set(.05, .012, 1.5); } else { o.position.set((i % 2 ? 1 : -1) * 1.76, 1.5, Z0 + .22); o.scale.set(.06, 2.9, .06); } }));
  const glare = mesh(new THREE.PlaneGeometry(4, 3), glow("#ff3a20", 1.5), [0, 1.5, Z0 - 5.8]), halo = flare("#ff4a2a", 7, 0, .3); halo.position.set(0, 1.5, Z0 - 2.4); g.add(glare, halo);
  const door = box(wall, [0, 1.5, Z0 + .02], [3.7, 3.1, .22]); door.add(mesh(BOX, glow(RED, 2), [0, 0, .5], [0, 0, 0], [.012, .8, .06])); g.add(door);
  // The open end: a bright frame, and nothing but a skin of light over it.
  g.add(swarm(BOX, glow("#ff8a6a", 3), 3, (i, o) => { o.position.set(i < 2 ? (i ? W - .1 : -W + .1) : 0, i < 2 ? H / 2 : H - .1, Z1); o.scale.set(i < 2 ? .12 : W * 2, i < 2 ? H : .12, .12); }));
  const skin = mesh(new THREE.PlaneGeometry(W * 2, H), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uHit: { value: 0 } }, vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform float uHit; void main() { float e = pow(max(abs(v.x * 2. - 1.), abs(v.y * 2. - 1.)), 9.), r = length((v - vec2(.53, .3)) * vec2(2.8, 1.)); gl_FragColor = vec4(vec3(1., .35, .22) * (e * .5 + .022 + exp(-abs(r - uHit * 1.6) * 16.) * (1. - uHit) * step(.001, uHit) * 1.4), 1.); }` }), [0, H / 2, Z1]); g.add(skin);
  const strip = decal(9, .5, hazard("#b3261c", "#0c0d12"), { px: 1024, worn: .7 }); strip.rotation.x = -Math.PI / 2; strip.position.set(0, .012, 12.9); g.add(strip);
  [[0, H - .5, -2.4], [0, H - .5, 5.6]].forEach((p, i) => { const q = shaft(i ? "#ffd0c0" : "#c8dcff", .7, 3, H - .4, .1); q.position.set(...p); g.add(q); });
  g.lift = (k) => { door.position.y = 1.5 + k * 3; door.visible = k < .98; halo.material.uniforms.uP.value = k * .75; glare.visible = k > .01; }; g.skin = skin.material.uniforms.uHit; return g;
}

/*
  Put it together. route(s) is where the ship is on the usual path, for the two
  ends of the scene that are filmed from there.
*/
export function raid(route, sun) {
  schedule(route);
  const g = new THREE.Group(), film = filming(), inair = new THREE.Group(), carry = hulk(MOUTH, shaft), room = hangar(); room.position.copy(HALL); carry.position.copy(DEEP); g.add(inair, carry, room);
  // Rocks to weave through, and two he only just fits between.
  const gate = mine(GATE), side = V(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), gate.f)), wall = theirs(0, HIT1 + .04).p;
  const field = rocks(110, "#5d6672", (i, p) => {
    if (i < 2) { p.copy(gate.p).addScaledVector(side, (i ? 1 : -1) * 6.3); return 5.2; } if (i === 2) { p.copy(wall).add(V(-3.5, -.7, -1.3)); return 3.1; }
    const s = 5 + rand(i + .2) * 16, a = rand(i + .4) * 6.283, size = .35 + rand(i + .8) ** 3 * 5.5, far = 4.5 + size * 1.5 + rand(i + .6) ** 1.5 * 34; p.copy(line(s)).add(V(Math.cos(a) * far, Math.sin(a) * far * .7, 0)); for (let q = 5; q < 20; q += .1) { const l = line(q), d = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z), need = 3.6 + size * 1.3; if (d < need) { p.x += (p.x - l.x) / (d || 1) * (need - d); p.y += (p.y - l.y) / (d || 1) * (need - d) + .01; } } return size;
  }, { spin: .3 }); inair.add(field);
  const planet = giant(34, sun, ["#b0523a", "#5a2032", "#ffc79a", "#2c1224"], { air: "#ff9a70", ring: ["#ffd0a8", "#8a4a4a"], tilt: .5 }); planet.position.copy(SKY).add(V(70, -14, -330)); inair.add(planet);
  const darts = [0, 1, 2].map(() => { const d = shrike(); g.add(d); return d; });
  const reds = bolts(air, RED, [3.8, .038]), small = bolts(floor, RED, [.62, .014]), blues = bolts(ours, BLUE, [3.6, .042]), sent = bolts(back, RED, [.62, .014]); g.add(reds, small, blues, sent);
  const spray = flying(hits, "#ffd2a0"), fire = fires(booms), blades = [blade(BLUE, .5, swords[0]), blade(RED, .56, swords[1])]; g.add(spray, fire, ...blades);
  const crew = POST.map(() => { const r = raider(); r.group.scale.setScalar(SIZE); g.add(r.group); return r; }), chief = raider(true); chief.group.scale.setScalar(BIG); g.add(chief.group);
  const chips = swarm(BOX, metal("#3a3c46", .6, .5), 54), embers = flare("#ff8a4a", 34, 0, .2); g.add(chips, embers);
  // Three lights that go wherever they're needed, and the lamps in the hangar.
  const lamps = [new THREE.PointLight(BLUE, 0, 7, 1.7), new THREE.PointLight(RED, 0, 7, 1.7), new THREE.PointLight("#ff9a50", 0, 90, 1.6)], key = new THREE.SpotLight("#dfe9ff", 0, 26, .62, .7, 1.5); key.position.copy(hall(2.6, 5.2, -6.5)); key.target.position.copy(hall(0, .2, -1.2)); key.castShadow = true; key.shadow.bias = -.0005; key.shadow.normalBias = .012; key.shadow.radius = 3; key.shadow.camera.near = 1; // A cold edge down one side of everybody in the hangar; or, outside, whatever lights the bottom of their ship.
  const edge = new THREE.PointLight("#9cc0ff", 0, 120, 1.6); g.add(edge); g.add(...lamps, key, key.target);
  const grip = V(0, 0, 0), rest = V(0, 0, 0), hand = V(0, 0, 0), tmp = V(0, 0, 0), sharp = { point: V(0, 0, 0), soft: 0, rack: 0, far: V(0, 0, 0) };
  // Both hands on it, or one. who has arms and a chest; the other hand goes back to hanging by his side.
  const hold = (who, b, k, two) => { who.group.updateMatrixWorld(true); reach(who.chest, who.arms[1], 1, grip.copy(b.hilt).addScaledVector(b.way, -.012)); if (two < .01) return; rest.set(-.2, .02, -.04).applyMatrix4(who.chest.matrixWorld); reach(who.chest, who.arms[0], -1, hand.copy(b.hilt).addScaledVector(b.way, -.062 * k / SIZE).lerp(rest, 1 - two)); };
  const busy = (i, s) => BLOWS.reduce((m, e) => { const u = bump(e.t - .28, e.t, (e.till || e.t) + .1, (e.till || e.t) + .4, s); return e.by === i ? [Math.max(m[0], u), m[1]] : [m[0], Math.max(m[1], u)]; }, [0, 0]);
  const blast = [[4.79, .25, .5], [HIT1, .4, .8], [HIT2, .5, .9], [answers[6].end, .35, .7], [49.9, .3, .9], [51.2, .55, 1], [52, .7, 1.1], [52.6, .7, 1], [53.2, .3, 2.6], [54.9, .5, 1.4], [56, .9, 1.4], [56.8, 1, 2.2], ...BLOWS.filter((e) => !e.miss).map((e) => [e.t, e.how === "rise" ? .3 : .17, .3])];
  const on = (t) => t > FROM && t < TO;
  return {
    group: g, film, key,
    on, cut: (t) => t >= T1 && t < T2,
    room: { at: hall(0, 1.5, -1).toArray(), t: at(30), env: 1.05, dark: 1, inside: (t) => { const s = seconds(t); return s >= 23 && s < 53.1 && t > T1 && t < T2 ? 1 : 0; } },
    mirror: (t) => { const s = seconds(t); return s >= 23 && s < 53.1 ? HALL.y : undefined; },
    heart: (t) => { const s = seconds(t); return s >= OPEN && s < 18.4 ? mine(s).p : s >= 18.4 && s < 23 ? caught(s) : s >= 53.1 && s < SHUT ? away(s) : null; },
    // What the blades are doing, for the sound of them: how much is out, and how fast it's going.
    hum: (t) => { const s = seconds(t); if (t < T1 || t >= T2 || s < 27.3 || s > 52.9) return null; return [0, 1].map((i) => { swords[i](s, hA, dA); hA.addScaledVector(dA, .5); swords[i](s - .03, hB, dB); hB.addScaledVector(dB, .5); return [drawn(i, s) * (i ? .8 : 1), clamp(hA.distanceTo(hB) / .03 / 9)]; }); },
    movers: () => darts.map((d) => [d, 2.6]), rush: (t) => (on(t) && !(seconds(t) >= 23 && seconds(t) < 53.1) ? 1.5 : null),
    // How hard the engines are working, when it isn't the scroll that says so.
    push: (t) => { if (!on(t)) return null; const s = seconds(t); return s < OPEN ? lerp(.5, .95, smooth(1.2, 2.4, s)) : s < 18.4 ? (s > 15.2 && s < 16.2 ? .25 : .95) : s < 23 ? lerp(.9, .2, smooth(20.4, 21.6, s)) : s < 53.1 ? .05 : s < SHUT ? 1 : lerp(1, .35, smooth(57.5, 61.5, s)); },
    shake: (t) => { if (!on(t)) return 0; const s = seconds(t); let k = s < 18.4 && s > OPEN ? .1 : 0; blast.forEach(([a, v, d]) => { if (s >= a && s < a + d) k = Math.max(k, v * (1 - (s - a) / d) ** 2); }); return s > 23 && s < 53.1 ? k * .22 : k; },
    // Two in the whole scene: getting clear of it, and it going up behind us.
    flash: (t) => { const s = seconds(t); return on(t) && s > 55.9 ? .42 * bump(56.05, 56.36, 56.42, 57.2, s) : 0; },
    sharp(t) {
      const s = seconds(t); if (t < T1 || t >= T2 || s < 25.7 || s >= 53.1) return null; let soft = 0;
      if (s < 29.2) { sharp.point.copy(stand(0, s).p).y += .5; soft = .016; } else if (s >= 32 && s < 33.4) { sharp.point.copy(stand(0, s).p).y += .5; soft = .009; } else if (s >= 34.6 && s < 38.8) { sharp.point.copy(stand(1, s).p).y += .6; soft = .02; } else if (s >= 43.1 && s < 45.55) { sharp.point.copy(middle(s).p).y += .6; soft = .02; } else if (s >= 51.1) { sharp.point.copy(stand(0, s).p).y += .5; soft = .02; }
      if (!soft) return null; sharp.soft = soft; return sharp;
    },
    cues: [
      ...FEET,
      ...[1.3, 1.9, 2.5, 3.2, 3.9, 4.4, 4.9].map((s, i) => [s, "bolt", i]), [2.35, "dodge"], [2.85, "dart", 0], [4.1, "dart", 1], [4.79, "scorch"],
      ...Array.from({ length: 17 }, (_, i) => [5.8 + i * .52, "bolt", i]), [6.9, "dodge"], [5.9, "dart", 1], [11.3, "dart", 0], [12.2, "dodge"], [HIT1, "blow", 0], [15.5, "dart", 1], [15.9, "dart", 0], ...[0, 1, 2, 3, 4].map((i) => [16.72 + i * .2, "cannon", i]), [HIT2, "blow", 1], [HIT3 + .05, "blow", 0],
      [18.6, "looming"], [20.5, "tractor"], [23.05, "bayIn"], [24.9, "touchdown"], [27.4, "bladeOn"], 
      ...wild.map((b, i) => [b.t, "rifle", i]), ...SHOTS.flatMap((q, i) => [[floor.find((b) => b.to.equals(parry(q)))?.t ?? q.t - .4, "rifle", i + 3], [q.t, "deflect", i]]), ...DOWN.map((s, i) => [s, "drop", i]), [answers[6].end, "blow", 0],
      [34.7, "blastDoor"], [37.25, "bladeOn", 1], ...BLOWS.flatMap((e, i) => [[e.t - .24, "swing", i], ...(e.miss ? [] : [[e.t, e.how === "rise" ? "sever" : "clash", i]])]), [43.2, "lock"], [46.2, "hop"], [49.9, "blow", 0], [51.2, "blow", 1], [52, "blow", 1], [52.45, "bladeOff"], [52.6, "blow", 0], [53.15, "launchOut"], [54.5, "blow", 1], [56, "doom"]
    ].filter(([s, name]) => kept(s) || kept(s + .2) || name === "bayIn" || name === "launchOut").map(([s, name, n]) => ({ at: at(s), name, n })).sort((a, b) => a.at - b.at),
    // Whatever isn't being filmed isn't there.
    update(t, time, calm) {
      const s = seconds(t), live = on(t), cut = t >= T1 && t < T2, sky = cut && s < 18.4, big = cut && ((s >= 18.4 && s < 23) || s >= 53.1), home = cut && s >= 23 && s < 53.1; g.visible = true;
      inair.visible = sky; carry.visible = big; room.visible = home; if (sky) { field.update(time); planet.update?.(time); }
      reds.set(live && !home ? s : -9); blues.set(sky ? s : -9); small.set(home ? s : -9); sent.set(home ? s : -9); spray.set(live ? s : -9); fire.set(live ? s : -9);
      darts.forEach((d, k) => {
        d.visible = false; if (sky) { if (s > [HIT1, HIT2, HIT3 + .05][k]) return; const q = theirs(k, s); d.visible = true; d.position.copy(q.p); d.quaternion.copy(q.q); d.burn.material.uniforms.uP.value = 1.6 + Math.sin(time * 40 + k) * .2; }
        // Two of them, over our heads, the first we see of anybody.
        else if (live && s < OPEN && k < 2) { const u = clamp((s - [2.9, 4.15][k]) / [1.7, 1.6][k]); if (u <= 0 || u >= 1) return; const w = k ? -1 : 1; d.visible = true; d.position.copy(route(s)).add(V(w * lerp(-1.1, -7, u * u), lerp(3.2, 1.9, u) + u * u * 3 + 0, lerp(16, -75, u ** 1.35))); d.rotation.set(.1, w * u * .3, w * (.3 + u * 1.1)); }
      });
      if (big) { carry.position.copy(DEEP).add(tmp.set(0, BELLY, NOSE(Math.min(s, 23)))); carry.beam.value = s < 23 ? smooth(20.4, 21, s) * (.42 + Math.sin(time * 23) * .05) : 0; }
      if (home) { room.lift(smooth(34.75, 36, s)); room.skin.value = clamp((s - 23.05) / 1.1) * (s < 24.2 ? 1 : 0); }
      blades.forEach((b, i) => { b.visible = home && (i ? s > 34.6 : s > 25); if (b.visible) b.set(s, drawn(i, s), time); });
      crew.forEach((c, k) => {
        c.group.visible = home; if (!home) return; const [x, z] = POST[k], arrive = smooth(23.3 + k * .12, 25.6 + k * .1, s), from = k < 2 ? -1 : 1, gone = (1 - arrive) * 5.5, dead = clamp((s - DOWN[k]) / .55), fall = 1 - (1 - dead) ** 2, me = stand(0, s).p; c.group.position.copy(HALL).add(tmp.set(x + from * gone, 0, z - fall * .34));
        const yaw = Math.atan2(-(me.x - HALL.x - x), -(me.z - HALL.z - z)); c.group.rotation.set(0, lerp(from > 0 ? Math.PI / 2 : -Math.PI / 2, yaw + (yaw < 0 ? Math.PI * 2 : 0) * 0, arrive > .985 ? 1 : smooth(.8, 1, arrive)), 0); if (arrive > .8) c.group.rotation.y = yaw;
        const walking = (1 - smooth(.9, 1, arrive)) * smooth(23, 23.4, s); c.group.rotateX(fall * 1.42); c.group.position.y += fall * .07; c.pose({ walk: gone * 14 + k, stride: walking, split: .22 * arrive * (1 - dead), crouch: .14 * arrive * (1 - dead), lean: .06, twist: -.25 * arrive * (1 - dead), limp: fall }, s + k * 1.7);
        const kick = [...SHOTS.map((q, j) => (q.by === k ? floor[j].t : -9)), ...wild.map((b) => (b.k === k ? b.t : -9))].reduce((m, q) => (s >= q && s < q + .16 ? Math.max(m, 1 - (s - q) / .16) : m), 0), up = arrive * (1 - fall);
        c.gun.position.set(.055, lerp(.44, .645, up), lerp(-.14, -.2, up) + kick * .03); c.gun.rotation.set(lerp(-.7, 0, up) + kick * .08, 0, fall * .6); c.group.updateMatrixWorld(true); if (dead < .3) { reach(c.chest, c.arms[1], 1, tmp.set(0, -.05, .03).applyMatrix4(c.gun.matrixWorld)); reach(c.chest, c.arms[0], -1, tmp.set(0, -.03, -.13).applyMatrix4(c.gun.matrixWorld)); }
        c.spark.position.set(.055, .65, -.56); c.spark.material.uniforms.uP.value = kick * 2.4;
      });
      chief.group.visible = home && s > 34.6; if (chief.group.visible) {
        const w = stand(1, s), { gone, pace } = walked[1](s), [hit, block] = busy(1, s), { h, d } = sword(1, s), low = smooth(49.3, 50.2, s), press = bump(43.1, 43.4, 45.3, 45.6, s); chief.group.position.copy(w.p); chief.group.rotation.set(0, w.yaw, 0);
        chief.pose({ walk: gone / .3 * Math.PI, stride: clamp(pace * .9) * (1 - low) * (s > 38.8 ? .55 : .75), crouch: (s > 39 ? .1 : 0) + hit * .1 + block * .12 - low * .06, lean: hit * .2 - block * .06 + press * .1 + low * .34, twist: (-h[0] * 1.5 - d[0] * .22) * (1 - low), split: (s > 39 ? .2 : 0) * (1 - low) + hit * .2, nod: low * .3, kneel: low, wind: clamp(pace * .6 + hit * .4) }, s);
        hold(chief, blades[1], BIG, smooth(38.7, 39.3, s) * (1 - low)); chief.spark.material.uniforms.uP.value = 0;
      }
      chips.visible = live && s > SHUT; if (chips.visible) { const p = route(s), a = s - 56.7; chips.arrange((i, o) => { const r = 2.6 + rand(i) * 15, th = rand(i + 2) * 6.283, z = 26 + rand(i + 4) * 26 - a * (30 + rand(i + 6) * 34), q = (.05 + rand(i + 8) ** 4 * .7) * smooth(0, .3, a) * smooth(4.6, 3.2, a); o.position.set(p.x + Math.cos(th) * r, p.y + Math.sin(th) * r * .7 + .5, p.z + z); o.rotation.set(s * 2 * rand(i) + i, s * 3 * rand(i + 1), i); o.scale.set(q, q * .3 + 1e-5, q * 1.6); }); }
      embers.material.uniforms.uP.value = 0;
      // The lights, last, now everything's where it is.
      const buzz = 1 + Math.sin(time * 60) * .06; [0, 1].forEach((i) => { const b = blades[i]; lamps[i].intensity = b.visible ? drawn(i, s) * 2.4 * buzz : 0; if (b.visible) lamps[i].position.copy(b.mid); });
      const near = hits.reduce((m, h) => (s >= h.t && s < h.t + .3 && home ? Math.max(m, Math.exp(-(s - h.t) * 14) * h.size) : m), 0), boil = live ? fire.lit.k * fire.lit.size ** 1.5 : 0; lamps[2].intensity = 0;
      if (boil > .05) { lamps[2].position.copy(fire.lit.at); lamps[2].intensity = boil * (home ? 9 : 60); } else if (near > .03) { const h = hits.findLast?.((q) => s >= q.t) || hits[0]; lamps[2].position.copy(h.at); lamps[2].intensity = near * 3; } else if (live && s > SHUT && s < 60) { lamps[2].position.copy(route(s)).add(tmp.set(-3, 4, 22)); lamps[2].intensity = 900 * Math.exp(-(s - SHUT) * 1.15); }
      if (calm) lamps[2].intensity = Math.min(lamps[2].intensity, 2);
      edge.intensity = home ? 26 : big ? 1500 : 0; if (home) edge.position.copy(hall(-4.6, 3.4, -4.6)); else if (big) edge.position.copy(DEEP).add(tmp.set(-11, -9, NOSE(Math.min(s, 23)) + (s < 23 ? 14 : 8)));
      const trouble = s > 49.9 ? .72 + .28 * Math.sin(time * 9) : 1; key.intensity = home ? lerp(95, 62, smooth(34.6, 36, s)) * trouble : 0;
    },
    act(t, time, { ship, pilot, play }) {
      if (!on(t)) return false; const s = seconds(t), k = ship.group;
      const put = ({ p, q }) => { k.position.copy(p); k.quaternion.copy(q); k.updateMatrixWorld(true); }; ship.hatch(0, time); ship.gear(0); ship.steps(0);
      if (s < OPEN || t >= T2) {
        // On the route: over once, out of the way of it.
        const u = smooth(2.3, 3.5, s), j = t < T1 ? bump(2.2, 2.9, 3.2, 4.4, s) : 0, z = t < T1 ? smooth(4.79, 4.86, s) * Math.exp(-Math.max(0, s - 4.86) * 4) : bump(56.5, 56.9, 57.1, 59.4, s) * .3; k.position.x += j * 1.15; k.position.y += j * .35 + z * .12 * Math.sin(s * 19); k.rotateZ((t < T1 ? -Math.PI * 2 * u : 0) + z * .5 * Math.sin(s * 23)); k.updateMatrixWorld(true); pilot.board(k, 1, time); return true;
      }
      if (s < 18.4) { put(mine(s)); pilot.board(k, 1, time); if (s > 9.2 && s < 11.2) pilot.pose({ sit: .98, lean: -.08, head: [.02, bump(9.5, 9.9, 10.4, 10.8, s) * 1.15 - .1 + Math.sin(time * 3) * .05], left: [1.05, .16, .42], right: [1.02 + Math.sin(time * 7) * .05, -.1, .55] }, time); pilot.group.updateMatrixWorld(true); return true; }
      if (s < 23) { const h = heading(caught, s, Math.sin(s * 7) * .1 * bump(20.4, 20.9, 22.4, 23, s), .08); k.position.copy(h.p); k.quaternion.identity(); k.rotateX(.24 * smooth(21, 22.6, s) + .03 * Math.sin(s * 11) * smooth(20.4, 20.8, s)); k.rotateZ(Math.sin(s * 7) * .1 * bump(20.4, 20.9, 22.4, 23, s)); k.updateMatrixWorld(true); pilot.board(k, 1, time); return true; }
      if (s >= 53.1) { put(heading(away, Math.max(53.2, s), 0, .06)); pilot.board(k, 1, time); return true; }
      // Set down in the hangar, nose to the door.
      const down = smooth(23, 25, s); k.position.copy(PARKED).add(tmp.set(-.5 * (1 - down), 1.9 * (1 - down) ** 1.3, 9.5 * (1 - down) ** 1.6)); k.quaternion.identity(); k.updateMatrixWorld(true); ship.gear(smooth(23.2, 24.2, s)); ship.hatch(smooth(25, 25.6, s), time); ship.steps(smooth(25, 25.6, s));
      if (s < 25.7) { pilot.board(k, 1, time); return true; }
      const on_ = pilot.group, w = stand(0, s), { gone, pace } = walked[0](s), { h, d } = sword(0, s), [hit, block] = busy(0, s), hop = w.p.y - HALL.y, ready = smooth(28.2, 28.9, s) * smooth(52.4, 51.8, s), press = bump(43.1, 43.4, 45.3, 45.6, s); on_.visible = true; on_.scale.setScalar(SIZE); on_.position.copy(w.p); pilot.face(w.yaw);
      pilot.pose({ walk: gone / .24 * Math.PI, stride: clamp(pace * 1.1) * .55 * (hop > .02 ? 0 : 1), crouch: ready * .13 + hit * .08 + block * .13 + press * .08 + (hop > .02 ? .3 : 0), lean: hit * .24 - block * .12 - press * .06 + ready * .03, twist: (-h[0] * 1.6 - d[0] * .22) * ready, split: ready * .22 + hit * .16, jet: clamp(hop * 5), head: [smooth(26, 27.2, s) * .02 - (s < 26.8 ? .22 : 0) * smooth(26.8, 26.3, s) - .04 * ready, (h[0] * 1.2 + d[0] * .15) * ready], left: [.02, .16, .3], right: [.1, .14, .3] }, time);
      hold(pilot, blades[0], SIZE, smooth(28.1, 28.8, s) * smooth(50.25, 49.8, s)); on_.updateMatrixWorld(true); return true;
    }
  };
}
