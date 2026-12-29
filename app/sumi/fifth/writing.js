/*
  The brush. Each character is a list of strokes in the order you'd write them, on a
  100 by 100 square, y down. A letter says how the brush moves:

    h  across, pressed at both ends      v  down               n  down, lifting off at the end
    s  sweeps away to nothing            m  swells, then flicks away to the right
    d  a dot                             k  ends in a hook

  A stroke is painted as forty bristles. They carry ink at the start and run dry by
  the end, the outside ones first, which is where the streaks come from.
*/
const KANJI = {
  雨: ["h 16,17 84,14", "v 15,33 14,60 13,88", "k 15,33 50,31 87,31 86,60 84,88 73,80", "v 50,16 50,50 50,93", "d 25,45 37,53", "d 24,63 36,71", "d 62,44 74,52", "d 62,62 74,70"],
  机: ["h 6,34 46,31", "v 27,9 27,93", "s 26,36 18,55 5,71", "d 29,42 43,56", "s 58,21 57,50 53,73 42,91", "k 58,21 79,20 78,50 79,83 88,89 97,84 97,69"],
  師: ["s 25,6 17,19", "v 12,24 12,89", "h 12,24 38,22 37,44", "h 13,45 36,44", "h 13,60 40,58 39,83", "h 13,85 38,83", "h 49,20 95,18", "v 54,40 54,79", "k 54,40 91,38 90,76 80,70", "n 72,20 72,98"],
  作: ["s 31,6 20,32 5,53", "v 21,36 21,94", "s 53,6 46,26 35,43", "h 47,28 96,26", "v 62,28 62,95", "h 63,49 89,47", "h 63,69 92,67"],
  今: ["s 50,5 34,30 5,53", "m 50,8 68,30 97,51", "h 35,47 65,45", "s 27,64 71,62 60,79 46,97"],
  見: ["v 28,9 28,60", "h 28,9 73,8 72,60", "h 29,26 71,25", "h 29,42 71,42", "h 28,59 72,59", "s 41,61 34,80 8,96", "k 59,61 59,84 68,92 91,90 94,72"],
  五: ["h 17,15 83,13", "v 47,15 36,85", "v 23,45 73,43 68,85", "h 5,88 96,85"],
  水: ["k 50,6 50,92 36,81", "s 10,34 41,31 27,60 6,82", "s 85,19 72,34 55,47", "m 53,41 70,66 97,88"],
  金: ["s 50,4 32,26 4,46", "m 50,6 70,26 97,44", "h 31,42 70,40", "h 16,60 85,58", "v 50,41 50,91", "d 26,67 36,81", "s 76,65 63,82", "h 6,94 95,91"],
  若: ["h 8,20 92,18", "v 34,6 35,31", "v 66,5 64,30", "h 6,47 95,45", "s 50,31 36,58 6,83", "v 36,64 36,95", "h 36,64 79,62 77,95", "h 37,91 77,89"],
  急: ["s 38,4 28,18 11,31", "s 36,14 63,13 49,28", "h 23,30 77,29 76,56", "h 26,43 75,42", "h 21,57 77,56", "s 21,67 11,88", "k 34,66 38,86 58,93 77,89 77,75", "d 49,63 59,75", "d 78,63 93,80"],
  食: ["s 50,3 32,24 4,42", "m 50,5 70,24 97,40", "h 39,30 62,29", "h 29,42 71,41 70,66", "h 30,54 69,53", "h 30,66 70,65", "k 29,42 29,93 49,82", "s 83,69 65,81", "m 47,68 64,83 95,96"],
  休: ["s 33,4 22,30 4,54", "v 22,34 22,96", "h 37,33 97,31", "v 66,6 66,96", "s 64,35 52,58 34,76", "m 68,36 80,56 99,74"],
  日: ["v 26,11 26,92", "h 26,11 75,10 74,92", "h 27,48 73,47", "h 27,85 74,84"],
  月: ["s 31,9 31,55 25,79 10,97", "k 31,9 77,8 77,92 63,84", "h 32,34 76,33", "h 31,57 76,56"],
  // The one everybody practises: eight strokes, and between them they're every stroke there is.
  永: ["d 44,4 58,17", "h 32,28 54,25", "v 52,24 52,55 52,86", "s 53,87 46,85 38,76", "h 8,46 34,40", "s 34,40 26,58 4,82", "s 86,29 74,40 57,49", "m 55,43 70,64 97,89"]
};
const WIDTH = {
  h: (s) => .8 + .42 * Math.exp(-((s / .1) ** 2)) + .42 * Math.exp(-(((1 - s) / .09) ** 2)) - .16 * Math.sin(s * Math.PI), v: (s) => .92 + .3 * Math.exp(-((s / .09) ** 2)) + .16 * Math.exp(-(((1 - s) / .07) ** 2)) - .1 * Math.sin(s * Math.PI),
  n: (s) => (1.05 - .14 * s) * Math.min(1, (1 - s) / .3 + .02), s: (s) => 1.15 * (1 - s) ** .62 + .03, m: (s) => s < .72 ? .34 + 1.12 * (s / .72) ** 1.5 : 1.46 * ((1 - s) / .28) ** .8 + .02,
  d: (s) => .3 + 1.15 * Math.sin(Math.min(1, s * 1.15) * 2.1), k: (s) => s < .84 ? .95 + .3 * Math.exp(-((s / .08) ** 2)) : 1.2 * ((1 - s) / .16) ** .7 + .03
};
const N = 40;

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// The path a brush takes through some points: smooth, but it stops and turns at a corner.
export function trace(points) {
  const n = points.length, tan = points.map((p, i) => { if (!i || i === n - 1) { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)]; return [(b[0] - a[0]) * .9, (b[1] - a[1]) * .9]; } const a = points[i - 1], b = points[i + 1], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); return c < .62 ? null : [(b[0] - a[0]) * .5, (b[1] - a[1]) * .5]; });
  const out = []; for (let i = 0; i < n - 1; i++) { const a = points[i], b = points[i + 1], d = [b[0] - a[0], b[1] - a[1]], ta = tan[i] || d, tb = tan[i + 1] || d, m = Math.max(5, Math.ceil(Math.hypot(...d) / 1.6)); for (let k = i ? 1 : 0; k <= m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]; out.push([h[0] * a[0] + h[1] * ta[0] + h[2] * b[0] + h[3] * tb[0], h[0] * a[1] + h[1] * ta[1] + h[2] * b[1] + h[3] * tb[1]]); } }
  let far = 0; const at = [0]; for (let i = 1; i < out.length; i++) { far += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]); at.push(far); } return { points: out, at, length: far };
}

