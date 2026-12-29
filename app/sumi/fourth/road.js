/*
  The road.

  The whole site is one brush stroke on one sheet of paper, and he never leaves it. It runs
  right, down, left, down, right and up, which is how you write 己: "self". Nobody's told
  until the camera pulls back at the end.

  Everything's measured in units (he's 2.6 tall), y up. s is how far he's walked. A screen
  is about 16 units across on a computer and 9 on a phone.

    row 1  y 0      the four things that got him here, and the rain
    fall 1          through the ink, past the reel
    row 2  y -78    five deliveries, walked right to left
    fall 2          under an umbrella, as the rain stops
    row 3  y -156   the day off, on the bike
    hook            the ramp, and the moon
*/
export const ROW = [0, -78, -156], TALL = 2.6;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export const START = 7, WELL = 136.2, EDGE = 5.5, FALL = 161, TIP = [180, -130], MOON = [190, -114.5, 10.5];
// The hook at the end of the stroke: how high its top is at x.
export const hook = (x) => ROW[2] + 26 * clamp((x - 146) / 34) ** 2;
// The road goes to sea before the wave.
export const flood = (x) => ramp(x, 112, 146);

// Jumps along a row: from x, to x, height at each end, how high the arc goes.
const HOPS = [
  [[55.6, 59.4, 0, 0, 1.7]],
  [[64.4, 61.9, 0, 1.9, 1.1], [60.7, 57.6, 1.9, 1.9, 1], [56.5, 53.3, 1.9, 1.9, 1], [52.2, 48.6, 1.9, 0, 1.1]],
  []
];
export const lift = (row, x) => {
  let y = 0, air = 0; for (const [a, b, y0, y1, h] of HOPS[row]) { const u = (x - a) / (b - a); if (u < 0) break; if (u >= 1) { y = y1; air = 0; continue; } y = lerp(y0, y1, u) + h * 4 * u * (1 - u); air = 1 - 2 * u || .001; } return { y, air };
};
const CARDS = 13;
// He swings from side to side on the way down, always the side the next picture isn't.
export const card = (i) => ({ y: -17.5 - i * 4.55, side: i % 2 ? 1 : -1 });
const weave = (y, wide) => { const n = (-17.5 - y) / 4.55; return ramp(-y, 9, 16) * (1 - ramp(-y, 73, 78)) * Math.cos(Math.PI * clamp(n, -1, CARDS)) * (wide ? 2.9 : 2.5); };
const curve = (a, b, c, d) => (t) => { const m = 1 - t; return [0, 1].map((k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]); };

export function createRoute(wide) {
  const X = [], Y = [], S = [], mark = {}; let far = 0;
  const put = (x, y) => { if (X.length) { const d = Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]); if (d < 1e-6) return; far += d; } X.push(x); Y.push(y); S.push(far); };
  // A row's length is measured along the ground, so jumping doesn't change his stride.
  const along = (row, a, b) => { const n = Math.ceil(Math.abs(b - a) * 6); for (let i = 0; i <= n; i++) put(lerp(a, b, i / n), ROW[row]); };
  const run = (fn, n) => { for (let i = 0; i <= n; i++) put(...fn(i / n)); };

  along(0, START, 147); mark.sink = far;
  run(curve([147, 0], [154, 3.4], [FALL + weave(-9, wide), 1], [FALL + weave(-9, wide), -9]), 60); mark.fall = far;
  run((t) => { const y = lerp(-9, -76, t); return [FALL + weave(y, wide), y]; }, 420); mark.swim = far;
  run(curve([FALL + weave(-76, wide), -76], [FALL, -87], [156, -86.5], [148, -86]), 60);
  run(curve([148, -86], [141, -85.6], [WELL, -86], [WELL, -79]), 60); mark.up = far;
  run(curve([WELL, -79], [WELL, -72.6], [132.4, -72], [131.2, ROW[1]]), 60); mark.land = far;
  along(1, 131.2, EDGE); mark.edge = far;
  run(curve([EDGE, ROW[1]], [2.6, -73.4], [-3.2, -73], [-3.4, -81]), 60); mark.float = far;
  run((t) => [-3.4 + 1.5 * t + Math.sin(t * Math.PI * 5) * 1.5 * (1 - ramp(t, .86, 1)) - .001, lerp(-81, ROW[2], t)], 400); mark.down = far;
  along(2, -1.9, 9); mark.bike = far;
  along(2, 9, 146); mark.ramp = far;
  run((t) => { const x = lerp(146, TIP[0], t); return [x, hook(x)]; }, 120); mark.jump = far;
  run(curve(TIP, [183.2, -125], [186, -118], [MOON[0] - .4, MOON[1] + .4]), 60); mark.end = far;

  const find = (s) => { let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; } return lo; };
  const at = (s) => { s = clamp(s, 0, far); const i = find(s), u = (s - S[i]) / (S[i + 1] - S[i] || 1); return [lerp(X[i], X[i + 1], u), lerp(Y[i], Y[i + 1], u)]; };
  // How far he's walked when he's at x on a row, or at a depth in one of the falls.
  const row = (r, x) => r === 0 ? clamp(x, START, 147) - START : r === 1 ? mark.land + 131.2 - clamp(x, EDGE, 131.2) : mark.down + clamp(x, -1.9, 146) + 1.9;
  const deep = (fall, y) => { const [a, b, y0, y1] = fall ? [mark.float, mark.down, -81, ROW[2]] : [mark.fall, mark.swim, -9, -76]; let lo = a, hi = b; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(m)[1] > y) lo = m; else hi = m; } return lo; };

  // Where the scroll slows down so there's time to read: [from, to, units for each screen of scrolling].
  const slow = [];
  const linger = (a, b, v) => slow.push([a, b, v]);
  linger(0, 5, 6);
  [46, 64, 82, 100].forEach((x) => linger(row(0, x - 2.5), row(0, x + 5.5), 6.2));
  linger(row(0, 134), mark.fall + 6, 11); linger(mark.fall + 6, mark.swim, 7.6); linger(mark.swim, mark.land, 9);
  [124.2, 97.2, 72.2, 43, 17.6].forEach((x) => linger(row(1, x + 3.4), row(1, x - 3.4), 4.2));
  linger(mark.edge, mark.down, 11); linger(mark.down, mark.down + 22, 9); linger(row(2, 112), row(2, 122), 8); linger(mark.ramp, mark.end, 11);
  const cruise = 14, thrift = wide ? 1 : 1.28, step = .25, V = [0];
  const pace = (s) => { let v = cruise; for (const [a, b, u] of slow) { const k = ramp(s, a - 5, a) * (1 - ramp(s, b, b + 5)); v = Math.min(v, lerp(cruise, u, k)); } return v * 1.25 / thrift; };
  for (let s = 0; s < far; s += step) V.push(V[V.length - 1] + step / pace(s + step / 2));
  const PULL = 4.6, walk = V[V.length - 1];
  // Scroll, in screens, to distance and back. pull is the camera letting go, 0 to 1.
  const where = (v) => { const x = clamp(v, 0, walk); let lo = 0, hi = V.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (V[m] <= x) lo = m; else hi = m; } return { s: Math.min(far, (lo + (x - V[lo]) / (V[lo + 1] - V[lo] || 1)) * step), pull: clamp((v - walk - .25) / (PULL - 1.1)) }; };
  const scroll = (s) => { const i = clamp(s, 0, far) / step, k = Math.min(V.length - 2, Math.floor(i)); return V[k] + (V[k + 1] - V[k]) * (i - k); };
  return { at, row, deep, mark, length: far, where, scroll, screens: walk + PULL };
}
