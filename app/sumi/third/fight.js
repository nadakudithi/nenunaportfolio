/*
  The fight, in shadow.

  永 is the character everyone practises, because its eight strokes are all the strokes
  there are. Here each one is a sword cut: six of his, two of the demon's. The world is
  that character's square, 100 across, ground at 92.

  It's keyed the way an animator would: poses (POSE), when they're hit and how they're
  got to (HIM, IT), a camera (CAM) and a list of hits (HITS). Everything is worked out
  from one number, the time, so it can be run forwards, backwards or stopped anywhere.
  Bodies move on twos, like film; the camera doesn't.
*/
import { createGlyph } from "./writing";

const GROUND = 92, RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const EASE = { l: (u) => u, o: (u) => 1 - (1 - u) ** 4, i: (u) => u * u * u, s: (u) => u * u * (3 - 2 * u), x: (u) => u >= 1 ? 1 : 1 - 2 ** (-9 * u), h: (u) => u < 1 ? 0 : 1 };

// lean, head, sword hand x y, sword angle, both hands on it, other hand x y, front foot x y, back foot x y, hips above the ground.
// Forward is x, up is y, and 1 is his height. Hands are from the shoulder, feet from the hips.
const POSE = {
  stand: [5, 0, .05, -.27, 190, 0, -.07, -.28, .1, -.49, -.1, -.49, .49],
  iai: [44, -28, .07, -.25, 188, 0, -.03, -.25, .3, -.32, -.32, -.32, .32],
  dash: [64, -46, -.21, -.08, 186, 0, -.27, -.02, .32, -.2, -.42, -.08, .34],
  lock: [27, -8, .2, .01, 74, 1, 0, 0, .22, -.39, -.33, -.39, .39],
  strain: [38, -14, .16, .03, 84, 1, 0, 0, .2, -.35, -.38, -.35, .35],
  skid: [-20, 14, .17, .02, 58, 1, 0, 0, .32, -.34, -.16, -.34, .34],
  coil: [54, -34, .05, -.24, 205, 1, 0, 0, .2, -.24, -.24, -.24, .24],
  rise: [-16, 4, -.07, .26, 142, 1, 0, 0, .13, -.24, -.16, -.43, .45],
  chop: [42, -14, .27, -.07, -34, 1, 0, 0, .2, -.24, -.3, -.3, .4],
  ball: [62, 20, .13, -.15, 25, 1, 0, 0, .16, -.14, .03, -.16, .4],
  flat: [76, -62, .23, .16, 6, 0, -.25, .06, -.24, -.24, -.42, -.12, .4],
  slam: [54, -24, .25, -.2, -2, 1, 0, 0, .28, -.2, -.32, -.2, .21],
  flick: [12, 0, .23, .08, 76, 0, -.22, -.04, .26, -.37, -.3, -.37, .37],
  zan: [36, -26, .3, -.06, -4, 0, -.28, .06, .42, -.24, -.44, -.24, .26],
  slide: [-46, 26, .18, .14, 96, 0, -.18, -.22, .44, -.1, .0, -.12, .13],
  hop: [-26, 10, .12, .12, 100, 1, 0, 0, .24, -.24, .08, -.38, .45],
  one: [24, -6, .27, .05, 38, 1, 0, 0, .27, -.37, -.3, -.37, .37],
  two: [32, -10, .25, -.14, -24, 1, 0, 0, .32, -.34, -.32, -.34, .34],
  three: [2, 0, .08, .22, 104, 1, 0, 0, .16, -.42, -.24, -.42, .42],
  four: [40, -20, .16, -.24, 172, 1, 0, 0, .34, -.31, -.28, -.31, .31],
  guard: [-14, 6, .17, .1, 112, 1, 0, 0, .18, -.26, -.12, -.36, .42],
  thrown: [-40, 22, -.04, .2, 126, 0, .14, .16, .32, -.14, .18, -.3, .4],
  land: [48, -30, .1, -.18, 178, 0, .2, -.2, .26, -.23, -.3, -.23, .23],
  sheathe: [10, -14, .1, -.2, 172, 0, -.03, -.24, .13, -.47, -.16, -.47, .47],
  draw: [30, -20, -.02, -.12, 176, 0, -.1, -.2, .34, -.2, -.36, -.2, .3],
  // It
  rest: [8, 4, .1, -.02, 146, 0, -.07, -.3, .15, -.46, -.15, -.46, .46],
  charge: [48, -30, -.03, .12, 164, 1, 0, 0, .32, -.24, -.4, -.18, .34],
  over: [-12, 0, -.05, .26, 126, 1, 0, 0, .24, -.4, -.26, -.41, .42],
  hew: [40, -14, .27, -.1, -22, 1, 0, 0, .3, -.35, -.3, -.35, .35],
  block: [-10, 4, .18, .1, 112, 1, 0, 0, .24, -.38, -.24, -.38, .38],
  reel: [-42, -14, -.1, .16, 118, 0, -.24, .1, .28, -.36, -.12, -.4, .4],
  fall: [-64, -20, .0, .24, 100, 0, .1, .24, .34, .02, .2, -.12, .3],
  knees: [28, 26, .19, -.2, -17, 1, 0, 0, .13, -.2, -.24, -.17, .2]
};
const N = 13, R = 13;   // spin, on the end

// When each stroke of 永 is cut, in order.
const CUTS = [[2.85, 2.97], [3.25, 3.37], [3.6, 3.78], [4.02, 4.1], [4.45, 4.56], [4.85, 5.02], [6.55, 6.67], [8, 8.1]];
const cutting = (i, s) => { const u = clamp((s - CUTS[i][0]) / (CUTS[i][1] - CUTS[i][0])); return u ** 1.3; };

