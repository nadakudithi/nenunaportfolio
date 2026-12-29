import * as THREE from "three";
import { BLUE, RED, blade, bolts, fires, flying, raider, reach } from "./arms";
import { bake } from "./bake";
import { comets, inferno, shower, wave } from "./blast";
import { blaze } from "./fire";
import { HOME, along, key } from "./flight";
import { NOISE, T, clamp, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { PACE, SIZE, footOf } from "./pilot";
import { plated, skin } from "./plating";
import { metal } from "./props";
import { hulk, shrike } from "./shrike";
import { PX } from "./sky";
import { DECK } from "./station";
import { BOX, shaft, throws } from "./surface";
import { HOMELEN, launched, siege as WHEN } from "../content";

/*
  The first way this was told, kept at /voyage?fight=parry: in the hangar he stands his
  ground and sends their shots back at them. siege.js is the one we use; the rest of it's the same.

  Home port, the morning it's lost. The place is already being shot at when the
  page opens; their carrier comes over it as we go in. Then they're in the hangar.
  He holds the crew off at the nose of his ship, then fights their captain. With the
  two of them leaning on each other's blades he simply turns his off, and the captain
  goes straight past him: down on the deck, his own blade in the fuel drums. He leaves
  him there and gets out through the thing they came in by. Two fighters come after
  him, one of them gets a wing, and behind them the fire finds the rest of the fuel.

  The stand in the hangar is a film on its own clock of seconds (OPEN to SHUT, with
  the usual camera either side). Everything else goes by the scroll, except the
  battle outside, which goes by the clock on the wall: nothing hangs in the air
  because somebody stopped to read. What only happens once out there (the wing, the
  end of the station) is a fuse: scrolling past lights it, and then it takes its
  own time.
*/

const { from: FROM, a: T1, b: T2, to: TO } = WHEN, OPEN = 2.3, SHUT = 43.8, LONG = 46, MARKS = [[FROM, 0], [T1, OPEN], [T2, SHUT], [TO, LONG]];
const table = (k, x, p, q) => { let i = 0; while (i < k.length - 2 && x >= k[i + 1][p]) i++; const a = k[i], b = k[i + 1]; return a[q] + (b[q] - a[q]) * clamp((x - a[p]) / (b[p] - a[p])); };
const at = (s) => table(MARKS, s, 1, 0), seconds = (t) => table(MARKS, t, 0, 1), U = (n) => n / HOMELEN;
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), bump = (a, b, c, d, s) => smooth(a, b, s) * smooth(d, c, s);
const keyed = (k, s) => { let i = 0; while (i < k.length - 2 && s >= k[i + 1][0]) i++; const a = k[i], b = k[i + 1], u = smooth(a[0], b[0], s); return a.slice(1).map((v, n) => lerp(v, b[n + 1], u)); };

// The hangar floor, measured from between the two sides: +z is home, -z is the way out (at -9.4). The ship stands at S.
const HALL = V(-.5, DECK, -6.6), hall = (x, y, z) => V(x, y, z).add(HALL), S = [0, DECK + .6, 2], DOOR = -9.3;
const HIT = U(5.42), DOOM = U(5.75);
// The end of the station, in seconds from the first of it. NOVA: when it really goes. REACH: how fast the wave is, and when that puts it on top of us.
const NOVA = 1.45, SWIFT = 58, HEART = [0, 3, -4], REACH = NOVA + 1.5;

// ---- Who stands where ----
const OFF = 28.32, FLICK = 29.12, ROOF = 35.2, RUN = [33, 36.7], CLIMB = [36.7, 39.7], DRUMS = [-2.35, 0, -1.72];
const RING = [[20.6, 0, -2, 2.4, 0], [21.6, 0, -2, .86, .1], [22.4, 0, -1.8, .83, .35], [23.2, .1, -1.8, .84, .6], [24, .1, -2.1, .85, .85], [25.7, .1, -2.1, .72, 1], [OFF, 0, -1.9, .68, 1.25]];
const HIS = [[0, 0, 1.6], [13.6, 0, 1.6], [17.6, 0, 1.3], [20.6, 0, -.8]], CHIEF = [[14, 0, -9.7], [17.7, 0, -6.4], [19, 0, -5.1], [20.6, 0, -3.2]], 
  // Then, with nothing to lean on any more: where each of them goes, and which way he's facing.
  PAST = [[OFF, .32, -2.01, 1.89], [28.92, -.78, -1.83, 1.72], [29.5, -1.25, -1.78, 1.62], [29.95, -1.25, -1.78, 1.62], [30.7, -1.22, -1.74, 4], [38.6, -1.22, -1.74, 4], [39.5, -1.02, -1.5, 3.26], [44, -.96, -1.3, 3.2]],
  ASIDE = [[OFF, -.32, -1.79, -1.25], [28.9, -.2, -1.03, .75], [FLICK, -.27, -1.06, .94], [30.4, -.36, -1.08, .94], [32.4, -.36, -1.08, .9], [RUN[0], -.4, -1, 2.95]];
