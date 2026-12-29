import * as THREE from "three";
import { clamp, flare, glow, lerp, rand, smooth, swarm } from "./kit";
import { HOME, along, key } from "./flight";
import { SIZE, WHEN, footOf } from "./pilot";
import { galaxy } from "./sky";
import { throws } from "./surface";
import { titan, EYE, HEART, NECK, SHOULDER, SLOT } from "./titan";
import { items } from "./worlds";
import { flyingSet } from "./tv";
import { raid } from "./raid";
import * as fight from "./raid";
import { EXTRA, LONG, acts, projects } from "../content";

/*
  Work, told another way. Past the raiders there's somebody the size of a hill,
  asleep, with one hand held out. The five parcels are his: water for the arm, a
  coin for the heart, paint, a light for the eyes, and lunch. We land in the hand
  once, and from then on it's the lift: every part he gets back takes us to the
  next. Then he sees us off.

  Times here are r, stretches of route since the raid let go of us (content.js
  has where each delivery starts and stops). The scenes that play themselves
  have seconds of their own, sec(name, r).
*/
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const T = (r) => (EXTRA + r) / LONG, R = (t) => t * LONG - EXTRA;
const G = [0, 14, -330], DOOR = -560;

// From, to, seconds, and the marks in between where it isn't even.
const PLAYS = { water: [3.03, 5.35, 15, [[3.03, 0], [3.885, 5.8], [4.38, 9.2], [4.55, 10.6], [5.35, 15]]], coin: [7.95, 9.3, 10.6], paint: [11.75, 13, 9.6], light: [15.75, 17.1, 12], lunch: [19.45, 20.7, 10.4], home: [23, 23.75, 5.8], throw: [25.15, 26.35, 11.4] };
const sec = (name, r) => { const [a, b, s] = PLAYS[name]; return (r - a) / (b - a) * s; }, when = (name, s) => { const [a, b, q] = PLAYS[name]; return a + s / q * (b - a); };
const FREED = 4.75;    // the second of the throw at which he lets go

// The hand: [r, x, y, z, which way the fingers point, how closed it is, how far out the thumb is, tipped], from the middle of his chest.
const SIDE = -Math.PI / 2, th = (s) => when("throw", s), li = (s) => when("light", s);
const HAND = [
  [-1, 20, -14, 44, -.3, .12, .95, 0], [4.7, 20, -14, 44, -.3, .12, .95, 0], [4.95, 20, -14, 44, -.3, .5, .7, 0], [5.3, 20, -14, 44, -.3, .02, 1, 0], [6.6, 20, -14, 44, -.3, .06, .95, 0], [7.85, 7, -13.5, 36, SIDE, .02, .12, 0],
  [10.75, 7, -13.5, 36, SIDE, .04, .12, 0], [11.7, 14, 0, 46, SIDE, .05, .6, 0], [14.4, 14, 0, 46, SIDE, .05, .6, 0], [15.7, 9, 39.5, 36.5, SIDE, .04, .5, 0], [li(7), 9, 39.5, 36.5, SIDE, .04, .5, 0], [li(10.4), 9, 43.4, 37, SIDE, .06, .5, 0],
  [18.4, 9, 43.4, 37, SIDE, .06, .5, 0], [19.35, 6, 34.6, 33, SIDE, .04, .4, 0], [21.95, 6, 34.6, 33, SIDE, .04, .4, 0], [22.95, 13, 6, 45, SIDE * .5, .08, .8, 0], [23.8, 13, 6, 45, SIDE * .5, .08, .8, 0], [25.05, 14, 10, 47, 0, .1, .9, 0],
  [th(2.9), 14, 10, 47, 0, .1, .9, 0], [th(4.1), 16, -1, 36, 0, .3, .8, .16], [th(FREED), 11, 19, 47, 0, .02, 1.05, -.2], [th(6), 18, 22, 42, .2, .1, .95, -.3], [th(8), 32, -12, 34, .4, .3, .8, 0], [27, 33, -14, 34, .4, .3, .8, 0]
];
// The other one: where it is, which way its fingers point, which way the palm looks, how closed.
const OTHER = [[-1, -44, -34, 10, .1, -1, .3, 1, 0, .2, .34], [9.1, -44, -34, 10, .1, -1, .3, 1, 0, .2, .34], [9.5, -44, -33, 12, .1, -1, .4, 1, 0, .2, .75], [10, -44, -33, 12, .1, -1, .4, 1, 0, .2, .06], [10.6, -44, -34, 11, .1, -1, .3, 1, 0, .2, .25], [th(4.6), -43, -30, 12, .1, -1, .3, 1, 0, .2, .25], [th(5.8), -47, 40, 24, -.15, 1, .1, .1, 0, 1, .03], [27, -47, 40, 24, -.15, 1, .1, .1, 0, 1, .03]];
// His head: nodding, turning.
const HEAD = [[-1, .34, .1], [li(6.8), .34, .1], [li(9.8), .1, .06], [18.4, .08, .04], [19.3, .02, .02], [21.9, .04, 0], [22.9, .3, .16], [25.1, .26, .14], [th(4), .3, .16], [th(5.6), .02, .1], [27, 0, .06]];
const ROUND = [[-1, 0], [23.85, 0], [25.05, Math.PI], [27, Math.PI]];

// Standing on the palm: the ship, the foot of its ladder, where the drop goes, and the edge he jumps and throws from.
const PARK = [.65, .6, 1.3], YAW = 2.2, FOOT = footOf(PARK, YAW), BY = V(-2.12, 0, 3.46), REST = V(-2.6, .02, 3.4), EDGE = V(-5.4, 0, 2.3), TURN = V(-.6, 0, 3.3);
const JOBS = ["drop", "coin", "paint", "beacon", "basket"];
const FETCH = [null, [6.5, 7.05, 7.3, 7.85], [10.5, 11, 11.2, 11.65], [14.35, 14.85, 15.05, 15.6], [18.35, 18.8, 19, 19.4]];   // back to the ship, take the next one, and out to the edge again
const SETS = [[5.2, 6.45], [9.1, 10.5], [12.75, 14.3], [16.95, 18.3], [20.45, 21.85]], ACCENT = ["#4fd8ff", "#ffce5e", "#ff4fd0", "#ffb84a", "#b6e03a"];
const bump = (a, b, c, d, x) => smooth(a, b, x) * smooth(d, c, x);