/*
  [time, pose, how it's got to, {x, y: off the ground, f: facing, r: spin, d: sword drawn, tip}]
  tip: [n, 0 or 1] puts him wherever his sword point is on the start or end of stroke n.
*/
const HIM = [
  [0, "stand", "l", { x: 20, y: 0, f: 1, r: 0, d: 0 }], [.55, "stand", "s"], [.92, "iai", "s", { x: 17 }], [1.2, "iai", "l", { x: 16.4 }], [1.3, "dash", "o", { x: 21, d: 1 }], [1.42, "dash", "l", { x: 35 }], [1.5, "lock", "i", { x: 41 }],
  [1.62, "strain", "o", { x: 41 }], [2.06, "strain", "l", { x: 38 }], [2.14, "skid", "o", { x: 36 }], [2.36, "skid", "o", { x: 24 }], [2.52, "coil", "s", { x: 23 }], [2.6, "rise", "o", { x: 26, y: 12 }],
  [2.85, "rise", "o", { tip: [0, 0] }], [2.97, "chop", "l", { tip: [0, 1] }], [3.08, "ball", "o", { x: 22, y: 60, r: -150 }], [3.25, "flat", "s", { tip: [1, 0], r: -360 }], [3.37, "flat", "l", { tip: [1, 1], r: -360 }],
  [3.46, "rise", "o", { x: 34, y: 66, r: 0, cut: true }], [3.6, "rise", "s", { tip: [2, 0] }], [3.78, "slam", "l", { tip: [2, 1] }], [3.94, "slam", "l", {}], [4.02, "slam", "s", { tip: [3, 0] }], [4.1, "flick", "l", { tip: [3, 1] }],
  [4.18, "coil", "s", { x: 21, y: 0 }], [4.32, "ball", "o", { x: 2, y: 30, r: -200 }], [4.45, "four", "s", { tip: [4, 0], r: -360 }], [4.56, "one", "l", { tip: [4, 1], r: -360 }], [4.76, "hop", "i", { x: 5, y: 2, r: 0, cut: true }], [4.84, "slide", "o", { x: 7, y: 0 }], [5.16, "slide", "o", { x: 58 }],
  [5.3, "land", "s", { x: 61, f: -1 }], [5.42, "one", "x", { x: 59 }], [5.56, "two", "x", { x: 58 }], [5.7, "three", "x", { x: 59 }], [5.82, "two", "x", { x: 57 }], [5.94, "four", "x", { x: 56 }], [6.06, "one", "x", { x: 55 }], [6.2, "lock", "x", { x: 58 }], [6.36, "skid", "o", { x: 52 }],
  [6.46, "coil", "s", { x: 49, f: 1 }], [6.62, "guard", "o", { x: 43, y: 23 }], [6.69, "guard", "l", { x: 42.4, y: 22.6 }], [6.9, "thrown", "i", { x: 27, y: 2 }], [6.98, "land", "o", { x: 22, y: 0 }], [7.22, "land", "o", { x: 13 }],
  [7.4, "sheathe", "s", { x: 13 }], [7.56, "sheathe", "s", { d: 0 }], [7.78, "iai", "s", { x: 13 }], [7.96, "iai", "l", { x: 12.4 }], [8, "draw", "l", { tip: [7, 0], d: 1 }], [8.1, "zan", "l", { tip: [7, 1] }],
  [8.34, "zan", "o", { x: 88, y: 0 }], [8.75, "zan", "l", { x: 89 }], [9.1, "sheathe", "s", { x: 89 }], [9.35, "sheathe", "s", { d: 0 }], [9.7, "stand", "s", {}]
];
const IT = [
  [0, "rest", "l", { x: 80, y: 0, f: -1, r: 0, d: 1 }], [.95, "rest", "l"], [1.2, "over", "s", { x: 86 }], [1.3, "charge", "o", { x: 82 }], [1.42, "charge", "l", { x: 69 }], [1.5, "lock", "i", { x: 62 }],
  [1.62, "strain", "o", { x: 62 }], [2.06, "strain", "l", { x: 58 }], [2.14, "hew", "x", { x: 55 }], [2.4, "coil", "s", { x: 60 }], [2.54, "coil", "l"], [2.8, "over", "o", { x: 80, y: 46 }], [2.85, "over", "l", { x: 79, y: 47 }], [2.97, "block", "x", { x: 76, y: 46 }],
  [3.12, "reel", "o", { x: 86, y: 42 }], [3.25, "block", "s", { x: 78, y: 36 }], [3.37, "block", "l", { x: 77, y: 34 }], [3.46, "fall", "o", { x: 80, y: 24, r: -40 }], [3.62, "fall", "i", { x: 76, y: 2, r: -80 }], [3.74, "block", "s", { x: 72, y: 0, r: 0 }], [3.78, "block", "l", { x: 71 }], [3.9, "skid", "o", { x: 78 }],
  [4.01, "over", "s", { x: 74 }], [4.1, "hew", "x", { x: 67 }], [4.2, "coil", "s", { x: 66 }], [4.44, "over", "o", { x: 55, y: 34 }], [4.56, "block", "x", { x: 54, y: 35 }], [4.68, "reel", "o", { x: 60, y: 38 }], [4.85, "over", "s", { tip: [5, 0] }], [5.02, "hew", "l", { tip: [5, 1] }],
  [5.14, "coil", "i", { x: 33, y: 0 }], [5.3, "charge", "s", { x: 35, f: 1 }], [5.42, "hew", "x", { x: 37 }], [5.56, "block", "x", { x: 35 }], [5.7, "hew", "x", { x: 36 }], [5.82, "four", "x", { x: 34 }], [5.94, "one", "x", { x: 32 }], [6.06, "block", "x", { x: 31 }], [6.2, "lock", "x", { x: 36 }], [6.3, "coil", "s", { x: 38 }],
  [6.42, "ball", "o", { x: 74, y: 56, r: 200 }], [6.55, "over", "s", { tip: [6, 0], f: -1, r: 360 }], [6.67, "hew", "l", { tip: [6, 1], r: 360 }], [6.9, "coil", "i", { x: 86, y: 0, r: 0, cut: true }], [7.2, "rest", "s", { x: 85 }], [7.5, "over", "s", { x: 84 }], [7.86, "over", "l", { x: 83 }], [8, "charge", "i", { x: 70 }], [8.1, "hew", "l", { x: 66 }],
  [8.62, "hew", "l", { x: 65.4 }], [8.8, "reel", "s", { x: 65 }], [9.02, "knees", "i", { x: 64 }], [9.8, "knees", "l", {}]
];