const foot = footOf(S, 0).sub(HALL), dash = new THREE.CatmullRomCurve3([V(-.4, 0, -1), V(-.62, 0, 1.2), V(-1.5, 0, 4.4), V(foot.x - .5, 0, foot.z - .9), V(foot.x, 0, foot.z)]);
const BIG = SIZE * 1.17, tall = [SIZE, BIG], e1 = V(0, 0, 0), e2 = V(0, 0, 0);
const facing = (x, z, way) => ({ p: hall(x, 0, z), f: V(0, 0, way), r: V(-way, 0, 0), yaw: way > 0 ? Math.PI : 0 });
const stand = (i, s) => {
  if (s < 20.6) { const [x, z] = keyed(i ? CHIEF : HIS, s); return facing(x, z, i ? 1 : -1); }
  if (s >= OFF) {
    if (i || s < RUN[0]) { const [x, z, yaw] = keyed(i ? PAST : ASIDE, s); return { p: hall(x, 0, z), f: V(-Math.sin(yaw), 0, -Math.cos(yaw)), r: V(Math.cos(yaw), 0, -Math.sin(yaw)), yaw }; }
    const u = clamp((s - RUN[0]) / (RUN[1] - RUN[0])), k = u < .2 ? u * u * 2.78 : u - .1 + .1 * (u - .2) / .8; dash.getPointAt(clamp(k), e1); dash.getTangentAt(clamp(k), e2); const yaw = Math.atan2(-e2.x, -e2.z); return { p: e1.clone().add(HALL), f: V(-Math.sin(yaw), 0, -Math.cos(yaw)), r: V(Math.cos(yaw), 0, -Math.sin(yaw)), yaw };
  }
  const [x, z, d, turn] = keyed(RING, s), k = i ? 1 : -1, f = V(Math.sin(turn), 0, -Math.cos(turn)); return { p: hall(x, 0, z).addScaledVector(f, k * d / 2), f: f.clone().multiplyScalar(-k), r: V(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(-k), yaw: -turn + (i ? Math.PI : 0) };
};
const middle = (s) => { const [x, z, , turn] = keyed(RING, s); return { p: hall(x, 0, z), f: V(Math.sin(turn), 0, -Math.cos(turn)), r: V(Math.cos(turn), 0, Math.sin(turn)) }; };
const out = (w, k, [r, u, f]) => w.p.clone().addScaledVector(w.r, r * k).addScaledVector(UP, u * k).addScaledVector(w.f, f * k);

// ---- Blades: every blow worked out from where the two of them meet, as in raid.js ----
const BLOWS = [
  { t: 21.6, by: 1, how: "high" }, { t: 22.4, by: 1, how: "right" }, { t: 23.2, by: 0, how: "left" }, { t: 24, by: 0, how: "right" }, { t: 25.7, by: 1, how: "high", till: 28.3 }
];
const WIND = { high: [[.07, .9, .0], [.12, .45, -.88]], right: [[.2, .66, .05], [.86, .42, -.3]], left: [[-.13, .68, .07], [-.86, .42, -.3]], rise: [[.17, .44, .04], [.6, -.55, -.58]] };
const MEET = { high: [0, .67, .0], right: [.13, .52, 0], left: [-.13, .52, 0], rise: [.03, .47, .13] };
const HOLD = [[.03, .6, .17], [-.12, .92, .36]];
const cross = (e) => { const m = middle(e.t), way = e.by ? -1 : 1, [r, u, f] = MEET[e.how]; return m.p.clone().addScaledVector(UP, u).addScaledVector(m.r, r * way).addScaledVector(m.f, f * way); };
const aimed = (i, s, hilt, point) => { const w = stand(i, s), d = point.clone().sub(out(w, tall[i], hilt)).normalize(); return [d.dot(w.r), d.y, d.dot(w.f)]; };

// What's shot at him, when it gets to him, and what he does with it. to: one of them by number, or somewhere in the hangar.
const POST = [[-2.7, -4], [-1.25, -4.8], [.35, -4.3], [1.7, -4.9], [2.9, -3.9]], INTO = POST.map((_, k) => [3.1 + k * .32, 5.6 + k * .28]);
const SHOTS = [
  { t: 7.1, by: 1, at: [.2, .72, .3], to: [4.2, 7.8, -5] }, { t: 7.75, by: 3, at: [-.2, .62, .3], to: 3 }, { t: 8.4, by: 0, at: [.17, .9, .27], to: [-10.3, 2.4, -3] }, { t: 9.05, by: 4, at: [-.12, .5, .32], to: 4 }, { t: 9.75, by: 2, at: [.22, .6, .3], to: [2.2, .02, -2.6] },
  { t: 10.45, by: 0, at: [-.2, .84, .28], to: 0 }, { t: 11.1, by: 1, at: [.2, .66, .3], to: [10.6, 1.7, -4.4] }, { t: 11.75, by: 2, at: [-.16, .56, .32], to: [-3.6, 7.8, -4] }, { t: 12.4, by: 1, at: [.14, .92, .26], to: 1 }, { t: 13.1, by: 2, at: [-.22, .68, .28], to: 2 }
];
const BACK = 15, REPLY = 19, muzzle = (k) => hall(POST[k][0], .43, POST[k][1] + .36), struck = (k) => hall(POST[k][0], .36, POST[k][1]);
const parry = (q) => out(stand(0, q.t), SIZE, q.at), answers = SHOTS.map((q) => { const from = parry(q), to = typeof q.to === "number" ? struck(q.to) : hall(...q.to); return { ...q, from, to, end: q.t + from.distanceTo(to) / REPLY }; });
const DOWN = POST.map((_, k) => answers.find((a) => a.to.equals(struck(k)))?.end ?? 99);
const wild = Array.from({ length: 13 }, (_, i) => { const t = 6 + i * .52, k = [0, 2, 1, 3, 4][i % 5]; return { t, k, from: muzzle(k), to: hall((rand(i + 3) > .5 ? 1 : -1) * (.5 + rand(i) * 1.8), .1 + rand(i + 7) * 1.7, 7 + rand(i + 9) * 4) }; }).filter((b) => b.t > INTO[b.k][1] + .1 && b.t < DOWN[b.k] - .2);

const KEYS = [0, 1].map((i) => {
  const k = i ? [[14, [.17, .43, .03], [.3, -.88, .36]], [18.2, [.17, .43, .03], [.3, -.88, .36]], [19, [.13, .58, .15], [.28, .92, -.2]], [20.4, ...HOLD]] : [[0, [.17, .42, .05], [.3, -.8, .5]], [3.7, [.17, .42, .05], [.3, -.8, .5]], [4.5, [.14, .56, .17], [.16, .97, .16]], [5.6, [.13, .57, .17], [.14, .97, .18]], [6.3, ...HOLD]];
  if (!i) { SHOTS.forEach((q) => { const h = [q.at[0] * .3, .58, .16]; k.push([q.t, h, aimed(0, q.t, h, parry(q)), "hit"]); }); k.push([14, ...HOLD], [15, [.15, .48, .14], [.5, .78, .38]], [19.4, [.15, .48, .14], [.5, .78, .38]], [20.5, ...HOLD]); }
  BLOWS.forEach((e, n) => {
    const last = k[k.length - 1][0], C = cross(e), wind = Math.max(e.t - .38, last + .12), locked = () => middle(e.till).p.addScaledVector(UP, .67);
    if (e.by === i) { k.push([wind, ...WIND[e.how]]); const h = { high: [.01, .72, .2], right: [.1, .6, .17], left: [-.07, .6, .18], rise: [.05, .56, .19] }[e.how], d = aimed(i, e.t, h, C); k.push([e.t, h, d, "hit"], [e.till || e.t + .08, h, e.till ? aimed(i, e.till, h, locked()) : d]); }
    else { const h = e.how === "high" ? [-.02, .66, .18] : e.how === "rise" ? HOLD[0] : [e.how === "right" ? -.06 : .07, .58, .17], d = e.how === "rise" ? [0, .97, .22] : aimed(i, e.t, h, C); k.push([Math.max(e.t - .3, last + .1), h, [d[0] * .4, .9, .1]], [e.t, h, d], [e.till || e.t + .08, h, e.till ? aimed(i, e.till, h, locked()) : d]); }
    const next = BLOWS[n + 1]; if (!next || next.t - (e.till || e.t) > .95) k.push([(e.till || e.t) + .45, ...HOLD]);
  });
  k.pop();
  // The captain, falling through where a blade used to be.
  if (i) k.push([28.56, [.06, .64, .27], [0, -.12, 1]], [28.92, [.05, .44, .32], [-.06, -.5, .86]], [44, [.05, .44, .32], [-.06, -.5, .86]]);
  // And him: blade out, round, blade on, and the other one's gone. Then he points it at him for a while, and puts it away.
  else { const up = [.05, .58, .2], still_ = [.1, .56, .25], low = aimed(0, 31, still_, hall(-1.2, .5, -1.72)); k.push([28.55, [.16, .5, .1], [.6, .4, -.5]], [28.88, [.21, .48, .02], [.55, -.7, .3]], [FLICK, up, aimed(0, FLICK, up, hall(-1.02, .4, -1.8)), "hit"], [29.5, [.02, .74, .16], [-.35, .92, .2]], [30.3, still_, low], [32.1, still_, low], [32.6, [.17, .42, .05], [.3, -.8, .5]], [44, [.17, .42, .05], [.3, -.8, .5]]); }
  return k;
});
const sword = (i, s) => { const K = KEYS[i]; let n = 0; while (n < K.length - 2 && s >= K[n + 1][0]) n++; const a = K[n], b = K[n + 1], x = clamp((s - a[0]) / Math.max(.001, b[0] - a[0])), u = b[3] === "hit" ? x ** 2.1 : x * x * (3 - 2 * x), mix = (p, q) => p.map((v, j) => lerp(v, q[j], u)); return { h: mix(a[1], b[1]), d: mix(a[2], b[2]) }; };
const STUCK = V(0, 0, 0), e3 = V(0, 0, 0), hA = V(0, 0, 0), dA = V(0, 0, 0), hB = V(0, 0, 0), dB = V(0, 0, 0);
const swords = [0, 1].map((i) => (s, h, d) => {
  // Knocked out of his hand, it goes end over end into the drums, and stays there, still on.
  const gone = i ? s - FLICK : 0; const { h: hl, d: dl } = sword(i, gone > 0 ? FLICK : s), w = stand(i, gone > 0 ? FLICK : s), k = tall[i], shake = bump(25.72, 25.95, 28, 28.3, s) * .012;
  h.copy(w.p).addScaledVector(w.r, hl[0] * k).addScaledVector(UP, hl[1] * k).addScaledVector(w.f, hl[2] * k); d.set(0, 0, 0).addScaledVector(w.r, dl[0] + Math.sin(s * 61 + i) * shake).addScaledVector(UP, dl[1] + Math.sin(s * 47) * shake).addScaledVector(w.f, dl[2]).normalize();
  if (gone > 0) { const g = Math.min(1, gone / .5), a = (1 - g) * 12; STUCK.copy(hall(DRUMS[0] + .3, .66, DRUMS[2] - .02)); h.lerp(STUCK, g); h.y += Math.sin(g * Math.PI) * .42; d.lerp(e3.set(Math.cos(a) * .8 - .3, Math.sin(a) - .3, .3), Math.min(1, g * 5)); if (g === 1) d.set(-.74, -.62, .12); d.normalize(); }
});
const drawn = (i, s) => (i ? smooth(18.4, 18.85, s) * smooth(ROOF, ROOF - .1, s) : smooth(3.9, 4.3, s) * (1 - smooth(OFF, OFF + .1, s) * smooth(28.86, 28.72, s)) * smooth(32.5, 32.2, s));
const walked = [0, 1].map((i) => { const N = 2200, a = new Float32Array(N + 1); let p = stand(i, 0).p, z = 0; for (let j = 1; j <= N; j++) { const q = stand(i, j * .02).p, d = Math.hypot(q.x - p.x, q.z - p.z); z += d > .5 ? 0 : d; a[j] = z; p = q; } return (s) => { const x = clamp(s / .02, 0, N - 1.001), j = Math.floor(x); return { gone: lerp(a[j], a[j + 1], x - j), pace: (a[Math.min(N, j + 8)] - a[Math.max(0, j - 8)]) / .32 }; }; });
const FEET = [0, 1].flatMap((i) => { const list = [], long = [PACE, .3][i]; let n = Math.floor(walked[i](0).gone / long); for (let s = .02; s < RUN[1]; s += .02) { const { gone, pace } = walked[i](s), k = Math.floor(gone / long); if (k !== n) { n = k; if (pace > .12 && !(i && s < 14)) list.push([s, "step", i ? { on: "deck", heavy: 1, far: s < 20 ? .4 : .1, pan: .2 } : { on: "deck", pan: -.08 }]); } } return list; }).concat(Array.from({ length: 16 }, (_, k) => [3.3 + k * .17 + rand(k) * .05, "step", { on: "deck", heavy: .3, far: .5, pan: (k % 4 - 1.5) * .3 }]));

const floor = [], back = [], hits = [], booms = [];
SHOTS.forEach((q) => { const to = parry(q), from = muzzle(q.by); floor.push({ t: q.t - from.distanceTo(to) / BACK, from, to, v: BACK, by: q.by }); hits.push({ t: q.t, at: to, size: .42, glow: .8, way: V(0, .3, -.8) }); });
answers.forEach((a) => { back.push({ t: a.t, from: a.from, to: a.to, v: REPLY }); hits.push({ t: a.end, at: a.to, size: .6 }); }); wild.forEach((b) => { floor.push({ t: b.t, from: b.from, to: b.to, v: BACK, by: b.k }); hits.push({ t: b.t + b.from.distanceTo(b.to) / BACK, at: b.to, size: .5 }); });
BLOWS.forEach((e) => { hits.push({ t: e.t, at: cross(e), size: e.how === "rise" ? .8 : .55, way: V(0, .5, 0), glow: 1.2 }); if (e.till) for (let s = e.t + .14, i = 0; s < e.till; s += .15, i++) hits.push({ t: s, at: middle(s).p.addScaledVector(UP, .67), size: .3 + rand(i) * .16, way: V((rand(i + 1) - .5) * 1.4, .4, (rand(i + 2) - .5) * 1.4), glow: .7 }); });
const CANNON = [42.55, 42.7, 42.85, 43], BREACH = 43.15, GUTTER = [1.5, 1.7, 1.1];
booms.push({ t: 2, at: hall(-3.4, 1.2, DOOR + .3), size: 1.1, long: 1.4 }, { t: 2.12, at: hall(3.6, 3.4, DOOR + .2), size: 1, long: 1.5 }, { t: answers[6].end, at: hall(10.2, 1.7, -4.4), size: 1.2, long: 1.6 }, { t: 24.9, at: hall(-9.4, 4.2, -1), size: 1.5, long: 1.8 }, { t: 27, at: hall(8.8, 5.4, -5), size: 1.7, long: 1.8 }, { t: FLICK + .62, at: hall(DRUMS[0], .6, DRUMS[2]), size: .3, long: 1.3 },
  { t: ROOF - .28, at: hall(1.6, 8, 1.2), size: 1.5, long: 1.6 }, { t: ROOF, at: hall(...GUTTER), size: 1.5, long: 1.7 }, { t: 37.6, at: hall(-8.6, 3, .4), size: 1.5, long: 1.7 }, { t: 39.9, at: hall(7.4, 5.4, 3), size: 1.6, long: 1.7 }, { t: 42.1, at: hall(-9.2, 2.6, -1.4), size: 2, long: 2 }, { t: BREACH, at: hall(0, 1.7, DOOR - 1), size: 3.4, long: 2, ring: true }, { t: BREACH + .3, at: hall(-1.8, 2.8, DOOR - 5), size: 3, long: 2 });
hits.push({ t: 2.05, at: hall(-3, .2, DOOR + .4), size: 1.6, way: V(0, .4, 1) }, { t: 2.1, at: hall(3, .2, DOOR + .4), size: 1.6, way: V(0, .4, 1) }, { t: ROOF + .1, at: hall(.6, .5, 1.6), size: 1.7, way: V(0, .8, .3) }, { t: FLICK, at: hall(-1.02, .4, -1.8), size: 1, way: V(-.6, .7, 0), glow: 1.4 }, ...Array.from({ length: 16 }, (_, i) => ({ t: FLICK + .5 + i * .33, at: hall(DRUMS[0], .52, DRUMS[2]), size: .45 + rand(i) * .3, way: V((rand(i + 4) - .5) * 1.2, .8, (rand(i + 6) - .5) * 1.2), glow: .6 })), ...CANNON.map((t, i) => ({ t: t + .55, at: hall(i % 2 ? .8 : -.8, 1.6, DOOR), size: 1 })));
hits.sort((a, b) => a.t - b.t); booms.sort((a, b) => a.t - b.t);

// ---- The cameras ----
const filming = () => {
  let n = 0; const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), arr = (v) => (v.isVector3 ? v.toArray() : v);
  const shot = (a, b, f, { steps = 1, ...rest } = {}) => { const keys = []; for (let i = 0; i <= steps; i++) { const k = i / steps, s = lerp(a, b, k), [c, l] = f(k, s); keys.push([at(s), ...arr(c), ...arr(l)]); } return { id: ++n, from: at(a), to: at(b), keys, hard: true, wide: .3, floor: DECK + .09, ...rest }; };
  const H = (a, b, la, lb) => (k) => [hall(...mix(a, b, k)), hall(...mix(la, lb, k))], ring = (s, side, on, up) => { const m = middle(s); return m.p.addScaledVector(m.r, side).addScaledVector(m.f, on).addScaledVector(UP, up); };
  return [
    // Over his shoulder: the ramp comes down, and out they come.
    shot(OPEN, 6.5, H([-.95, .74, 3.7], [-.62, .56, 3.05], [.35, 1.35, -8], [.15, .72, -6]), { steps: 6, fov: 48 }),
    // Down their end, on him.
    shot(6.5, 10.1, H([1.5, .8, -5.7], [.85, .64, -4.6], [-.02, .5, 1.6], [-.02, .44, 1.6]), { steps: 6, fov: 16 }),
    shot(10.1, 13.9, H([-1.05, .74, 2.9], [-.72, .58, 2.55], [.2, .45, -3.2], [.3, .42, -3.6]), { steps: 6, fov: 36 }),
    // Him.
    shot(13.9, 17.9, H([-.5, .42, 2.9], [-.42, .44, 2.5], [.02, .6, -9], [-.02, .47, -6.4]), { steps: 6, fov: 13 }),
    shot(17.9, 20.5, H([.8, .72, -7.1], [.62, .66, -6.1], [-.06, .5, 1], [-.02, .5, 0]), { steps: 6, fov: 33 }),
    // The duel. Always from the same side of the two of them, however far round they go.
    shot(20.5, 25.7, (k, s) => [ring(lerp(20.6, s, .8), lerp(2.45, 1.8, k), .1, lerp(.66, .46, k)), ring(s, 0, .02, .43)], { steps: 26, fov: 39 }),
    shot(25.7, OFF, (k, s) => [ring(s, lerp(1.1, .82, k), lerp(-.24, .16, k), .54), ring(s, 0, .02, .56)], { steps: 12, fov: 34 }),
    // Nothing there. Past he goes.
    shot(OFF, 30.6, H([-1.75, .6, 1.15], [-1.95, .52, .72], [-.62, .44, -1.7], [-1.18, .42, -1.6]), { steps: 6, fov: 38, wide: 1.05, aside: (t) => { const k = smooth(28.6, 29.4, seconds(t)); return [.1 + .4 * k, 0, .1 + .22 * k]; } }),
    // How he'll remember it.
    shot(30.6, 33.1, H([-2.2, .5, -.94], [-2.1, .46, -1], [-.72, .56, -1.42], [-.7, .58, -1.4]), { steps: 6, fov: 38, wide: 0, aside: () => [0, -.05, .24] }),
    // Leaving him to it.
    shot(33.1, 39.45, (k, s) => { const u = smooth(33.5, 37, s); return [hall(...mix([-2.7, .6, 1.5], [-3.35, .86, 5.5], u)), hall(...mix([-.5, .42, -.9], [-.15, .92, 7.7], u))]; }, { steps: 20, fov: 40, aside: (t) => [0, 0, 1.15 * bump(33.1, 34, 34.9, 36.3, seconds(t))] }),
    // The last they see of him: a pair of lights, and then not.
    shot(39.45, SHUT, H([-.62, .56, -3.35], [-.55, .66, -3], [-.18, .72, 6], [.05, 1.35, 5]), { steps: 6, fov: 34 })
  ];
};


