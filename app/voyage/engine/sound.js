/*
  Everything you hear, made on the spot with Web Audio; there are no recordings.
  It's built the way film sound is, in layers: something physical (metal and
  water, worked out from how they really ring and bubble), something you feel
  (sub), air moving past, and a real-sized room for it all to happen in. Under
  that, a score: strings and breath that follow the place we're in.
  buildSound works on any audio context, so it can be checked offline;
  createSound runs it live and follows the site's sound switch.
*/

import { thumper } from "./thumper.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smoothly = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const mid = (n) => 440 * 2 ** ((n - 69) / 12);
// Two chords for each stop, low to high; the score breathes from one to the other.
const SCORE = [
  [[38, 45, 50, 57, 64], [34, 41, 50, 58, 62]], [[36, 43, 51, 58, 62], [32, 44, 51, 56, 63]], [[40, 47, 54, 59, 62], [36, 43, 52, 59, 64]],
  [[41, 48, 55, 60, 69], [38, 45, 53, 60, 65]], [[43, 50, 57, 59, 66], [36, 48, 55, 64, 67]], [[33, 45, 52, 57, 60], [29, 41, 53, 57, 64]]
];

export function buildSound(ctx) {
  const rate = ctx.sampleRate, R = Math.random, each = (n, fn) => { for (let i = 0; i < n; i++) fn(i, i / Math.max(1, n - 1)); };
  const buffer = (sec, fill, ch = 1) => { const b = ctx.createBuffer(ch, Math.ceil(rate * sec), rate); for (let c = 0; c < ch; c++) fill(b.getChannelData(c), c); return b; };
  const level = (d, to = .9) => { let p = 0; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); if (p) for (let i = 0; i < d.length; i++) d[i] *= to / p; };

  // ---- Raw material ----
  const pink = buffer(6, (d) => { let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; a = .99765 * a + w * .099; b = .963 * b + w * .2965; c = .57 * c + w * 1.0527; d[i] = (a + b + c + w * .1848) * .2; } });
  const brown = buffer(8, (d) => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + .03 * (R() * 2 - 1)) / 1.02; d[i] = v * 4; } });
  const sparks = buffer(4, (d) => { let e = 0, l = 0; for (let i = 0; i < d.length; i++) { if (R() < .0011) e = .2 + R() ** 3; e *= .9965; l += ((R() * 2 - 1) - l) * .7; d[i] = l * e; } });
  // Shock waves: noise whose peaks are far sharper than its dips, which is what makes a jet at full thrust crackle.
  const tear = buffer(6, (d) => { let a = 0, b = 0, m = 0; for (let i = 0; i < d.length; i++) { a += ((R() * 2 - 1) - a) * .3; b += (a - b) * .3; const v = Math.exp(b * 7); m += (v - m) * .0008; d[i] = v - m; } level(d); });
  /*
    A jet's roar isn't hiss. It's thousands of lumps of air tearing off the edge
    of the flame, big slow ones and small quick ones, each a sharp push and a
    long fall. Add enough of them up and it rolls and cracks like the real thing.
  */
  const roar = buffer(8, (d) => { const N = d.length; for (let e = 0; e < 26000; e++) { const sec = .0003 * 26 ** R(), len = Math.ceil(rate * sec), a = sec ** .12 * Math.exp((R() + R() + R() - 1.5) * 1.9), t0 = Math.floor(R() * N), rise = .1 + R() * .12; for (let i = 0; i < len; i++) { const u = i / len, y = u < rise ? u / rise : 1 - 2 * (u - rise) / (1 - rise); d[(t0 + i) % N] += y * a * (1 - u) ** .5; } } level(d); });
  /*
    A step in sand: no knock in it at all. The foot sinks (a quick soft push of
    fine grains), rolls, and lets go with a lighter brush. Thousands of tiny
    grains, none of them loud enough to pick out. Eight, so none repeats in a row.
  */
  const sand = Array.from({ length: 8 }, () => buffer(.5, (d) => {
    const lift = .125 + R() * .04, body = 1500 + R() * 500, N = d.length;
    for (let g = 0; g < 2600; g++) { const on = R() < .64, at = on ? .012 + (R() * R()) * .15 : lift + (R() + R()) * .1, f = body * 2 ** (R() * 1.9 - .8), fall = .0005 + R() * .0016, v = (.25 + R() * R()) * (on ? 1 : .5) * (on ? Math.min(1, (at - .006) / .04) : 1), t0 = Math.floor(at * rate), ph = R() * 6.3; for (let i = 0; i < rate * fall * 6 && t0 + i < N; i++) d[t0 + i] += Math.sin(ph + 2 * Math.PI * f * i / rate) * v * Math.exp(-i / rate / fall) * Math.min(1, i / 14); }
    // The give underneath: a breath of low noise, slow to start, so it's soft rather than a tap.
    let a = 0, b = 0, c = 0; for (let i = 0; i < rate * .2; i++) { const s = i / rate; a += ((R() * 2 - 1) - a) * .05; b += (a - b) * .05; c += (b - c) * .008; d[i] += (b - c) * 11 * Math.sin(Math.min(1, s / .2) * Math.PI) ** 1.4 * Math.exp(-s * 9); }
    let l = 0, m = 0; for (let i = 0; i < N; i++) { l += (d[i] - l) * .5; m += (l - m) * .6; d[i] = m * Math.min(1, (N - i) / 400); } level(d);
  })); let foot = 0;
  /*
    What a boot sounds like depends on what's under it. Each floor here is three
    things: what gives when the weight lands (a few low notes, over almost as
    soon as they start), the sole dragging over the top, and anything loose. The
    heel goes down, then the toe, quieter and a little higher. Six of each.
  */
  const under_ = {
    // Steel plate with nothing beneath it: hollow, but the rubber kills any ring.
    deck: { give: [[96, .034, .3], [152, .032, .4], [238, .027, .5], [352, .02, .42], [560, .012, .26]], drag: [700, 2300, .3], toe: .55, soft: .006 },
    // Painted concrete in a yard: solid, with a bit of grit about.
    dock: { give: [[118, .022, .7], [205, .018, .6], [390, .01, .35]], drag: [900, 3200, .34], loose: [70, 1500, 4200, .0006, .0018, .3, .16], toe: .6, soft: .004 },
    // The old wheel's corridor: a thin soft covering on light panels.
    corridor: { give: [[112, .034, .3], [178, .03, .36], [292, .022, .3]], drag: [320, 1300, .5], toe: .62, soft: .011 },
    // A landing pad: dense, dry, out in the open.
    pad: { give: [[150, .02, .8], [245, .017, .7], [420, .012, .5], [690, .007, .26]], drag: [650, 2100, .2], toe: .6, soft: .005 },
    // A polished floor in a big room: the heel's edge, then the sole.
    polished: { give: [[116, .02, .28], [320, .011, .5], [650, .007, .42], [1180, .005, .3], [1900, .0032, .14]], drag: [1200, 3400, .1], toe: .42, soft: .0022 },
    // Ice and gravel: it goes on giving way for as long as he leans on it.
    ice: { give: [[105, .02, .3]], drag: [500, 1800, .16], loose: [1000, 1300, 6200, .0005, .0032, 1, .25], toe: .85, soft: .01 },
    // Bare rock with dust on it: firm, gritty, and now and then a pebble goes.
    rock: { give: [[128, .017, .6], [215, .014, .45], [370, .009, .25]], drag: [600, 2400, .36], loose: [260, 900, 3600, .0006, .0026, .6, .2], pebbles: 1, toe: .7, soft: .006 }
  };
  const boots = Object.fromEntries(Object.entries(under_).map(([name, { give, drag, loose, pebbles, toe, soft: ease }]) => [name, Array.from({ length: 6 }, (_, v) => buffer(.5, (d) => {
    const N = d.length, roll = .085 + R() * .03, tune = 1 + (R() - .5) * .12;
    [[.008, 1, 1], [.008 + roll, toe, 1.16]].forEach(([at, k, up]) => {
      give.forEach(([f, fall, a]) => { const w = 6.2832 * f * tune * up * (1 + (R() - .5) * .08) / rate, t0 = Math.floor(at * rate), len = Math.min(N - t0, Math.floor(rate * (fall * 8 + ease * 3))), amp = a * k * (.8 + R() * .4); for (let i = 0; i < len; i++) { const s = i / rate, e = s < ease ? .5 - .5 * Math.cos(Math.PI * s / ease) : 1; d[t0 + i] += Math.sin(w * i) * amp * e * Math.exp(-s / fall); } });
      let lo = 0, hi = 0, lo2 = 0; const [f0, f1, a] = drag, c0 = 1 - Math.exp(-6.2832 * f0 / rate), c1 = 1 - Math.exp(-6.2832 * f1 / rate), t0 = Math.floor((at - .004) * rate), len = Math.floor(rate * (.055 + R() * .03) * (k < 1 ? 1.35 : 1)); for (let i = 0; i < len && t0 + i < N; i++) { hi += ((R() * 2 - 1) - hi) * c1; lo2 += (hi - lo2) * c1; lo += (lo2 - lo) * c0; d[t0 + i] += (lo2 - lo) * a * k * 3.2 * Math.sin(Math.PI * (i / len) ** .6) ** 1.5; }
    });
    const grain = (at, f, fall, a) => { const t0 = Math.floor(at * rate), w = 6.2832 * f / rate, ph = R() * 6.3, len = Math.floor(rate * fall * 6); for (let i = 0; i < len && t0 + i < N; i++) d[t0 + i] += Math.sin(ph + w * i) * a * Math.exp(-i / rate / fall) * Math.min(1, i / 9); };
    if (loose) { const [n, a, b, s0, s1, k, last] = loose, crush = Array.from({ length: 7 }, () => .012 + R() * last); for (let g = 0; g < n; g++) { const at = R() < .6 ? crush[Math.floor(R() * 7)] + R() * R() * .03 : .01 + R() * last, u = 1 - at / (last + .06); grain(at, a * (b / a) ** R(), s0 + R() ** 2 * (s1 - s0), (.12 + R() ** 5) * k * Math.max(.1, u) * 9 / Math.sqrt(n)); } }
    if (pebbles && v % 3 === 0) for (let q = 0, at = .15 + R() * .05; q < 4; q++) { grain(at, 1500 + R() * 900, .003, .16 / (1 + q)); at += .05 * .78 ** q + R() * .02; }
    let l = 0; for (let i = 0; i < N; i++) { l += (d[i] - l) * .62; d[i] = l * Math.min(1, (N - i) / 600); } level(d);
  }))]));
  // How loud, how bright, and how much of the room comes back, for each.
  const PACES = { deck: [.15, 3400, .06, .34], dock: [.19, 4600, .07, .2], corridor: [.15, 2400, .02, .3], pad: [.21, 3600, .015, .04], polished: [.23, 5200, .22, .3], ice: [.105, 7000, .01, 0], rock: [.125, 5200, .03, 0] };
  // A shaft with 23 blades on one wheel and 17 on the next: every turn is a little uneven, but the blades sing over it.
  const blades = (() => { const n = 72, re = new Float32Array(n), im = new Float32Array(n); for (let h = 1; h < n; h++) im[h] = .012 + .02 * Math.exp(-(((h - 9) / 7) ** 2)); im[17] = .3; im[23] = 1; im[24] = .12; im[22] = .1; im[34] = .1; im[46] = .3; im[69] = .1; return ctx.createPeriodicWave(re, im); })();
  // A wandering value, for anything that should waver without ever repeating.
  const drift = (hz) => buffer(16, (d) => { const n = Math.round(16 * hz), v = Array.from({ length: n }, () => R() * 2 - 1); for (let i = 0; i < d.length; i++) { const x = i / d.length * n, k = Math.floor(x), f = x - k, s = f * f * (3 - 2 * f); d[i] = lerp(v[k % n], v[(k + 1) % n], s); } });
  const slowly = drift(.6), nervous = drift(9);
  // Struck metal: dozens of modes that don't line up, the high ones dying first.
  const struck = (sec, n, lo, hi, ring, damp, bite) => buffer(sec, (d) => {
    for (let m = 0; m < n; m++) { const u = (m + R()) / n, f = lo * (hi / lo) ** u, w = 2 * Math.PI * f / rate, r = Math.exp(-1 / (rate * ring * (1 - u) ** damp + rate * .012)), c = 2 * r * Math.cos(w); let y1 = 0, y2 = 0, x = (.35 + R()) * Math.sin(w) / (1 + u * 1.6); const end = Math.min(d.length, Math.ceil(rate * ring * 7)); for (let i = 0; i < end; i++) { const y = c * y1 - r * r * y2 + x; x = 0; d[i] += y; y2 = y1; y1 = y; } }
    let l = 0; const N = rate * .03, peak = d.reduce((a, v) => Math.max(a, Math.abs(v)), 0); for (let i = 0; i < N; i++) { l += ((R() * 2 - 1) - l) * .5; d[i] += l * bite * peak * Math.exp(-i / (rate * .005)); } for (let i = 0; i < 64; i++) d[i] *= i / 64; for (let i = 0; i < 2000; i++) d[d.length - 1 - i] *= i / 2000; level(d);
  });
  /*
    A camera going off, close to: the mirror flips up, the shutter's two blinds
    cross, the mirror drops back, and a breath of the wind-on. All small dry parts
    in a plastic body, each over in a few thousandths of a second, so nothing rings.
  */
  const camera = buffer(.5, (d) => {
    const tick = (at, v, body, bright, fall) => { const t0 = Math.floor(at * rate), parts = Array.from({ length: 9 }, (_, i) => [body * (1 + i * .83 + R() * .5), fall * (1 - i * .07) * (.7 + R() * .5), R() * 6.3, 1 / (1 + i * .35)]); let a = 0, b = 0; for (let i = 0; i < rate * fall * 9 && t0 + i < d.length; i++) { const s = i / rate, n = R() * 2 - 1; a += (n - a) * bright; b += (a - b) * .09; let x = (a - b) * 2.1 * Math.exp(-s / fall / .55); for (const [f, k, p, g] of parts) x += Math.sin(6.2832 * f * s + p) * g * .22 * Math.exp(-s / k); d[t0 + i] += x * v * Math.min(1, s / .0004); } };
    // Up: the lens closes down, the mirror goes, and stops against its foam.
    tick(0, .3, 900, .6, .004); tick(.011, .85, 310, .5, .0085); tick(.019, .35, 720, .55, .005);
    // Open, and shut.
    tick(.058, .5, 1500, .75, .0035); tick(.128, .62, 1350, .75, .004);
    // Down it comes, with one small bounce.
    tick(.142, 1, 260, .5, .0095); tick(.153, .5, 640, .55, .006); tick(.171, .2, 420, .45, .006);
    // Wound on for the next: a run of tiny teeth, dying away.
    for (let i = 0; i < 15; i++) tick(.192 + i * .0072, .13 * Math.sin((i + 1) / 16 * Math.PI), 1150 + i * 22, .5, .0022);
    level(d);
  });
  /*
    A bolt of light. A long steel cable hit at one end and heard at the other does
    this by itself: the high notes run ahead of the low ones, so one knock arrives
    as a dive. A handful of dives at once, a little apart, roughened and rounded off.
  */
  const zaps = Array.from({ length: 5 }, (_, q) => buffer(.55, (d) => {
    const top = 2300 + q * 260 + R() * 300, rest = 150 + R() * 40, k = .026 + R() * .008, parts = [1, 1.013, .496, 1.52, 2.03].map((r, i) => [r * (1 + (R() - .5) * .012), [1, .8, .7, .22, .1][i], R() * 6.3]), ph = parts.map((p) => p[2]); let a = 0, b = 0, l = 0, m = 0;
    for (let i = 0; i < d.length; i++) { const s = i / rate, f = rest + top / (1 + s / k) ** 1.35; let x = 0; parts.forEach(([r, v], j) => { ph[j] += 6.2832 * f * r / rate; x += Math.sin(ph[j] + Math.sin(ph[j] * .5) * .8) * v * Math.exp(-s * (6 + j * 3)); }); a += ((R() * 2 - 1) - a) * .35; b += (a - b) * .06; x = x * (1 + a * 1.1) + (a - b) * 1.7 * Math.exp(-s / .035) + b * 5 * Math.exp(-s / .09); x = Math.tanh(x * 1.1) * Math.min(1, s / .003) * Math.min(1, (d.length - i) / 2000); l += (x - l) * .42; m += (l - m) * .55; d[i] = m; } level(d);
  }));
  const latch = struck(.45, 26, 620, 6800, .045, 1.2, 1.4), clunk = struck(1.1, 36, 84, 2600, .16, 1.4, .9), hull = struck(5, 44, 34, 780, .95, 1.7, .5), plate = struck(2.4, 40, 180, 4200, .42, 1.3, .8), glass = struck(6, 34, 820, 6400, 1.3, 1, .05);
  // Water: a few hundred bubbles, each ringing at the note its size gives it.
  const water = buffer(6, (d) => { for (let b = 0; b < 520; b++) { const f = 260 * 2 ** (R() * 3.4), a = (.15 + R() ** 4) * (400 / f) ** .4, t0 = Math.floor(R() * (d.length - rate * .2)), len = Math.floor(rate * (.02 + 14 / f)), k = 1 + R() * 1.4; let p = 0; for (let i = 0; i < len; i++) { const u = i / len; p += 2 * Math.PI * f * (1 + u * u * k * .5) / rate; d[t0 + i] += Math.sin(p) * a * Math.min(1, i / 40) * Math.exp(-u * 4.5) * (1 - u); } } level(d); });

  // ---- The desk ----
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to) => { const c = ctx.createBiquadFilter(); c.type = type; c.frequency.value = f; c.Q.value = q; if (to) c.connect(to); return c; };
  const shape = (k) => { const w = ctx.createWaveShaper(), v = new Float32Array(1025); for (let i = 0; i < 1025; i++) v[i] = Math.tanh((i / 512 - 1) * k) / Math.tanh(k); w.curve = v; return w; };
  const out = gain(0), glue = ctx.createDynamicsCompressor(), cap = ctx.createDynamicsCompressor(); glue.threshold.value = -20; glue.ratio.value = 2.6; glue.attack.value = .02; glue.release.value = .35; glue.knee.value = 14; cap.threshold.value = -5; cap.ratio.value = 18; cap.attack.value = .002; cap.release.value = .12; cap.knee.value = 3;
  out.connect(glue).connect(cap).connect(ctx.destination);
  const all = gain(1, out), fx = gain(1, all), under = gain(1, all), bed = gain(.15, under);   // the background stays in the background: that is what makes the rest big
  // Two rooms: a hall the size of a valley, and a steel bay.
  const room = (sec, dark, early, build) => { const v = ctx.createConvolver(); v.buffer = buffer(sec, (d, c) => { let l = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length, s = i / rate; l += ((R() * 2 - 1) - l) * lerp(.85, dark, Math.min(1, u * 2.2)); d[i] = l * (1 - Math.exp(-s / build)) * Math.exp(-u * 5.6) * (1 - u); } for (let e = 0; e < early; e++) { const at = Math.floor(rate * (.007 + e * .0113 + R() * .006 + c * .002)); d[at] += (R() > .5 ? 1 : -1) * .7 / (1 + e * .5); } }, 2); return v; };
  const hall = room(5.5, .06, 0, .035), bay = room(1.7, .3, 9, .004); hall.connect(gain(.9, all)); bay.connect(gain(.7, all));

  // ---- Four brushes ----
  let slow = 1, soft = 1, place = 0;
  const lane = (g, { pan = 0, wet = .3, near = .1 } = {}, t, dur) => { let n = g; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(), [a, b] = Array.isArray(pan) ? pan : [pan, pan]; p.pan.setValueAtTime(clamp(a, -1, 1), t); if (a !== b) p.pan.linearRampToValueAtTime(clamp(b, -1, 1), t + dur); n = g.connect(p); } n.connect(fx); if (wet) n.connect(gain(wet, hall)); if (near) n.connect(gain(near, bay)); };
  // An envelope is [seconds, level] pairs; a sweep is values spread evenly over the time.
  const env = (p, t, pts, v) => { p.setValueAtTime(0, t); pts.forEach(([s, k], i) => { const a = i ? pts[i - 1][1] : 0; if (k > a) p.linearRampToValueAtTime(k * v * soft, t + s); else p.setTargetAtTime(k * v * soft, t + (i ? pts[i - 1][0] : 0), Math.max(.004, (s - (i ? pts[i - 1][0] : 0)) / 3.4)); }); };
  const sweep = (p, t, dur, v, k = 1) => { const a = [].concat(v); p.setValueAtTime(a[0] * k, t); a.slice(1).forEach((x, i) => p.exponentialRampToValueAtTime(Math.max(1, x * k), t + dur * (i + 1) / (a.length - 1))); };
  const swell = (dur, up = .3) => [[dur * up, 1], [dur, 0]];
  // Something from the shelf, played at any size: a low rate makes it huge.
  const hit = (buf, { at = 0, size = 1, to, vol = .5, lp = 0, hp = 0, from = 0, dur, up = .002, ...o } = {}) => {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = gain(0), len = dur ?? buf.duration / size; s.buffer = buf; s.playbackRate.setValueAtTime(size * slow, t); if (to) s.playbackRate.exponentialRampToValueAtTime(to * slow, t + len);
    let n = s; if (lp) n = n.connect(filter("lowpass", lp, .5)); if (hp) n = n.connect(filter("highpass", hp, .5)); n.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * soft, t + up); if (dur) { g.gain.setValueAtTime(vol * soft, t + dur * .6); g.gain.linearRampToValueAtTime(0, t + dur); } lane(g, o, t, len); s.start(t, from); s.stop(t + len + .05);
  };
  // Moving air: noise through one or two filters, going somewhere.
  const air = (f, { at = 0, dur = 1, vol = .3, q = .7, type = "bandpass", shape: pts, src = pink, shake = 0, ...o } = {}) => {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), a = filter(type, 400, q), b = filter(type, 400, q * .7), g = gain(0); s.buffer = src; s.loop = true; sweep(a.frequency, t, dur, f, slow); sweep(b.frequency, t, dur, f, slow * 1.22); env(g.gain, t, pts || swell(dur), vol * 2.2); let n = s.connect(a).connect(b).connect(g);
    if (shake) { const j = gain(1), l = ctx.createBufferSource(); l.buffer = nervous; l.loop = true; l.connect(gain(shake, j.gain)); l.start(t, R() * 9); l.stop(t + dur + .3); n = n.connect(j); } lane(n, o, t, dur); s.start(t, R() * 4); s.stop(t + dur + .4);
  };
  // What you feel: a falling sine, warmed so small speakers hear it too.
  const sub = (f, { at = 0, dur = 1.6, vol = .7, warm = 2.4, shape: pts, wet = .12, ...o } = {}) => { const t = ctx.currentTime + at, s = ctx.createOscillator(), g = gain(0), w = shape(warm), l = filter("lowpass", 420, .4); sweep(s.frequency, t, dur, f, slow); env(g.gain, t, pts || [[.05, 1], [dur, 0]], 1); s.connect(g).connect(w).connect(l); const v = l.connect(gain(vol)); lane(v, { wet, near: 0, ...o }, t, dur); s.start(t); s.stop(t + dur + .4); };
  // Players: a section of saws, all slightly out, behind a filter. drive makes it brass.
  const play = (notes, { at = 0, dur = 3, vol = .2, cut = [400, 1400, 500], shape: pts, drive = 0, glide = 0, wide = 9, type = "sawtooth", wet = .7, ...o } = {}) => {
    const t = ctx.currentTime + at, g = gain(0), a = filter("lowpass", 400, .6), b = filter("lowpass", 400, .4); sweep(a.frequency, t, dur, cut, slow); sweep(b.frequency, t, dur, cut, slow * 1.4); env(g.gain, t, pts || swell(dur, .35), vol / Math.sqrt(notes.length));
    notes.forEach((n) => [-1, -.35, .4, 1].forEach((d) => { const s = ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(mid(n) * slow, t); if (glide) s.frequency.exponentialRampToValueAtTime(mid(n + glide) * slow, t + dur); s.detune.value = d * wide + (R() - .5) * 5; s.connect(gain(.3, a)); s.start(t); s.stop(t + dur + .5); }));
    let n = a.connect(b); if (drive) n = n.connect(shape(drive)); n.connect(g); lane(g, { wet, near: 0, ...o }, t, dur);
  };
  // Breath on a note: noise through very narrow gates. Voices, almost.
  const breath = (notes, { at = 0, dur = 3, vol = .3, q = 70, shape: pts, wet = .9, ...o } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = gain(0); s.buffer = pink; s.loop = true; notes.forEach((n) => { const f = filter("bandpass", mid(n), q); s.connect(f).connect(gain(9 / Math.sqrt(notes.length), g)); }); env(g.gain, t, pts || swell(dur, .3), vol); lane(g, { wet, near: 0, ...o }, t, dur); s.start(t, R() * 4); s.stop(t + dur + .5); };
  // Everything else steps back for a moment when something big happens.
  const duck = (k, back = 1.2, at = 0) => { const t = ctx.currentTime + at; under.gain.setTargetAtTime(k, t, .04); under.gain.setTargetAtTime(1, t + .25, back); };

  // ---- Made from those ----
  // Weight without a knock: it swells up from under you with a rush of air on top. Nothing in here starts suddenly.
  const boom = (k = 1, at = 0, big = 1) => { sub([44, 38, 30], { at, dur: 2.6 * big, vol: .33 * k, warm: 1.5, shape: [[.2 * big, 1], [2.6 * big, 0]], wet: .3 }); air([240, 760, 200], { at, dur: 2 * big, vol: .5 * k, src: roar, type: "lowpass", q: .3, shape: [[.16, 1], [2 * big, 0]], wet: .6 }); air([1100, 2800, 700], { at, dur: 1.3 * big, vol: .1 * k, q: .5, shape: [[.13, 1], [1.3 * big, 0]], wet: .7 }); };
  const motor = (f, { at = 0, dur = 1, vol = .12, pan = 0 } = {}) => { const pts = [[.09, 1], [dur * .85, .9], [dur, 0]]; play([f], { at, dur, vol, cut: [300, 760, 520, 300], wide: 16, shape: pts, wet: .12, near: .5, pan, glide: .7 }); air([700, 1500, 900], { at, dur, vol: vol * .7, q: 3, shape: pts, wet: .08, near: .5, pan, shake: .5 }); };
  const hiss = (at, dur, vol, pan = 0) => air([5200, 2600], { at, dur, vol, type: "highpass", q: .4, shape: [[.07, 1], [dur, 0]], wet: .18, near: .35, pan });
  // Something settling into place on rubber: a puff and a little give.
  const thud = (at, vol, pan = 0, size = 1) => { air([520 * size, 200], { at, dur: .3, vol: vol * .48, src: brown, type: "lowpass", q: .3, pan, shape: [[.04, 1], [.3, 0]], wet: .12, near: .2 }); hit(clunk, { at, size: size * (.8 + R() * .1), vol: vol * .2, lp: 480, up: .016, pan, wet: .1, near: .15 }); sub([66, 52], { at, dur: .3, vol: vol * .2, warm: 1.4, shape: [[.035, 1], [.3, 0]], pan }); };
  // A modern motor: smooth, rounded, sliding up or down, with the air it moves.
  const glide = (n, by, { at = 0, dur = 1, vol = .12, pan = 0 } = {}) => { const s = [[dur * .22, 1], [dur * .72, .85], [dur, 0]]; play([n + 12, n + 19], { at, dur, vol: vol * .42, cut: [420, 1100, 520], type: "triangle", wide: 4, glide: by, shape: s, wet: .2, near: .12, pan }); air([by > 0 ? 500 : 1300, 1000, by > 0 ? 1500 : 480], { at, dur, vol: vol * .95, q: .9, shape: s, wet: .15, near: .15, pan }); };
  // A seal letting go, or closing up.
  const seal = (at, vol, open, pan = 0) => air(open ? [800, 2600, 1300] : [2400, 1100, 520], { at, dur: open ? .65 : .42, vol: vol * .8, q: .45, shape: [[open ? .07 : .045, 1], [open ? .65 : .42, 0]], wet: .16, near: .2, pan });
  const pass = (at, dur, vol, a = -.8, b = .8) => { air([260, 1900, 180], { at, dur, vol, q: .8, pan: [a, b], shape: [[dur * .46, 1], [dur, 0]], wet: .4 }); air([90, 210, 60], { at, dur: dur * 1.15, vol: vol * 1.1, src: brown, type: "lowpass", pan: [a, b], shape: [[dur * .48, 1], [dur * 1.15, 0]], wet: .3 }); play([33, 40], { at, dur, vol: vol * .4, cut: [160, 900, 140], glide: -3, pan: [a, b], wet: .3 }); };
  // Blades turning: speeds are the shaft's, in turns a second.
  const whir = (v, { at = 0, dur = 2, vol = .1, shape: pts, ...o } = {}) => { const t = ctx.currentTime + at, g = gain(0); [1, 1.31].forEach((r, k) => { const n = ctx.createOscillator(); n.setPeriodicWave(blades); sweep(n.frequency, t, dur, v.map((x) => x * r), slow); n.connect(gain(k ? .4 : .7, g)); n.start(t); n.stop(t + dur + .4); }); env(g.gain, t, pts || swell(dur), vol); lane(g, o, t, dur); };
  // A jet going by: the whine comes first and falls as it passes, and the roar arrives after it.
  const jet = (dur, vol, a = -.8, b = .8, at = 0) => {
    vol *= .7; whir([58, 56, 41, 37], { at, dur, vol: vol * .12, pan: [a, b], shape: [[dur * .36, 1], [dur * .5, .7], [dur, 0]], wet: .3 }); const o = { at, pan: [a, b], wet: .35, shake: .3 };
    air([700, 5200, 1900, 420], { ...o, dur: dur * 1.2, vol: vol * 1.25, src: roar, type: "lowpass", q: .3, shape: [[dur * .5, 1], [dur * .7, .6], [dur * 1.2, 0]] }); air([200, 620, 260], { ...o, at: at + .012, dur: dur * 1.3, vol: vol * .9, src: roar, q: .4, shape: [[dur * .56, 1], [dur * 1.3, 0]] }); air([1500, 2600, 600], { ...o, dur: dur * 1.1, vol: vol * .3, src: tear, type: "lowpass", q: .3, shape: [[dur * .5, 1], [dur * 1.1, 0]] }); air([90, 170, 60], { ...o, dur: dur * 1.3, vol: vol * .5, src: brown, type: "lowpass", shape: [[dur * .55, 1], [dur * 1.3, 0]] });
  };
  // Fuel catching: a thump, a breath out, and the roar building behind it.
  const light = (at, k = 1) => { boom(.55 * k, at); air([1500, 480, 260], { at, dur: 2.2, vol: .5 * k, type: "lowpass", q: .3, shape: [[.05, 1], [.5, .5], [2.2, 0]], shake: .4, near: .4 }); air([260, 620, 480], { at: at + .1, dur: 3.2, vol: .3 * k, q: .4, shape: [[.9, 1], [3.2, 0]], shake: .35, near: .3 }); };
  const chord = (up = 0) => SCORE[place][0].map((n) => n + up);
  const shimmer = (at, vol, dur = 4) => { hit(glass, { at, size: .5 + R() * .1, vol: vol * .4, up: .5, wet: 1, near: 0, dur, pan: -.4 }); hit(glass, { at: at + .12, size: .76, vol: vol * .28, up: .9, wet: 1, near: 0, dur, pan: .5 }); breath(chord(24).slice(1), { at, dur, vol: vol * .5 }); };
  const splashy = (k, at = 0, pan = 0) => { air([1500, 420], { at, dur: .9 * k, vol: .34, type: "lowpass", q: .3, shape: [[.012, 1], [.9 * k, 0]], pan, wet: .3, shake: .4 }); hit(water, { at: at + .05, size: .8, from: R() * 3, dur: 1.4 * k, vol: .4, pan, wet: .3 }); };

  // A shot: the bolt, the push of air it leaves with, and the size of the place it's in.
  const shot = (n = 0, { at = 0, vol = .4, size = 1, pan = 0, wet = .45, lp = 5200, near = .1 } = {}) => { hit(zaps[Math.abs(Math.round(n)) % 5], { at, size: size * (.95 + R() * .1), vol, lp, up: .003, pan, wet, near }); air([900, 300], { at, dur: .22, vol: vol * .4, q: .5, shape: [[.014, 1], [.22, 0]], pan, wet: .3 }); };
  // Something blowing up: it opens rather than bangs, rolls, and comes down in bits.
  const blast = (k = 1, at = 0, big = 1, pan = 0) => { sub([54, 40, 29], { at, dur: 2.4 * big, vol: .4 * k, warm: 1.6, shape: [[.06 * big, 1], [2.4 * big, 0]], pan: pan * .4, wet: .3 }); air([2600, 1100, 320, 150], { at, dur: 2.2 * big, vol: .62 * k, src: roar, type: "lowpass", q: .3, shape: [[.035 * big, 1], [.5 * big, .55], [2.2 * big, 0]], pan, wet: .55, shake: .25 }); air([3400, 1500, 600], { at: at + .02, dur: 1.5 * big, vol: .22 * k, src: tear, type: "lowpass", q: .3, shape: [[.05 * big, 1], [1.5 * big, 0]], pan, wet: .5 }); air([700, 260], { at: at + .3 * big, dur: 2.6 * big, vol: .2 * k, src: tear, q: .5, shape: [[.5, 1], [2.6 * big, 0]], pan: -pan, wet: .7, shake: .6 }); };
  // Two blades meeting: a rip of light, and both their notes jumping at once.
  const spit = (at, dur, vol, pan = 0) => { air([1500, 2700, 1100], { at, dur, vol, src: tear, q: .55, shape: [[.012, 1], [dur * .35, .5], [dur, 0]], shake: .7, pan, wet: .4, near: .2 }); air([3400, 2000], { at, dur: dur * .7, vol: vol * .3, src: sparks, type: "bandpass", q: .4, shape: [[.01, 1], [dur * .7, 0]], pan: -pan, wet: .4 }); };

  // The giant. His voice is a long way down: a hum with its mouth nearly shut, going up when he's pleased.
  const hum = (at, dur, note, by, vol) => { const s = [[dur * .24, 1], [dur * .7, .8], [dur, 0]]; play([note, note + .07, note + 12], { at, dur, vol, cut: [190, 620, 260], glide: by, wide: 7, drive: 1.3, shape: s, wet: .6 }); play([note + 19], { at: at + .04, dur, vol: vol * .2, cut: [300, 900, 400], type: "triangle", glide: by, shape: s, wet: .7 }); breath([note + 24], { at, dur, vol: vol * .5, q: 24, shape: s }); };

  const CUES = {
    // sec is how long it takes him to move it, k how much of him is moving.
    servo({ sec = 5, k = 1, n = 0 } = {}) { k *= .5; const u = n % 2 ? -2 : 2, s = [[sec * .2, 1], [sec * .78, .8], [sec, 0]]; play([26, 33, 38], { dur: sec, vol: .2 * k, cut: [130, 480, 170], glide: u, wide: 12, shape: s, wet: .55 }); play([45, 52], { at: .1, dur: sec * .95, vol: .05 * k, type: "triangle", cut: [300, 900, 360], glide: u * 1.5, wide: 5, shape: s, wet: .5 }); air([90, 240, 110], { dur: sec, vol: .42 * k, src: brown, type: "lowpass", shape: s, wet: .5 }); air([340, 900, 380], { dur: sec, vol: .1 * k, q: .8, shape: s, wet: .6, shake: .25 }); sub([31, 38, 30], { dur: sec, vol: .2 * k, warm: 1.5, shape: s, wet: .3 }); },
    // 0 a sigh in his sleep, 1 mm?, 2 oh, 3 mm-hm, 4 goodbye, 5 that tickles
    murmur({ n = 0 } = {}) { [[[0, 2.6, 33, -3, .3]], [[0, 1.5, 36, 4, .3]], [[0, 1.1, 36, 2, .26], [1, 2.4, 41, 3, .34]], [[0, .8, 41, 1, .32], [.75, 1.8, 48, -1, .36]], [[0, .9, 45, 3, .34], [.9, 2.4, 48, -5, .36]], [[0, .42, 45, 2, .3], [.36, .42, 47, 2, .3], [.72, 1.1, 48, 3, .32]]][n]?.forEach((q) => hum(...q)); },
    // The money box coming on.
    charge() { shimmer(0, .42, 3); play(chord(12).slice(1, 4), { dur: 2.6, vol: .13, cut: [300, 1500, 400], shape: [[.5, 1], [2.6, 0]] }); air([260, 1100], { dur: .9, vol: .07, shape: [[.7, 1], [.9, 0]], wet: .5 }); },
    jets({ sec = 2 } = {}) { const s = [[.16, 1], [sec * .8, .7], [sec, 0]]; air([420, 1300, 620], { dur: sec, vol: .15, src: roar, type: "lowpass", q: .3, shape: s, wet: .25, near: .3 }); air([1500, 2500, 1300], { dur: sec, vol: .045, q: .5, shape: s, wet: .2 }); air([140, 220, 130], { dur: sec, vol: .16, src: brown, type: "lowpass", shape: s, wet: .15 }); },
    // Down through him, rolling to a stop somewhere.
    coinDrop() { [0, .24, .43, .57, .67, .74, .79].forEach((at, i) => hit(glass, { at, size: 1.9 - i * .13, vol: .25 * (1 - i * .1), dur: .7, wet: .5 + i * .06, near: .2, pan: .2 - i * .05 })); air([900, 260], { at: .1, dur: .9, vol: .07, q: 1.4, wet: .6 }); },
    // Something that size starting up. Two slow swells, then everything warm at once.
    heartOn() { duck(.4, 2.6); [0, .34, 1.1, 1.44].forEach((at, i) => sub([42, 50, 36], { at, dur: .62, vol: i % 2 ? .26 : .4, warm: 1.5, shape: [[.17, 1], [.62, 0]], wet: .35 })); air([90, 360, 1300, 500], { at: .1, dur: 4.6, vol: .34, src: brown, type: "lowpass", shape: [[1.4, 1], [4.6, 0]], wet: .5 }); air([500, 1500, 600], { at: .5, dur: 4, vol: .1, shape: [[1.2, 1], [4, 0]], wet: .7 }); play([38, 45, 50, 57, 62, 66], { at: .5, dur: 6.2, vol: .46, cut: [220, 2100, 300], drive: 1.4, shape: [[1.1, 1], [3, .8], [6.2, 0]] }); shimmer(1.3, .5, 4.6); },
    // They catch on the third try. Then somebody's looking at you.
    // Into a cloud and out of the bottom of it.
    dive() { air([240, 620, 1500, 380], { dur: 4.4, vol: .3, type: "lowpass", q: .3, shape: [[1.7, 1], [2.6, .8], [4.4, 0]], shake: .35, wet: .4 }); air([700, 2200, 900], { at: .7, dur: 2.8, vol: .1, shape: [[1.1, 1], [2.8, 0]], pan: .3, wet: .6 }); sub([52, 34], { at: .4, dur: 3.4, vol: .22, shape: [[1.4, 1], [3.4, 0]] }); },
    // Part of the city coming back on: a hum that swells, street by street, and settles into a chord. One step up each time.
    district({ n = 0 } = {}) { const up = [0, 2, 4, 5, 7][n % 5]; [0, .5, 1, 1.5, 2].forEach((at, i) => play([33 + up + (i % 2) * 7], { at, dur: 1.5, vol: .1, cut: [140, 520, 200], shape: [[.25, 1], [1.5, 0]], pan: i % 2 ? .5 : -.5, wet: .5 })); air([120, 420, 1100, 500], { dur: 4.6, vol: .16, shape: [[2, 1], [4.6, 0]], wet: .6 }); play([45 + up, 52 + up, 57 + up, 61 + up, 64 + up], { at: .9, dur: 5.4, vol: .46, cut: [240, 1900, 300], shape: [[1.4, 1], [2.8, .8], [5.4, 0]] }); breath([69 + up, 73 + up, 76 + up], { at: 1.3, dur: 4.6, vol: .16 }); shimmer(1.7, .35, 4); },
    // Eighty things that were stuck, all pulling away.
    traffic() { [-.7, .5, -.2, .8, -.5, .2, .65].forEach((pan, i) => { const at = i * .38; air([300, 900, 420], { at, dur: 1.5, vol: .3, q: .9, shape: [[.5, 1], [1.5, 0]], pan, wet: .35 }); glide(33 + (i * 5) % 9, 7, { at, dur: 1.4, vol: .2, pan }); }); },
    // Hundreds of paper lanterns being let go of.
    lanterns() { breath([64, 69, 73, 76, 81], { dur: 7, vol: .3 }); play([45, 52, 57, 61, 64], { at: .3, dur: 7, vol: .28, cut: [260, 1500, 300], shape: [[2.2, 1], [4.4, .8], [7, 0]] }); for (let i = 0; i < 9; i++) air([500, 900], { at: i * .42 + R() * .2, dur: .6, vol: .05, shape: [[.2, 1], [.6, 0]], pan: R() * 1.6 - .8, wet: .5 }); shimmer(1.2, .5, 6); },
    eyesOn() { [0, .3, .66].forEach((at, i) => { air([2600, 1500], { at, dur: .18 + i * .1, vol: .1 + i * .03, src: sparks, type: "bandpass", q: .5, shape: [[.01, 1], [.18 + i * .1, 0]], wet: .4, pan: i % 2 ? .4 : -.3 }); play([57 + i * 2], { at, dur: .5, vol: .07, cut: [300, 1200, 300], shape: [[.04, 1], [.5, 0]], wet: .6 }); }); duck(.45, 2.4, .8); play([41, 48, 55, 60, 64, 69], { at: .95, dur: 6.4, vol: .42, cut: [240, 2300, 340], shape: [[1.5, 1], [3.2, .8], [6.4, 0]] }); breath([72, 76, 81], { at: 1.2, dur: 5.6, vol: .2 }); sub([34, 46, 38], { at: .8, dur: 4, vol: .3, warm: 1.5, shape: [[1.3, 1], [4, 0]] }); shimmer(1.6, .55, 5); },
    munch({ n = 0 } = {}) { const p = n % 2 ? .12 : -.12; [0, .05, .11].forEach((at, i) => hit(sand[(foot++ + i) % 8], { at: at + R() * .02, size: .5 + i * .1, vol: .3, lp: 1500, up: .012, wet: .25, near: .4, pan: p })); air([520, 210], { dur: .34, vol: .3, src: brown, type: "lowpass", shape: [[.05, 1], [.34, 0]], wet: .3, near: .3, pan: p }); sub([58, 44], { dur: .4, vol: .14, warm: 1.4, shape: [[.08, 1], [.4, 0]] }); },
    toss() { duck(.6, 1.6); air([160, 900, 260], { dur: 1.7, vol: .6, q: .5, pan: [-.4, .5], shape: [[.62, 1], [1.7, 0]], wet: .5 }); air([70, 200, 80], { dur: 1.8, vol: .6, src: brown, type: "lowpass", shape: [[.6, 1], [1.8, 0]], wet: .4 }); hum(0, 1.1, 38, 7, .24); },
    // The station's alarm: a big soft horn somewhere down the corridors, twice, leaning on a sour note.
    alarm() { [0, 1.9].forEach((at) => { play([33, 40, 45.6], { at, dur: 1.75, vol: .22, cut: [180, 820, 260], drive: 1.4, glide: 2, shape: [[.5, 1], [1.15, .85], [1.75, 0]], wet: 1 }); air([210, 420, 230], { at, dur: 1.7, vol: .16, src: brown, type: "lowpass", shape: [[.5, 1], [1.7, 0]], wet: .8 }); }); },
    // The raid. n is which of them it is, so no two in a row are the same.
    bolt({ n = 0 } = {}) { const s = n % 2 ? 1 : -1; shot(n, { vol: .36, size: .82, pan: [s * .75, -s * .15], wet: .6 }); air([420, 1500, 260], { at: .03, dur: .6, vol: .2, q: 1.1, pan: [s * .8, -s * .3], shape: [[.16, 1], [.6, 0]], wet: .4 }); },
    cannon({ n = 0 } = {}) { [0, .1].forEach((at, k) => shot(n + k * 2, { at, vol: .5, size: .64, pan: k ? .3 : -.3, wet: .5, lp: 4200 })); sub([80, 46], { dur: .3, vol: .18, shape: [[.03, 1], [.3, 0]] }); },
    rifle({ n = 0 } = {}) { shot(n * 3 + 1, { vol: .32, size: 1.02 + (n % 3) * .05, pan: Math.sin(n * 2.4) * .6, wet: .28, near: .4 }); },
    deflect({ n = 0 } = {}) { const p = Math.sin(n * 1.7) * .4; spit(0, .34, .42, p); shot(n + 2, { at: .02, vol: .26, size: 1.25, pan: [p, -p], wet: .35, near: .35 }); play([45, 52], { dur: .4, vol: .2, cut: [1500, 700, 300], drive: 1.6, glide: -3, shape: [[.012, 1], [.4, 0]], wet: .2, near: .3 }); },
    drop({ n = 0 } = {}) { const p = [-.5, -.25, .05, .3, .5][n] ?? 0; spit(0, .4, .24, p); play([57], { at: .02, dur: .7, vol: .1, cut: [900, 260], glide: -19, shape: [[.03, 1], [.7, 0]], pan: p, wet: .3, near: .3 }); thud(.42, .2, p, .9); },
    dart({ n = 0 } = {}) { const s = n ? 1 : -1; pass(0, 1.5, .34, -s * .7, s * .8); air([620, 1500, 480], { dur: 1.5, vol: .5, q: 5, src: roar, shake: .45, pan: [-s * .7, s * .8], shape: [[.62, 1], [1.5, 0]], wet: .5 }); play([56, 57.4, 61], { dur: 1.5, vol: .13, cut: [400, 2000, 340], glide: -8, drive: 1.5, pan: [-s * .7, s * .8], shape: [[.6, 1], [1.5, 0]], wet: .5 }); },
    dodge() { air([260, 1300, 300], { dur: 1.25, vol: .4, q: .6, pan: [.5, -.5], shape: [[.45, 1], [1.25, 0]], wet: .4 }); air([500, 2100, 600], { dur: 1.1, vol: .26, src: roar, type: "lowpass", q: .3, pan: [-.4, .4], shape: [[.4, 1], [1.1, 0]] }); },
    scorch() { duck(.6, 1); blast(.5, 0, .6, .4); spit(.02, .7, .3, .4); },
    blow({ n = 0 } = {}) { duck(.55, 1.4); blast(n ? 1 : .8, 0, n ? 1.25 : .9, n ? .25 : -.35); },
    doom() { duck(.4, 2.4); blast(1.25, 0, 2, 0); blast(.6, .42, 1.6, -.5); blast(.5, .8, 1.6, .5); },
    looming() { sub([27, 34, 30], { dur: 5, vol: .5, shape: [[1.6, 1], [3.4, .8], [5, 0]], wet: .3 }); air([70, 190, 110], { dur: 5, vol: .62, src: brown, type: "lowpass", shape: [[1.7, 1], [5, 0]], wet: .5, shake: .25 }); air([190, 420, 240], { dur: 4.6, vol: .3, src: roar, type: "lowpass", q: .4, shape: [[1.8, 1], [4.6, 0]], wet: .6 }); },
    tractor() { sub([44, 58], { dur: 2.7, vol: .34, shape: [[.4, 1], [2.3, .9], [2.7, 0]] }); play([33, 40, 45.1], { dur: 2.7, vol: .24, cut: [220, 900, 420], glide: 2, drive: 1.5, shape: [[.4, 1], [2.3, .9], [2.7, 0]], wet: .5 }); air([300, 900, 1500], { dur: 2.7, vol: .26, q: 2.4, shake: .7, shape: [[.5, 1], [2.3, .8], [2.7, 0]], wet: .5 }); },
    bayIn() { air([900, 260], { dur: 1.6, vol: .3, type: "lowpass", q: .4, shape: [[.1, 1], [1.6, 0]], near: .7, wet: .2 }); air([140, 230, 150], { dur: 3, vol: .34, src: brown, type: "lowpass", near: .6, shape: [[.4, 1], [3, 0]] }); },
    bladeOn({ n = 0 } = {}) { const o = n ? -5 : 0; duck(.6, 1); air([400, 2400, 1100], { dur: .75, vol: .42, q: .7, shape: [[.09, 1], [.75, 0]], wet: .35, near: .3 }); spit(0, .5, .26); play([33 + o, 45 + o, 52 + o], { dur: 1, vol: .4, cut: [260, 2300, 380], drive: 1.8, glide: 5, shape: [[.1, 1], [.35, .7], [1, 0]], wet: .35, near: .3 }); },
    bladeOff() { air([1900, 900, 260], { dur: .7, vol: .34, q: .7, shape: [[.05, 1], [.7, 0]], wet: .35, near: .3 }); play([40, 47, 52], { dur: .7, vol: .3, cut: [1700, 700, 160], drive: 1.6, glide: -9, shape: [[.03, 1], [.7, 0]], wet: .35, near: .3 }); },
    blastDoor() { motor(31, { dur: 1.5, vol: .16 }); air([160, 420, 200], { dur: 1.7, vol: .5, src: brown, type: "lowpass", shape: [[.3, 1], [1.7, 0]], near: .6 }); seal(0, .36, true); thud(1.42, .5, 0, .6); },
    swing({ n = 0 } = {}) { const s = n % 2 ? 1 : -1; air([240, 900, 300], { dur: .46, vol: .3, q: 1.2, pan: [-s * .5, s * .5], shape: [[.2, 1], [.46, 0]], wet: .25, near: .25 }); },
    clash({ n = 0 } = {}) { const p = n % 2 ? .25 : -.25; duck(.6, .6); spit(0, .75, .62, p); play([38, 45, 50.3], { dur: .8, vol: .36, cut: [2200, 1000, 260], drive: 2, glide: -2, shape: [[.01, 1], [.8, 0]], wet: .4, near: .4 }); sub([72, 44], { dur: .5, vol: .3, shape: [[.022, 1], [.5, 0]] }); },
    lock() { air([1300, 2300, 2900], { dur: 2.35, vol: .36, src: tear, q: .6, shake: .9, shape: [[.1, 1], [2.2, 1.15], [2.35, 0]], wet: .4, near: .3 }); play([33, 38.2, 45], { dur: 2.35, vol: .36, cut: [420, 1100, 2100], drive: 2, glide: 3, shape: [[.15, 1], [2.2, 1], [2.35, 0]], wet: .35, near: .3 }); },
    // The same, when there's another one a sixth of a second behind it.
    ting({ n = 0 } = {}) { const p = Math.sin(n * 2.1) * .45, up = [0, 5, -2, 3, 7, -4][n % 6]; spit(0, .3, .52, p); play([50 + up, 57 + up], { dur: .34, vol: .2, cut: [2600, 1100, 300], drive: 1.8, glide: -3, shape: [[.008, 1], [.34, 0]], pan: -p, wet: .35, near: .3 }); },
    // Somebody who was there and is now over there.
    dash({ n = 0 } = {}) { const s = n % 2 ? 1 : -1; air([260, 2400, 5200, 700], { dur: .34, vol: .34, q: .7, pan: [s * .7, -s * .7], shape: [[.07, 1], [.34, 0]], wet: .4, near: .3 }); air([120, 520, 140], { dur: .42, vol: .5, src: roar, type: "lowpass", q: .4, pan: [s * .5, -s * .5], shape: [[.06, 1], [.42, 0]], wet: .3 }); play([57, 64], { dur: .3, vol: .07, cut: [500, 2600, 400], glide: 9, shape: [[.05, 1], [.3, 0]], pan: [s * .5, -s * .5], wet: .6 }); },
    leapUp() { air([200, 900, 1700, 500], { dur: .75, vol: .3, q: .8, pan: [-.5, .5], shape: [[.16, 1], [.75, 0]], wet: .4, near: .25 }); [.16, .33].forEach((at, i) => air([300, 1500, 300], { at, dur: .24, vol: .24, q: 1.1, pan: i ? [.4, -.4] : [-.4, .4], shape: [[.1, 1], [.24, 0]], wet: .3 })); },
    // Straight through.
    cleave({ n = 0 } = {}) { const p = [-.4, -.2, 0, .3, .4][n] ?? 0; duck(.6, .7); air([600, 5200, 900], { dur: .3, vol: .36, q: .9, pan: [-p - .3, p + .3], shape: [[.03, 1], [.3, 0]], wet: .4, near: .3 }); spit(.02, .8, .6, p); play([45, 52, 57], { at: .02, dur: .9, vol: .24, cut: [3000, 1000, 200], drive: 1.8, glide: -14, shape: [[.012, 1], [.9, 0]], pan: p, wet: .5, near: .3 }); },
    // The big ones move the room: no knock, just everything being pushed.
    shockwave() { duck(.4, 1.1); boom(.8, 0, .55); air([3600, 1300, 260], { dur: .9, vol: .4, src: roar, type: "lowpass", q: .3, shape: [[.03, 1], [.9, 0]], wet: .7 }); },
    scrape({ n = 0 } = {}) { const p = n ? .4 : -.4; air([1900, 1200, 520], { dur: .62, vol: .3, src: tear, q: .5, shake: .8, shape: [[.05, 1], [.62, 0]], pan: [0, p], wet: .3, near: .3 }); air([500, 220], { dur: .7, vol: .34, src: brown, type: "lowpass", q: .4, shape: [[.06, 1], [.7, 0]], pan: [0, -p], wet: .25 }); },
    // Everything stops to look.
    hush() { duck(.18, .5); breath([81, 88], { dur: 1, vol: .07, shape: [[.3, 1], [1, 0]] }); },
    sever() { duck(.35, 1.8); spit(0, 1.3, .7, .2); play([45, 52, 57], { at: .02, dur: 1.5, vol: .4, cut: [2600, 900, 160], drive: 2, glide: -21, shape: [[.012, 1], [1.5, 0]], wet: .5, near: .3 }); boom(.5, 0, .6); },
    hop() { air([500, 2200, 700], { dur: .8, vol: .34, src: roar, type: "lowpass", q: .3, shape: [[.1, 1], [.8, 0]], wet: .3, near: .3 }); thud(1.12, .2, 0, .9); },
    // the station
    port() { sub([34, 41], { dur: 6, vol: .4, shape: [[2, 1], [6, 0]] }); play([26, 38, 45], { dur: 7, vol: .34, cut: [120, 620, 160], drive: 2 }); breath([62, 69, 74], { at: 1, dur: 6, vol: .22 }); },
    field() { air([400, 3200, 700], { dur: 1.9, vol: .24, q: 3, wet: .6, shake: .5 }); sub([58, 38], { dur: 1.7, vol: .4, shape: [[.3, 1], [1.7, 0]] }); hit(glass, { size: .32, vol: .2, up: .2, dur: 2.4, wet: .9 }); duck(.5); },
    hangar() { air([140, 260, 160], { dur: 4, vol: .4, src: brown, type: "lowpass", near: .6, shape: [[1, 1], [4, 0]] }); thud(.6, .22, -.6, .7); hit(plate, { at: 1.3, size: .6, vol: .14, pan: .6, near: .9, wet: .3 }); motor(45, { at: 1.7, dur: 1.3, vol: .06, pan: -.4 }); thud(3, .14, .4, .8); },
    // the ship
    hatch() { seal(0, .3, true); glide(45, 5, { at: .16, dur: 1.35, vol: .24 }); seal(1.36, .12, false); },
    hatchShut() { glide(50, -5, { dur: 1.25, vol: .24 }); seal(1.16, .32, false); sub([58, 46], { at: 1.2, dur: .7, vol: .07, warm: 1.4, shape: [[.09, 1], [.7, 0]] }); },
    ladder() { seal(0, .12, true, -.2); glide(52, -4, { at: .06, dur: .9, vol: .17, pan: -.2 }); seal(.88, .2, false, -.2); },
    ladderUp() { glide(48, 4, { dur: .78, vol: .16, pan: -.2 }); seal(.7, .18, false, -.2); },
    // A soft sole on a padded rung, and a glove.
    rung() { foot++; air([900, 420], { dur: .16, vol: .06, type: "lowpass", q: .3, shape: [[.02, 1], [.15, 0]], wet: .03, near: .05, pan: foot % 2 ? -.18 : -.04 }); hit(sand[foot % 8], { size: 1.35, vol: .045, lp: 2600, up: .02, dur: .2, wet: .02, near: 0, pan: -.1 }); air([1900, 1100], { at: .09, dur: .22, vol: .035, wet: .02 }); },
    sill() { air([900, 420], { dur: .6, vol: .14, wet: .05 }); hit(clunk, { at: .1, size: 1.1, vol: .3, near: .3, wet: .06 }); },
    seat() { air([620, 240], { dur: .5, vol: .22, wet: .05, type: "lowpass" }); hit(clunk, { at: .04, size: .8, vol: .28, lp: 700, near: .2 }); },
    tvOn() { hit(clunk, { size: 1.2, vol: .2, lp: 900 }); air([5200, 2600, 900], { at: .05, dur: 1, vol: .1, src: sparks, type: "highpass", shape: [[.01, 1], [1, 0]] }); air([1800, 3200], { at: .05, dur: .9, vol: .07, shape: [[.05, 1], [.6, .6], [.9, 0]] }); sub([70, 48], { at: .04, dur: .9, vol: .3 }); breath(chord(12).slice(2), { at: .5, dur: 2.2, vol: .2 }); },
    strap() { air([2400, 1500], { dur: .35, vol: .1, wet: .03 }); hit(latch, { at: .32, size: 1.2, vol: .34, near: .25 }); hit(latch, { at: .7, size: 1.05, vol: .3, near: .25 }); },
    gearUp() { motor(40, { dur: 1.2, vol: .1 }); thud(1.2, .44, 0, .7); hiss(1.25, .5, .1); },
    // From cold: switches, the pump, air blown in to turn the blades, igniters ticking, and at 2.5 seconds it lights.
    startup() {
      hit(latch, { size: .62, vol: .34 }); hit(latch, { at: .2, size: .8, vol: .26 }); hit(latch, { at: .36, size: .74, vol: .28 }); motor(38, { at: .3, dur: 1.3, vol: .07 });
      air([700, 1900, 2600, 2100], { at: .4, dur: 3.4, vol: .17, q: .8, shape: [[.5, .7], [2, 1], [3.4, 0]], wet: .15, near: .4, shake: .2 }); each(15, (i, k) => hit(latch, { at: .85 + k * 1.6, size: 2 + R() * .12, vol: .1 + k * .06, near: .5, pan: i % 2 ? .25 : -.25 }));
      duck(.75, 1, 2.45); light(2.5); hit(hull, { at: 2.55, size: .62, vol: .2, lp: 620, near: .6 }); each(4, (i) => hit(plate, { at: 2.75 + i * .17, size: .8 + R() * .5, vol: .045, near: .8, pan: R() * 1.4 - .7 }));
    },
    ignite() { hit(latch, { size: .5, vol: .3 }); hit(latch, { at: .22, size: .72, vol: .22 }); air([600, 1700, 2400], { at: .2, dur: 2.8, vol: .15, q: .8, shape: [[1.9, 1], [2.8, 0]], wet: .2 }); each(8, (i, k) => hit(latch, { at: 1.3 + k * 1.1, size: 2.05, vol: .09 })); light(2.5, .9); },
    liftoff() { duck(.8, 2); air([240, 620, 900, 420], { dur: 5.4, vol: .5, q: .35, shape: [[1.1, 1], [3.4, .8], [5.4, 0]], shake: .3 }); air([1400, 3000, 1500], { at: .3, dur: 4.6, vol: .2, src: tear, type: "lowpass", q: .3, shape: [[1.4, 1], [4.6, 0]], shake: .3 }); air([80, 150, 90], { dur: 5, vol: .4, src: brown, type: "lowpass", q: .4, shape: [[.5, 1], [3, .8], [5, 0]], shake: .4 }); sub([30, 44, 32], { dur: 4.4, vol: .4, shape: [[.4, 1], [4.4, 0]] }); play([38, 45, 50, 57], { at: .4, dur: 5, vol: .18, cut: [200, 1500, 300] }); },
    launchOut() { duck(.6, 2); boom(.7); jet(3.8, .6, -.2, .5); air([2600, 4200, 900], { at: .05, dur: 3, vol: .4, src: tear, type: "lowpass", q: .3, shape: [[.12, 1], [1.2, .7], [3, 0]] }); play([26, 38, 45, 50, 57], { dur: 6, vol: .34, cut: [240, 2100, 260], drive: 1.6, shape: [[.5, 1], [2.5, .8], [6, 0]] }); },
    flyby() { jet(3, .7, .9, -.8); },
    whoosh() { jet(2.6, .5, -.6, .6); sub([40, 58, 34], { dur: 2.2, vol: .2, shape: [[.9, 1], [2.2, 0]] }); },
    turn() { jet(4.2, .42, -.7, .7); hit(hull, { at: .5, size: .5, to: .62, vol: .16, lp: 380, up: .8, dur: 3.4 }); },
    retro() { each(3, (i) => { air([420, 1100, 260], { at: i * .62, dur: .75, vol: .34, type: "lowpass", shape: [[.05, 1], [.75, 0]], pan: i % 2 ? .5 : -.5, wet: .35 }); }); sub([52, 31], { dur: 2.6, vol: .45, shape: [[.4, 1], [2.6, 0]] }); air([150, 90], { dur: 2.8, vol: .4, src: brown, type: "lowpass" }); },
    touchdown() { duck(.55); thud(0, .74, 0, .62); boom(.5); hiss(.22, 1.7, .22, -.3); motor(38, { at: .12, dur: .7, vol: .08 }); air([1800, 300], { at: .02, dur: 1.5, vol: .16, type: "lowpass", shape: [[.02, 1], [1.5, 0]] }); },
    splashdown() { duck(.5); boom(.62); splashy(2.4); air([700, 220], { at: .1, dur: 3.2, vol: .5, type: "lowpass", q: .3, shape: [[.05, 1], [3.2, 0]], shake: .5 }); hit(water, { at: .6, size: .6, from: 1, dur: 4, vol: .34, wet: .4 }); },
    // on foot
    // Left, right, light. Sand out on the ring and at the edge; the same soft foot with less of it on a floor.
    // on: what he's walking on. heavy is somebody bigger; far and pan, somebody who isn't him.
    step({ on = "pad", heavy = 0, far = 0, pan = 0 } = {}) { const side = ++foot % 2 ? 1 : -1, [vol, lp, wet, near] = PACES[on] || PACES.pad; hit((boots[on] || boots.pad)[(foot * 5 + Math.floor(R() * 2)) % 6], { size: (1 - heavy * .2) * (1 + side * .025 + (R() - .5) * .07), vol: vol * (.84 + R() * .32) * (1 + heavy * .4) * (1 - far * .55), lp: lp * (1 - far * .4), up: .002, pan: pan + side * .1, wet: wet * (1 + far), near }); },
    locker() { hit(latch, { size: .72, vol: .34 }); hiss(.08, .6, .12); motor(48, { at: .1, dur: .5, vol: .06 }); },
    lower() { air([900, 380], { dur: .7, vol: .1, wet: .05 }); motor(45, { dur: .6, vol: .05 }); },
    place() { duck(.5); thud(0, .6, 0, .7); hit(latch, { at: .12, size: .6, vol: .34 }); sub([48, 30], { at: .1, dur: 2, vol: .6 }); air([120, 500, 2600], { at: .2, dur: 1.5, vol: .2, shape: [[1.3, 1], [1.5, 0]], wet: .6 }); },
    // hello
    stardust() { air([700, 5200, 1500], { dur: 3, vol: .16, q: .9, wet: .8 }); shimmer(0, .7, 4.5); sub([44, 30], { dur: 3, vol: .3, shape: [[.4, 1], [3, 0]] }); },
    // the shipyard
    yard() { play([24, 36, 43], { dur: 5.5, vol: .34, cut: [120, 640, 150], drive: 2 }); hit(hull, { at: .3, size: .5, vol: .3, lp: 600, wet: .9 }); hit(plate, { at: 1.5, size: .42, vol: .16, pan: -.6, wet: .8 }); hit(plate, { at: 2.7, size: .5, vol: .12, pan: .7, wet: .8 }); },
    clank() { hit(plate, { size: .5 + R() * .2, vol: .3, pan: R() - .5, wet: .4, near: .6 }); thud(.01, .4, 0, .8); motor(41, { at: .2, dur: .9, vol: .07 }); },
    coins() { each(46, (i, k) => hit(latch, { at: k * 2 + R() * .09, size: 1.5 + R() * 1.3, vol: .05 + R() * .06, pan: R() * 1.6 - .8, wet: .3, near: .3 })); hit(glass, { size: 1.2, vol: .1, dur: 2.6, up: .4, wet: .8 }); air([3600, 5200], { dur: 2.2, vol: .05 }); },
    ledger() { air([300, 2800], { dur: 1.1, vol: .14, shape: [[.95, 1], [1.1, 0]], wet: .5 }); sub([62, 44], { at: 1, dur: 1, vol: .36 }); play(chord(12).slice(1), { at: .95, dur: 3.4, vol: .22, cut: [300, 1900, 500], shape: [[.15, 1], [3.4, 0]] }); shimmer(1, .34, 3); },
    scan() { air([240, 1500, 240], { dur: 2.4, vol: .2, q: 7, wet: .6, shake: .3 }); play([52, 59], { dur: 2.4, vol: .1, cut: [200, 1200, 200], glide: 3 }); sub([46, 60, 40], { dur: 2.4, vol: .3, shape: [[.8, 1], [2.4, 0]] }); },
    apart() { duck(.6); hiss(0, 1.2, .2); each(8, (i, k) => { hit(i % 2 ? latch : plate, { at: .1 + k * 1.4 + R() * .06, size: .55 + R() * .4, vol: .22, pan: R() * 1.6 - .8, near: .5 }); }); motor(39, { at: .2, dur: 1.9, vol: .11 }); hit(hull, { at: .1, size: .7, vol: .28, lp: 700 }); },
    ask() { breath(chord(12).slice(2, 4), { dur: 1.8, vol: .3, shape: [[.5, 1], [1.8, 0]] }); hit(glass, { size: .42, vol: .1, up: .1, dur: 1.8, wet: 1 }); sub([50, 58], { dur: 1, vol: .16, shape: [[.3, 1], [1, 0]] }); },
    answer() { play(chord(12), { dur: 4, vol: .3, cut: [300, 1700, 380], shape: [[.5, 1], [4, 0]] }); shimmer(.1, .4, 3.4); sub([42, 36], { dur: 2, vol: .4 }); },
    drawing() { air([2400, 900], { dur: 1.8, vol: .1, q: 5, shake: .6, wet: .4 }); hit(glass, { size: .6, to: .4, vol: .12, up: .3, dur: 2.2, wet: .9 }); },
    weld() { air([3800, 2600], { dur: 1.6, vol: .5, type: "highpass", src: sparks, shape: [[.02, 1], [1.2, .8], [1.6, 0]], wet: .25, near: .5 }); play([35], { dur: 1.4, vol: .09, cut: [700, 900], drive: 4, shape: [[.03, 1], [1.2, .8], [1.4, 0]], wet: .1, near: .4 }); air([240, 160], { dur: 1.4, vol: .2, src: brown, type: "lowpass", shake: .8 }); },
    power() { duck(.45, 1.8); air([80, 300, 1700], { dur: 2, vol: .28, shape: [[1.8, 1], [2, 0]] }); boom(.75, 1.85); play([24, 36, 43, 48, 55], { at: 1.8, dur: 5, vol: .5, cut: [260, 2000, 240], drive: 2, shape: [[.08, 1], [1.6, .7], [5, 0]] }); },
    launch() { pass(0, 1.9, .34, R() - .7, R() - .2); thud(0, .3, 0, .8); },
    // the quiet ring
    shoot() { sub([110, 42], { dur: .5, vol: .55 }); air([2600, 300], { dur: .55, vol: .34, type: "lowpass", shape: [[.005, 1], [.55, 0]], pan: [.2, -.4], wet: .45 }); hit(clunk, { size: .7, vol: .3 }); pass(.02, 1, .2, .2, -.5); },
    tune({ n = 0 }) { thud(0, .42, -.2, .7); air([5200, 1700], { dur: .7, vol: .16, src: sparks, type: "highpass", shape: [[.01, 1], [.7, 0]], pan: -.3 }); air([120, 900], { dur: .45, vol: .16, shape: [[.4, 1], [.45, 0]] }); sub([62, 40], { at: .4, dur: 1.1, vol: .4 }); play([SCORE[2][n % 2][1 + n % 4], SCORE[2][n % 2][1 + (n + 2) % 4]].map((m) => m + 12), { at: .4, dur: 2.6, vol: .16, cut: [300, 1500, 300], shape: [[.12, 1], [2.6, 0]], pan: -.2 }); },
    onair() { duck(.35, 2.2); boom(.95); play([28, 40, 47, 52, 59, 64], { dur: 7, vol: .6, cut: [320, 2600, 260], drive: 1.8, shape: [[.1, 1], [3, .8], [7, 0]] }); shimmer(.2, .8, 6); pass(.1, 3, .3); },
    /*
      The spinning station. Outside, a great dead weight turning over; puffs of
      gas to match it; claws. Then the power coming back round the ring, a lift
      with real gravity at the bottom of it, and each module waking as he lands on its plate.
    */
    derelict() { hit(hull, { size: .34, vol: .5, lp: 700, up: .5, wet: .9 }); hit(hull, { at: 2.3, size: .42, to: .36, vol: .32, lp: 900, up: .3, wet: .9, pan: .5 }); play([28, 35, 40], { dur: 7, vol: .34, cut: [110, 520, 130], drive: 2 }); breath([59, 64], { at: 1.4, dur: 5.5, vol: .16 }); hit(plate, { at: 3.6, size: .38, vol: .12, pan: -.6, wet: 1 }); },
    rcs({ n = 0 }) { const p = n % 2 ? .55 : -.55; each(3 + n % 2, (i) => { const at = i * .46 + R() * .08; hit(latch, { at, size: .7, vol: .16, pan: p, near: .4 }); air([3800, 1500], { at, dur: .34, vol: .3, type: "bandpass", q: .5, shape: [[.012, 1], [.2, .8], [.34, 0]], pan: p, wet: .16, near: .5 }); sub([70, 48], { at, dur: .3, vol: .22, pan: p }); }); hit(hull, { at: .2, size: .52, to: .6, vol: .14, lp: 420, up: .7, dur: 2.4 }); },
    // Outside, tons of it going round far too fast: a groan, and a rush of air every time the torn side comes by.
    tumble() { hit(hull, { size: .4, to: .52, vol: .4, lp: 800, up: .6, wet: .8 }); each(7, (i) => { const at = .3 + i * 1.366; air([260, 1500, 200], { at, dur: 1.1, vol: .3, q: .6, pan: [.8, -.8], shape: [[.45, 1], [1.1, 0]], wet: .5, shake: .3 }); sub([44, 62, 36], { at, dur: 1.1, vol: .4, shape: [[.45, 1], [1.1, 0]] }); if (i % 2) hit(plate, { at: at + .4, size: .45 + R() * .1, vol: .1, pan: R() - .5, wet: .9 }); }); },
    burn() { duck(.7, 3); boom(.5); air([500, 1300, 900, 420], { dur: 9.6, vol: .4, q: .35, shape: [[.3, 1], [1.8, .5], [5, .34], [9.6, 0]], shake: .35, wet: .3 }); air([1900, 3000, 1900, 900], { dur: 9.4, vol: .26, src: tear, type: "lowpass", q: .3, shape: [[.3, 1], [1.8, .45], [5, .3], [9.4, 0]] }); hit(hull, { size: .7, to: .4, vol: .36, lp: 900, up: .5, dur: 5.5, wet: .6 }); sub([58, 44, 34, 28], { dur: 9.4, vol: .4, shape: [[.3, 1], [1.8, .5], [5, .35], [9.4, 0]] }); },
    // Fuel catching: a soft whump and then it's burning.
    flash() { air([180, 900, 420], { dur: 1.7, vol: .5, src: roar, type: "lowpass", q: .3, shape: [[.16, 1], [1.7, 0]], wet: .4, pan: -.3 }); air([900, 1900, 700], { at: .1, dur: 2.6, vol: .16, src: tear, q: .5, shape: [[.3, 1], [2.6, 0]], pan: -.3, wet: .3, shake: .5 }); sub([46, 60, 40], { dur: 1.3, vol: .24, shape: [[.18, 1], [1.3, 0]] }); },
    // The end of the station, on siege.js's clock. Two in the hangar; everything drawn in, and then for a moment nothing at all: we can see it but it hasn't got here yet. Then the wave does, and it goes on rolling.
    nova() {
      blast(.5, .03, .9, .1); blast(.6, .5, .9, .2); air([240, 700, 2600], { at: .75, dur: .72, vol: .42, src: roar, type: "lowpass", q: .4, shape: [[.68, 1], [.72, 0]], wet: .5 });
      const t = ctx.currentTime, g = under.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.5, t, .1); g.setTargetAtTime(.03, t + 1.42, .02); g.setTargetAtTime(.4, t + 2.93, .05); g.setTargetAtTime(1, t + 5.6, 1.4);
      sub([24, 30, 38], { at: 2.1, dur: .95, vol: .1, shape: [[.85, 1], [.95, 0]], wet: .3 });
      // The crack at the front of it, wide and torn, and the weight behind.
      air([5200, 2100, 500, 160], { at: 2.93, dur: 1.5, vol: .62, src: tear, type: "lowpass", q: .3, shape: [[.02, 1], [.35, .5], [1.5, 0]], pan: .2, wet: .7 }); air([1500, 900, 240, 90], { at: 2.94, dur: 5.5, vol: 1, src: roar, type: "lowpass", q: .3, shape: [[.05, 1], [1.2, .7], [5.5, 0]], wet: .7, shake: .3 });
      sub([62, 38, 27, 22], { at: 2.94, dur: 6, vol: .8, warm: 2, shape: [[.07, 1], [1.6, .75], [6, 0]], wet: .4 }); air([120, 260, 110], { at: 3.1, dur: 8, vol: .8, src: brown, type: "lowpass", shape: [[.6, 1], [3, .7], [8, 0]], shake: .5, wet: .5 });
      blast(.8, 3.55, 2.2, -.4); blast(.7, 4.25, 2.4, .45); blast(.5, 5.3, 2.6, -.2); air([700, 1500, 500], { at: 3.8, dur: 6, vol: .16, src: tear, q: .5, shape: [[1, 1], [6, 0]], shake: .7, wet: .8, pan: [-.5, .5] });
    },
    // Something so heavy that you feel it before you hear it.
    bend() { duck(.75, 3); sub([26, 38, 31], { dur: 7.5, vol: .55, shape: [[2.6, 1], [7.5, 0]] }); air([90, 210, 110], { dur: 7, vol: .34, src: brown, type: "lowpass", shape: [[2.4, 1], [7, 0]], wet: .5 }); air([420, 1300, 380], { dur: 5.5, vol: .09, q: .7, shape: [[2.4, 1], [5.5, 0]], wet: .8, shake: .3 }); },
    // Inside the helmet.
    breathe() { air([650, 1250, 1500], { dur: 1.5, vol: .12, q: .9, shape: [[.7, 1], [1.5, 0]], wet: .02, near: .5 }); air([1100, 620, 380], { at: 1.85, dur: 2.1, vol: .13, q: .7, shape: [[.3, 1], [2.1, 0]], wet: .02, near: .5 }); hit(latch, { at: 1.7, size: 1.9, vol: .03, near: .4 }); },
    // Cloth, a boot, and small stones going over the edge.
    settle() { air([1500, 700], { dur: .8, vol: .13, wet: .04, shake: .4 }); hit(clunk, { at: .16, size: .72, vol: .24, lp: 800, near: .25, wet: .06 }); each(9, (i, k) => hit(latch, { at: .2 + k * .9 + R() * .1, size: 1.5 + R() * 1.4, vol: .035 * (1 - k * .5), near: .3, pan: R() * .6 - .3, wet: .1 })); },
    clamp() { duck(.4, 1.6); thud(0, .85, 0, .5); boom(.6, .01); hit(hull, { size: .62, vol: .42, lp: 1300, near: .8, wet: .35 }); each(6, (i) => { hit(latch, { at: .34 + i * .085, size: .52 + R() * .08, vol: .34, pan: i % 2 ? .35 : -.35, near: .6 }); hit(clunk, { at: .35 + i * .085, size: .8, vol: .22, pan: i % 2 ? .35 : -.35 }); }); hiss(.95, 1.6, .22); },
    unclamp() { hiss(0, .9, .24); each(6, (i) => hit(latch, { at: .06 + i * .06, size: .62 - i * .02, vol: .28, pan: i % 2 ? .35 : -.35, near: .6 })); thud(.5, .6, 0, .62); hit(hull, { at: .5, size: .55, vol: .3, lp: 900, wet: .5 }); air([900, 2600, 700], { at: .55, dur: 1.4, vol: .2, shape: [[.05, 1], [1.4, 0]] }); },
    wheelOn() { sub([26, 48, 40], { dur: 3.6, vol: .5, shape: [[1.6, 1], [3.6, 0]] }); air([80, 300, 900, 500], { dur: 3.4, vol: .24, shape: [[1.8, 1], [3.4, 0]], wet: .5 }); each(12, (i, k) => { const at = .1 + k * 2.1; thud(at, .16 + k * .06, Math.sin(i * 1.3) * .7, 1 - k * .3); hit(latch, { at: at + .03, size: .55, vol: .12, pan: Math.sin(i * 1.3) * .7, wet: .5 }); }); motor(31, { at: .4, dur: 2.8, vol: .1 }); play([28, 40, 47], { at: .8, dur: 4.4, vol: .24, cut: [150, 760, 180], drive: 1.6 }); },
    airlock() { motor(41, { dur: .9, vol: .1 }); hit(clunk, { at: .02, size: .8, vol: .3, near: .5 }); hiss(.12, 1.3, .26); air([300, 1500, 500], { at: .1, dur: 1.5, vol: .22, q: .5, near: .4 }); breath([64, 71], { at: .3, dur: 2, vol: .1 }); thud(1.35, .32, 0, .9); },
    lift() { hit(latch, { size: .6, vol: .3, near: .6 }); motor(36, { at: .06, dur: 1.9, vol: .15 }); air([420, 240], { at: .1, dur: 2, vol: .14, src: brown, type: "lowpass", near: .7, shake: .4 }); each(6, (i) => hit(clunk, { at: .24 + i * .27, size: 1.3, vol: .08, lp: 1800, near: .6 })); thud(2.05, .34, 0, .9); },
    land() { thud(0, .62, 0, .78); hit(sand[0], { size: .85, vol: .12, lp: 3600 }); sub([56, 40], { dur: .9, vol: .2, shape: [[.09, 1], [.9, 0]] }); air([700, 260], { at: .03, dur: .5, vol: .2, type: "lowpass", wet: .06 }); hiss(.5, .7, .07); },
    // A plate goes down, a relay, tubes that catch on the third try, and the screen's thump and note.
    wake({ n = 0 }) { thud(0, .5, -.15, .84); hit(latch, { at: .07, size: .5, vol: .3, near: .6 }); each(4, (i) => { const at = .1 + i * .075 + R() * .03; hit(glass, { at, size: 2.1 + R() * .3, vol: .05 + i * .02, dur: .16, near: .5, wet: .1 }); air([4200, 6400], { at, dur: .06, vol: .09, src: sparks, type: "highpass", shape: [[.004, 1], [.06, 0]] }); }); motor(50, { at: .1, dur: .6, vol: .055, pan: .3 }); sub([58, 38], { at: .36, dur: 1.1, vol: .42, pan: .2 }); air([5200, 1500], { at: .36, dur: .6, vol: .11, src: sparks, type: "highpass", shape: [[.01, 1], [.6, 0]], pan: .3 }); play([SCORE[2][n % 2][1 + n % 4], SCORE[2][n % 2][1 + (n + 2) % 4]].map((m) => m + 12), { at: .34, dur: 2.4, vol: .17, cut: [300, 1700, 300], shape: [[.1, 1], [2.4, 0]], pan: .2 }); },
    // One big button. It gives, it catches, there's a moment of nothing; then the relays go off round the wheel, one after another, and the lights come back round behind you.
    restart() {
      duck(.55, 1.6); air([900, 380], { dur: .16, vol: .3, type: "lowpass", q: .3, shape: [[.012, 1], [.16, 0]], wet: .08, near: .4 }); hit(clunk, { size: 1.25, vol: .34, lp: 1700, up: .005, near: .35 }); hit(clunk, { at: .1, size: 1.7, vol: .16, lp: 2300, up: .004, near: .3 });
      each(13, (i, k) => { const at = .16 + i * .21, a = i / 13 * 6.283, pan = Math.sin(a) * .8, by = .45 + .55 * Math.cos(a) ** 2; hit(clunk, { at, size: 1.45 + k * .3, vol: .15 * by, lp: 1500, up: .006, pan, wet: .4, near: .4 }); air([500, 1900, 900], { at, dur: .5, vol: .1 * by, q: .6, shape: [[.05, 1], [.5, 0]], pan, wet: .5 }); play([SCORE[2][0][1 + i % 4] + 12 + (i > 6 ? 12 : 0)], { at: at + .03, dur: 1.3, vol: .05 * by, type: "triangle", cut: [500, 2200, 700], shape: [[.05, 1], [1.3, 0]], pan, wet: .7 }); });
      air([90, 260, 620, 420], { at: .2, dur: 4, vol: .22, src: brown, type: "lowpass", shape: [[2.7, 1], [4, 0]], wet: .4 }); play([38, 45, 50], { at: .2, dur: 4.4, vol: .14, cut: [140, 620, 300], shape: [[2.7, 1], [4.4, 0]], wet: .5 });
    },
    // A screen swinging out to meet him.
    unfold({ n = 0 }) { glide(48 + n % 3 * 2, 3, { dur: .8, vol: .07, pan: .3 }); hit(clunk, { at: .72, size: 1.6, vol: .1, lp: 1500, up: .008, pan: .3, near: .4 }); play([SCORE[2][n % 2][1 + n % 4] + 12], { at: .3, dur: 1.8, vol: .06, cut: [300, 1500, 300], shape: [[.15, 1], [1.8, 0]], pan: .25 }); },
    // what we carry
    drip() { hit(water, { size: .9, from: R() * 3, dur: .5, vol: .34 }); hit(water, { at: .3, size: 1.1, from: R() * 3, dur: .4, vol: .22 }); }, chirp() { motor(53, { dur: .4, vol: .08 }); hit(latch, { at: .35, size: .9, vol: .24 }); },
    coin() { hit(plate, { size: 2.3, vol: .2, wet: .4, dur: 1 }); hit(glass, { size: 1.5, vol: .12, dur: 1.4, wet: .6 }); }, rustle() { each(6, (i) => air([1100 + R() * 1200, 600], { at: i * .11 + R() * .05, dur: .16, vol: .14, wet: .05 })); },
    // what it does
    flood() { duck(.35, 2.6); boom(.8); air([120, 520, 900, 420], { at: .1, dur: 6.5, vol: .75, type: "lowpass", q: .3, shape: [[2, 1], [4, .8], [6.5, 0]], shake: .5, wet: .4 }); hit(water, { at: .4, size: .55, dur: 5.6, vol: .5, up: 1.2, wet: .4, pan: -.4 }); hit(water, { at: 1, size: .8, from: 1, dur: 4.6, vol: .4, up: 1, wet: .4, pan: .4 }); play([41, 48, 53, 60, 69], { at: 1.3, dur: 6, vol: .44, cut: [260, 2100, 300] }); },
    grow() { duck(.4, 2.6); boom(.7); hit(hull, { size: .4, to: .75, vol: .4, lp: 700, up: .6, dur: 5, wet: .6 }); each(14, (i, k) => thud(.3 + k * 3 + R() * .1, .16 + k * .1, Math.sin(i * 2) * .7, .6 + k * .3)); play([38, 45, 50, 57, 62], { at: .8, dur: 6, vol: .48, cut: [220, 2300, 300], glide: 0, drive: 1.6 }); hit(glass, { at: 2.6, size: .9, vol: .2, up: .8, dur: 4, wet: 1 }); },
    paint() { duck(.4, 2.2); boom(.85); splashy(1.8, .02); air([2600, 220], { dur: 1.6, vol: .5, type: "lowpass", shape: [[.006, 1], [1.6, 0]], wet: .5 }); play([41, 48, 55, 57, 64], { at: .15, dur: 5.6, vol: .5, cut: [500, 3000, 400], shape: [[.1, 1], [2.4, .8], [5.6, 0]] }); pass(.6, 2.2, .22, .8, -.8); },
    online() { duck(.45, 2.2); sub([30, 46], { dur: 3, vol: .55, shape: [[1.4, 1], [3, 0]] }); air([70, 260, 700], { dur: 2.6, vol: .3, shape: [[2.2, 1], [2.6, 0]] }); each(16, (i, k) => { thud(.4 + k * 2.6, .13, R() * 1.6 - .8, 1.1); hit(latch, { at: .4 + k * 2.6, size: .6, vol: .1, pan: R() * 1.6 - .8 }); }); play([38, 45, 52, 57, 64], { at: 1.6, dur: 5, vol: .42, cut: [240, 1900, 300] }); },
    harvest() { duck(.4, 2.4); boom(.6); air([300, 1400, 500], { dur: 5, vol: .26, shape: [[1.6, 1], [5, 0]], shake: .7 }); each(18, (i, k) => { hit(clunk, { at: .3 + k * 3, size: 1.1 + R() * .7, vol: .12, lp: 1100, pan: R() * 1.6 - .8 }); air([1600 + R() * 900, 700], { at: .35 + k * 3, dur: .22, vol: .1, pan: R() * 1.6 - .8 }); }); play([41, 48, 57, 60, 65], { at: .7, dur: 6, vol: .46, cut: [260, 2200, 320] }); },
    // dropping more of it yourself
    fall() { air([1900, 380], { dur: .85, vol: .13, q: 2.4, shape: [[.7, 1], [.85, 0]], wet: .3 }); }, bloop() { splashy(.8); sub([90, 44], { dur: .4, vol: .4 }); }, boing() { splashy(.6); thud(0, .34, 0, 1.1); }, blip() { thud(0, .36, 0, 1.2); hit(latch, { at: .07, size: .7, vol: .24 }); motor(57, { at: .1, dur: .4, vol: .05 }); }, thup() { hit(clunk, { size: 1.1, vol: .46, lp: 800 }); air([1200, 500], { at: .03, dur: .3, vol: .13 }); },
    // the slow sea
    reel() { each(17, (i, k) => hit(latch, { at: k * 1.3, size: 1.5 + R() * .1, vol: .09, pan: -.1, wet: .04, near: .12 })); motor(47, { dur: 1.35, vol: .05 }); },
    splash() { splashy(1.1, 0, -.3); sub([80, 42], { dur: .4, vol: .26 }); }, snap({ n = 0 }) { hit(latch, { size: .9, vol: .24 }); hit(latch, { at: .09, size: .74, vol: .26 }); play([SCORE[4][n % 2][2 + n % 3] + 12], { at: .1, dur: 3, vol: .12, cut: [300, 1400, 300], shape: [[.3, 1], [3, 0]], pan: n / 4 - .9 }); hit(glass, { at: .12, size: .5 + n * .04, vol: .08, dur: 2.6, wet: 1, pan: n / 4 - .9 }); },
    // the long road
    // The key and the button. The rest of it is the engine itself, turning over and catching.
    bikeOn({ back }) { hit(latch, { size: 1.3, vol: .16, near: 0, wet: .03 }); hit(latch, { at: .07, size: 1.7, vol: .1, near: 0, wet: .02 }); if (!back) started = ctx.currentTime + .08; },
    swish({ n = 0 }) { const s = n % 2 ? -1 : 1; air([300, 1500, 260], { dur: 1.1, vol: .3, q: .7, pan: [s * .2, s * .95], shape: [[.42, 1], [1.1, 0]], wet: .25 }); air([110, 240, 80], { dur: 1.2, vol: .3, src: brown, type: "lowpass", pan: [s * .2, s * .9], shape: [[.44, 1], [1.2, 0]] }); },
    leap() { duck(.45, 3); air([240, 1300, 340], { dur: 2.6, vol: .42, shape: [[.3, 1], [2.6, 0]], wet: .7, pan: [-.4, .5] }); thud(.02, .4, 0, .7); sub([52, 34], { at: .05, dur: 2.2, vol: .26, shape: [[.35, 1], [2.2, 0]] }); each(14, (i, k) => hit(clunk, { at: .1 + k * k * 2.4, size: 1.3 + R(), vol: .1 * (1 - k * .7), lp: 2200, pan: R() * 1.4 - .7, wet: .5 })); breath([74, 81], { at: .8, dur: 5.4, vol: .16 }); },
    // Two tyres, one then the other, the springs taking it, and a spray of grit. No bang.
    slam() { duck(.7, 1); [[0, 1], [.13, .7]].forEach(([at, k]) => { air([1300, 700, 420], { at, dur: .26, vol: .26 * k, q: 1.1, shape: [[.022, 1], [.26, 0]], wet: .08 }); air([420, 170], { at, dur: .38, vol: .2 * k, src: brown, type: "lowpass", q: .4, shape: [[.05, 1], [.38, 0]], wet: .08 }); }); air([240, 420, 210], { at: .05, dur: .65, vol: .2, q: 2, shape: [[.16, 1], [.65, 0]], wet: .1 }); each(7, (i, k) => hit(sand[i], { at: .04 + k * .75 + R() * .05, size: .8 + R() * .5, vol: .17 * (1 - k * .75), pan: R() * 1.4 - .7, wet: .12 })); air([2400, 900], { at: .05, dur: 1.5, vol: .11, shape: [[.08, 1], [1.5, 0]], wet: .3 }); },
    skid() { air([1500, 1150, 760, 420], { dur: 2.9, vol: .34, q: 2.4, shape: [[.12, 1], [1.7, .8], [2.9, 0]], shake: .5, pan: [-.3, .15], wet: .3 }); air([3600, 2600, 1400], { dur: 2.8, vol: .16, shape: [[.2, 1], [2.8, 0]], shake: .6, wet: .2 }); air([190, 90], { dur: 2.6, vol: .5, src: brown, type: "lowpass", shape: [[.1, 1], [2.6, 0]], shake: .4 }); each(26, (i, k) => hit(clunk, { at: .1 + k * 2.6 + R() * .08, size: 2 + R() * 1.4, vol: .09, pan: R() * 1.4 - .7, wet: .2 })); thud(2.95, .34, 0, 1); },
    stand() { hit(latch, { size: .72, vol: .34, near: .3 }); thud(.12, .3, 0, 1.2); each(4, (i) => hit(latch, { at: .5 + i * .32, size: 2.2 + i * .06, vol: .07, wet: .1 })); },
    // One frame. Everything else holds its breath for it.
    shutter() { duck(.5, .5); hit(camera, { vol: .62, up: .0005, lp: 9500, wet: .07, near: .12 }); },
    // the edge
    beacon() { duck(.3, 3); boom(1, 0, 1.4); air([160, 900, 4200], { dur: 2.4, vol: .3, shape: [[2.1, 1], [2.4, 0]], wet: .6 }); play([33, 45, 52, 57, 60, 64], { at: .2, dur: 8, vol: .62, cut: [260, 2500, 260], drive: 1.7, shape: [[1.4, 1], [4, .8], [8, 0]] }); shimmer(1, .8, 7); },
    ping() { sub([58, 40], { dur: 1.8, vol: .4 }); breath([69, 76], { dur: 3, vol: .3, shape: [[.06, 1], [3, 0]] }); hit(glass, { size: .5, vol: .12, dur: 3, wet: 1 }); },
    /*
      Wormholes. Going in: everything's drawn towards it, and the pitch of the
      world bends. Inside: an implosion, then a long climb, with each ring of
      light going past as a beat that keeps getting closer together; at the very
      end it's all sucked out into nothing. Coming out: the bang, the light, and
      a new place opening up.
    */
    suck() { duck(.6, 2); air([160, 420, 2600], { dur: 2.75, vol: .5, q: 1.1, shape: [[2.65, 1], [2.75, 0]], wet: .3 }); air([60, 130], { dur: 2.75, vol: .7, src: brown, type: "lowpass", shape: [[2.6, 1], [2.75, 0]] }); sub([28, 62], { dur: 2.75, vol: .6, shape: [[2.6, 1], [2.75, 0]] }); play([29, 36, 41], { dur: 2.75, vol: .4, cut: [120, 420, 1900], glide: 5, drive: 2, shape: [[2.65, 1], [2.75, 0]], wet: .4 }); hit(hull, { size: .4, to: 1.1, vol: .4, up: 1.8, dur: 2.7, lp: 900 }); },
    suckBack() { duck(.6, 2); air([2200, 500, 1500], { dur: .85, vol: .42, shape: [[.78, 1], [.85, 0]] }); sub([60, 34], { dur: 1.1, vol: .6 }); },
    enter({ long = 6 }) {
      const T = ctx.currentTime; all.gain.setTargetAtTime(.02, T + long - .2, .03); all.gain.setTargetAtTime(1, T + long + .5, .1);   // the breath held before we come out
      // Going in is like going under: one long rush closing over you from both sides, and a chord opening beneath it.
      duck(.4, 1.8); [-1, 1].forEach((s) => air([600, 5200, 1500, 500], { at: s > 0 ? .05 : 0, dur: 3, vol: .4, q: .45, shape: [[.24, 1], [3, 0]], pan: [s * .9, -s * .3], wet: .7 })); air([260, 1100, 320], { dur: 3, vol: .42, src: roar, type: "lowpass", q: .3, shape: [[.3, 1], [3, 0]], wet: .5 }); sub([38, 52, 42], { dur: 3.6, vol: .2, warm: 1.5, shape: [[.55, 1], [3.6, 0]] }); play([33, 40, 45, 52], { dur: 4, vol: .4, cut: [260, 1300, 200], glide: -2, shape: [[.45, 1], [4, 0]], wet: .8 }); hit(glass, { size: .42, to: .3, vol: .12, up: .35, dur: 3.2, wet: 1, near: 0 });
      const L = long, end = L - .16, tail = (k) => [[end * .45, k * .14], [end * .75, k * .4], [end - .05, k], [end, 0]];
      air([220, 420, 1100, 4200], { dur: L, vol: .3, q: 1.3, shape: tail(1), pan: [-.5, .5], wet: .3 }); air([4200, 1600, 700, 5200], { dur: L, vol: .16, q: 2.4, shape: tail(1), pan: [.7, -.7], wet: .3, shake: .4 }); play([33, 40, 45, 52].map((n) => n), { dur: L, vol: .3, cut: [140, 420, 1100, 3400], glide: 12, wide: 22, shape: tail(1), wet: .5 }); sub([34, 40, 54], { dur: L, vol: .2, shape: tail(1) }); breath([57, 64, 69], { dur: L, vol: .3, shape: tail(1), q: 40 });
      for (let i = 0; i < 22; i++) { const at = end * (1 - (1 - i / 22) ** 1.75) + .5 * (1 - i / 22), k = i / 22, s = i % 2 ? 1 : -1; if (at > end - .1) break; air([260, 1200, 220], { at, dur: .6, vol: .1 + k * .16, src: roar, type: "lowpass", q: .4, pan: [-.6 * s, .6 * s], shape: [[.24, 1], [.6, 0]], wet: .3 }); air([420, 2600, 300], { at, dur: .5, vol: .08 + k * .16, pan: [-.9 * s, .9 * s], shape: [[.18, 1], [.5, 0]], wet: .25 }); }
    },
    // Coming out: the light arrives as air, not as a bang. It blooms, the low end follows it up, and the new place opens.
    exit() { all.gain.cancelScheduledValues(ctx.currentTime); all.gain.setTargetAtTime(1, ctx.currentTime, .02); duck(.3, 2.6); [-1, 1].forEach((s) => air([1200, 7500, 2400, 600], { at: s > 0 ? .03 : 0, dur: 4, vol: .32, q: .35, shape: [[.11, 1], [.9, .5], [4, 0]], pan: [s * .15, s * .95], wet: .8 })); air([400, 1700, 260], { dur: 4, vol: .5, src: roar, type: "lowpass", q: .3, shape: [[.17, 1], [1, .6], [4, 0]], wet: .6 }); sub([34, 48, 36], { dur: 4.6, vol: .38, warm: 1.6, shape: [[.4, 1], [4.6, 0]], wet: .3 }); play(chord().concat(chord(12).slice(2)), { at: .1, dur: 7.8, vol: .6, cut: [300, 2600, 300], shape: [[1, 1], [3.5, .8], [7.8, 0]], wet: .9 }); shimmer(.05, 1.2, 7); }
  };

  // Set from measurements: small things lifted, anything that repeats held back, and the way out of a wormhole left as the loudest thing there is.
  const LIFT = {
    bolt: 1.35, cannon: .85, rifle: 1.6, deflect: 1.8, dart: .75, scorch: .9, looming: .55, tractor: .75, bayIn: .65, bladeOn: 1.2, bladeOff: 1.5, blastDoor: .65, swing: 2, clash: 1.7, ting: 2.3, dash: 1.3, cleave: 1.5, leapUp: 1.3, shockwave: 1, scrape: .8, lock: 1.15, sever: 1.25,
    suck: .6, enter: .5, exit: 1.25, startup: .85,
    field: .55, turn: .6, stardust: .55, answer: .5, ledger: .7, scan: .5, tune: .5, ping: .35, suckBack: .8, port: .75, whoosh: .65, flyby: .8, ask: .7, retro: .65, hangar: .8, splashdown: .85, shoot: .65, online: .8, harvest: .85, grow: .85, paint: .85, flood: .9, onair: .85, power: .8, liftoff: .85, launchOut: .85, touchdown: .8, beacon: .85,
    hatch: 1.5, hatchShut: 1.15, ladder: 1.3, ladderUp: 1.3, step: 2.2, rung: 1.6, sill: 1.7, tvOn: 1.1, strap: 2.2, locker: 1.8, rustle: 3, lower: 3, drawing: 2.2, coins: 2.6, coin: 1.9, drip: 1.8, chirp: 2.2, fall: 4, thup: 1.6, reel: 2.4, snap: 2, apart: 1.6, blip: 1.2,
    restart: .75, bikeOn: 1.2, swish: .8, leap: .9, slam: .9, skid: .9, stand: 1.5, shutter: 1.2, derelict: 1.2, rcs: 1.25, clamp: .95, unclamp: .85, wheelOn: .8, bend: .9, breathe: 1.5, settle: 1.5, tumble: .8, burn: .85, airlock: 1.4, lift: 1.15, land: .8, wake: .62
  };

  // ---- The ship, always running ----
  const loop = (buf, to, r = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = r; s.connect(to); s.start(0, R() * buf.duration); return s; };
  const waver = (p, k, buf = slowly, r = 1) => loop(buf, gain(k, p), r);
  // It has a channel of its own, in front of the background, and enough in the middle of the range to be heard on a laptop.
  const seat = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1), engine = gain(0, seat), indoors = gain(0, bay); seat.connect(under); engine.connect(indoors);
  /*
    A jet, from its parts. Air goes in the front past rows of blades, and that's
    the whine: a tone at the shaft's speed times the number of blades. Fire goes
    out of the back and tears into still air, and that's the roar: all noise, deep
    and wide, no note in it. At full thrust the roar turns to shock waves, which
    is the crackle.
  */
  const breathing = gain(1, engine); waver(breathing.gain, .07, nervous, .5);
  // Weight: what comes through the floor.
  const deepF = filter("lowpass", 90, .8), grit = shape(3.2), deepG = gain(0, breathing); deepF.connect(gain(1.6, grit)); grit.connect(filter("highpass", 38, .6)).connect(deepG); loop(brown, deepF);
  /*
    The roar, a different stretch of it in each ear. Part of it reaches you
    twice, straight and off the hull, and the gap between the two keeps
    shifting: that's the slow hollow sweep a jet has when it moves.
  */
  const jetG = gain(0, breathing), jets = [-.75, .75].map((side, k) => {
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1), surge = gain(1, p), far = filter("lowpass", 900, .5, surge), chest = filter("peaking", 210, .7, far), late = ctx.createDelay(.03), bounce = gain(.5, far); if (p.pan) p.pan.value = side; p.connect(jetG); chest.gain.value = 5; late.delayTime.value = .0052 + k * .0011; waver(late.delayTime, .0031, slowly, .22 + k * .05); late.connect(bounce);
    waver(surge.gain, .24, slowly, 1.6 + k * .3); waver(surge.gain, .1, nervous, .6 + k * .2); const n = gain(1); n.connect(chest); n.connect(late); loop(roar, n, .84 + k * .07); return { far, late };
  });
  const tearG = gain(0, breathing); loop(tear, filter("highpass", 170, .5, tearG), .8);
  // The blades are behind you and shut in, so they're a low whistle inside the roar, not a note on top of it.
  const bladeG = gain(0, breathing), bladeF = filter("lowpass", 2200, .5, bladeG), shafts = [[1, .6], [1.31, .3]].map(([r, v], k) => { const o = ctx.createOscillator(), g = gain(v, bladeF); o.setPeriodicWave(blades); o.frequency.value = 8 * r; waver(o.detune, 12, slowly, 1 + k * .3); waver(g.gain, v * .4, slowly, 1.5 + k * .4); o.connect(g); o.start(); return { o, r }; });
  /*
    The bike. The engine itself is in thumper.js, a working cylinder that runs
    on the audio thread; here is who rides it: the starter, the throttle hand,
    and a left foot going up and down through the gears.
  */
  const bike = gain(0), bikeFar = filter("lowpass", 9000, .4), bikePan = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1); bike.connect(bikeFar).connect(bikePan).connect(under); bikePan.connect(gain(.07, hall));
  const hands = { rpm: 0, load: 0, fuel: 0, crank: 0 }; let knobs = null, started = -99, gear = 0, shifted = -9, pace = 0, before = 0, flew = 0, had = false, looked = 0;
  const ready = (async () => {
    if (ctx.audioWorklet) {
      const text = `const thumper = ${thumper.toString()};registerProcessor("thumper", class extends AudioWorkletProcessor { static get parameterDescriptors() { return ["rpm", "load", "fuel", "crank"].map((name) => ({ name, defaultValue: 0, minValue: 0, maxValue: 9000, automationRate: "k-rate" })); } constructor() { super(); this.run = thumper(sampleRate); this.rest = 0; } process(_, [out], p) { const a = p.rpm[0], b = p.load[0], c = p.fuel[0] > .5 ? 1 : 0, d = p.crank[0] > .5 ? 1 : 0, o = out[0]; this.rest = c || d ? 0 : this.rest + 1; if (this.rest > 900) return true; for (let i = 0; i < o.length; i++) o[i] = this.run(a, b, c, d); return true; } });`;
      const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
      try { await ctx.audioWorklet.addModule(url); const n = new AudioWorkletNode(ctx, "thumper", { numberOfInputs: 0, outputChannelCount: [1] }); n.connect(bike); knobs = n.parameters; return; } catch {} finally { URL.revokeObjectURL(url); }
    }
    // Older browsers, or a page that isn't served securely: the same engine, on the page's own thread.
    if (ctx.createScriptProcessor) { const run = thumper(rate), n = ctx.createScriptProcessor(2048, 1, 1); let rest = 999; n.onaudioprocess = (e) => { const o = e.outputBuffer.getChannelData(0); rest = hands.fuel || hands.crank ? 0 : rest + 1; if (rest > 60) return o.fill(0); for (let i = 0; i < o.length; i++) o[i] = run(hands.rpm, hands.load, hands.fuel, hands.crank); }; n.connect(bike); }
  })().catch(() => {});
  const TOPS = [.2, .4, .66, 1.12];
  const ride = (go) => {
    const t = ctx.currentTime, dt = clamp(t - looked, 0, .1), since = t - started, turning = since >= 0 && since < .62, on = go?.on || (since >= 0 && since < .8) ? 1 : 0; looked = t; if (on && !had && since > .8) started = -99; had = !!on;
    const v = go?.load || 0; pace += (v - pace) * (1 - Math.exp(-dt / (v > pace ? .2 : .42))); const pull = dt ? (pace - before) / dt : 0; before = pace;
    // Up a gear at the top of one, down when it starts to labour, and never twice in a breath.
    if (t - shifted > .55 && !go?.air) { if (pace > TOPS[gear] && gear < 3) { gear++; shifted = t; click(); } else if (gear && pace < TOPS[gear - 1] * .72) { gear--; shifted = t; if (pace > .08) click(); } }
    const changing = t - shifted < .15, moving = smoothly(pace / .07), late = since - .62;
    let rpm = 1280 + moving * Math.max(620, pace / TOPS[gear] * 4700 - 380), load = .14 + moving * (.24 + pace * .3) + clamp(pull * 1.5, -.5, .75) * moving;
    if (pull < -.16 && moving > .5) load = 0; if (changing) load = 0; flew = go?.air ? flew + dt : 0; if (flew) { const up = flew < .55; rpm = up ? 5600 : 1320; load = up ? .8 : flew < 1.6 ? 0 : .14; }   // the back wheel spins free, then no hands: it's left ticking over
    // It catches, flares, settles, and gets a twist of the wrist before it's asked to go anywhere.
    if (turning) { rpm = 255 + Math.sin(since * 41) * 40; load = .3; } else if (late >= 0 && late < .22) { rpm = 2900; load = .75; } else if (late > .7 && late < .92 && moving < .5) { rpm = 3900; load = .9; }
    if (!on) { rpm = 0; load = 0; } load = clamp(load);
    const now = { rpm, load, fuel: on && !turning ? 1 : 0, crank: on && turning ? 1 : 0 }; Object.assign(hands, now);
    if (knobs) { set(knobs.get("rpm"), rpm, changing ? .05 : on ? .085 : .2); set(knobs.get("load"), load, .04); knobs.get("fuel").setValueAtTime(now.fuel, t); knobs.get("crank").setValueAtTime(now.crank, t); }
    const far = go?.far ?? 4, close = clamp((4 / Math.max(2, far)) ** .55, .4, 1.15);
    if (on) set(bike.gain, (turning ? 1 : lerp(.7, .4, smoothly((rpm - 1300) / 2600))) * (flew > 1.2 ? .62 : 1) * close, .09); else set(bike.gain, 0, .5);
    if (on) { set(bikeFar.frequency, clamp(26000 / far, 1500, 9000), .1); if (bikePan.pan) set(bikePan.pan, go?.pan || 0, .12); }
    return pace;
  };
  const click = () => { hit(latch, { size: .74, vol: .1, lp: 3400, wet: .02, near: 0 }); };
  let ran = null, caught = -9;
  // ---- The score ----
  const score = gain(0, bed), warmth = filter("lowpass", 700, .4), top = filter("lowpass", 1100, .3, score); warmth.connect(top); score.connect(gain(.75, hall)); waver(warmth.frequency, 190);
  const voices = [0, 1, 2, 3, 4].map((k) => { const g = gain([.34, .26, .2, .17, .13][k], warmth); waver(g.gain, [.05, .08, .09, .09, .08][k], slowly, .5 + k * .13); return [-9, -3, 4, 10].map((c) => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = mid(SCORE[0][0][k]); o.detune.value = c; waver(o.detune, 4, slowly, 1 + R()); o.connect(gain(.32, g)); o.start(); return o; }); });
  const airs = [2, 3, 4].map((k) => { const f = filter("bandpass", mid(SCORE[0][0][k] + 12), 60, gain(2.6, score)); loop(pink, f, .8 + k * .05); return { f, k }; });
  // ---- The place ----
  const weather = (buf, type, f, q, sway = 0, r = 1) => { const g = gain(0, bed), s = gain(1, g), c = filter(type, f, q, s); loop(buf, c, r); if (sway) waver(s.gain, sway, slowly, .7); return g; };
  const beds = { sea: weather(pink, "lowpass", 480, .3, .55), foam: weather(pink, "bandpass", 2100, .5, .8), bubbles: weather(water, "lowpass", 1700, .4, .5, .7), rumble: weather(brown, "lowpass", 70, .9, .4), yard: weather(brown, "bandpass", 150, 1, .3), bay: weather(brown, "bandpass", 120, .8, .2), snow: weather(pink, "bandpass", 3600, .7, .4), wheel: weather(brown, "bandpass", 105, .7, .5), vents: weather(pink, "bandpass", 620, .6, .35), arc: weather(sparks, "highpass", 1900, .5), wind: weather(pink, "bandpass", 340, 1.6, .7) };
  // Down the wormhole: wind through a comb that keeps moving.
  const tube = gain(0, bed), tubeF = filter("bandpass", 420, .6), comb = ctx.createDelay(.05), again = gain(.62, comb); comb.delayTime.value = .009; loop(pink, tubeF); tubeF.connect(tube); tubeF.connect(comb).connect(again); comb.connect(tube); waver(comb.delayTime, .0055, slowly, .8); const tubeLow = filter("lowpass", 95, 1.2, gain(1.4, tube)); loop(brown, tubeLow);

  /*
    A blade, for as long as it's lit: a low note against another not quite the
    same, and a microphone going past it. The faster it moves the higher, brighter
    and louder it gets, so every swing makes its own sound.
  */
  const hums = [[46.25, -.18], [38.9, .2]].map(([f, pan]) => {
    const g = gain(0), cut = filter("lowpass", 420, 1.1, g), body = filter("lowpass", 1500, .5, cut), mix = gain(.5, body), tones = [[1, "sawtooth", .5], [2.012, "sawtooth", .42], [2.985, "triangle", .5], [4.03, "sawtooth", .12]].map(([r, type, v]) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * r; o.connect(gain(v, mix)); o.start(); waver(o.detune, 14, slowly, .9 + r * .1); return { o, r }; });
    waver(mix.gain, .16, nervous, 1.4); const buzz = gain(.1, cut), bz = filter("bandpass", 1300, .7, buzz); loop(tear, bz); lane(g, { pan, wet: .22, near: .25 }, ctx.currentTime, 0); return { g, cut, tones, f };
  });
  const set = (param, v, tau) => param.setTargetAtTime(v, ctx.currentTime, tau);
  /*
    The radio. A real voice squeezed down to what a headset lets through, with
    the channel opening and closing round it. Returns a way to cut it off.
  */
  const say = (voice) => {
    const t = ctx.currentTime + .02, dur = voice.duration, end = t + .16 + dur, s = ctx.createBufferSource(), low = filter("highpass", 380, .8), low2 = filter("highpass", 420, .7), body = filter("peaking", 1700, .9), high = filter("lowpass", 2900, .9), high2 = filter("lowpass", 3300, .7), g = gain(0, out), dirt = shape(2.6), press = ctx.createDynamicsCompressor();
    body.gain.value = 7; press.threshold.value = -28; press.ratio.value = 6; press.attack.value = .003; press.release.value = .09;
    s.buffer = voice; s.connect(low).connect(low2).connect(body).connect(press).connect(dirt).connect(high).connect(high2).connect(gain(.5, g)); g.connect(gain(.05, bay));
    const air_ = ctx.createBufferSource(), airF = filter("bandpass", 1700, .6), airG = gain(0, g); air_.buffer = pink; air_.loop = true; air_.connect(airF).connect(airG); const crackle = ctx.createBufferSource(), crG = gain(.12, g), crF = filter("bandpass", 2200, .8, crG); crackle.buffer = sparks; crackle.loop = true; crackle.connect(crF);
    // Key down, a breath of static, the words, key up.
    airG.gain.setValueAtTime(.6, t); airG.gain.setTargetAtTime(.07, t + .05, .03); airG.gain.setValueAtTime(.07, end); airG.gain.linearRampToValueAtTime(.55, end + .03); airG.gain.setTargetAtTime(0, end + .1, .025);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .008); g.gain.setValueAtTime(1, end + .16); g.gain.linearRampToValueAtTime(0, end + .22);
    under.gain.cancelScheduledValues(t); under.gain.setTargetAtTime(.45, t, .08); under.gain.setTargetAtTime(1, end + .3, .5);
    s.start(t + .16); air_.start(t, R() * 3); crackle.start(t, R() * 2); [air_, crackle].forEach((n) => n.stop(end + .4));
    return () => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, .03); [s, air_, crackle].forEach((q) => { try { q.stop(n + .2); } catch {} }); };
  };

  // Recorded music, from any point in it. It steps back under the voices with everything else.
  const tune = (music, from, loop, ease = .25) => { const s = ctx.createBufferSource(), g = gain(0, under), t = ctx.currentTime; s.buffer = music; if (loop && from < loop[1]) { s.loop = true; [s.loopStart, s.loopEnd] = loop; } s.connect(g); g.gain.linearRampToValueAtTime(.62, t + (from < 1 ? .02 : ease)); s.start(t, Math.max(0, from)); return (slow) => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, slow ? .5 : .06); try { s.stop(n + (slow ? 3 : .4)); } catch {} }; };

  let now = -1, phrase = -1;
  return {
    say, tune, ready,
    out, names: Object.keys(CUES), lift: LIFT,
    play(name, o = {}) { const c = CUES[name]; if (!c) return false; const undo = o.back && !["turn", "suck", "suckBack", "enter", "exit"].includes(name); slow = undo ? .84 : 1; soft = (LIFT[name] || 1) * (undo ? .4 : 1); c(o); slow = soft = 1; return true; },
    // i is the stop, t how far through it, off whether the engine's been cut.
    set({ i, t, throttle, off, riding, s = 0, power = 1 - off, pan = 0, near = 1, wheel = true, sea = false, motor = null, film = false, blades: lit = null }) {
      hums.forEach((h, k) => { const [on, v] = lit?.[k] || [0, 0]; set(h.g.gain, on * (.24 + v * .34), on ? .035 : .12); if (!on) return; set(h.cut.frequency, 380 + v * 1900, .035); h.tones.forEach(({ o, r }) => set(o.frequency, h.f * r * (1 + v * .34), .04)); });
      const bar = Math.floor(ctx.currentTime / 11) % 2; if (i !== now || bar !== phrase) { now = place = i; phrase = bar; const c = SCORE[i][bar]; voices.forEach((v, k) => v.forEach((o) => set(o.frequency, mid(c[k]), .5 + k * .16))); airs.forEach(({ f, k }) => set(f.frequency, mid(c[k] + 12), .8)); }
      const on = 1 - off, here = riding ? 0 : 1, inside = (a, b) => (t > a && t < b ? 1 : 0), docked = i === 0 && t > .19 && t < .72;
      // The engine. power is whether it's running. Started from cold it's only blades and air at first; the fire catches 2.5 seconds in, along with the thump in the cue.
      const clock = ctx.currentTime, up = power > .5; if (ran === false && up) caught = clock + 2.5; ran = up;
      const q = Math.sqrt(throttle), fire = up ? Math.max(smoothly((clock - caught) / 1.1), smoothly((throttle - .22) / .14)) : 0, turns = up ? (.58 + q * .42) * lerp(.82, 1, fire) : .08, wind = up ? .95 : 1.7;
      set(engine.gain, power * (.115 + q * .195) * near * (riding ? .8 : 1), up ? .5 : 1.2); set(indoors.gain, docked ? .5 : 0, .5); if (seat.pan) set(seat.pan, clamp(pan, -.7, .7), .25);
      shafts.forEach(({ o, r }) => set(o.frequency, 64 * r * turns, wind)); set(bladeG.gain, .13 - q * .07, .5); set(bladeF.frequency, 1200 + near * 1500, .4);
      set(deepF.frequency, 74 + throttle * 170, .4); set(deepG.gain, fire * (.03 + q * .05), .4); set(jetG.gain, fire * (.3 + q * 1.5), .4);
      jets.forEach(({ far }, k) => set(far.frequency, (950 + q * 2200 + throttle * 5200) * (1 + k * .1) * lerp(.7, 1, clamp(near)), .5)); set(tearG.gain, fire * clamp((throttle - .3) / .6) * .36, .35);
      set(score.gain, film ? .02 : riding ? .1 : .3, film ? .4 : 1); set(top.frequency, riding ? 500 : 900 + throttle * 900, .8);
      const wet = sea && i === 4; set(beds.sea.gain, here * (wet ? .42 : 0), .9); set(beds.foam.gain, here * (wet ? .08 : 0), .9); set(beds.bubbles.gain, here * (wet ? .1 : 0), .9); set(beds.rumble.gain, here * (i === 5 ? .9 : i === 0 && !docked ? .4 : 0), 1);
      set(beds.yard.gain, here * (i === 1 && t < .92 ? .5 : 0), .9); set(beds.bay.gain, here * (docked ? .75 : 0), .6); const walls = wheel && i === 2 ? inside(.262, .857) : 0; set(beds.wheel.gain, here * (wheel && i === 2 ? .34 + walls * .4 : 0), .5); set(beds.vents.gain, here * walls * (.08 + .2 * clamp((t - .3) / .2)), .5); set(beds.snow.gain, here * (i === 2 ? .07 * (1 - clamp((t - .12) / .76)) : 0), .6); set(beds.arc.gain, here * (i === 1 ? .4 * inside(.555, .69) : 0), .1); set(beds.wind.gain, here * (i === 3 ? .24 * (.35 + off * .65) : i === 5 ? .1 : 0), 1);
      const v = ride(motor && !riding ? motor : null); if (motor && !riding) set(beds.wind.gain, here * (.03 + v * v * .3), .4);
      set(tube.gain, riding && s < .985 ? .9 * smoothly(s / .12) * (.45 + s * .75) : 0, s > .9 ? .05 : .22); set(tubeF.frequency, 260 + s * s * 2300, .3); set(tubeLow.frequency, 70 + s * 130, .3);
    }
  };
}