// Where swords meet: time, place, how hard. `flip` turns the picture to its negative for a couple of frames.
const HITS = [[1.5, 51, 72, 1, "flip"], [2.97, 58, 17, .8], [3.37, 56, 25, .5], [3.78, 55, 89, 1.1, "flip", "ground"], [4.1, 45, 77, .5], [4.56, 34, 40, .6], [5.42, 48, 70, .3], [5.56, 47, 76, .3], [5.7, 48, 68, .3], [5.82, 46, 77, .3], [5.94, 45, 74, .3], [6.06, 44, 70, .35], [6.2, 47, 71, .7], [6.67, 57, 49, .9, "flip"], [8.1, 72, 66, 1.3, "flip"]];
const LANDS = [[2.2, 34, 0, .5], [2.6, 23, 0, .7], [3.78, 36, 0, 1.4], [4.84, 8, 0, .5], [5.0, 34, 0, .4], [5.14, 36, 0, .8], [6.42, 40, 0, .5], [6.98, 22, 0, .9], [6.9, 86, 0, .8], [8.2, 84, 0, 1], [9.02, 64, 0, .5]];
// The clock stops on a hit, and goes slowly while he puts his sword away.
const STOPS = [[1.5, .14], [2.97, .12], [3.37, .05], [3.78, .22], [4.1, .07], [4.56, .1], [6.2, .1], [6.67, .16], [8.1, .75]], SLOW = [7.1, 8, .62];
const CAM = [
  [0, 51, 77, 52, 92, 0], [.95, 51, 78, 45, 82, 0], [1.25, 50, 78, 38, 76, -1.5], [1.5, 51, 76, 33, 52, -5], [2.06, 50, 75, 28, 46, -7], [2.3, 42, 74, 42, 62, -1], [2.52, 42, 72, 46, 72, 2], [2.85, 56, 26, 50, 72, 7], [2.97, 58, 25, 44, 62, 9],
  [3.12, 52, 34, 56, 86, 0], [3.37, 54, 34, 54, 76, -6], [3.58, 52, 40, 60, 80, 0], [3.78, 50, 74, 48, 66, 3], [4, 50, 76, 44, 66, 0], [4.12, 46, 74, 42, 62, -4], [4.42, 24, 50, 60, 82, -7], [4.58, 26, 46, 52, 72, 5], [4.85, 34, 54, 62, 86, 6], [5.04, 32, 62, 58, 78, 0],
  [5.3, 47, 76, 42, 58, 0], [5.6, 47, 76, 34, 48, 4], [5.95, 46, 76, 32, 46, -4], [6.2, 47, 74, 30, 44, 2], [6.42, 60, 52, 72, 92, 6], [6.67, 68, 50, 62, 86, 8], [6.98, 50, 66, 62, 104, 0], [7.2, 48, 72, 52, 96, 0], [7.5, 22, 80, 27, 40, -3], [7.8, 21, 80, 22, 32, -4], [7.97, 24, 79, 26, 40, -4],
  [8.02, 58, 64, 62, 90, 0], [8.1, 64, 66, 58, 84, 2], [8.5, 66, 66, 62, 92, 1], [9.15, 50, 47, 122, 122, 0], [9.8, 50, 46.5, 126, 126, 0]
];
// Where the scroll can leave it.
const REST = [1, 1.56, 2.97, 3.78, 4.56, 5.12, 6.2, 6.68, 7.94, 9.8];

const tFrom = (s) => STOPS.reduce((n, [a, d]) => s > a + 1e-6 ? n + d : n, s) + Math.max(0, Math.min(s, SLOW[1]) - SLOW[0]) * (1 / SLOW[2] - 1);
const LENGTH = tFrom(9.8) + .3;
const story = (t) => { let lo = 0, hi = 9.8; if (t >= tFrom(hi)) return hi; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (tFrom(m) > t) hi = m; else lo = m; } return lo; };

const HARSHA = { tall: 26, sword: .56, bulk: 1 }, DEMON = { tall: 33, sword: .84, bulk: 1.32 };
const KNEE = [.255, .255], ELBOW = [.155, .155];
const bend = (a, b, [m, n], way) => { const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1e-4, l = Math.min(far, (m + n) * .998), th = Math.atan2(dy, dx) + way * Math.acos(clamp((m * m + l * l - n * n) / (2 * m * l), -1, 1)); return [a[0] + Math.cos(th) * m, a[1] + Math.sin(th) * m]; };