// What they came in: a blunt thing with claws, rammed into the mouth of the hangar, and a ramp.
function boarder() {
  const g = new THREE.Group(), t = new THREE.Group(), hull = plated("#5c616e", { tile: .3, relief: 1, paint: "#7a2418", soot: .8, env: 1.2, wear: 1, bevel: .03 }), dark = metal("#15171e", .7, .5, {}, { grime: .8, scale: .4, bevel: .02 }), rust = plated("#7c2418", { tile: .4, relief: .9, metalness: .42, roughness: .5, wear: 1, bevel: .03 }), box = (m, at_, size, rot) => mesh(BOX, m, at_, rot, size), W = 2, H = 3.1;
  // A frame round the way out, with the hull swelling up behind it.
  t.add(box(hull, [-W - .5, H / 2, -.6], [1, H + .5, 1.5]), box(hull, [W + .5, H / 2, -.6], [1, H + .5, 1.5]), box(hull, [0, H + .55, -.6], [W * 2 + 2, 1, 1.6]), box(dark, [0, -.12, -3], [W * 2, .2, 6]), box(dark, [0, H + .1, -3], [W * 2, .2, 6]), box(dark, [0, H / 2, -5.6], [W * 2, H, .3]), ...[-1, 1].map((k) => box(dark, [k * (W + .05), H / 2, -3], [.2, H, 6])));
  [-1, 1].forEach((k) => {
    t.add(mesh(skin([[-11, 1, 1.2, 1.2, k * 2.2, 1.6, 4], [-7.5, 1.7, 2.1, 1.9, k * 2.9, 1.7, 5], [-2, 1.5, 2.4, 2, k * 3, 1.7, 6], [-1.1, 1.1, 2, 1.9, k * 2.8, 1.6, 6]], 32, 5), hull));
    // Claws, dug in at the edges of the mouth.
    [[4.6, 3.4, .6], [4.9, 1.1, .3]].forEach(([x, y, r]) => t.add(box(rust, [k * 3.9, y, -1], [1.7, .5, .7], [0, 0, k * r]), box(dark, [k * x, y + r * .7, -.1], [.4, .36, 2.2], [0, k * -.35, 0]), box(rust, [k * (x - .3), y + r * .7, .95], [.24, .22, .8], [.3, k * -.7, 0])));
    for (let i = 0; i < 4; i++) t.add(box(i % 2 ? dark : rust, [k * (W + .16), .5 + i * .72, .16], [.16, .46, .14]));
  });
  t.add(mesh(skin([[-11.5, 1, .8, .8, 0, 3.8, 3], [-8, 2.4, 1.5, 1, 0, 3.9, 4], [-1.4, 2.7, 1.3, .8, 0, 3.7, 5], [-.5, 2.4, .8, .6, 0, 3.7, 5]], 32, 5), rust)); bake(t, .03).forEach(([m, geometry]) => g.add(throws(new THREE.Mesh(geometry, m))));
  g.add(swarm(BOX, dark, 60, (i, o) => { const s = i % 2 ? 1 : -1; o.position.set(s * (2.4 + rand(i) * 1.6), 4 + rand(i + 2) * .8 - rand(i) * .4, -1.2 - rand(i + 4) * 8); const k = .12 + rand(i + 6) * .4; o.scale.set(k, .2 + rand(i + 7) * .3, k * (1 + rand(i + 8) * 2)); }));
  // Red behind it, for the way they like to come in.
  g.add(swarm(BOX, glow(RED, 2.8), 12, (i, o) => { const s = i % 2 ? 1 : -1, j = i >> 1; if (j < 4) { o.position.set(s * (W - .08), H - .35, -1 - j * 1.3); o.scale.set(.05, .06, .9); } else { o.position.set(s * (W + .02), H / 2, j === 4 ? .17 : -5.4); o.scale.set(.05, H - .3, .05); } }));
  const back_ = mesh(new THREE.PlaneGeometry(W * 2, H), glow("#ff3a20", 1.5), [0, H / 2, -5.4]), halo = flare("#ff4a2a", 7.5, 0, .3), fog = shaft("#ff5a3a", 1.5, 2.6, 5.5, .5); halo.position.set(0, 1.6, -2); fog.rotation.x = -Math.PI / 2; fog.position.set(0, 1.5, -1); g.add(back_, halo, fog);
  const ramp = new THREE.Group(); ramp.position.set(0, .012, .15); ramp.add(throws(box(metal("#2c2f39", .7, .45, {}, { wear: .8, grime: .9, scale: .4 }), [0, 1.5, .03], [W * 2 - .1, 3, .08])), swarm(BOX, dark, 9, (i, o) => { o.position.set(0, .25 + i * .32, -.012); o.scale.set(W * 2 - .4, .05, .012); })); g.add(ramp);
  g.set = (k, on) => { ramp.rotation.x = k * (Math.PI / 2 - .02); halo.material.uniforms.uP.value = on * (.1 + k * .85); fog.visible = k > .1 && on > .01; back_.visible = on > .01; };
  return g;
}

