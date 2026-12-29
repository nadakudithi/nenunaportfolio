/*
  What moves in each drawing, and how. Places are on a ten by ten grid laid over it.

  joints: [x, y, width, height, how], an oval of the picture that turns about a pivot
  or shifts, taking less of its surroundings with it towards the rim. Each motion is
  [how far, times a second, head start]: turn in radians, dx and dy in hundredths of
  the picture, grow as a fraction. A motion can also be a function of the time.
  glow: [x, y, size, strength], a lamp or a fire. stream: which way the smoke, rain
  or water in its map runs, and how fast. gust: how hard the wind blows.
*/
import { GLOWS, JOINTS, createInk } from "./ink";
export { createInk };

const TAU = Math.PI * 2, wave = (m, t) => !m ? 0 : typeof m === "function" ? m(t) : m[0] * Math.sin(TAU * (t * m[1] + (m[2] || 0)));
// Still for a while, then a quick go at it.
const now_and_then = (amp, every, len, hz, late = 0) => (t) => { const u = ((t + late) % every) / len; return u < 1 ? amp * Math.sin(Math.PI * u) * Math.sin(TAU * u * len * hz) : 0; };
const nod = (x, y, rx, ry, head, amp = .05, hz = .3) => [x, y, rx, ry, { p: [x, y + ry * .9], turn: [amp, hz, head], dy: [.25, hz * 2, head] }];
const hang = (x, y, rx, ry, top, amp = .09, hz = .34, head = 0) => [x, y, rx, ry, { p: [x, top], turn: (t) => amp * (Math.sin(TAU * (t * hz + head)) + .35 * Math.sin(TAU * (t * hz * 2.3 + head))), hold: .72 }];