const GAPS = { bolt: .07, rifle: .07, cannon: .1, deflect: .1, drop: .1, blow: .15, dart: .3, swing: .08, clash: .2, ting: .07, dash: .09, cleave: .04, hush: .3, step: .17, wake: .2, rcs: .25, rung: .16, launch: .15, fall: .05, bloop: .06, boing: .06, blip: .06, thup: .06, coin: .06, ask: .2 };

// level is where the volume slider is, 0 to 1. Ears hear loudness in ratios, so halfway has to be well under half.
export function createSound(isEnabled, level = () => 1) {
  let ctx = null, kit = null, quiet = null, music = null;
  const last = {}, voices = new Map(), wanted = new Set(); let late = null;
  // Asked for before there's any sound to play it with (the first scene always is), it waits its turn. One that fails can be asked for again.
  const fetchVoice = (url) => {
    if (!ctx) { wanted.add(url); return; } if (voices.has(url)) return; voices.set(url, null);
    fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { voices.set(url, b); if (late?.url === url && performance.now() - late.at < 1400 && audible()) { quiet?.(); quiet = kit.say(b); } if (late?.url === url) late = null; }).catch(() => voices.delete(url));
  };
  const audible = () => ctx && kit && ctx.state === "running" && isEnabled() && !document.hidden;
  return {
    // Browsers only allow this after a click, a tap or a key.
    start() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume().catch(() => {}); return; }
      const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return;
      try { ctx = new Audio(); kit = buildSound(ctx); if (ctx.state === "suspended") ctx.resume().catch(() => {}); } catch { ctx = kit = null; }
      if (ctx) { wanted.forEach(fetchVoice); wanted.clear(); }
    },
    // Nothing can stutter: the same sound has to leave a gap before it comes round again.
    play(name, options) {
      if (!name || !audible()) return; const who = options?.heavy ? name + options.heavy : name, t = ctx.currentTime, gap = who === name ? GAPS[name] ?? .3 : .1; if (t - (last[who] ?? -9) < gap) return;
      last[who] = t; kit.play(name, options);
    },
    // Lines are fetched ahead of when they're needed.
    prime(urls) { urls.forEach(fetchVoice); },
    say(url) { quiet?.(); quiet = null; const v = voices.get(url); if (v) { if (audible()) quiet = kit.say(v); } else { late = { url, at: performance.now() }; fetchVoice(url); } },
    unsay() { quiet?.(); quiet = late = null; },
    // Where the picture is, in seconds, or null when there isn't one. If the two drift apart the music jumps to meet it.
    // loop is a stretch of it that goes round; while it does (free), there's no picture to keep up with.
    score(url, sec, loop = null, free = false) {
      if (sec === null || !audible()) { if (music) { music.stop(true); music = null; } return; }
      const v = voices.get(url); let at = music ? ctx.currentTime - music.t0 : 0; if (music?.loop && at > loop[1]) at = loop[0] + (at - loop[0]) % (loop[1] - loop[0]); if (!v || (music && ((free && music.loop) || Math.abs(at - sec) < .3)) || sec > v.duration - .5) return;
      // Out of the part that goes round and on to the next, from wherever it had got to: one melts into the other.
      const melt = !!music?.loop && !!loop && sec >= loop[1];
      music?.stop(melt); music = { t0: ctx.currentTime - sec, loop: loop && sec < loop[1], stop: kit.tune(v, sec, loop, melt ? 1.4 : .25) };
    },
    set(state) { if (!ctx || !kit || ctx.state !== "running") return; kit.out.gain.setTargetAtTime(audible() ? .78 * level() ** 2 : 0, ctx.currentTime, .1); kit.set(state); },
    hush() { if (kit) kit.out.gain.setTargetAtTime(0, ctx.currentTime, .05); },
    stop() { ctx?.close().catch(() => {}); ctx = kit = null; }
  };
}