/*
  Outside. A loop of twelve seconds, round and round for as long as we're there
  to see it: three fighters working the station over, its guns answering, and
  what gets hit. Their carrier's in the middle of it.
*/
const ROUND = 12;
const LAPS = [
  [[-60, 30, -90], [-14, 16, -44], [30, 26, -26], [70, 44, 10], [56, 74, 60], [-6, 74, 30], [-70, 54, -10]],
  [[80, -4, -70], [34, 8, -40], [-6, 26, -34], [-52, 30, 0], [-80, 14, 50], [-40, -40, 20], [30, -36, -30]],
  [[0, 90, -40], [22, 50, -8], [44, 14, -24], [30, -20, -70], [-24, -10, -86], [-50, 26, -60], [-34, 70, -50]]
].map((l) => new THREE.CatmullRomCurve3(l.map((p) => V(...p)), true));
const lap = (k, s, o) => { const u = (((s / ROUND) * (k === 1 ? -1 : 1) + k * .31) % 1 + 1) % 1, way = k === 1 ? -1 : 1, C = LAPS[k]; C.getPointAt(u, o.position); C.getTangentAt(u, e1).multiplyScalar(way); C.getTangentAt((u + way * .015 + 1) % 1, e2).multiplyScalar(way); const side = e1.x * e2.z - e1.z * e2.x; o.up.set(0, 1, 0); e2.copy(o.position).sub(e1); o.lookAt(e2); o.rotateZ(clamp(side * 7, -1.2, 1.2)); return e1; };
const CARRIER = { from: V(120, 40, -34), over: V(-34, 36, -38) };
function battle() {
  const g = new THREE.Group(), reds = [], blues = [], fire = [], o = new THREE.Object3D(), marks_ = [[-10, 14, -12], [12, 10, -14], [24, 6, 2], [-24, 3, 4], [8, 20, 4], [46, 20, 46], [-40, 30, 46], [10, 52, 44], [-28, -36, 46], [34, 2, 16], [-12, 8, -15], [4, 24, 6]];
  // Theirs: in pairs from the fighters, and long ones from the carrier.
  for (let i = 0; i < 26; i++) { const s = .2 + i * .39, k = i % 3, d = lap(k, s, o), from = o.position.clone().addScaledVector(d, 3), to = V(...marks_[(i * 5) % 12]); if (from.distanceTo(to) > 95 || d.dot(to.clone().sub(from).normalize()) < .1) to.copy(from).addScaledVector(d, 80).add(V(0, -8, 14)); else if (i % 2) fire.push({ t: s + from.distanceTo(to) / 85, at: to, size: 3.2 + rand(i) * 3.4, long: 1.9 }); [0, .12].forEach((q) => reds.push({ t: s + q, from: from.clone().add(V(q * 6, 0, 0)), to, v: 85 })); }
  for (let i = 0; i < 9; i++) { const s = .5 + i * 1.12, to = V(...marks_[(i * 7 + 3) % 12]), from = CARRIER.over.clone().add(V(14 + i * 5, -2, (i % 2 ? 5 : -5))); reds.push({ t: s, from, to, v: 70, big: true }, { t: s + .16, from, to, v: 70, big: true }); fire.push({ t: s + from.distanceTo(to) / 70, at: to, size: 5 + rand(i + 4) * 4.5, long: 2.4, ring: i % 3 === 0 }); }
  // And ours, from guns on the roof.
  for (let i = 0; i < 34; i++) { const s = .1 + i * .3, k = (i >> 2) % 3; lap(k, s + .55, o); const from = V([-13, 13, -9][k], [18.5, 18.5, 24][k], [-14, -14, 4][k]), to = i % 5 === 4 ? CARRIER.over.clone().add(V(20 + i, 1, 0)) : o.position.clone(), way = to.clone().sub(from).normalize(); blues.push({ t: s, from: from.addScaledVector(way, 2), to: i % 5 === 4 ? to : to.addScaledVector(way, 46), v: 110 }); if (i % 5 === 4) fire.push({ t: s + from.distanceTo(to) / 110, at: to, size: 2.4, long: 1.5 }); }
  fire.sort((a, b) => a.t - b.t); const [near, far, ours, burst] = [bolts(reds.filter((b) => !b.big), RED, [9, .17]), bolts(reds.filter((b) => b.big), RED, [17, .42]), bolts(blues, BLUE, [10, .16]), fires(fire.filter((e) => e.t + e.long < ROUND), { pool: 7 })];
  const darts = LAPS.map(() => { const d = shrike(); d.scale.setScalar(2.4); g.add(d); return d; }), carrier = hulk(31, shaft); carrier.rotation.y = Math.PI / 2; g.add(near, far, ours, burst, carrier);
  const pyres = blaze([[-13, 15, -13, 5.5, 0], [15, 5, -16, 4, 0], [25, 8, 2, 6, 0], [-24, 8, 4, 5, 1], [5, 25, 4, 6, 0], [45, 21, 44, 10, 0], [-39, 32, 45, 11, 1], [12, 53, 45, 10, 0], [-30, -36, 45, 10, 0]], { up: [.35, .75, .3], switches: 2, steps: 22, sparks: 14 }); g.add(pyres);
  g.bursts = fire; g.darts = darts; g.carrier = carrier;
  g.set = (time, { come, off, dead, nova = -9 }) => { const s = time % ROUND, done = nova > 0; near.set(off || done ? -9 : s); far.set(off || done || come < .7 ? -9 : s); ours.set(off || dead ? -9 : s); burst.set(off || done ? -9 : s); darts.forEach((d, k) => { d.visible = !off && nova < .5; if (d.visible) { lap(k, time, d); d.burn.material.uniforms.uP.value = 1.7; } }); carrier.visible = !off; carrier.beam.value = 0; carrier.position.lerpVectors(CARRIER.from, CARRIER.over, come); carrier.position.y += Math.sin(time * .2) * .6; const list = smooth(1, 11, nova); carrier.rotation.set(list * .5, Math.PI / 2 - list * .14, list * .3); carrier.position.y += list * 15; carrier.position.z += list * 12; pyres.on[0] = smooth(.4, .1, nova); pyres.on[1] = Math.max(dead, come) * smooth(.4, .1, nova); pyres.visible = !off && nova < .5; g.lit = burst.lit; };
  return g;
}