export function colossus(lights, exit) {
  const g = new THREE.Group(), sun = [-.55, .55, .62], he = titan(), at = new THREE.Vector3(...G); he.group.position.copy(at); g.add(he.group);
  const buf = new Float32Array(10), track = (keys, r) => along(keys, clamp(r, keys[0][0], keys.at(-1)[0]), buf);
  // Where the hand is, before he turns round.
  const palm = (r) => { track(HAND, r); return [buf[0], buf[1], buf[2], buf[3]]; };
  const local = ([x, y, z], yaw, [px, py, pz]) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [px + x * c + z * s, py + y, pz - x * s + z * c]; };
  const world = (r, p) => { const [x, y, z, yaw] = palm(r), [ax, ay, az] = local(p, yaw, [x, y, z]), w = track(ROUND, r)[0]; return local([ax, ay, az], w, G); };

  // ---- The way there: out of the raid, through the rocks, and down into the hand ----
  const path = [key(0, HOME), key(fight.take[0], [0, HOME[1], -32]), key(fight.take[1], [0, HOME[1], -98])], shots = [], cues = [], gentle = [], takes = [];
  const p1 = palm(0), pad = (x, y, z) => local(local([x, y, z], p1[3], p1), 0, G), way = p1[3] + YAW, p = (r, q, yaw, hover) => path.push(key(T(r), q, yaw, hover));
  p(1.1, [4, 4, -178], 0, 0); p(2, pad(3, 9, 36), 0, 0); p(2.45, pad(2, 5.4, 11), way * .3, .55); p(2.75, pad(PARK[0], 2.6, PARK[2]), way - .5, 1); p(3, pad(...PARK), way, 1);
  // From then on it goes where the hand goes.
  const yawAt = (r) => way - p1[3] + palm(r)[3] + track(ROUND, r)[0], nose = (r) => lerp(yawAt(r), Math.PI * 2, smooth(1.7, 3.5, sec("throw", r))), lift = (r) => .95 * smooth(1.5, 3.1, sec("throw", r));
  for (let r = 3.03; r < th(FREED); r += r > 6.55 && r < 25.3 ? .06 : r >= 25.3 ? .008 : .4) p(r, world(r, [PARK[0], PARK[1] + lift(r), PARK[2]]), nose(r), 1);
  const off = world(th(FREED), [PARK[0], PARK[1] + .95, PARK[2]]); p(th(FREED), off, Math.PI * 2, 1); p(th(5.15), [off[0] + 1, off[1] + 5, off[2] - 9], Math.PI * 2, .4); p(th(6.6), [-5, off[1] + 5.5, off[2] - 38], Math.PI * 2, 0); p(th(8.7), [-1, 14, -446], Math.PI * 2, 0); p(26.55, [0, .5, -502], Math.PI * 2, 0);
  path.push(key(1, [HOME[0], HOME[1], DOOR + 9.5 + HOME[2]], Math.PI * 2));
  const foot = V(...pad(FOOT.x, 0, FOOT.z)), legs = { foot, a: V(...pad(TURN.x, 0, TURN.z)), b: V(...pad(BY.x, 0, BY.z)), socket: V(...pad(REST.x, 0, REST.z)), rest: V(...pad(REST.x, .17, REST.z)), item: null };

  // ---- The camera. c is from the middle of his chest, h from the palm, wherever that is ----
  const c = (r, x, y, z, lx, ly, lz) => shots.push([T(r), G[0] + x, G[1] + y, G[2] + z, G[0] + lx, G[1] + ly, G[2] + lz]), h = (r, x, y, z, lx, ly, lz) => { const [a, b, d] = palm(r); c(r, a + x, b + y, d + z, a + lx, b + ly, d + lz); };
  const o = (r, x, y, z, lx, ly, lz) => { const a = pad(x - 1.1, y, z + 2.3), b = pad(lx - 1.1, ly, lz + 2.3); shots.push([T(r), ...a, ...b]); };   // on the palm, as it is when we land
  c(1.5, -12, -16, 150, 6, 4, 0); c(2.2, 6, -2, 98, 17, -4, 14); o(2.7, -4.4, 6.4, 17, -1, 1.6, 0); o(3, -2.6, 2.2, 8, -1.7, .9, 0); o(3.4, -.55, 1.35, 2.9, .05, .66, 0); o(3.88, -.7, 1.15, 2.9, .05, .5, 0); o(4.3, -2.1, 1.15, 3.7, -1.75, .42, .5); o(4.56, -2.3, 1.15, 3.6, -1.7, .44, .5);
  o(4.78, -5.6, 4.6, 9, -1, 1.2, -5); c(5.1, 3, 9, 74, 18, 1, 14); c(5.5, -5, 13, 84, 11, 1, 8); c(6.5, -9, 10, 82, 9, -2, 8);
  h(7.1, -13, 11, 25, -1, .6, -2); h(7.6, -9, 7.4, 15, -2, 2.2, -8);
  const co = (s) => when("coin", s); c(co(0), .5, -9.4, 41, 4.6, -10.4, 26); c(co(2.4), .3, -7.6, 28.6, 3.7, -8.4, 21.6); c(co(4), 1.3, -7.5, 25, 3.7, -8.2, 20.8); c(co(4.6), 1.1, -7.4, 25.6, 3.5, -7.8, 21); c(co(6.4), -4.6, -7.4, 41, .9, -1.2, 20); c(co(8.6), -9, -5, 56, -1.6, 2.6, 14); c(9.35, -12, -4, 60, -3.4, 3, 14); c(10.4, -14, -1, 61, -4, 2.6, 14);
  h(10.9, -15, 12, 24, -2, 2, -4); h(11.4, -8, 6, 11, -3, 2.6, -10);
  const pa = (s) => when("paint", s); c(pa(0), 9.4, 1.5, 44.8, 10, 2.6, 26); c(pa(1.3), 9.2, 1.4, 45.2, 9.8, 4.6, 24); c(pa(2.1), 8.4, 2.2, 48, 8, 7.4, 21); c(pa(2.9), 2, 11, 66, 5, 8, 14); c(pa(6.4), -24, -6, 148, -7, -3, 0); c(13.05, -26, -7, 152, -10, -4, 0); c(14.2, -34, 4, 146, -14, -1, 0);
  h(14.9, -20, 16, 46, -5, 2, -6); h(15.5, -10, 9.6, 23, -4, 4.4, -14);
  c(li(0), 3, 43.4, 46, 5.4, 43, 20); c(li(2.6), 4.4, 42.4, 25, 6, 41, 19); c(li(4.2), 4.9, 42, 23.2, 6, 40.7, 19); c(li(4.7), 4.2, 42.6, 25.4, 5.4, 41.4, 19); c(li(6.6), 1.6, 47.4, 45, 1.2, 46, 16); c(li(9.8), -1, 51.6, 52, -.4, 48, 14); c(17.1, -8, 54, 62, -6, 46.4, 14); c(18.25, -11, 55, 64, -6.6, 45.4, 14);
  h(18.8, -11, 10.6, 24, -4, 3, -10);
  const lu = (s) => when("lunch", s); c(lu(0), 1, 37.6, 36.4, 2.4, 37.3, 20); c(lu(1.6), .2, 38.4, 38, 1.4, 38.6, 16); c(lu(3.4), -5, 45, 52, 0, 42.4, 14); c(lu(7), -8, 48, 58, -4, 43.6, 13); c(20.8, -10, 49, 62, -6.6, 43, 13); c(21.8, -13, 47, 66, -7.4, 41, 13);
  h(22.5, -13, 11, 24, -2, 1.4, 0); h(23, -6, 3.6, 7.6, -.4, 1, -1); h(23.4, -4.6, 2.6, 5.4, -.2, 1, -.6); h(23.78, -8, 4.4, 11, 0, 2, -3);
  // Over his shoulder, once he's turned his back.
  c(24.2, -18, 24, 74, 6, 14, 6); c(24.7, -28, 56, 72, -6, 16, -30); c(25.1, -35, 74, 32, -10, 11, -92); c(th(3.1), -33.6, 71, 25, -11, 10, -92); c(27, -33.6, 71, 25, -11, 10, -92);
  const hold = [[T(1.35), T(2.25), T(th(8.6)), T(th(8.6)) + 1e-5]];
  // And from in front, as we go by.
  const GO = th(3.1), SEEN = th(5.6), PAST = th(8.6), film = [{ id: 70, from: T(GO), to: T(SEEN), hard: true, wide: .3, fov: 56, keys: [[T(GO), -50, G[1] + 36, G[2] - 82, -7, G[1] + 25, G[2] - 32], [T(th(4.2)), -49, G[1] + 35, G[2] - 84, -8, G[1] + 23, G[2] - 32], [T(SEEN), -47, G[1] + 34, G[2] - 90, -6, G[1] + 29, G[2] - 40]] }, { id: 71, from: T(SEEN), to: T(PAST), hard: true, wide: .25, fov: 48, keys: [[T(SEEN), 5, G[1] + 9, G[2] - 158, -8, G[1] + 11, G[2]], [T(PAST), 1.5, G[1] + 3, G[2] - 164, -6, G[1] + 13, G[2]]] }];

  takes.push(fight.take, ...Object.values(PLAYS).map(([a, b, s, m]) => (m ? [T(a), T(b), s, m.map(([r, q]) => [T(r), q])] : [T(a), T(b), s])));
  [[6.55, 7.9, 7], [10.5, 11.7, 6.2], [14.35, 15.7, 7], [18.35, 19.4, 6], [21.95, 23, 6], [23.8, 25.1, 8.5], [5.4, 6.45, 4], [9.35, 10.45, 4.5], [13.05, 14.3, 5], [17.15, 18.3, 5], [20.75, 21.9, 5]].forEach(([a, b, s]) => gentle.push([T(a), T(b), s]));
  const cue = (r, name, n, back) => cues.push({ at: T(r), name, n, back: back && T(back) });
  // On the clock of the first errand (pilot.js), which this one keeps to.
  const u2r = (u) => 3 + (u - .283) * 5.04, r2u = (r) => .283 + (r - 3) / 5.04;
  cue(.35, "derelict"); cue(2.3, "retro"); cue(2.98, "touchdown"); cue(u2r(.293), "hatch", 0, u2r(.336)); cue(u2r(.31), "ladder", 0, u2r(.331)); cue(u2r(.4595), "locker"); cue(u2r(.47), "drip"); cue(u2r(.556), "lower"); cue(u2r(.586), "place"); cue(4.56, "flood"); cue(4.84, "servo", { sec: 2.6, k: .5 }); cue(5.28, "murmur", { n: 0 });
  cue(5.4, "tvOn"); cue(9.12, "tvOn"); cue(12.8, "tvOn"); cue(16.98, "tvOn"); cue(20.5, "tvOn");
  [[6.62, 6], [10.8, 4.8], [14.45, 6], [18.45, 4.6], [22, 5], [23.9, 7.4]].forEach(([r, s], n) => cue(r, "servo", { sec: s, k: 1, n }));
  [[1, "coin"], [2, "chirp"], [3, "chirp"], [4, "rustle"]].forEach(([i, name]) => { cue(FETCH[i][1], "locker"); cue(FETCH[i][1] + .1, name); });
  cue(7.35, "charge"); cue(co(.5), "jets", { sec: 2.7 }); cue(co(3.9), "coinDrop"); cue(co(4.9), "heartOn"); cue(co(7.4), "jets", { sec: 2.3 });
  cue(pa(1.2), "fall"); cue(pa(2.75), "paint"); cue(pa(5), "murmur", { n: 1 });
  cue(li(.4), "jets", { sec: 2.6 }); cue(li(4.1), "blip"); cue(li(4.7), "jets", { sec: 2 }); cue(li(5.7), "eyesOn"); cue(li(7), "servo", { sec: 3.4, k: .8, n: 9 }); cue(li(8.4), "murmur", { n: 2 }); cue(li(9.6), "jets", { sec: 1.6 });
  cue(18.95, "servo", { sec: 1.6, k: .5, n: 10 }); cue(lu(1.2), "fall"); [2.75, 3.55, 4.35, 5.15].forEach((s, n) => cue(lu(s), "munch", { n })); cue(lu(6.3), "murmur", { n: 3 }); cue(lu(6.5), "harvest");
  cue(u2r(.9255) - u2r(.8285) + 23, "hatchShut", 0, 23.72); cue(23.6, "ladderUp", 0, 23.7); cue(th(.05), "ignite"); cue(th(3), "servo", { sec: 1.2, k: .8, n: 11 }); cue(th(4.35), "toss"); cue(th(4.8), "launchOut"); cue(th(6.1), "murmur", { n: 4 }); cue(th(7.9), "whoosh");

  // ---- What he's sent ----
  const parcels = JOBS.map((name) => { const q = items[name](); q.visible = false; q.traverse((m) => throws(m)); g.add(q); return q; });
  const sets = projects.map((q, i) => { const tv = flyingSet(q.thumb, ACCENT[i]); tv.group.visible = false; tv.group.traverse((m) => throws(m, false)); g.add(tv.group); return tv; });
  // Paint everywhere, and crumbs.
  const splat = swarm(new THREE.SphereGeometry(1, 10, 8), glow("#ffffff", 1), 260, (i, q) => { q.scale.setScalar(.0001); }); const inks = ["#ff5326", "#10b9bd", "#ff3f9c", "#f1e6cf", "#ffc93d"].map((q) => new THREE.Color(q)); for (let i = 0; i < 260; i++) splat.setColorAt(i, inks[i % 5]); g.add(throws(splat, false));
  const crumbs = swarm(new THREE.IcosahedronGeometry(1, 0), glow("#ffffff", 1), 90, (i, q) => { q.scale.setScalar(.0001); }); const fruit = ["#e8322a", "#ff8a1f", "#b6e03a", "#ffd83a"].map((q) => new THREE.Color(q)); for (let i = 0; i < 90; i++) crumbs.setColorAt(i, fruit[i % 4]); g.add(throws(crumbs, false));
  const blaze = flare("#fff3d0", 26, 0, .4); g.add(blaze);

  const battle = raid((s) => { const spot = new Float32Array(5); along(path, fight.at(s), spot); return V(spot[0], spot[1], spot[2]); }, sun); g.add(battle.group); cues.push(...battle.cues); film.push(...(battle.film || []));
  const door = exit(DOOR, "#ffb36b"); g.add(door);
  const far = galaxy({ radius: 80, count: 16000, inner: "#d9fff4", outer: "#4f8cff", spark: "#ffd36b", twist: 7 }); far.position.set(-210, 150, -720); far.rotation.set(1.1, 0, .5);
  const star = flare("#fff1d6", 110, 1.2, .5); star.position.set(-190, 150, 60); g.add(far, star);
  lights(g, sun, "#fff2df", 3.4, "#7fc4ff", "#3a2a5a", .8);
  // What his heart and his eyes light up.
  const ember = new THREE.PointLight("#ffa040", 0, 90, 1.5), gaze = new THREE.PointLight("#ffb45a", 0, 60, 1.5); g.add(ember, gaze);

  // ---- Everybody's places ----
  const m = new THREE.Matrix4(), a = V(), b = V(), d = V(), hand = he.limbs[0].hand, q1 = new THREE.Quaternion(), look = V(), face = V(), target = V(), hot = V(), him = V(), mouthAt = V(), poked = { t: -99 };
  const inHand = (v, out) => out.copy(v).applyMatrix4(hand.matrixWorld), onHim = (x, y, z, out) => out.set(x, y, z).applyMatrix4(he.group.matrixWorld);
  const rim = (out) => out.set(EYE[0], EYE[1] - 4.15, EYE[2] + 1.9).applyMatrix4(he.head.matrixWorld), burst = V(7.5, 13.5, 19.5);
  const pose = (t, time) => {
    const r = R(t), awake = smooth(co(5), co(7.4), r), calm = awake * (1 - smooth(23.85, 24, r) * smooth(th(5.4), 25.1, r));
    he.group.position.copy(at); he.group.position.y += Math.sin(time * .55) * .32 * calm; he.group.rotation.y = track(ROUND, r)[0];
    const [x, y, z, yaw, curl, thumb, tip] = track(HAND, r); face.set(-Math.sin(yaw) * Math.sin(tip), Math.cos(tip), -Math.cos(yaw) * Math.sin(tip)); look.set(Math.sin(yaw), Math.sin(tip), Math.cos(yaw)); const w = Math.sin(time * .8) * .012 * awake;
    he.arm(0, { at: a.set(x, y, z), out: look, face, pole: b.set(1, -.7, -.35), curl: Math.max(0, curl + w), thumb });
    const k = track(OTHER, r).slice(), waving = smooth(th(5.6), th(6), r), sway = Math.sin(time * 3.1) * .34 * waving; he.arm(1, { at: a.set(k[0] + sway * 5, k[1], k[2]), out: look.set(k[3] + sway, k[4], k[5]), face: face.set(k[6], k[7], k[8]), pole: b.set(-1, -.6, -.6), curl: k[9] });
    const [nod, turn] = track(HEAD, r), chew = sec("lunch", r), munch = chew > 2.6 && chew < 5.9 ? Math.max(0, Math.sin((chew - 2.75) / .8 * Math.PI * 2 + Math.PI / 2)) : 0;
    he.head.rotation.set(nod + Math.sin(time * .7) * .012 * awake - munch * .03 + bump(6, 6.5, 7.4, 8.4, chew) * -.12, turn + Math.sin(time * .43) * .02 * awake, bump(li(8), li(9), 17.4, 17.9, r) * .1);
    const gape = smooth(18.9, 19.38, r) * (1 - smooth(2.55, 2.85, chew)); he.jaw.rotation.x = gape * .42 + munch * .16 + bump(6.2, 6.6, 7.6, 8.4, chew) * .1; he.jaw.position.y = 8 - gape * 1.2;
    he.group.updateMatrixWorld(true);
    // Lights, from the hand inwards and out again.
    const beatAt = (time * .95) % 1, beat = awake * (Math.exp(-((beatAt - .15) ** 2) * 90) + .55 * Math.exp(-((beatAt - .42) ** 2) * 90)), start = sec("coin", r), first = bump(4.8, 5.4, 5.6, 7, start), heart = smooth(4.8, 6.4, start);
    const run = r < 6.8 ? lerp(-3, 80, smooth(4.52, 5.4, r) * .4 + clamp((r - 4.52) / .88) * .6) : r < 8.2 ? lerp(80, 146, smooth(6.9, 7.8, r)) : lerp(146, 215, smooth(4.8, 7.4, start)), wave = sec("paint", r), wet = wave < 2.75 ? -40 : (wave - 2.75) ** 1.35 * 24;
    he.set({ veins: run, heart, beat: Math.max(beat, first * 1.4), turn: time * .5 * heart, wave: r > 13.2 ? 400 : wet, mouth: smooth(18.9, 19.4, r) * (1 - smooth(8, 10, chew)) * (.5 + .8 * bump(2.4, 2.8, 4, 6, chew)), coin: smooth(7.3, 7.8, r) * (start < 3.95 ? .75 + .45 * Math.sin(time * 5) : Math.max(0, 2 - (start - 3.95) * 1.6)) });
    he.coat.uBurst.value.copy(onHim(burst.x, burst.y, burst.z, b)); he.coat.uThick.value = lerp(.0085, .0016, smooth(-.2, 2.3, r)); he.coat.uDust.value = 1;
    // His eyes follow whoever's in his hand.
    const e = sec("light", r), on = r < li(5.6) ? 0 : r > li(7) ? 1 : clamp(smooth(5.6, 5.75, e) * .5 - smooth(5.8, 5.9, e) * .4 + smooth(6.05, 6.15, e) * .7 - smooth(6.2, 6.3, e) * .5 + smooth(6.45, 7, e) * .8);
    const wink = time % 4.7, blink = Math.max(Math.exp(-(((wink - .3) * 13) ** 2)), wink > 2 ? Math.exp(-(((wink % 2.9 - 2.4) * 13) ** 2)) * (Math.floor(time / 4.7) % 3 === 0 ? 1 : 0) : 0) * smooth(li(9), li(9.6), r), tickled = Math.max(0, 1 - Math.abs(time - poked.t - .7) / .8);
    const glad = Math.max(bump(6.1, 6.7, 99, 100, chew) * (1 - smooth(21.6, 22.2, r)), smooth(th(5.3), th(5.9), r), smooth(0, .3, tickled)), lid = Math.max(.62 * (1 - smooth(6.6, 8.6, e)) * (r < li(9) ? 1 : 0), blink * (1 - glad));
    he.eyes.forEach((q, i) => { b.copy(him).applyMatrix4(m.copy(he.head.matrixWorld).invert()); d.set(q.at[0], q.at[1], q.at[2]); b.sub(d); const l = Math.max(4, b.z); q.u.uOn.value = on * 1.15; q.u.uLid.value = lid; q.u.uGlad.value = glad; q.u.uLook.value.set(clamp(b.x / l * 1.4, -1, 1), clamp(b.y / l * 1.4, -1, 1)); q.u.uSpark.value = i ? 0 : bump(4.1, 4.4, 5.4, 5.9, e); q.f.material.uniforms.uP.value = on * (1 - lid) * .42; });
    ember.position.copy(onHim(HEART[0], HEART[1], HEART[2] + 5, b)); ember.intensity = heart * (420 + beat * 380 + first * 900); gaze.position.set(0, EYE[1], EYE[2] + 9).applyMatrix4(he.head.matrixWorld); gaze.intensity = on * (1 - lid) * 260; if (r > 4.6 && r < li(5.7)) { gaze.position.copy(him).add(a.set(-1.2, 1.6, 1.8)); gaze.intensity = 9 * smooth(4.6, 5, r) * smooth(li(5.7), li(5.2), r); }
    mouthAt.set(0, 4.6, 12.5).applyMatrix4(he.head.matrixWorld);
    return { r, chew, e, wave };
  };

  // Harsha, once the first errand's done: always somewhere on the hand, or on his way to something and back.
  const flat = V(), spot = V(), next = V(), headed = V(); let held = null;
  const person = (r, time, ship, pilot, play) => {
    const i = Math.min(4, FETCH.reduce((n, f, k) => (f && r >= f[0] ? k : n), 0)), f = FETCH[i], who = pilot.group, coin = sec("coin", r), throw_ = sec("paint", r), e = sec("light", r), chew = sec("lunch", r), o = {}; let walk = null, k = 0, air = 0, aim = null, carrying = false;
    who.visible = true; who.scale.setScalar(SIZE); who.rotation.set(0, 0, 0);
    if (!i) { spot.copy(BY); aim = onHim(...SHOULDER, target); }
    else if (r < f[1]) { walk = [i === 1 ? BY : EDGE, FOOT]; k = clamp((r - f[0]) / (f[1] - f[0])); }
    else if (r < f[2]) { spot.copy(FOOT); aim = ship.getWorldPosition(target); carrying = true; }
    else if (r < f[3]) { walk = [FOOT, EDGE]; k = clamp((r - f[2]) / (f[3] - f[2])); carrying = true; }
    else { spot.copy(EDGE); carrying = i === 1 ? coin < 3.4 : i === 2 ? throw_ < 1.15 : i === 3 ? e < 3.2 : chew < 1.15; aim = i === 1 ? onHim(3.9, SLOT[1], 20, target) : i === 2 ? onHim(burst.x, burst.y, burst.z, target) : i === 3 ? he.head.localToWorld(target.set(0, EYE[1], EYE[2])) : target.copy(mouthAt); }
    if (r > 21.95) { walk = [EDGE, FOOT]; k = clamp((r - 22) / .85); carrying = false; if (k >= 1) { walk = null; spot.copy(FOOT); aim = ship.getWorldPosition(target); } }
    if (walk) {
      // Round the drop, not over it.
      const bend = (q, out) => out.copy(walk[0]).multiplyScalar((1 - q) ** 2).addScaledVector(TURN, 2 * q * (1 - q)).addScaledVector(walk[1], q * q); bend(k, spot); bend(Math.min(1, k + .04), next); if (k > .95) { bend(k - .05, headed); next.copy(spot).multiplyScalar(2).sub(headed); }
      const long = walk[0].distanceTo(TURN) + walk[1].distanceTo(TURN); o.walk = pilot.amble(long * k, play, "polished"); o.stride = smooth(0, .08, k) * smooth(1, .92, k); aim = inHand(next, target);
    }
    inHand(spot, who.position);
    // Up on his jets: to the slot and back, to the eye and back.
    const hopTo = (from, to, s0, s1, s, high) => { const q = smooth(s0, s1, s); who.position.lerpVectors(from, to, q); who.position.y += Math.sin(q * Math.PI) * high; };
    const home = flat.copy(who.position), bob = Math.sin(time * 1.9) * .09;
    if (i === 1 && coin > .5 && coin < 9.7) {
      onHim(3.9, SLOT[1] - .38, 21.05, a); onHim(1.2, -5, 27.5, b); air = smooth(.5, .8, coin) * smooth(9.7, 9.3, coin);
      if (coin < 4.5) hopTo(home, a, .5, 3.2, coin, 1.1); else if (coin < 7.4) hopTo(a, b, 4.5, 6.4, coin, .3); else hopTo(b, home, 7.4, 9.6, coin, .6); who.position.y += bob * air; if (coin > 4.6) aim = onHim(...HEART, target); if (coin > 9.2) aim = onHim(...HEART, target);
    }
    if (i === 3 && e > .4 && e < 11.4) {
      rim(a); onHim(-2.6, 48.4, 33, b); air = smooth(.4, .7, e) * (1 - bump(2.7, 3, 4.5, 4.8, e)) * smooth(11.4, 11, e);
      if (e < 4.6) hopTo(home, a, .4, 2.9, e, 1.4); else if (e < 9.6) hopTo(a, b, 4.6, 6.4, e, .8); else hopTo(b, home, 9.6, 11.3, e, .4); who.position.y += bob * air;
      const set = bump(2.9, 3.4, 4, 4.5, e); o.crouch = set * .62; o.lean = set * .5; if (e > 4.4) aim = he.head.localToWorld(target.set(0, EYE[1], EYE[2]));
    }
    d.subVectors(aim, who.position); const flatly = Math.hypot(d.x, d.z) || 1; pilot.face(Math.atan2(-d.x, -d.z));
    const carry = [1.05, .02, .75], loose = [.05, .14, .3], tip = clamp(Math.atan2(d.y - .4, flatly), -.5, .75), moving = bump(6.55, 6.75, 7.7, 7.95, r) + bump(10.6, 10.8, 11.5, 11.75, r) + bump(14.4, 14.6, 15.5, 15.8, r) + bump(18.4, 18.6, 19.2, 19.45, r) + bump(21.95, 22.1, 22.7, 23, r);
    Object.assign(o, { left: carrying ? carry : loose, right: carrying ? carry : loose, head: [walk ? .05 : -(-tip * .8), 0], jet: air * .9 }); o.head[0] = walk ? .05 : tip * .8;
    // Not falling off.
    if (moving > .01 && !walk) { const s = Math.sin(time * 2.3) * .2; o.crouch = .16 * moving; o.spread = [.16 * moving, .16 * moving]; if (!carrying) { o.left = [.15, lerp(.14, 1.1 + s, moving), .3]; o.right = [.15, lerp(.14, 1.1 - s, moving), .3]; } o.tilt = s * .3 * moving; }
    if (air > .1) { o.crouch = Math.max(o.crouch || 0, .16 * air); o.split = .16 * air; if (!o.lean) o.lean = .22 * air * (i === 1 ? bump(.6, 1.2, 2.4, 3.1, coin) : bump(.5, 1.1, 2.2, 2.8, e)); if (!carrying) { o.left = [.2, .5 + bob, .4]; o.right = [.2, .5 - bob, .4]; } }
    if (i === 1 && coin > 3.1 && coin < 4.4) { const push = bump(3.2, 3.7, 4, 4.4, coin); o.left = o.right = [lerp(1.05, 1.55, push), .02, lerp(.75, .05, push)]; }
    // Both arms back over his head, and away.
    const lob = i === 2 ? throw_ : i === 4 ? chew : -9; if (lob > -.5 && lob < 2.6) { const back = bump(.1, .7, .86, 1.12, lob), go = bump(.9, 1.15, 1.5, 2.3, lob); o.left = o.right = [1.05 + back * 1.7 + go * 1.1, .05, .75 - back * .2 - go * .6]; o.lean = back * -.3 + go * .35; o.crouch = back * .3; o.split = (back + go) * .25; }
    const cheer = (!i ? bump(4.85, 5, 5.35, 5.6, r) : 0) + (i === 1 ? bump(9.6, 10.2, 40, 41, coin) * smooth(9.9, 9.6, r) : 0) + (i === 2 ? bump(3.4, 3.9, 9, 9.6, throw_) : 0) + (i === 4 ? bump(6.6, 7, 9.6, 10.2, chew) : 0), wave_ = i === 3 ? Math.max(bump(7.4, 7.9, 9, 9.5, e), bump(17.35, 17.55, 18.05, 18.25, r)) : 0;
    if (cheer > .01) { const s = Math.sin(time * 4.4) * .16, mix = (p, q) => p.map((v, n) => lerp(v, q[n], cheer)); o.left = mix(o.left, [0, 2.6 + s, .1]); o.right = mix(o.right, [0, 2.6 - s, .1]); }
    if (wave_ > .01) o.right = o.right.map((v, n) => lerp(v, [0, 2.5 + Math.sin(time * 6) * .3, .35][n], wave_));
    pilot.pose(o, time); who.updateMatrixWorld(true);
    // The thing in his hands, and where it goes.
    held = null; parcels.forEach((q, n) => { q.visible = false; q.rotation.set(0, 0, 0); q.scale.setScalar(1); if (n) return; });
    if (!i && r < 5.6) { const q = parcels[0], gone = smooth(4.56, 4.95, r); q.visible = gone < .99; inHand(REST, q.position); q.position.y += .15 * (1 - gone) - .02; q.scale.set(1 + gone * 2.4, Math.max(.02, 1 - gone), 1 + gone * 2.4); }
    if (i) {
      const q = parcels[i]; held = q;
      if (carrying && (r >= f[1])) { const out = smooth(f[1], f[1] + .1, r); q.visible = true; pilot.hands(b); if (lob > 0) { const lift_ = bump(.1, .7, .86, 1.12, lob) + bump(.9, 1.15, 1.5, 2.3, lob); b.y += lift_ * .34; b.addScaledVector(d.set(0, 0, 0), 0); } ship.localToWorld(a.set(-.3, -.12, -.75)); q.position.lerpVectors(a, b, out); q.scale.setScalar(lerp(.2, 1, out)); if (i === 1) { q.quaternion.copy(who.quaternion); if (coin > 3.1) q.position.lerp(onHim(3.9, SLOT[1] - .2, 20.75, a), smooth(3.1, 3.4, coin)); } if (i === 3 && e > 2.9) { rim(a); q.position.lerp(a, smooth(2.95, 3.2, e)); } }
      else if (i === 1 && coin < 4.05) { q.visible = true; onHim(3.9, SLOT[1] - .2, lerp(20.75, 19.9, smooth(3.4, 4, coin)), q.position); q.quaternion.copy(who.quaternion); q.scale.set(1, 1, 1); }
      else if (i === 2 && throw_ < 2.75) fly(q, throw_, onHim(burst.x, burst.y, burst.z, b), 4.6, time, 1.4);
      else if (i === 3 && r < 27) { q.visible = r < 19; rim(q.position); q.quaternion.copy(he.head.getWorldQuaternion(q1)); }
      else if (i === 4 && chew < 2.75) fly(q, chew, b.copy(mouthAt), 2.4, time, 1.6);
    }
  };
  const fly = (q, s, to, high, time, big) => { const k = clamp((s - 1.15) / 1.6); q.visible = true; inHand(EDGE, a); a.y += .95; q.position.lerpVectors(a, to, k); q.position.y += Math.sin(k * Math.PI) * high; q.rotation.set(-k * 7, k * 2, 0); q.scale.setScalar(lerp(1, big, k)); };

  const span = (t) => { const r = R(t), near = Math.max(bump(2.3, 2.6, 4.62, 4.9, r), bump(22.7, 22.9, 23.7, 23.9, r)), mid_ = Math.max(bump(6.9, 7.2, co(4.6), co(5.2), r), bump(11.1, 11.4, pa(2.2), pa(3), r), bump(15, 15.4, 21.6, 22.4, r)); return Math.exp(lerp(lerp(Math.log(84), Math.log(24), mid_), Math.log(6), near)); };
  const heartAt = V(), centre = V(), subject = V(), SUBJECT = [[-1, 8, 6, 0], [1.5, 6, 2, 0], [2.7, 20, -13, 44], [4.7, 20, -13, 44], [5.1, 23, 0, 24], [6.5, 20, -4, 26], [7.9, 5, -10, 27], [co(4.6), 3.8, -8, 21], [co(7), 0, 5, 20], [10.4, 0, 5, 20], [11.6, 10, 4, 34], [pa(1.7), 8, 7, 28], [pa(5), 0, 8, 0], [12.8, 0, 61, 0], [14.2, 0, 61, 0], [15.6, 6, 44, 22], [li(3), 6.2, 42, 20], [li(6.4), 0, 45, 16], [li(9.2), 0, 56, 16], [18.2, 0, 57, 14], [19.4, 1, 39, 18], [lu(5), 0, 45, 16], [20.6, 0, 54, 14], [21.8, 0, 54, 14], [23, 13, 7, 45], [23.7, 13, 7, 45], [24.8, -6, 14, -10], [27, -10, 14, -50]];
  const ray_ = new THREE.Sphere(), hitAt = V();
  const showing = (raycaster) => sets.findIndex((q) => q.group.visible && q.on > .7 && raycaster.intersectObject(q.face).length);
  const touching = (raycaster, t) => { const r = R(t); if (battle.on(t) || r < li(9) || r > 23) return false; ray_.center.set(0, EYE[1] - 2, 0).applyMatrix4(he.head.matrixWorld); ray_.radius = 15; if (raycaster.ray.intersectSphere(ray_, hitAt)) return true; ray_.center.copy(onHim(0, 2, 0, b)); ray_.radius = 22; return !!raycaster.ray.intersectSphere(ray_, hitAt); };

  return {
    group: g, door, shift: 0, life: "colossus", deep: true, sees: 330, film, room: battle.room, push: (t) => battle.push?.(t) ?? null, blades: battle.hum, shake: (t) => (battle.on(t) ? battle.shake(t) : .22 * bump(2.7, 2.9, 3.2, 4.4, sec("paint", R(t))) + .1 * bump(4.8, 5, 5.4, 6.6, sec("coin", R(t)))), movers: (t) => (battle.on(t) ? battle.movers?.(t) : null), rush: (t) => (battle.on(t) ? battle.rush?.(t) : undefined), flash: battle.flash, sharp: (t) => (battle.on(t) ? battle.sharp?.(t) : null), clock: (t) => (battle.on(t) ? fight.seconds(t) : null),
    says: (t) => { const r = R(t); return r > .1 ? 100 + r * 10 : null; },
    nebula: { a: "#0e4a6b", b: "#2d5ad0", c: "#7dffd8", seed: 23.4, density: .5 }, env: 1.15,
    grade: { lift: [.004, .012, .026], gain: [1, 1.01, 1.02], sat: 1.08, con: .16 }, span: (t) => (battle.on(t) ? 5.5 : span(t)), radius: (t) => (battle.on(t) ? .7 : clamp(span(t) * .08, .7, 3.4)),
    heart(t) { const h_ = battle.heart?.(t); if (h_) return h_; if (battle.on(t)) return null; const w = smooth(1.9, 3.9, Math.log(span(t))); centre.set(0, 6, 8).applyMatrix4(he.group.matrixWorld); inHand(a.set(-2, 0, 2), heartAt); return heartAt.lerp(centre, w); },
    mirror: (t) => (battle.on(t) ? battle.mirror(t) : undefined),
    path, shots, hold, parks: [[T(3), T(th(FREED))]], cues, gentle, takes, catch: T(26.6),
    focus: (t) => { const r = R(t), q = track(SUBJECT, r); return subject.set(q[0] + G[0], q[1] + G[1], q[2] + G[2]).lerp(him, .8 * Math.max(bump(pa(-.6), pa(.1), pa(1.9), pa(2.4), r), bump(li(2), li(2.8), li(4.3), li(5), r))); },
    update(t, time, { camera, play }) {
      battle.update(t, time); far.rotation.z = .5 + time * .01;
      const seen = !battle.cut(t); he.group.visible = seen; const { r, chew, e, wave } = pose(t, time); ember.intensity *= seen ? 1 : 0;
      splat.visible = wave > 2.7 && wave < 6; if (splat.visible) { const s = wave - 2.75; onHim(burst.x, burst.y, burst.z, b); splat.arrange((i, q) => { const u = rand(i) * 2 - 1, n = rand(i + 300) * 6.283, w = Math.sqrt(1 - u * u), v = 6 + rand(i + 600) ** 2 * 26; q.position.set(b.x + Math.cos(n) * w * v * s * .8, b.y + u * v * s * .8 - s * s * 1.2, b.z + 1.4 + Math.abs(Math.sin(n) * w) * v * s); q.scale.setScalar(Math.max(1e-4, (.1 + rand(i + 900) ** 3 * .75) * smooth(0, .08, s) * smooth(3.2, 1.4, s))); }); }
      crumbs.visible = chew > 2.7 && chew < 7.4; if (crumbs.visible) crumbs.arrange((i, q) => { const s = chew - 2.8 - (i % 4) * .8, u = rand(i) * 2 - 1; q.position.copy(mouthAt).add(a.set(u * (5 + s * 3), 1.4 + rand(i + 20) * 3 * s - s * s * 2.6, 2.5 + rand(i + 40) * 5 * s)); q.rotation.set(s * 5 * u, i, s * 4); q.scale.setScalar(Math.max(1e-4, (.12 + rand(i + 60) * .26) * smooth(0, .06, s) * smooth(1.6, .7, s))); });
      blaze.visible = false; if (wave > 2.7 && wave < 3.6) { blaze.visible = true; onHim(burst.x, burst.y, burst.z + 2, blaze.position); blaze.material.uniforms.uP.value = bump(2.7, 2.78, 2.85, 3.5, wave) * 2.4; } if (e > 4 && e < 6) { blaze.visible = true; rim(blaze.position); blaze.position.y += .6; blaze.material.uniforms.uP.value = bump(4.1, 4.3, 5, 5.9, e) * .16; }
      // The case study, on its television, up and to the left of whatever's happened; over the top of it on a phone.
      const n = clamp((1.35 - camera.aspect) / .8); sets.forEach((s, i) => { const [p0, p1_] = SETS[i], come = smooth(p0, p0 + .28, r) * (1 - smooth(p1_ - .14, p1_, r)); s.on = come; s.group.visible = come > .002; if (!s.group.visible) return; camera.getWorldDirection(look); a.set(1, 0, 0).applyQuaternion(camera.quaternion); b.set(0, 1, 0).applyQuaternion(camera.quaternion); s.group.position.copy(camera.position).addScaledVector(look, 6).addScaledVector(a, lerp(-2.9, 0, n)).addScaledVector(b, lerp(.84, 1.55, n) - (1 - come) * 4.4 + Math.sin(time * 1.1) * .04); s.group.scale.setScalar(lerp(.58, .37, n) * (.3 + come * .7)); s.group.quaternion.copy(camera.quaternion); s.group.rotateY(lerp(.2, 0, n) + Math.sin(time * .7) * .05 + (1 - come) * 2.4); s.group.rotateZ(Math.sin(time * .9) * .03); s.set(clamp((r - p0 - .16) / .22) * smooth(p1_, p1_ - .12, r), time, lerp(1.12, .95, n)); });
      if (!seen) sets.forEach((s) => { s.group.visible = false; });
    },
    act(t, time, { ship, pilot, play }) {
      parcels.forEach((q) => { q.visible = false; }); if (battle.act(t, time, { ship, pilot, play })) return;
      const r = R(t), s = sec("throw", r), body = ship.group; him.copy(body.position);
      // Riding in his hand.
      if (r > 3 && s < FREED + .4) { inHand(a.set(PARK[0], PARK[1] + lift(r), PARK[2]), b); hand.getWorldQuaternion(q1).multiply(new THREE.Quaternion().setFromAxisAngle(UP, nose(r) - palm(r)[3] - track(ROUND, r)[0])); const k = smooth(FREED + .4, FREED, s); body.position.lerp(b, k); body.quaternion.slerp(q1, k); body.updateMatrixWorld(true); him.copy(body.position); }
      const u = r2u(r), shut = .8285 + sec("home", r) / PLAYS.home[2] * .1285; ship.hatch(smooth(...WHEN.open, u) * (1 - smooth(...WHEN.shut, shut)), time); ship.steps(smooth(.31, .333, u) * (1 - smooth(.93, .95, shut)));
      if (r < u2r(.625)) { pilot.errand(u, legs, body, time, play); if (r > u2r(WHEN.set[1])) { parcels[0].visible = true; const gone = smooth(4.56, 4.95, r); inHand(REST, parcels[0].position); parcels[0].position.y += .15 * (1 - gone); parcels[0].scale.set(1 + gone * 2.4, Math.max(.02, 1 - gone), 1 + gone * 2.4); parcels[0].visible = gone < .99; } }
      else if (r < 23) person(r, time, body, pilot, play);
      else pilot.board(body, smooth(0, 1, 0) + clamp((shut - WHEN.in[0]) / (WHEN.in[1] - WHEN.in[0])), time, play);
      if (r > 3.9 && r < 23) him.copy(pilot.group.position);
    },
    over: (raycaster, t) => showing(raycaster) >= 0 || touching(raycaster, t),
    tap(raycaster, t, time, play) { const on = showing(raycaster); if (on >= 0) return { open: on }; if (!touching(raycaster, t)) return false; if (time - poked.t > 1.4) { poked.t = time; play?.("murmur", { n: 5 }); } return true; }
  };
}