export const life = {
  pass: { gust: 1.5, stream: [.05, .008, .05], joints: [] },
  theatre: {
    pivot: .42, gust: 1, joints: [hang(1.4, 3, .5, 1.35, 1.5), hang(8.3, 3, .48, 1.35, 1.5, .08, .3, .4), [8.62, 5.2, .6, .7, { p: [9, 5.6], turn: now_and_then(.16, 4.2, 1.1, 4) }], [8.9, 3.5, .6, .8, { p: [9, 4.2], turn: [.03, .23] }], nod(1.15, 7.6, .55, 1.3, 0, .06, .5), nod(2.38, 7.7, .5, 1.3, .3, .07, .42), nod(3.4, 7.9, .5, 1.1, .6, .06, .56), nod(5.72, 7.8, .5, 1.2, .15, .07, .47), nod(7.72, 7.8, .5, 1.2, .8, .06, .52), nod(8.98, 7.9, .5, 1.1, .45, .05, .38)],
    glow: [[1.4, 3, .22, .55], [8.3, 3, .22, .55], [5, 4, .5, .16]]
  },
  ride: { gust: 3.2, pivot: .6, stream: [-.16, .012, 1.5, .9], joints: [[7.57, 7.45, .78, 2.75, { p: [7.57, 7.45], spin: 26, hold: .97 }], [4.97, 7.3, .7, 2.5, { p: [4.97, 7.3], spin: 26, hold: .97 }], [6, 1.9, 1, 2.4, { p: [5.8, 4], dy: (t) => .35 * Math.sin(t * 31) + .3 * Math.sin(t * 7), turn: [.012, .5] }]], glow: [] },
  arms: { gust: 1, pivot: .3, radial: [4.98, 6.1, .42, 1.1], joints: [[4.76, 5.1, .28, .75, { p: [4.95, 5.7], turn: [.12, .7] }], [5.2, 5, .28, .75, { p: [5, 5.7], turn: [-.12, .7, .1] }], [4.98, 6.4, .42, 2, { p: [4.98, 8.2], turn: [.035, .31], hold: .7 }]], glow: [] },
  moon: { gust: 1.4, pivot: .3, stream: [.05, .004, .03], joints: [[4.98, 6.2, .5, 1.1, { p: [4.98, 7.2], grow: [.012, .22] }], [4.97, 5.6, .2, .4, { p: [4.97, 5.9], turn: now_and_then(.12, 9, 3, .33) }]], glow: [[4.96, 4, .34, .1]] },
  "cut-demon": { gust: 3, pivot: .5, stream: [-.035, .16, 1.7], joints: [[3.75, 3, .85, 2, { p: [4.4, 4.6], grow: (t) => .07 * Math.sin(t * 1.9) + .04, turn: [.05, .45] }], [4.88, 1.6, .7, 1.9, { p: [4.9, 3.4], turn: [.045, .27], hold: .6 }]], glow: [[4.72, 1.95, .022, 1.4], [5.02, 1.95, .022, 1.4]] },
  "cut-eyes": { gust: 1.6, pivot: .5, joints: [[3.02, 5.55, .62, 1, { p: [3, 5.6], dx: (t) => t % 2.3 < .22 ? -1 : 0, hold: .45 }], [7.2, 5.5, .62, 1, { p: [7.2, 5.5], dx: (t) => t % 2.3 < .22 ? -1 : 0, hold: .45 }], [5, 5.6, 6, 3.4, { p: [5, 6], grow: [.012, .5] }]], glow: [] },
  "cut-thumb": { gust: 1.6, pivot: .5, joints: [], glow: [[8.6, 7, .12, .4]] },
  "cut-slash": { gust: 4, pivot: .5, stream: [.05, -.1, 2], joints: [[4.8, 1.4, 1.1, 2.2, { p: [4.4, 2.6], turn: [.03, .9] }]], glow: [] },
  "cut-still": { gust: 1.8, pivot: .5, stream: [-.03, .14, 1.5], joints: [[7.05, 3.6, 1.2, 5, { p: [7.05, 8.6], turn: [.018, .35], hold: .7 }], [5.1, 3.4, 1, 1.7, { p: [5, 4.6], dy: [.5, .3] }]], glow: [] },
  "cut-mask": { gust: 2, pivot: .5, joints: [[6.1, 3.7, .42, .75, { p: [6.1, 3.7], dx: (t) => .28 * Math.sin(t * 47) + .2 * Math.sin(t * 31), grow: (t) => -.1 + .03 * Math.sin(t * 40), hold: .5 }]], glow: [] },
  "place-dawn": { gust: 1.5, pivot: .3, stream: [.05, -.006, .07], joints: [[2.95, 2.9, .75, 2.1, { p: [2.6, 1.4], turn: [.06, .28], hold: .7 }]], glow: [[7.6, 2.9, .2, .3]] },
  "place-well": { gust: 1.4, pivot: .4, stream: [.04, 0, .05], joints: [[7.72, 7.9, .5, 1.6, { p: [7.75, 6.5], turn: [.1, .4], hold: .7 }], nod(8.05, 2.9, .5, 1.1, 0, .06, .24), [2, 1.5, 1, 1.4, { p: [2.2, 2.9], turn: [.035, .3], dy: [.35, .6] }], [6.7, 7.4, .4, 1.3, { p: [6.7, 6], turn: [.05, .33] }], [5.3, 4, .5, 2.6, { p: [5.2, 2.6], turn: [.03, .4, .3] }], [1.35, 4.6, .6, 1.9, { p: [1.6, 3], turn: [.025, .3, .1] }]], glow: [] },
  "place-coins": { gust: 1, pivot: .4, joints: [[4.6, 4.75, .24, .75, { p: [4.58, 5.7], turn: (t) => .42 * Math.sin(t * 5.2) - .12, hold: .6 }], [2.7, 4.5, 1.5, 2.4, { p: [2.4, 6.6], grow: [.03, .21], hold: .3 }], [1.75, 4.1, .75, 1.6, { p: [2.1, 5], turn: [.035, .21, .1] }], hang(4.36, 1.9, .5, 1.3, .8, .07, .3), [8.05, 5.4, .8, 1.5, { p: [8.4, 6.6], turn: now_and_then(.12, 5, 2, .5) }], [4.15, 4.2, .4, 1, { p: [4.15, 5], turn: [.04, .4] }]], glow: [[4.36, 1.9, .16, .6], [6.3, 2.4, .13, .5], [8.55, 1.5, .1, .4]] },
  "place-alley": { gust: 1, pivot: .5, stream: [.012, .05, .9], joints: [hang(2.87, .8, .55, 1.6, -.6, .07, .3), hang(5.2, .7, .42, 1.6, -.6, .08, .33, .3), hang(6.17, 1.9, .38, 1.4, .8, .09, .36, .6), [1.1, 2, .6, 1.7, { p: [1, 3.4], turn: [.05, .9], dy: [.4, 1.8] }], [1.85, 4.1, .6, 1.5, { p: [1.8, 5.4], turn: [.06, 1.1, .2], dy: [.5, 2.2] }], [3.15, 3.1, .65, 1.5, { p: [3, 4.6], turn: [.055, 1, .5], dy: [.45, 2] }], [5.5, 3.3, .8, 1.3, { p: [5.4, 4.6], turn: [.03, .3] }], nod(7.15, 4.3, .5, 1.2, .3, .06, .5), [4.05, 3.7, .35, .9, { p: [3.9, 5], turn: [.12, .7] }]], glow: [[2.87, .8, .2, .6], [5.2, .7, .17, .55], [6.17, 1.9, .16, .6], [8.6, 3.6, .3, .35]] },
  "place-jam": { gust: 1.4, pivot: .5, joints: [[6.05, 6.9, 1, 2, { p: [6, 8.4], turn: [.03, .9], dx: [.5, .45] }], [8.15, 6.1, .85, 1.7, { p: [8.1, 7.4], turn: [.035, 1.1, .3], dx: [.45, .5, .3] }], [9.25, 6.9, .85, 1.9, { p: [9.2, 8.4], turn: [.03, .8, .6], dx: [-.5, .4, .2] }], [8.1, 8.9, 1.1, 1.8, { p: [8.1, 10], turn: [.03, 1, .5], dx: [.5, .5, .7] }], [5, 3.1, .7, 1.2, { p: [5, 4], turn: [.04, .9, .2], dx: [.4, .6] }], [7.6, 4, .7, 1.4, { p: [7.6, 5], turn: [.04, 1.2, .4], dx: [-.4, .5] }], [7.1, 6.9, .5, 1.6, { p: [7.1, 8.4], turn: [.08, 1.4], dy: [.6, 2.8] }], [7.2, 8.3, .55, 1.4, { p: [7.1, 9.8], turn: [.08, 1.3, .4], dy: [.6, 2.6] }], [1.6, 1.4, .85, 1.3, { p: [1.6, 2.6], turn: [.03, .3] }], [3.75, 3.4, .5, 1.3, { p: [3.8, 4.8], turn: [.08, 1.5, .1] }]], glow: [] },
  "place-kitchen": { gust: 1.3, pivot: .4, stream: [.006, -.24, .42], joints: [[4.7, 4.4, 1, 2.2, { p: [4.7, .2], turn: [.018, .28], hold: .75 }], nod(7, 4.2, .5, 1.3, .1, .06, .33), nod(7.6, 2.4, .6, 1.5, .5, .04, .25), nod(8.7, 3.5, .5, 1.3, .8, .05, .3), nod(9.25, 5, .45, 1.2, .3, .06, .38), [1.3, 1.6, .55, 1.2, { p: [1.3, 2.6], turn: [.04, .3] }], [4.72, 6.2, .32, .7, { p: [4.72, 6.8], grow: (t) => .12 * Math.sin(t * 13) + .08 * Math.sin(t * 21), hold: .3 }]], glow: [[4.72, 6.2, .24, 1], [1.2, 4, .3, .2]] },
  "before-job": { gust: 1.2, pivot: .45, joints: [[4.45, 3, .95, 1.6, { p: [4.4, 4.9], turn: [.03, .19], dy: [.3, .38] }], [4.35, 6.4, .8, 1.3, { p: [3.6, 7], turn: [.05, .33] }], [4.3, 7.95, .7, .5, { p: [4.3, 8], dx: (t) => .55 * Math.sign(Math.sin(t * 4)) * Math.min(1, Math.abs(Math.sin(t * 4)) * 6), hold: .5 }], [6.1, 3, .4, .8, { p: [6.1, 4], turn: [.05, .4] }]], glow: [[2.6, 1.6, .16, .22], [7, 1.4, .16, .22]] },
  "before-mentor": { gust: 1.3, pivot: .45, stream: [.04, 0, .06], joints: [[2.8, 7.2, .95, 1.5, { p: [2, 5.4], turn: [.09, .22], hold: .5 }], [6.3, 7, .5, 1.5, { p: [6.7, 6.8], turn: [.09, .85], dx: [.7, .42], hold: .55 }], nod(1.7, 1.7, .8, 1.6, .2, .035, .2), nod(6.9, 3.2, .8, 1.3, .6, .035, .27)], glow: [] },
  "before-shift": { gust: 1.2, pivot: .5, joints: [[7, 4, .75, 1.1, { p: [6.7, 5], turn: now_and_then(.2, 3.1, 1.1, 2.2), hold: .5 }], [4.2, 5.7, .95, 1.1, { p: [2.6, 6.4], turn: [.022, 1.3], hold: .5 }], [4.4, 2, 1.1, 2, { p: [4.2, 4], turn: [.025, .2] }], [4, 8.2, 1.2, 1.2, { p: [5, 7.4], turn: now_and_then(.07, 3.1, 1.1, 2.2, -.3) }]], glow: [[9.45, 7, .3, 1], [8.18, 1.15, .1, .3]] },
  "before-now": { gust: 1.5, pivot: .5, stream: [-.035, .2, 1.3], joints: [[3.4, 1.4, 1.7, 1.6, { p: [2.4, 1.6], turn: now_and_then(.07, 5, 2.4, .8), hold: .6 }], [6, 7, .85, 2.4, { p: [6, 9.4], dy: now_and_then(.6, 4, .8, 5) }], [2.9, 6.8, .7, 1, { p: [2.9, 7], turn: [.03, .4] }]], glow: [] }
};