export function siege(stop, far) {
  const g = stop.group, u = (t) => launched(t * HOMELEN), film = filming(), room = new THREE.Group(), fight = battle(), craft = boarder(); craft.position.copy(hall(0, 0, DOOR)); g.add(room, fight, craft);
  const key_ = (n, p, ...r) => key(U(n), p, ...r), path = [key(0, S, 0, 1), key(T2, S, 0, .4), key_(4.45, [0, -.5, -8]), key(TO, [0, .5, -26]), key_(5.35, [-1.3, 1, -49]), key_(5.9, [-.6, .9, -65]), key_(6.8, [1.1, .5, -88]), key_(7.7, [.4, .1, -115]), key_(8.4, [0, HOME[1], -158]), key_(9.2, [0, HOME[1], -236]), key(1, [HOME[0], HOME[1], far + 9.54 + HOME[2]])];
  // In past the fighting; and then out in front of him, looking back, until there's nothing to look back at.
  const shots = [...stop.shots.filter(([t]) => t < .22).map(([t, ...r]) => [U(t * 15), ...r]), [U(3.4), -4, -.7, -10.9, -.8, -1.5, -3], [T1, -2.1, -1.65, -7.9, -.5, -1.95, -4.6], [T2, -2.6, -.5, -23, 0, -.3, -6], ...[[4.55, -3, .1, -25.5, 0, 0, -13], [4.85, -3.6, 1, -35, .6, .9, -22], [5.35, -4.6, 1.8, -59.5, 1, 1.9, -45], [5.9, -4.6, 1.5, -77, 1.2, 2.4, -58], [6.8, -3.4, 1.1, -101, 1.6, 2.6, -80], [7.7, -4.2, .9, -128.5, 1, 2.4, -106], [8.05, -5.6, 1.1, -144, .4, 1.2, -132], [8.4, -6.2, 1.4, -157, 0, .2, -158], [8.8, -3.4, 1.5, -183, 0, .3, -203]].map(([n, ...r]) => [U(n), ...r])];
  const look = new Float32Array(6), here = new Float32Array(5), point = V(0, 0, 0), tmp = V(0, 0, 0), grip = V(0, 0, 0), rest = V(0, 0, 0), hand = V(0, 0, 0), sharp = { point: V(0, 0, 0), soft: 0, rack: 0, far: V(0, 0, 0) };

  // ---- In the hangar ----
  const small = bolts(floor, RED, [.62, .014]), sent = bolts(back, RED, [.62, .014]), guns = bolts(CANNON.map((t, i) => ({ t, from: hall(i % 2 ? 2 : -1, 1.5, 7), to: hall(i % 2 ? 1 : -1, 1.7, DOOR), v: 30 })), BLUE, [1.6, .04]), spray = flying(hits, "#ffd2a0"), fire = fires(booms), blades = [blade(BLUE, .5, swords[0]), blade(RED, .56, swords[1])]; room.add(small, sent, guns, spray, fire, ...blades);
  const crew = POST.map(() => { const r = raider(); r.group.scale.setScalar(SIZE); room.add(r.group); return r; }), chief = raider(true); chief.group.scale.setScalar(BIG); room.add(chief.group);
  // Switches: 0 already alight when we get there, 1 the way in, 2 the pipe, 3 up the walls, 4 what comes down between them.
  const flames = blaze([[-9.6, .4, 1, .8, 0], [10, .5, 8, .9, 0], [-9.2, .5, 12.5, .9, 0], [-4.3, .1, DOOR + .6, .55, 1], [4.6, .1, DOOR + .7, .6, 1], [10.1, 1.4, -4.4, .8, 2], [-9.8, 3.6, -1, .9, 3], [9, 5, -5, .9, 3], ...[-2.9, -1.9, -.95, .1, 1.2, 2.3, 3.5].map((x, i) => [x, .06, 1.55 + (i % 2) * .4, [.5, .46, .27, .24, .38, .5, .46][i], 4]), [DRUMS[0], .5, DRUMS[2], .5, 5], [DRUMS[0] - .6, .05, DRUMS[2] + .35, .36, 5], [DRUMS[0] - .4, .05, DRUMS[2] - .3, .4, 5], [-3.2, .05, -1.5, .4, 6], [-4, .05, -1.7, .42, 6], [-4.8, .05, -1.45, .4, 6], [-5.7, .05, -1.6, .45, 7], [-6.7, .05, -1.4, .45, 7], [-7.8, .05, -1.6, .5, 7], [-9, .05, -1.4, .6, 7]].map(([x, y, z, ...r]) => [...hall(x, y, z).toArray(), ...r]), { floor: HALL.y }); room.add(flames);
  // The bit of the roof that settles it.
  const beams = [[.9, .12, 1.7, .5, .06, 4.6], [-1.3, .2, 1.9, -.35, -.1, 3.4], [2.6, .3, 1.4, 1.2, .2, 2.8], [.2, .34, 1.6, -.9, .13, 2.4], [-2.6, .1, 1.3, .8, 0, 1.8]].map(([x, y, z, ry, rz, long], i) => { const b = new THREE.Group(), m = metal(i % 2 ? "#3a4258" : "#4a536e", .7, .5, {}, { wear: .8, grime: 1, scale: .4 }); b.add(...[-1, 1].map((k) => throws(mesh(BOX, m, [0, k * .13, 0], [0, 0, 0], [long, .05, .22]))), throws(mesh(BOX, m, [0, 0, 0], [0, 0, 0], [long, .24, .05]))); room.add(b); return { b, x, y, z, ry, rz, t: ROOF - .1 + i * .06 }; });
  // The drums, on a pallet by the way in. FUEL, it says, on all of them.
  const drums = new THREE.Group(), tin = metal("#a8321e", .5, .5, {}, { wear: .9, grime: .9 }), rim = metal("#20242e", .7, .45), keg = new THREE.CylinderGeometry(.17, .17, .5, 26), lip = new THREE.TorusGeometry(.172, .013, 8, 30).rotateX(Math.PI / 2); drums.position.copy(hall(...DRUMS)); drums.add(throws(mesh(BOX, rim, [0, .04, 0], [0, .1, 0], [.86, .07, .8]))); [[-.2, 0, -.18], [.19, 0, -.2], [-.19, 0, .19], [.2, 0, .18], [0, .5, 0]].forEach(([x, y, z]) => { drums.add(throws(mesh(keg, tin, [x, .33 + y, z])), ...[-.24, -.08, .08, .24].map((q) => mesh(lip, rim, [x, .33 + y + q, z]))); }); [[-.2, .5, -.352, Math.PI], [.2, .5, .352, 0]].forEach(([x, , z, ry]) => { const w = mesh(new THREE.PlaneGeometry(.2, .075), glow("#ffcf6a", 1.1), [x, .34, z], [0, ry, 0]); drums.add(w); }); const whoof = inferno([[FLICK + .6, hall(DRUMS[0], .75, DRUMS[2]).toArray(), 1.05, 3.4], [FLICK + .95, hall(DRUMS[0] - .3, 1.25, DRUMS[2] - .1).toArray(), .8, 3]], { steps: 30, sun: [.5, .7, .3] }); room.add(drums, whoof);
  const lamps = [new THREE.PointLight(BLUE, 0, 7, 1.7), new THREE.PointLight(RED, 0, 7, 1.7), new THREE.PointLight("#ff9a50", 0, 60, 1.6), new THREE.PointLight("#ff3a22", 0, 16, 1.5)]; g.add(...lamps); lamps[3].position.copy(hall(0, 1.7, DOOR + .9));

  const lights = [-1, 1].map(() => { const f = flare("#cfe6ff", 2.4, 0, .5); g.add(f); return f; });

  // ---- Behind him ----
  const after = [0, 1].map(() => { const d = shrike(); g.add(d); return d; }), chase = new THREE.Group(), tracers = bolts(Array.from({ length: 22 }, (_, i) => { const k = i % 2 ? 1 : -1, t = .05 + i * .125, a = rand(i) * 6.283, r = .9 + rand(i + 3) * 2.2; return { t, from: V(k * 3 + rand(i + 5), 2.4, 15), to: V(Math.cos(a) * r, Math.sin(a) * r, -40), v: 70 }; }), RED, [3.6, .036]); chase.add(tracers); g.add(chase);
  const lick = flying([{ t: .001, at: V(0, 0, 0), size: 1.7, way: V(.4, .5, .9) }, { t: .12, at: V(0, 0, 0), size: 1.1, way: V(.2, .7, .6) }], "#ffd2a0"); g.add(lick);
  // Everything it had: a few in the hangar first, a breath, and then all of it. Then the spine, then their own ship, which was right on top of it.
  const sunny = V(.35, .55, -.75), gas = inferno([[.05, [0, 2, -13], 9, 1.9], [.5, [-4, 1.5, -14], 8, 1.8], [NOVA, HEART, 46, 13], [NOVA + .1, [-25, 14, 2], 33, 12], [NOVA + .16, [26, -8, 4], 35, 12.5], [NOVA + .5, [10, 25, 24], 46, 14], [NOVA + .85, [-14, -20, 30], 40, 14]], { sun: sunny.toArray() }), embers = shower([[NOVA, HEART, 62], [NOVA + .02, HEART, 40], [NOVA + .5, [0, 6, 28], 60], [NOVA + 1.15, [0, 2, 60], 56], [.05, [0, 1, -15], 26]]), front = wave(HEART);
  // The rings, wherever something in them goes; and then the belly of their own ship.
  const more_ = [inferno([[2.5, [41, 28, 46], 13, 6], [2.2, [-47, 2, 2], 13, 6], [2.35, [47, -3, -2], 14, 6.5], [3.2, [-21, 47, 46], 13, 6], [3.8, [25, -41, 46], 14, 6.5]], { sun: sunny.toArray(), steps: 26 }), inferno([[3.5, [-24, 33, -30], 13, 6], [4.1, [2, 35, -32], 16, 7], [4.8, [27, 36, -28], 17, 7.5], [5.6, [-37, 35, -34], 13, 7]], { sun: sunny.toArray(), steps: 30 })]; g.add(...more_);
  const flung = Array.from({ length: 13 }, (_, i) => { const a = i * 2.4 + .4, k = .35 + rand(i) * .8; return [NOVA + rand(i + 2) * .12 + (i % 4 === 3 ? .5 : 0), HEART, [Math.cos(a), Math.sin(a) * .9, -k + (i % 3) * .3], 26 + rand(i + 3) * 30, 1.6 + rand(i + 5) * 2.2]; }), smoke = comets(flung), brands = swarm(new THREE.DodecahedronGeometry(1, 0), metal("#241c1a", .4, .8, { emissive: "#ff5a14", emissiveIntensity: 1.6 }), flung.length); g.add(gas, embers, front, smoke, brands);
  const END = [[.3, [-15, 9, -13], 5], [.55, [14, 1, -14], 5.5], [.8, [3, 16, -10], 6]].map(([t, p, size, ring]) => ({ t, at: V(...p), size, long: 2.6 + size * .07, ring: !!ring })), last = fires(END, { pool: 7 }), glare = flare("#ffb27a", 300, 0, .3), pops = [0, 1].map(() => { const f = fires([{ t: 0, at: V(0, 0, 0), size: 3.4, long: 2.2 }, { t: .15, at: V(.8, .4, 0), size: 2.2, long: 1.8 }], { pool: 2 }); f.userData.at = V(0, 0, 0); g.add(f); return f; }); glare.position.set(...HEART); g.add(last, glare);

  // A fuse: how long since we came past, by the clock or by the route, whichever's further on.
  const fuse = (at_, pace) => { const f = { lit: null, age: -1, set(t, time) { if (t < at_) { f.lit = null; f.age = -1; } else { f.lit ??= time; if (time < f.lit) f.lit = time; f.age = Math.max(time - f.lit, (t - at_) * pace); } } }; return f; }, wing = fuse(HIT, HOMELEN * 3), doom = fuse(DOOM, HOMELEN * 3);
  const WAVE = { at: V(...HEART), r: 0, push: 0, rays: 0, smear: 0 }; let now = 0; const rumble = (s) => fight.bursts.reduce((m, e) => { const a = s - e.t; return a > 0 && a < 1.2 && e.size > 5 ? Math.max(m, (1 - a / 1.2) ** 2) : m; }, 0), filmed = (t) => t >= T1 && t < T2, on = (t) => t > FROM && t < TO;
  const blast = [[2.02, .9, 1.4], [3.05, .3, .5], [answers[6].end, .35, .7], [24.9, .4, .9], [27, .4, .8], [FLICK, .3, .4], [FLICK + .62, .3, .5], [ROOF - .28, .6, .8], [ROOF, 1, 1.5], [37.6, .5, 1], [39.9, .5, 1], [41.5, .3, 1.8], [42.1, .7, 1.1], [BREACH, .9, 1.5], ...BLOWS.map((e) => [e.t, e.how === "rise" ? .34 : .17, .3])];
  const hold = (who, b, k, two) => { who.group.updateMatrixWorld(true); reach(who.chest, who.arms[1], 1, grip.copy(b.hilt).addScaledVector(b.way, -.012)); if (two < .01) return; rest.set(-.2, .02, -.04).applyMatrix4(who.chest.matrixWorld); reach(who.chest, who.arms[0], -1, hand.copy(b.hilt).addScaledVector(b.way, -.062 * k / SIZE).lerp(rest, 1 - two)); };
  const busy = (i, s) => BLOWS.reduce((m, e) => { const v = bump(e.t - .34, e.t, (e.till || e.t) + .1, (e.till || e.t) + .45, s); return e.by === i ? [Math.max(m[0], v), m[1]] : [m[0], Math.max(m[1], v)]; }, [0, 0]);
  // From the stores to the nose of the ship, before the film finds him there.
  const come = new THREE.CatmullRomCurve3([[-4.6, 4.4], [-3.4, 1.4], [-2, -2.6], [HALL.x, HALL.z + 1.6]].map(([x, z]) => V(x, DECK, z))), length = come.getLength(); let tread = 0;

  return {
    ...stop, life: "home", sees: 180, path, shots, film, focus: (t) => { if (t < U(.75)) return 2; if (t < T2) return t > U(3.4) ? 0 : undefined; const [, , , , e, f] = along(shots, t, look), [i, j, l] = along(path, t, here), w = smooth(TO, U(5.4), t); return point.set(i * w - 2.3 * bump(U(5.6), U(6), U(7.4), U(7.8), t), e + (j - e) * w, f + (l - f) * w); },
    hold: [[-1, -.5, U(8.75), U(9.6)]], parks: [[-1, T2]], gentle: [[0, U(2.5), 9], [U(2.5), FROM, 5], [TO, DOOM, 4.8], [DOOM, U(7.75), 10.5], [U(7.75), U(9.5), 5]], takes: [[FROM, TO, LONG, MARKS, .2]], catch: U(HOMELEN - .7), brisk: (t) => (t > T2 ? 40 : undefined),
    room: undefined, rooms: [{ at: [0, -.6, -2.5], t: at(9), env: .8, dark: 1, inside: (t) => (t > U(2.55) && (t < T2 || t < U(4.3)) ? 1 : 0) }], lively: (t) => t < U(2.9) || t > T2,
    mirror: (t) => (t > U(2.3) && t < U(4.35) ? DECK + .014 : undefined), span: (t) => (t < U(2.2) ? 26 : 8), radius: (t) => (t < U(2) ? 0 : t < T1 ? 1.1 : t < T2 ? .7 : 0),
    // Which bit of the film it is, for the page: the bars, the words and the music all go by it. Outside it, the radio goes by the route (content.js).
    clock: (t) => (on(t) ? seconds(t) : null), says: (t) => (on(t) ? null : 100 + t * HOMELEN * 10),
    hurt: (t) => (t >= HIT ? 1 : 0), blades: (t) => { const s = seconds(t); if (!filmed(t) || s < 3.8) return null; return [0, 1].map((i) => { swords[i](s, hA, dA); hA.addScaledVector(dA, .5); swords[i](s - .03, hB, dB); hB.addScaledVector(dB, .5); return [(i && s < 18 ? 0 : drawn(i, s)) * (i ? .8 : 1), clamp(hA.distanceTo(hB) / .03 / 9)]; }); },
    push: (t) => { const s = seconds(t); return t < T1 ? .03 : filmed(t) ? (s < 39.9 ? .03 : lerp(.1, .85, smooth(40, 42.6, s))) : t < TO ? 1 : null; },
    rush: (t) => (t > T2 ? 1.5 : null), movers: (t) => (t > T2 ? after.map((d) => [d, 2.6]) : null),
    shake(t) {
      if (filmed(t) || on(t)) { const s = seconds(t); let k = 0; blast.forEach(([a, v, d]) => { if (s >= a && s < a + d) k = Math.max(k, v * (1 - (s - a) / d) ** 2); }); return k * (t < T2 ? .3 : .8); }
      if (doom.age >= 0) { const a = doom.age, k = (t0, v, d) => (a > t0 && a < t0 + d ? v * (1 - (a - t0) / d) ** 2 : 0); return Math.max(k(.05, .3, .5), k(.5, .35, .5), k(NOVA, .5, .9), k(REACH, 2.1, 3.2)) + .07; } if (wing.age >= 0 && wing.age < .8) return .7 * (1 - wing.age / .8); return t > TO ? .1 : t < T1 ? rumble(now % ROUND) * (t > U(1.6) ? .3 : .12) : 0;
    },
    // Hot air, for the lens. There's none outside.
    haze: (t, eye) => (t > U(2.6) && t < T2 ? flames.near(eye) : null),
    flash: (t) => (doom.age >= NOVA - .03 && t > DOOM ? .16 * bump(NOVA - .03, NOVA + .02, NOVA + .05, NOVA + .3, doom.age) : 0),
    // The wave, for the lens: where it's from, how far out it is, how hard it bends what's behind it, how much light there is to throw shadows through the wreckage, and how far the picture's dragged out as it hits us.
    boom(t) { const a = doom.age; if (a < .9 || t < DOOM || a > 9) return null; const b = a - NOVA; WAVE.r = Math.max(0, b) * SWIFT; WAVE.push = b < 0 ? 0 : .085 * Math.exp(-b * .55); WAVE.rays = b < 0 ? 0 : 1.15 * Math.exp(-b * .5); WAVE.smear = a > REACH - .05 ? .085 * Math.exp(-Math.max(0, a - REACH) * 2.1) : b > 0 ? .016 * Math.exp(-b * 3) : 0; WAVE.asp = b; return WAVE; },
    sharp(t) {
      const s = seconds(t); if (!filmed(t)) return null; let soft = 0, who = 0, y = .5;
      if (s < 6.5) soft = .007; else if (s < 10.1) soft = .012; else if (s >= 13.9 && s < 17.9) { who = 1; y = .6; soft = .018; } else if (s >= 17.9 && s < 20.5) soft = lerp(.004, .014, smooth(18.8, 19.4, s)); else if (s >= 25.7 && s < OFF) { sharp.point.copy(middle(s).p).y += .6; sharp.soft = .02; return sharp; } else if (s >= 30.6 && s < 33.1) soft = .012; else if (s >= 39.45) { sharp.point.copy(hall(0, 1, 7)); sharp.soft = .012; return sharp; }
      if (!soft) return null; sharp.point.copy(stand(who, s).p).y += y; sharp.soft = soft; return sharp;
    },
    cues: [
      ...stop.cues.filter((c) => ["stardust", "tvOn"].includes(c.name) || c.at < .19).map((c) => ({ ...c, at: U(c.at * 15), back: undefined })),
      // Going in, with it all going on round us.
      ...[[.02, "alarm"], [.18, "bolt", 1], [.34, "blow", 0], [.5, "dart", 0], [.72, "bolt", 2], [.95, "looming"], [1.15, "blow", 1], [1.4, "bolt", 3], [1.6, "dart", 1], [1.85, "bolt", 0], [2.05, "blow", 0], [2.6, "hangar"], [2.75, "alarm"], [3.1, "blow", 0], [3.45, "alarm"]].map(([n, name, k]) => ({ at: U(n), name, n: k })),
      ...[...FEET, [2.02, "doom"], [2.6, "blastDoor"], [3.9, "bladeOn"], ...wild.map((b, i) => [b.t, "rifle", i]), ...SHOTS.flatMap((q, i) => [[floor[i].t, "rifle", i + 3], [q.t, "deflect", i]]), ...DOWN.map((s, i) => [s, "drop", i]), [answers[6].end, "blow", 0], [14.1, "looming"], [18.4, "bladeOn", 1],
        ...BLOWS.flatMap((e, i) => [[e.t - .26, "swing", i], [e.t, e.how === "rise" ? "sever" : "clash", i]]), [24.9, "blow", 0], [25.8, "lock"], [27, "blow", 1], [OFF, "bladeOff"], [28.72, "bladeOn"], [FLICK - .2, "swing", 1], [FLICK, "sever"], [FLICK + .62, "flash"], [32.2, "bladeOff"], [ROOF - .28, "blow", 0], [ROOF, "doom"], [37.6, "blow", 0], [39.85, "hatchShut"], [39.95, "blow", 1], [40.2, "ignite"], [41.4, "liftoff"], [42.1, "blow", 0], ...CANNON.map((s, i) => [s, "cannon", i]), [BREACH, "doom"], [44, "launchOut"]].map(([s, name, n]) => ({ at: at(s), name, n })),
      ...[[4.95, "dart", 0], [5.15, "bolt", 0], [5.3, "bolt", 1], [5.36, "dodge"], [5.42, "scorch"], [5.6, "bolt", 2], [5.75, "nova"], [8.6, "flyby"]].map(([n, name, k]) => ({ at: U(n), name, n: k }))
    ].sort((a, b) => a.at - b.at),
    update(t, time, more) {
      now = time; wing.set(t, time); doom.set(t, time); const s = seconds(t), live = on(t), cut = filmed(t), n = t * HOMELEN, dead = doom.age < 0 ? 0 : smooth(.2, 1.1, doom.age), inside = t > U(1.5) && t < TO; stop.update(u(t), time, more);
      stop.station.alarm(1, time, { dead, at: 5.6 * smooth(U(2.6), U(3.4), t) * smooth(T2, T1, t) });
      const nova = doom.age - NOVA; stop.station.wreck(doom.age < 0 ? -1 : nova);
      // Outside: not while there's a film on, except through the way out at the very start and end of it.
      fight.set(time, { come: smooth(0, 1.75, n), off: cut && s > 1, dead, nova: doom.age < 0 ? -9 : nova }); fight.carrier.visible &&= !(inside && t < T1);
      room.visible = inside; craft.visible = (t > at(1.6) || t >= T1) && s < BREACH + .12 && t < T2; if (craft.visible) { const slam = smooth(1.6, 2.02, s); craft.position.copy(hall(0, 0, DOOR - 9 * (1 - slam))); craft.set(smooth(2.6, 3.15, s) - .02 * bump(3.1, 3.2, 3.25, 3.4, s), smooth(2.4, 2.7, s)); }
      [small, sent, guns].forEach((b) => b.set(cut ? s : -9)); spray.set(live ? s : -9); fire.set(live ? s : -9);
      flames.on[0] = inside ? 1 : 0; flames.on[1] = smooth(2, 2.5, s); flames.on[2] = smooth(answers[6].end, answers[6].end + .8, s); flames.on[3] = smooth(25, 32, s); flames.on[4] = smooth(ROOF + .1, ROOF + .8, s); flames.on[5] = smooth(FLICK + .55, FLICK + 1, s); flames.on[6] = smooth(33, 34.5, s); flames.on[7] = smooth(39.8, 42, s); drums.visible = t < T2; whoof.set(cut ? s : -1);
      beams.forEach(({ b, x, y, z, ry, rz, t: t0 }) => { const a = s - t0; b.visible = live && a > -.6; if (!b.visible) return; const down = clamp((a + .55) / .55), hop = a > 0 ? Math.abs(Math.sin(a * 9)) * .12 * Math.exp(-a * 7) : 0; b.position.copy(hall(x, lerp(8.3, y, down * down) + hop, z)); b.rotation.set(0, ry * (.4 + .6 * down), rz + (1 - down) * .9); });
      const armed = [cut && s > 1, cut && s > 13.9]; blades.forEach((b, i) => { b.visible = armed[i] && !(i === 0 && s > 33) && !(i && s > ROOF); if (b.visible) b.set(s, drawn(i, s), time); });
      crew.forEach((c, k) => {
        c.group.visible = cut && s > INTO[k][0] - .2; if (!c.group.visible) return; const [x, z] = POST[k], x0 = clamp(x * .4, -1.2, 1.2), arrive = smooth(...INTO[k], s), dead_ = clamp((s - DOWN[k]) / .6), fall = 1 - (1 - dead_) ** 2, me = stand(0, s).p, px = lerp(x0, x, smooth(.15, 1, arrive)), pz = lerp(DOOR - 1.2, z, arrive); c.group.position.copy(HALL).add(tmp.set(px, 0, pz - fall * .34));
        const yaw = Math.atan2(-(me.x - HALL.x - px), -(me.z - HALL.z - pz)); c.group.rotation.set(0, yaw, 0);
        const walking = bump(0, .06, .9, 1, arrive); c.group.rotateX(fall * 1.42); c.group.position.y += fall * .07; c.pose({ walk: Math.hypot(px - x0, pz - DOOR) / .26 * Math.PI + k, stride: walking, split: .22 * arrive * (1 - dead_), crouch: .14 * arrive * (1 - dead_), lean: .06 + walking * .16, twist: -.25 * arrive * (1 - dead_), limp: fall }, s + k * 1.7);
        const kick = [...SHOTS.map((q, j) => (q.by === k ? floor[j].t : -9)), ...wild.map((b) => (b.k === k ? b.t : -9))].reduce((m, q) => (s >= q && s < q + .16 ? Math.max(m, 1 - (s - q) / .16) : m), 0), up = smooth(.7, 1, arrive) * (1 - fall);
        c.gun.position.set(.055, lerp(.44, .645, up), lerp(-.14, -.2, up) + kick * .03); c.gun.rotation.set(lerp(-.7, 0, up) + kick * .08, 0, fall * .6); c.group.updateMatrixWorld(true); if (dead_ < .3) { reach(c.chest, c.arms[1], 1, tmp.set(0, -.05, .03).applyMatrix4(c.gun.matrixWorld)); reach(c.chest, c.arms[0], -1, tmp.set(0, -.03, -.13).applyMatrix4(c.gun.matrixWorld)); }
        c.spark.position.set(.055, .65, -.56); c.spark.material.uniforms.uP.value = kick * 2.4;
      });
      chief.group.visible = cut && s > 13.9; if (chief.group.visible) {
        const w = stand(1, s), { gone, pace } = walked[1](s), [hit, block] = busy(1, s), { h, d } = sword(1, s), press = bump(25.7, 26, 28.2, 28.5, s), trip = bump(OFF, 28.6, 29.1, 29.6, s), knees = smooth(29.05, 29.55, s) * smooth(39.3, 38.4, s), reel = bump(ROOF, ROOF + .2, 36.4, 37.8, s), set = smooth(20.2, 20.8, s) * smooth(28.6, OFF, s), late = smooth(38.4, 39.3, s), glance = smooth(41.9, 42.3, s); chief.group.position.copy(w.p); chief.group.rotation.set(0, w.yaw, 0);
        chief.pose({ walk: gone / .3 * Math.PI, stride: clamp(pace * .9) * lerp(.75, .55, set), crouch: set * .1 + hit * .1 + block * .12 + trip * .3, lean: hit * .2 - block * .06 + press * .14 + trip * .62 + knees * (.3 - .34 * smooth(30.1, 30.8, s)) + reel * .5, twist: (-h[0] * 1.5 - d[0] * .22) * (1 - smooth(OFF, 28.9, s)), split: set * .2 + hit * .2 + trip * .25, kneel: knees, nod: knees * (.35 - .85 * smooth(30.1, 30.8, s)) + reel * .5 - late * .12, look: glance * .95, wind: clamp(pace * .6 + hit * .4 + reel) }, s);
        if (s < FLICK) hold(chief, blades[1], BIG, smooth(20, 20.6, s) * smooth(28.9, 28.5, s)); else { chief.group.updateMatrixWorld(true); [0, 1].forEach((i) => { const k = i ? 1 : -1, up = Math.max(reel, 0); rest.set(k * lerp(.2, .1, up), lerp(-.2, .2, up), lerp(lerp(-.03, -.17, knees * (1 - smooth(30, 30.7, s))), -.2, up)).applyMatrix4(chief.chest.matrixWorld); reach(chief.chest, chief.arms[i], k, rest); }); } chief.spark.material.uniforms.uP.value = 0;
      }
      // After him: two of them, weaving, for as long as there's a station to have come from.
      along(path, t, here); after.forEach((d, k) => { d.visible = t > U(4.75) && t < U(8.6); if (!d.visible) return; const w = k ? 1 : -1, in_ = smooth(U(4.75), U(5.5), t), quit = 0; d.position.set(here[0] + w * (3 + (1 - in_) * 9) + Math.sin(time * 1.3 + k * 2) * 1.1 + w * quit * 26, here[1] + 1.9 + k * .8 + (1 - in_) * 12 + Math.sin(time * 1.9 + k) * .6 + quit * 9, here[2] + 14 + k * 5 + (1 - in_) * 20 + quit * 6); d.rotation.set(Math.cos(time * 1.9 + k) * .08, -w * quit * .9, -Math.cos(time * 1.3 + k * 2) * .42 - w * quit * 1.1); d.burn.material.uniforms.uP.value = 1.7;
        // The wave gets to them before it gets to us.
        const end_ = REACH - .3 + k * .42, f = pops[k]; if (doom.age < end_ || !f.userData.at.lengthSq()) f.userData.at.copy(d.position); f.position.copy(f.userData.at); f.set(doom.age >= end_ ? doom.age - end_ + .001 : -9); d.visible = doom.age < end_ + .06; });
      if (t < DOOM) pops.forEach((f) => f.set(-9));
      const hunted = t > U(5) && doom.age < NOVA + .3; chase.visible = hunted && t < U(8); if (chase.visible) { chase.position.set(here[0], here[1], here[2]); tracers.set((time * .95) % 3.4); }
      lick.set(wing.age >= 0 && wing.age < 1 ? wing.age + .002 : -9); lick.position.set(here[0] + 1.05, here[1] + .1, here[2] + .4);
      lights.forEach((f) => { f.material.uniforms.uP.value = cut ? 1.5 * smooth(40.1, 40.6, s) * (s < 40.45 && Math.sin(s * 90) > 0 ? .3 : 1) : 0; });
      last.set(doom.age < 0 ? -9 : doom.age); gas.set(doom.age); more_.forEach((m) => m.set(doom.age)); embers.set(doom.age, more?.aspect); smoke.set(doom.age); front.set(nova * SWIFT, nova < 0 ? 0 : .95 * Math.exp(-nova * .75) * smooth(5.5, 3, nova)); brands.visible = nova > 0 && nova < 9; if (brands.visible) { brands.material.emissiveIntensity = .12 + .75 * Math.exp(-nova * .4); brands.arrange((i, o) => { smoke.where(i, doom.age, o.position); o.rotation.set(nova * (1 + rand(i) * 2), nova * 1.4 + i, 0); o.scale.setScalar(flung[i][4] * .42); }); }
      glare.material.uniforms.uP.value = nova < 0 ? 0 : smooth(0, .06, nova) * (.55 * Math.exp(-nova * 3.6) + .14 * Math.exp(-nova * .4));
      // The lights, last, now everything's where it is.
      const buzz = 1 + Math.sin(time * 60) * .06; [0, 1].forEach((i) => { const b = blades[i]; lamps[i].intensity = b.visible ? drawn(i, s) * 2.6 * buzz : 0; if (b.visible) lamps[i].position.copy(b.mid); });
      const near = hits.reduce((m, h) => (s >= h.t && s < h.t + .3 && cut ? Math.max(m, Math.exp(-(s - h.t) * 14) * h.size) : m), 0), boil = live ? fire.lit.k * fire.lit.size ** 1.5 : 0, end = nova > 0 ? 30 * Math.exp(-nova * .5) * (.88 + .12 * Math.sin(time * 17) * Math.sin(time * 11)) : doom.age > 0 ? last.lit.k * last.lit.size * .6 : 0; lamps[2].intensity = 0; lamps[2].distance = end ? 0 : 60;
      if (end) { if (nova > 0) lamps[2].position.set(0, 10, -22); else lamps[2].position.copy(last.lit.at); lamps[2].intensity = end * 900; } else if (boil > .05) { lamps[2].position.copy(fire.lit.at); lamps[2].intensity = boil * 11; } else if (near > .03) { const h = hits.findLast?.((q) => s >= q.t) || hits[0]; lamps[2].position.copy(h.at); lamps[2].intensity = near * 3; } else if (cut && s > ROOF) { lamps[2].position.copy(hall(.4, .9, 1.9)); lamps[2].intensity = 16 * (.8 + .2 * Math.sin(time * 11) * Math.sin(time * 7)); } else if (cut && s > FLICK + .7) { lamps[2].position.copy(hall(DRUMS[0] + .2, 1.5, DRUMS[2] + .2)); lamps[2].intensity = 9 * (.8 + .2 * Math.sin(time * 11) * Math.sin(time * 7)); } else if (!inside && fight.lit.k > .05 && t < U(2)) { lamps[2].position.copy(fight.lit.at).add(tmp.set(0, 2, -5)); lamps[2].intensity = fight.lit.k * fight.lit.size * 90; }
      if (more?.calm) lamps[2].intensity = Math.min(lamps[2].intensity, 2); lamps[3].intensity = craft.visible ? 46 * smooth(2.5, 3.1, s) * (.93 + .07 * Math.sin(time * 9)) : 0;
    },
    act(t, time, { ship, pilot, play }) {
      const s = seconds(t), k = ship.group, me = pilot.group; ship.steps(0);
      if (t >= T2) {
        // Off: the bang from behind, a wing that doesn't like it.
        const z = (wing.age >= 0 ? Math.exp(-wing.age * 2.4) : 0) + (doom.age > REACH ? 1.25 * Math.exp(-(doom.age - REACH) * 1.15) : 0), f = t < TO ? .25 : 0; if (doom.age > REACH) { const a = doom.age - REACH; k.position.z -= 3.4 * smooth(0, .3, a) * smooth(3.6, .7, a); k.rotateX(-.3 * bump(0, .18, .4, 1.8, a)); } k.position.x += Math.sin(time * 1.1) * .25 * (t > TO ? 1 : 0); k.position.y += z * .16 * Math.sin(time * 19) + f * .06 * Math.sin(time * 31); k.rotateZ(z * .55 * Math.sin(time * 15) + bump(U(5.12), U(5.3), U(5.34), U(5.6), t) * -1.15); k.updateMatrixWorld(true); ship.hatch(0, time); pilot.board(k, 1, time); return;
      }
      const up = smooth(41.4, SHUT, s); k.position.y += up * 1.15 + Math.sin(time * 37) * .008 * smooth(40.4, 41.3, s); k.position.z -= smooth(42.6, 44.3, s) * 2.4; k.quaternion.identity(); k.rotateX(up * -.07); k.updateMatrixWorld(true); ship.gear(smooth(42.4, 41.7, s)); ship.hatch(smooth(U(2.7), U(3.3), t) * smooth(40.8, 39.85, s), time); ship.steps(smooth(U(2.7), U(3.2), t) * smooth(40.4, 39.75, s)); lights.forEach((f, i) => { f.position.set(i ? .62 : -.62, -.1, -1.9).applyMatrix4(k.matrixWorld); });
      if (s >= CLIMB[0] && t > T1) { pilot.board(k, clamp((s - CLIMB[0]) / (CLIMB[1] - CLIMB[0])), time, play); return; }
      me.visible = t > U(1.5); me.scale.setScalar(SIZE);
      if (t < T1 && s < .02) {
        const j = smooth(U(2.35), FROM, t), d = length * j, m = Math.floor(d / PACE); if (m !== tread) { if (Math.abs(m - tread) < 3 && t > U(2.3)) play?.("step", { on: "deck" }); tread = m; } come.getPointAt(j, me.position); come.getTangentAt(Math.min(.999, j), tmp); const stopped = smooth(.93, 1, j); pilot.face(lerp(Math.atan2(-tmp.x, -tmp.z), 0, stopped));
        pilot.pose({ walk: d / PACE * Math.PI, stride: smooth(0, .04, j) * (1 - stopped) * 1.15, lean: .14 * (1 - stopped), left: [0, .1, .55], right: [0, .1, .55], head: [.05, 0] }, time); return;
      }
      const w = stand(0, s), { gone, pace } = walked[0](s), { h, d } = sword(0, s), [hit, block] = s < OFF + .5 ? busy(0, s) : [0, 0], press = bump(25.7, 26, 28.1, OFF, s), ready = smooth(5.6, 6.3, s) * smooth(32.6, 32.2, s), nod_ = bump(32.45, 32.62, 32.7, 32.95, s), run = smooth(RUN[0], RUN[0] + .3, s); me.position.copy(w.p); pilot.face(w.yaw);
      const jolt = bump(2, 2.12, 2.2, 2.9, s), pose = { walk: gone / PACE * Math.PI, stride: clamp(pace * 1.1) * lerp(.55, 1.2, run), crouch: ready * .13 + hit * .08 + block * .13 + press * .1 + jolt * .3, lean: hit * .24 - block * .14 - press * .1 + ready * .03 - jolt * .2 + run * .3, twist: (-h[0] * 1.6 - d[0] * .22) * ready, split: ready * .22 + hit * .16, head: [-.04 * ready - nod_ * .3 - bump(30.2, 30.8, 32.3, 32.6, s) * .16 - jolt * .2, (h[0] * 1.2 + d[0] * .15) * ready], left: [lerp(.02, .1, run), .16, lerp(.3, 1.2, run)], right: [lerp(.1, .1, run), .14, lerp(.3, 1.2, run)] };
      // The two hands go back to one, to point it at him.
      pilot.pose(pose, time); if (s < 32.7) hold(pilot, blades[0], SIZE, smooth(5.5, 6.2, s) * smooth(30.3, 29.8, s)); me.updateMatrixWorld(true);
    }
  };
}