export function strokesOf(ch) { return KANJI[ch].map((s) => { const [kind, ...p] = s.split(" "); return { kind, points: p.map((q) => q.split(",").map(Number)) }; }); }

export function createGlyph(ch, { size = 512, weight = 10.5, dry = 1, seed = ch.codePointAt(0), margin = 12, color = "#fff" } = {}) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; const g = canvas.getContext("2d"), k = size / (100 + margin * 2), R = random(seed);
  g.lineCap = "round"; g.strokeStyle = g.fillStyle = color;
  const strokes = strokesOf(ch).map(({ kind, points }) => {
    const { points: p, at, length } = trace(points), wide = WIDTH[kind], bits = [], load = .85 + R() * .3, full = weight * (kind === "d" ? 1.05 : 1);
    const nib = -.62;   // the brush is held at a slant
    for (let b = 0; b < N; b++) {
      const o = (b / (N - 1)) * 2 - 1, own = R(), wet = load * (1.12 - .42 * Math.abs(o) ** 3 - own * .5), late = (o + 1) * .16 * full; let gap = 0, last = null, wob = R() * 9;
      for (let i = 0; i < p.length; i++) {
        const s = at[i] / length, j = Math.min(p.length - 1, i + 1), q = Math.max(0, j - 2), dx = p[j][0] - p[q][0], dy = p[j][1] - p[q][1], l = Math.hypot(dx, dy) || 1, w = Math.max(0, wide(s)) * full / 2;
        const slant = Math.abs(dx * Math.cos(nib) + dy * Math.sin(nib)) / l, off = o * w * (.8 + .2 * slant) + Math.sin(i * .21 + wob) * .1, x = p[i][0] - dy / l * off, y = p[i][1] + dx / l * off;
        if (at[i] < late && kind !== "d") { last = null; continue; }
        const thirst = dry * (s ** 1.7) * (kind === "h" || kind === "d" ? .55 : .95) + (Math.abs(o) > .86 ? .1 : 0); if (gap > 0) gap--; else if (R() < Math.max(0, thirst - wet * .52) * .42) gap = 2 + Math.floor(R() * 9 * (1 + s));
        if (last && !gap) bits.push([s, last[0], last[1], x, y, Math.max(.22, w * 2 / N * (1.9 - own * .5))]); last = [x, y];
      }
    }
    // What flies off when it's written fast.
    const far = p[p.length - 1], before = p[Math.max(0, p.length - 5)], dir = Math.atan2(far[1] - before[1], far[0] - before[0]); if ("smkn".includes(kind) || dry > 1) for (let i = 0; i < 9 * dry; i++) { const a = dir + (R() - .5) * .9, r = R() ** 1.5 * 17, x = far[0] + Math.cos(a) * r, y = far[1] + Math.sin(a) * r, z = .22 + R() ** 4 * 1.6, l = z * R() * .5; bits.push([1, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, z]); }
    return { bits: bits.sort((a, b) => a[0] - b[0]), length, path: p, at, i: 0, u: 0 };
  });
  const total = strokes.reduce((n, s) => n + Math.max(24, s.length) + 14, -14); let clock = 0; strokes.forEach((s) => { s.from = clock / total; s.to = (clock + Math.max(24, s.length)) / total; clock += Math.max(24, s.length) + 14; });
  const wipe = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); strokes.forEach((s) => { s.i = 0; s.u = 0; }); };
  const self = {
    canvas, strokes, margin, count: strokes.length, version: 0,
    // How much of each stroke is down, 0 to 1. Only ever adds ink, unless something's been taken back.
    paint(us) {
      if (us.some((u, i) => u < strokes[i].u - 1e-4)) { wipe(); self.version++; } let fresh = false; g.setTransform(k, 0, 0, k, margin * k, margin * k);
      strokes.forEach((s, i) => { const u = us[i]; if (u <= s.u) return; s.u = u; while (s.i < s.bits.length && s.bits[s.i][0] <= u) { const [, a, b, c, d, w] = s.bits[s.i++]; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); fresh = true; } }); if (fresh) self.version++; return fresh;
    },
    // The whole thing, 0 to 1. Says which stroke has just been started, or -1.
    write(u) { let begun = -1; const us = strokes.map((s, i) => { const v = Math.min(1, Math.max(0, (u - s.from) / (s.to - s.from))); if (v > 0 && !s.u) begun = i; return v < 1 ? v * v * (2.2 - 1.2 * v) : 1; }); self.paint(us); return begun; }
  };
  return self;
}