// Hands a plate its map, joints and lamps; call live(q, time, dt) each frame it's on the screen.
export function enliven(q, name, base = "/media/sumi/life/") {
  const l = life[name]; if (!l) return; q.life = base + name + ".webp"; q.spec = l; q.pivot = l.pivot ?? .4; q.gust = l.gust ?? 1; q.hustle = 1; q.lean = [0, 0]; q.flow1 = 0; q.clock = Math.random() * 40;
  q.live = { n: Math.min(JOINTS, l.joints.length), lamps: Math.min(GLOWS, l.glow?.length || 0), a: new Float32Array(JOINTS * 4), b: new Float32Array(JOINTS * 4), c: new Float32Array(JOINTS * 4), glow: new Float32Array(GLOWS * 4) };
  l.joints.slice(0, JOINTS).forEach(([x, y, rx, ry, how], i) => { q.live.a.set([x / 10, y / 10, rx / 10, ry / 10], i * 4); q.live.b.set([how.p[0] / 10, how.p[1] / 10, 0, 1], i * 4); q.live.c[i * 4 + 3] = how.hold ?? .4; });
}
export function live(q, time, dt, eye) {
  const l = q.spec; if (!l) return; const { a, b, c, glow } = q.live, fast = q.hustle; q.clock += dt * fast; const t = q.clock;
  l.joints.slice(0, JOINTS).forEach(([, , , , how], i) => {
    // A wheel turns by one knob at a time, over and over: it reads as spinning, and the forks stay put.
    b[i * 4 + 2] = how.spin ? (t * 3.1 * Math.max(.2, q.spin ?? 1) % 1) * TAU / how.spin : wave(how.turn, t); b[i * 4 + 3] = 1 + wave(how.grow, t); c[i * 4] = wave(how.dx, t) / 100; c[i * 4 + 1] = wave(how.dy, t) / 100;
  });
  (l.glow || []).slice(0, GLOWS).forEach(([x, y, size, v], i) => glow.set([x / 10, y / 10, size, v * (.72 + .16 * Math.sin(time * 9 + i * 2) + .12 * Math.sin(time * 23.7 + i * 5))], i * 4));
  if (l.stream) { q.flow1 = (q.flow1 + dt * l.stream[2] * fast) % 1; q.stream = [l.stream[0], l.stream[1], q.flow1, l.stream[3] || 0]; }
  if (l.radial) { q.flow1 = (q.flow1 + dt * l.radial[3] * fast) % 1; q.radial = [l.radial[0] / 10, l.radial[1] / 10, l.radial[2], 0]; q.stream = [0, 0, q.flow1, 0]; }
  // The camera never quite stands still.
  q.eye = [q.lean[0] + eye[0] + Math.sin(time * .37 + q.seed) * .011, q.lean[1] + eye[1] + Math.sin(time * .29 + q.seed * 2) * .008];
}