export function createFight(canvas) {
  const g = canvas.getContext("2d"), glyph = createGlyph("永", { size: 1400, weight: 13, dry: 1.5, color: "#0d0c0c", seed: 5 }), pale = createGlyph("永", { size: 700, weight: 13, dry: 1.5, color: "#e8e5de", seed: 5 });
  const along = (i, u) => { const { path: p, at, length } = glyph.strokes[i], want = u * length; let k = 1; while (k < at.length - 1 && at[k] < want) k++; const f = clamp((want - at[k - 1]) / (at[k] - at[k - 1] || 1)); return [lerp(p[k - 1][0], p[k][0], f), lerp(p[k - 1][1], p[k][1], f)]; };

  // Joints, given a pose. Without a place, he's at 0,0.
  const joints = (fig, v, face, x, hip) => {
    const { tall, sword } = fig, [l, k, hx, hy, a, two, ox, oy, fx, fy, gx, gy] = v, spin = v[R] * RAD, c = Math.cos(spin), s = Math.sin(spin);
    const out = ([u, w]) => [x + face * (u * c + w * s) * tall, hip - (-u * s + w * c) * tall];
    const L = l * RAD, chest = [Math.sin(L) * .29, Math.cos(L) * .29], H = (l * .55 + k) * RAD, neck = [chest[0] + Math.sin(H) * .05, chest[1] + Math.cos(H) * .05], head = [chest[0] + Math.sin(H) * .12, chest[1] + Math.cos(H) * .12];
    let h = [hx, hy]; const far = Math.hypot(hx, hy); if (far > .305) h = h.map((n) => n * .305 / far); const hand = [chest[0] + h[0], chest[1] + h[1]], A = a * RAD, dir = [Math.cos(A), Math.sin(A)], hold = [hand[0] - dir[0] * .075, hand[1] - dir[1] * .075], free = [chest[0] + ox, chest[1] + oy], off = [lerp(free[0], hold[0], two), lerp(free[1], hold[1], two)];
    const tip = [hand[0] + dir[0] * sword, hand[1] + dir[1] * sword], foot = [fx, fy], heel = [gx, gy];
    const o = { hip: [0, 0], chest, neck, head, crown: [chest[0] + Math.sin(H) * .2, chest[1] + Math.cos(H) * .2], hand, off, tip, elbow: bend(chest, hand, ELBOW, -1), wing: bend(chest, off, ELBOW, -1), knee: bend([.02, 0], foot, KNEE, 1), shin: bend([-.02, 0], heel, KNEE, 1), foot, heel, butt: [hand[0] - dir[0] * .15, hand[1] - dir[1] * .15], sayaA: [.1, .04], sayaB: [-.4, -.1], back: [chest[0] - Math.cos(L) * .12, chest[1] + Math.sin(L) * .12], rump: [-Math.cos(L) * .13, Math.sin(L) * .13] };
    for (const n in o) o[n] = out(o[n]); o.face = face; o.turn = face * (l * .55 + k + v[R]) * RAD; o.lean = face * (l + v[R]) * RAD; return o;
  };

  const track = (fig, list) => {
    let at = { x: 0, y: 0, f: 1, r: 0, d: 0 }; const keys = list.map(([s, pose, ease, o = {}]) => { at = { ...at, ...o, tip: o.tip, cut: o.cut }; const v = [...POSE[pose], at.r]; if (at.tip) { const p = along(at.tip[0], at.tip[1]), j = joints(fig, v, at.f, 0, 0); at.x = p[0] - j.tip[0]; at.y = GROUND - v[12] * fig.tall - (p[1] - j.tip[1]); } return { s, v, ease, ...at }; });
    const state = (s) => {
      let i = 0; while (i < keys.length - 2 && keys[i + 1].s <= s) i++; const a = keys[i], b = keys[i + 1], raw = clamp((s - a.s) / (b.s - a.s)), ride = a.tip && b.tip && a.tip[0] === b.tip[0], u = ride ? cutting(a.tip[0], s) : EASE[b.ease](raw);
      const v = a.v.map((n, k) => k === R && b.cut ? (raw < 1 ? a.v[R] : b.v[R]) : lerp(n, b.v[k], u)), face = u < .5 ? a.f : b.f; let x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u);
      if (ride) { const p = along(a.tip[0], u), j = joints(fig, v, face, 0, 0); return { v, face, x: p[0] - j.tip[0], hip: p[1] - j.tip[1], d: b.d }; }
      return { v, face, x, hip: GROUND - y - v[12] * fig.tall, d: raw < .5 ? a.d : b.d };
    };
    return (s, breath = 0) => { const q = state(clamp(s, 0, 9.8)); if (breath) { q.v[0] += breath * 1.4; q.hip += breath * .16; } const j = joints(fig, q.v, q.face, q.x, q.hip); j.d = q.d; return j; };
  };
  const him = track(HARSHA, HIM), it = track(DEMON, IT);
  const camera = (s) => { let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= s) i++; const a = CAM[i], b = CAM[i + 1], u = ramp(s, a[0], b[0]); return a.map((n, k) => lerp(n, b[k], u)); };

  /* Drawing */
  let W = 1, H = 1, dpr = 1, beat = 0, salt = 0;
  const wob = (n) => (hash(beat * 7.3 + n) - .5) * 2;
  // A soft-cornered shape with a brush's edge. All wound the same way, so they add up.
  const shape = (path, pts, rough) => { let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; } if (area < 0) pts = [...pts].reverse(); const p = rough ? pts.map(([x, y]) => [x + wob(salt++) * rough, y + wob(salt++) * rough]) : pts, n = p.length, mid = (i) => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2], m = mid(n - 1); path.moveTo(m[0], m[1]); for (let i = 0; i < n; i++) { const q = mid(i); path.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); } path.closePath(); };
  const hard = (path, pts) => { let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; } if (area < 0) pts = [...pts].reverse(); pts.forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath(); };
  const limb = (path, a, b, wa, wm, wb, rough = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, at = (t, w) => [a[0] + dx * t - uy * w, a[1] + dy * t + ux * w]; shape(path, [[a[0] - ux * wa * .7, a[1] - uy * wa * .7], at(0, wa), at(.3, lerp(wa, wm, .7)), at(.6, wm), at(1, wb), [b[0] + ux * wb * .7, b[1] + uy * wb * .7], at(1, -wb), at(.6, -wm), at(.3, -lerp(wa, wm, .7)), at(0, -wa)], rough); };
  // Cloth and hair: each length of it is still catching up with where he was a moment ago.
  const ribbon = (past, name, n, seg, wind, drop, wave, clock, phase) => { const pts = [past[0][name]]; for (let i = 1; i <= n; i++) { const was = past[Math.min(past.length - 1, i)][name], q = pts[i - 1], tx = was[0] + wind[0] * i * seg * 1.6 + Math.sin(clock * 5.2 - i * .9 + phase) * wave * i * .3, ty = was[1] + (wind[1] + drop) * i * seg * 1.6 + Math.cos(clock * 6.1 - i * 1.1 + phase) * wave * i * .45, dx = tx - q[0], dy = ty - q[1], l = Math.hypot(dx, dy) || 1; pts.push([q[0] + dx / l * seg, q[1] + dy / l * seg]); } return pts; };
  const strip = (path, pts, w0, w1, rough = 0) => { const l = [], r = [], n = pts.length - 1; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, i / n) * (1 + Math.sin(i * 1.9) * .16); l.push([p[0] - dy / m * w, p[1] + dx / m * w]); r.push([p[0] + dy / m * w, p[1] - dx / m * w]); }); shape(path, [...l, ...r.reverse()], rough); };

  const body = (fig, past, clock, small) => {
    const j = past[0], T = fig.tall, b = fig.bulk, demon = fig === DEMON, r = T * .0055, ink = new Path2D(), red = new Path2D(), fold = new Path2D(), f = j.face; salt = demon ? 900 : 0;
    const v = [(j.hip[0] - past[2].hip[0]), (j.hip[1] - past[2].hip[1])], wind = [-.5 - clamp(v[0] * .05, -.5, .5), -.05];
    // Where the brush ran dry inside the cloth.
    const crease = (a, c, w, n, id) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, sx = -dy / l, sy = dx / l; for (let i = 0; i < n; i++) { const q = id * 17 + i, o = (hash(q) * 1.7 - .85) * w, o2 = o * (.55 + hash(q + 5) * .7), t0 = hash(q + 3) * .45, t1 = t0 + .25 + hash(q + 7) * .5, h = T * (.0018 + hash(q + 9) ** 3 * .0055), A = [a[0] + dx * t0 + sx * o, a[1] + dy * t0 + sy * o], B = [a[0] + dx * t1 + sx * o2, a[1] + dy * t1 + sy * o2], M = [(A[0] + B[0]) / 2 + sx * (h + T * .008), (A[1] + B[1]) / 2 + sy * (h + T * .008)], K = [M[0] - sx * h * 2, M[1] - sy * h * 2]; fold.moveTo(...A); fold.quadraticCurveTo(...M, ...B); fold.quadraticCurveTo(...K, ...A); } };
    crease(j.chest, j.hip, T * .075 * b, 13, 1); crease(j.hip, j.knee, T * .066 * b, 10, 2); crease(j.hip, j.shin, T * .066 * b, 9, 3); crease(j.knee, j.foot, T * .036 * b, 6, 4); crease(j.shin, j.heel, T * .036 * b, 6, 5); crease(j.chest, j.elbow, T * .046 * b, 7, 6); crease(j.elbow, j.hand, T * .024 * b, 3, 7); crease(j.chest, j.wing, T * .046 * b, 5, 8);
    // Far leg, near leg: wide cotton to the knee, bound below it.
    [["shin", "heel"], ["knee", "foot"]].forEach(([k, e]) => { limb(ink, j.hip, j[k], T * .068 * b, T * .078 * b, T * .062 * b, r); limb(ink, j[k], j[e], T * .06 * b, T * .042 * b, T * .024 * b, r * .7); const [x, y] = j[e]; shape(ink, [[x - f * T * .03, y - T * .02], [x + f * T * .03, y - T * .024], [x + f * T * .098, y + T * .008], [x + f * T * .09, y + T * .024], [x - f * T * .035, y + T * .024]], r * .4); });
    limb(ink, j.hip, j.chest, T * .076 * b, T * .078 * b, T * .098 * b, r);
    for (let i = 0; i < 6; i++) strip(ink, ribbon(past, i % 2 ? "rump" : "hip", 5 + (i % 3), T * (.044 + i * .004), wind, .75 + i * .16, T * .012, clock, i * .8), T * (.06 - i * .003) * b, T * .004, r * 1.3);
    // Sleeves hang from the elbow.
    [["wing", "off"], ["elbow", "hand"]].forEach(([k, e]) => { limb(ink, j.chest, j[k], T * .056 * b, T * .05 * b, T * .052 * b, r); const c = [lerp(j[k][0], j[e][0], .45), lerp(j[k][1], j[e][1], .45)]; shape(ink, [[j[k][0], j[k][1] - T * .035 * b], [c[0], c[1] - T * .03 * b], [c[0], c[1] + T * .055 * b], [j[k][0] - f * T * .03, j[k][1] + T * .095 * b], [j[k][0] - f * T * .05, j[k][1]]], r); limb(ink, j[k], j[e], T * .032 * b, T * .024 * b, T * .024 * b, r * .4); });
    shape(ink, Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283; return [j.head[0] + Math.cos(a) * T * .062 * (demon ? 1.2 : 1), j.head[1] + Math.sin(a) * T * .07 * (demon ? 1.15 : 1)]; }), r * .5); limb(ink, j.chest, j.head, T * .045 * b, T * .036 * b, T * .036 * b);
    const c = Math.cos(j.turn), s = Math.sin(j.turn), on = (x, y) => [j.head[0] + (f * x * c + y * s) * T, j.head[1] + (f * x * s - y * c) * T];
    const eyes = new Path2D(), bone = new Path2D(), pole = new Path2D();
    if (demon) {
      // Horns, a mane, a torn cloak.
      hard(ink, [on(.03, .06), on(.075, .05), on(.13, .17), on(.115, .235), on(.085, .15)]); hard(ink, [on(-.035, .07), on(.012, .075), on(.02, .17), on(-.015, .24), on(-.015, .15)]); hard(ink, [on(.03, -.06), on(.1, -.045), on(.085, -.005), on(.1, .02), on(.06, .05), on(-.02, .04)]);
      for (let i = 0; i < 9; i++) strip(ink, ribbon(past, i < 5 ? "crown" : "head", 4 + (i % 3), T * (.052 + hash(i) * .03), [wind[0] - .5, wind[1] - .7 + i * .17], .12, T * .02, clock, i * 1.7), T * .034, T * .003);
      for (let i = 0; i < 9; i++) strip(ink, ribbon(past, i % 2 ? "back" : "chest", 6 + (i % 3), T * (.066 + hash(i + 40) * .03), [wind[0] - .35, .02 + i * .075], .42, T * .02, clock, i * .7), T * .062, T * .004, r * 2.2);
      hard(eyes, [on(.03, .018), on(.085, .0), on(.08, -.012), on(.035, -.002)]); [[.062, -.04], [.085, -.034]].forEach(([x, y]) => hard(bone, [on(x, y), on(x + .014, y + .002), on(x + .009, y + .034)]));
    } else {
      hard(ink, [on(-.195, .012), on(-.1, .062), on(-.012, .125), on(.012, .125), on(.1, .06), on(.205, .0), on(.1, .015), on(-.09, .024)]); hard(eyes, [on(.028, -.006), on(.066, -.012), on(.064, -.022), on(.03, -.017)]);
      // Five parcels, still on his back.
      const dx = j.back[0] - j.rump[0], dy = j.back[1] - j.rump[1]; hard(pole, [[j.rump[0] - dx * .1, j.rump[1] - dy * .1], [j.rump[0] - dx * .1 - f * T * .012, j.rump[1] - dy * .1], [j.back[0] + dx * .42 - f * T * .012, j.back[1] + dy * .42], [j.back[0] + dx * .42, j.back[1] + dy * .42]]); const nx = -dy * f, ny = dx * f, m = Math.hypot(nx, ny) || 1, sx = nx / m * -1, sy = ny / m * -1;
      for (let i = 0; i < 5; i++) { const t = .02 + i * .27, w = T * .1, x = j.rump[0] + dx * t, y = j.rump[1] + dy * t; hard(red, [[x, y], [x + sx * w, y + sy * w], [x + sx * w + dx * .23, y + sy * w + dy * .23], [x + dx * .23, y + dy * .23]]); }
    }
    const scarf = new Path2D(); if (!demon) [0, 1].forEach((i) => strip(scarf, ribbon(past, "neck", 9 - i * 2, T * .092, [wind[0] - .6, wind[1] - .12 - i * .14], .16, T * .026, clock, i * 1.4), T * .036, T * .012, r));
    // The dry end of the brush, when he's quick.
    const quick = Math.hypot(...v); if (quick > 1.4 && !small) { const long = Math.min(13, quick * 1.1), ux = -v[0] / quick, uy = -v[1] / quick, from = ["hip", "chest", "head", "elbow", "knee", "foot", "wing", "heel", "rump"]; for (let i = 0; i < 24; i++) { const p = j[from[i % 9]], a = hash(beat + i * 3.1), l = long * (.12 + hash(beat * 3 + i) ** 2 * 1.1), w = T * .017 * a * a + .06, x = p[0] + wob(i + 50) * T * .06, y = p[1] + wob(i + 90) * T * .06; hard(ink, [[x - uy * w, y + ux * w], [x + ux * l, y + uy * l], [x + uy * w, y - ux * w]]); } }
    return { j, ink, red, fold, eyes, bone, pole, scarf };
  };

  const blade = (fig, j, night) => {
    const T = fig.tall, rim = night ? "#0c0b0b" : "#e9e6df", core = "#fbfaf7", line = "#0c0b0b";
    if (fig === HARSHA) { g.lineCap = "round"; g.strokeStyle = rim; g.lineWidth = T * .045; g.beginPath(); g.moveTo(...j.sayaA); g.lineTo(...j.sayaB); g.stroke(); g.strokeStyle = night ? "#e9e6df" : line; g.lineWidth = T * .026; g.stroke(); if (!j.d) { const dx = j.sayaA[0] - j.sayaB[0], dy = j.sayaA[1] - j.sayaB[1]; g.beginPath(); g.moveTo(j.sayaA[0], j.sayaA[1]); g.lineTo(j.sayaA[0] + dx * .28, j.sayaA[1] + dy * .28); g.stroke(); g.lineWidth = T * .012; g.beginPath(); g.moveTo(j.sayaA[0] - dy * .07, j.sayaA[1] + dx * .07); g.lineTo(j.sayaA[0] + dy * .07, j.sayaA[1] - dx * .07); g.stroke(); return; } }
    const [x, y] = j.hand, dx = j.tip[0] - x, dy = j.tip[1] - y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, w = T * (fig === DEMON ? .021 : .0135), bow = j.face * l * .055, side = [-uy, ux];
    g.lineJoin = "round"; g.beginPath(); g.moveTo(x + side[0] * w, y + side[1] * w); g.quadraticCurveTo(x + dx * .55 + side[0] * (w + bow), y + dy * .55 + side[1] * (w + bow), j.tip[0], j.tip[1]); g.quadraticCurveTo(x + dx * .55 + side[0] * (bow - w), y + dy * .55 + side[1] * (bow - w), x - side[0] * w, y - side[1] * w); g.closePath(); g.strokeStyle = line; g.lineWidth = T * .022; g.stroke(); g.fillStyle = core; g.fill();
    g.strokeStyle = night ? "#e9e6df" : line; g.lineCap = "round"; g.lineWidth = T * (fig === DEMON ? .034 : .026); g.beginPath(); g.moveTo(...j.butt); g.lineTo(x, y); g.stroke(); g.lineWidth = T * .014; g.beginPath(); g.moveTo(x + side[0] * T * .04, y + side[1] * T * .04); g.lineTo(x - side[0] * T * .04, y - side[1] * T * .04); g.stroke();
  };

  // What the sword leaves behind it: a crescent of bare paper with bristle marks in it.
  const crescent = (track_, s, ink, paper) => {
    const n = 30, a = [], now = track_(s).hand; for (let i = 0; i < n; i++) { const j = track_(s - i * .0042), h = [lerp(now[0], j.hand[0], .3), lerp(now[1], j.hand[1], .3)]; a.push([h, [h[0] + j.tip[0] - j.hand[0], h[1] + j.tip[1] - j.hand[1]]]); } let far = 0; for (let i = 1; i < n; i++) far += Math.hypot(a[i][1][0] - a[i - 1][1][0], a[i][1][1] - a[i - 1][1][1]); if (far < 9) return;
    const at = (i, q) => [lerp(a[i][0][0], a[i][1][0], q), lerp(a[i][0][1], a[i][1][1], q)], inner = (i) => lerp(.42, 1, (i / (n - 1)) ** .7);
    g.fillStyle = paper; g.globalAlpha = .92; g.beginPath(); for (let i = 0; i < n; i++) { const p = at(i, 1.02); i ? g.lineTo(...p) : g.moveTo(...p); } for (let i = n - 1; i >= 0; i--) g.lineTo(...at(i, inner(i))); g.fill(); g.globalAlpha = 1; g.strokeStyle = ink; g.lineCap = "round";
    for (let q = 0; q < 26; q++) { const h = hash(q * 5.7 + beat), start = Math.floor(hash(q * 8.1 + beat) * 9), stop = Math.min(n - 1, start + 5 + Math.floor(hash(q * 3.3 + beat) * n)), f = q === 25 ? 1 : hash(q * 2.9 + 4) ** .75; for (let i = start; i < stop; i++) { g.lineWidth = (.07 + h * h * .75) * Math.sin(Math.PI * (i - start + 1) / (stop - start + 1)) * (1 - i / n * .6) * (q === 25 ? 1.8 : 1); const k = (m) => lerp(inner(m), 1.02, f); g.beginPath(); g.moveTo(...at(i, k(i))); g.lineTo(...at(i + 1, k(i + 1))); g.stroke(); } }
  };

  const grass = Array.from({ length: 300 }, (_, i) => ({ x: -60 + i * .74 + hash(i) * .6, h: 2 + hash(i * 3.7) ** 3 * 9, k: .5 + hash(i * 9.1) }));
  const sun = document.createElement("canvas"); sun.width = sun.height = 700; { const c = sun.getContext("2d"); c.fillStyle = "#c62d22"; c.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * 6.2832, r = 336 + hash(i) * 7; c.lineTo(350 + Math.cos(a) * r, 350 + Math.sin(a) * r); } c.fill(); c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 380; i++) { c.globalAlpha = .08 + hash(i) * .24; c.fillRect(hash(i + 500) * 700 - 60, hash(i + 900) * 700, 30 + hash(i + 70) * 240, 1 + hash(i + 33) * 2); } }
  const tooth = document.createElement("canvas"); tooth.width = tooth.height = 256; { const c = tooth.getContext("2d"), d = c.createImageData(256, 256); for (let i = 0; i < 65536; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = Math.random() * 255; d.data[i * 4 + 3] = 13; } c.putImageData(d, 0, 0); }
  const hills = new Image(); hills.src = "/media/sumi/prop-hills.webp"; let weave = null;
  const marks = HITS.map(([s, x, y, power, flip, kind]) => ({ s, t: tFrom(s), x, y, power, flip: !!flip, ground: kind === "ground" })), lands = LANDS.map(([s, x, , power]) => ({ t: tFrom(s), x, power }));

  return {
    length: LENGTH, hits: marks, lands, rests: REST.map((s, i) => i === REST.length - 1 ? LENGTH : tFrom(s) + (STOPS.find(([a]) => a === s)?.[1] || 0)), cuts: CUTS.map(([a]) => tFrom(a)), story, when: tFrom,
    night: (s) => s > 7.12 && s < 8.1,
    resize() { W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 1.4, 1900 / W); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); weave = g.createPattern(tooth, "repeat"); },
    draw(t, clock) {
      const s = story(t), busy = CUTS.some(([a, b]) => s >= a - .02 && s <= b + .01), step = busy ? s : Math.floor(s * 24 + 1e-6) / 24, breath = s < 1.2 || s > 9.4 ? Math.sin(clock * 2.1) : 0; beat = Math.floor(clock * 12);
      let hit = null; marks.forEach((m) => { if (t >= m.t && t < m.t + .9) hit = m; }); const age = hit ? t - hit.t : 9, flash = hit?.flip && age < .075, dusk = this.night(s) || flash, last = s >= 8.1 && t - tFrom(8.1) < .42, night = dusk || (last && !flash);
      const paper = night ? "#0b0a0a" : "#dedbd4", ink = night ? "#e9e6df" : "#0d0c0c", cam = camera(s), zoom = Math.min(W / cam[4], H / cam[3]) * dpr, kick = hit ? hit.power * Math.exp(-age * 7) : 0;
      // On a tall screen, put the spare room in the sky.
      const lift = Math.max(0, H / zoom * dpr - cam[3]) * .18; cam[2] -= lift;
      const roll = (cam[5] + kick * Math.sin(t * 83) * 1.6) * RAD, sx = kick * Math.sin(t * 131) * 2.2, sy = kick * Math.cos(t * 113) * 2.2;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = paper; g.fillRect(0, 0, canvas.width, canvas.height);
      const view = (deep = 1) => { g.setTransform(1, 0, 0, 1, canvas.width / 2, canvas.height / 2); g.rotate(roll); g.scale(zoom, zoom); g.translate(-lerp(50, cam[1], deep) - sx, -lerp(48, cam[2], deep) - sy); };
      // Far away: a red sun, and hills in the mist.
      view(.82); g.globalAlpha = night ? .9 : 1; g.drawImage(sun, 50 - 33, 46 - 33, 66, 66); g.globalAlpha = 1;
      if (hills.complete && hills.width) { view(.9); g.globalAlpha = night ? .1 : .3; if (night) g.filter = "invert(1)"; const h = 26, w = h * hills.width / hills.height; for (let x = -w; x < 200; x += w) g.drawImage(hills, x - 20, GROUND - 23, w + .2, h); g.filter = "none"; g.globalAlpha = 1; }
      view();
      // What's been written so far.
      const us = CUTS.map((_, i) => cutting(i, s)); if (us[0] > 0) { glyph.paint(us); g.drawImage(glyph.canvas, -12, -12, 124, 124); if (last && night) { pale.paint([0, 0, 0, 0, 0, 0, 0, us[7]]); g.drawImage(pale.canvas, -12, -12, 124, 124); } }
      // The ground, and long grass that flattens when somebody lands.
      g.fillStyle = ink; g.beginPath(); g.moveTo(-90, 160); for (let x = -90; x <= 200; x += 2.5) g.lineTo(x, GROUND + .4 + (hash(x * 1.3) - .5) * 1.1); g.lineTo(200, 160); g.fill();
      const shove = (x) => { let b = 0; lands.forEach((l) => { const a = t - l.t; if (a > 0 && a < .8) { const d = x - l.x, r = a * 70; b += Math.sign(d) * l.power * Math.exp(-(((Math.abs(d) - r) / 9) ** 2)) * (1 - a / .8) * 5; } }); return b; };
      g.beginPath(); grass.forEach((b, i) => { const w = (Math.sin(clock * 1.9 + b.x * .11) + .6 * Math.sin(clock * 3.7 + b.x * .31 + i)) * .16 * b.h - b.h * .32 + shove(b.x), y = GROUND + 1; g.moveTo(b.x - .22, y); g.quadraticCurveTo(b.x + w * .25, y - b.h * .6, b.x + w, y - b.h + Math.abs(w) * .3); g.quadraticCurveTo(b.x + w * .25 + .3, y - b.h * .55, b.x + .26, y); }); g.fill();

      // Two shadows. The nearer the hit, the more of them there are.
      const cast = [[DEMON, it], [HARSHA, him]].map(([fig, where]) => ({ fig, where, past: Array.from({ length: 10 }, (_, i) => where(step - i * .034, breath)) }));
      cast.forEach(({ fig, where, past }) => { const v = Math.hypot(past[0].hip[0] - past[2].hip[0], past[0].hip[1] - past[2].hip[1]); if (v > 4) [2, 1].forEach((k) => { const old = Array.from({ length: 10 }, (_, i) => where(step - k * .036 - i * .034)), b = body(fig, old, clock, true); g.globalAlpha = k === 1 ? .26 : .12; g.fillStyle = ink; g.fill(b.ink); g.globalAlpha = 1; }); });
      cast.forEach(({ where }) => crescent(where, s, ink, night ? "#0b0a0a" : "#f4f2ec"));
      cast.forEach(({ fig, past }) => {
        const b = body(fig, past, clock), T = fig.tall; g.lineJoin = "round"; g.lineWidth = T * .034; g.strokeStyle = paper;
        g.stroke(b.scarf); g.strokeStyle = ink; g.lineWidth = T * .016; g.stroke(b.scarf); g.strokeStyle = paper; g.lineWidth = T * .034; g.fillStyle = "#c62d22"; g.fill(b.scarf); if (fig === HARSHA) { g.stroke(b.pole); g.stroke(b.red); g.fill(b.red); g.strokeStyle = ink; g.lineWidth = T * .009; g.stroke(b.red); g.fillStyle = ink; g.fill(b.pole); g.strokeStyle = paper; g.lineWidth = T * .034; }
        g.stroke(b.ink); g.fillStyle = ink; g.fill(b.ink); g.fillStyle = paper; g.globalAlpha = .5; g.fill(b.fold); g.globalAlpha = 1; blade(fig, b.j, night); g.fillStyle = fig === DEMON ? "#d8301f" : paper; g.fill(b.eyes); if (fig === DEMON) { g.fillStyle = paper; g.fill(b.bone); }
      });
      // A line runs along his blade before he moves.
      if (s > 7.62 && s < 8) { const j = him(step), u = clamp((s - 7.66) / .16), a = Math.sin(clamp(u) * Math.PI); if (a > 0) { const [x, y] = j.sayaA, r = 5 * a; g.fillStyle = "#fff"; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i / 8 * 6.283 + .3, d = i % 2 ? r * .07 : r * (i % 4 ? .5 : 1); g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } g.fill(); } }

      // Sparks, spray and dust.
      marks.forEach((m) => { const a = t - m.t; if (a < 0 || a > .5) return; const n = Math.round(12 + m.power * 26), k = 1 - (1 - clamp(a / .5)) ** 3; g.fillStyle = ink; for (let i = 0; i < n; i++) { const q = hash(i * 7.7 + m.s) * 6.283, d = (3 + hash(i * 3.1 + m.s) * 20 * m.power) * k, l = (1 + hash(i + m.s) * 7) * m.power * (1 - k), w = .12 + hash(i * 1.7) * .42 * m.power, c = Math.cos(q), e = Math.sin(q), x = m.x + c * d, y = m.y + e * d + a * a * 22; g.beginPath(); g.moveTo(x - e * w, y + c * w); g.lineTo(x + c * l, y + e * l); g.lineTo(x + e * w, y - c * w); g.lineTo(x - c * l * .4, y - e * l * .4); g.fill(); }
        if (a < .13) { const r = (4 + 10 * m.power) * (1 - a / .2); g.fillStyle = night ? "#fff" : "#fbfaf7"; g.strokeStyle = night ? "#0b0a0a" : "#0d0c0c"; g.lineWidth = .35; g.beginPath(); for (let i = 0; i < 18; i++) { const q = i / 18 * 6.283 + m.s, d = i % 2 ? r * .22 : r * (.55 + hash(i + m.s) * .7); g.lineTo(m.x + Math.cos(q) * d, m.y + Math.sin(q) * d); } g.closePath(); g.stroke(); g.fill(); } });
      lands.forEach((l) => { const a = t - l.t; if (a < 0 || a > .75) return; const u = a / .75, k = 1 - (1 - u) ** 3; g.fillStyle = night ? "#6f6c67" : "#8d8a84"; g.globalAlpha = (1 - u) * .7; g.beginPath(); for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, d = side * (1 + hash(i + l.x) * 17 * l.power) * k, r = (.7 + hash(i * 3 + l.x) * 2.3) * l.power * (.5 + k) * (1 - u * .5), x = l.x + d, y = GROUND - hash(i * 5.1) * 5 * l.power * k; g.moveTo(x + r * 1.3, y); g.ellipse(x, y, r * 1.3, r * .8, 0, 0, 6.3); } g.fill(); g.globalAlpha = 1; });

      // Lines that rush in at a hit, or past when they run.
      g.setTransform(1, 0, 0, 1, 0, 0); const cw = canvas.width, ch = canvas.height;
      if (hit && hit.power > .45 && age < .34) { const c = Math.cos(roll), e = Math.sin(roll), x = (hit.x - cam[1] - sx) * zoom, y = (hit.y - cam[2] - sy) * zoom, cx = cw / 2 + x * c - y * e, cy = ch / 2 + x * e + y * c, far = Math.hypot(cw, ch), k = 1 - age / .34; g.fillStyle = ink; g.beginPath(); for (let i = 0; i < 96; i++) { const a = (i + hash(i + beat)) / 96 * 6.283, near = far * (.3 + hash(i * 2.3 + beat) * .3 + (1 - k) * .3), w = (.002 + hash(i * 5 + beat) * .011) * k; g.moveTo(cx + Math.cos(a) * near, cy + Math.sin(a) * near); g.lineTo(cx + Math.cos(a - w) * far, cy + Math.sin(a - w) * far); g.lineTo(cx + Math.cos(a + w) * far, cy + Math.sin(a + w) * far); } g.fill(); }
      const c0 = camera(s - .04), pan = [cam[1] - c0[1], cam[2] + lift - c0[2]], rush = clamp((Math.hypot(...pan) - 1.6) / 5) + (s > 1.24 && s < 1.5 ? .8 : 0); if (rush > .05) { const a = s > 1.24 && s < 1.5 ? 0 : Math.atan2(pan[1], pan[0]), far = Math.hypot(cw, ch); g.translate(cw / 2, ch / 2); g.rotate(a); g.fillStyle = ink; g.beginPath(); for (let i = 0; i < 46 * Math.min(1, rush); i++) { let y = (hash(i * 3.9 + beat) - .5) * far; if (Math.abs(y) < ch * .2) y += Math.sign(y) * ch * .24; const x = (hash(i * 8.3 + beat) - .5) * far * 1.2, l = far * (.12 + hash(i + beat) * .4), w = 1 + hash(i * 1.9) * 4 * dpr; g.moveTo(x, y - w / 2); g.lineTo(x + l, y); g.lineTo(x, y + w / 2); } g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
      g.fillStyle = weave; g.fillRect(0, 0, cw, ch); return { s, night, hit, age };
    }
  };
}
