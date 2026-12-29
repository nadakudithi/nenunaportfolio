/*
  Bakes the ink dragon (and the courier riding it) for /sumi into public/media/sumi/dragon.bin,
  and the storm demon into demon.bin.
  Everything is modelled as blended solid shapes, then skinned with surface nets.
  Run: node scripts/sumi-dragon.mjs
  File: u32 header length, JSON header, then per part: u16 positions (x y z), i8 normals + u8 kind, u16/u32 indices.
*/
import { writeFileSync } from "node:fs";
const { hypot, min, max, abs, sin, cos, PI, floor, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
// The shapes. Points are x, y, z; most of the animal is mirrored left to right, so x is |x|.
const ball = (x, y, z, c, r) => hypot(x - c[0], y - c[1], z - c[2]) - r;
const egg = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d), k2 = hypot(a / r[0], b / r[1], d / r[2]); return k2 < 1e-6 ? -min(...r) : k * (k - 1) / k2; };
const limb = (x, y, z, a, b, ra, rb) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * vx + py * vy + pz * vz) / (vx * vx + vy * vy + vz * vz)); return hypot(px - vx * t, py - vy * t, pz - vz * t) - (ra + (rb - ra) * t); };
const chain = (x, y, z, pts, k = .02) => { let d = 9; for (let i = 1; i < pts.length; i++) d = smin(d, limb(x, y, z, pts[i - 1], pts[i], pts[i - 1][3], pts[i][3]), k); return d; };
const box = (x, y, z, c, h, r) => { const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; };

// Kinds: 0 hide, 1 horn / tooth / claw, 2 mouth, 3 soft belly
const SKIN = 0, BONE = 1, MOUTH = 2;

const skull = (X, y, z) => {
  const x = abs(X);
  let d = egg(x, y, z, [0, .3, -.62], [.98, .78, 1.15]);
  // Snout: broad at the cheeks, pinched behind the nose, swelling again at the tip.
  const w = z > -.4 && z < 2.5 ? 1 : 1;
  d = smin(d, limb(x * .86, y * 1.04, z, [0, .22, -.2], [0, .2, 1.95], .74, .47), .35) * w;
  d = smin(d, egg(x, y, z, [.3, .42, 2.08], [.33, .3, .36]), .22);
  d = smin(d, limb(x, y, z, [0, .74, .5], [0, .62, 1.7], .13, .1) - .035 * sin(z * 15), .2);
  // Cheeks, the thick curling lip, and the brows.
  d = smin(d, egg(x, y, z, [.78, .0, -.42], [.36, .5, .6]), .25);
  d = smin(d, chain(x, y, z, [[.86, -.12, -.3, .16], [.72, .02, .5, .13], [.62, -.06, 1.15, .12], [.52, .04, 1.75, .12], [.2, .04, 2.36, .12], [0, .08, 2.42, .11]], .1), .12);
  d = smin(d, chain(x, y, z, [[.2, .82, .98, .1], [.46, .98, .6, .2], [.78, 1.08, .06, .2], [1.02, 1.32, -.5, .1], [1.1, 1.58, -.95, .03]], .1), .14);
  d = smin(d, chain(x, y, z, [[.3, 1.0, .35, .1], [.52, 1.24, -.2, .1], [.62, 1.5, -.75, .03]], .06), .1);
  // Skull bumps behind the brow.
  d = smin(d, ball(x, y, z, [0, 1.0, -.2], .22), .25); d = smin(d, ball(x, y, z, [0, 1.08, -.75], .2), .25);
  // Eyes sit deep; the mouth is cut flat.
  d = smax(d, -egg(x, y, z, [.74, .62, .42], [.26, .21, .3]), .1);
  d = smax(d, -(y + .17 + .05 * sin(z * 5.2) + .05 * clamp((z - 1.9) * 2)), .07);
  d = smax(d, -ball(x, y, z, [.36, .46, 2.42], .13), .05);
  // Fins off the back of the cheek, swept back.
  for (const [a, b, r] of [[[.92, .28, -.6], [1.62, .62, -1.75], .2], [[.94, -.02, -.65], [1.72, .02, -1.65], .19], [[.86, -.3, -.6], [1.5, -.5, -1.45], .17]]) d = smin(d, limb(x, y, z, a, b, r, .02), .12);
  // Ears.
  d = smin(d, limb(x, (y - .8) * 1 + .8, z, [.86, .78, -.85], [1.5, 1.12, -1.5], .2, .02), .1);
  // Neck, to run into the body.
  d = smin(d, limb(x, y, z, [0, .02, -1.0], [0, -.02, -2.0], .92, .98), .3);
  let k = SKIN;
  if (y < -.1 && x < .6 && z > -.3 && z < 2.2 && d > -.2) k = MOUTH;
  // Antlers.
  const horn = min(chain(x, y, z, [[.4, .95, -.7, .2], [.62, 1.5, -1.35, .17], [.86, 1.86, -2.2, .13], [.84, 2.4, -2.95, .1], [1.0, 3.0, -3.3, .02]], .06), chain(x, y, z, [[.66, 1.55, -1.45, .13], [1.12, 2.1, -1.55, .09], [1.24, 2.62, -1.4, .02]], .05), chain(x, y, z, [[.86, 1.95, -2.35, .1], [1.3, 2.2, -2.95, .07], [1.42, 2.55, -3.4, .02]], .05)) + .012 * sin((y + z) * 34);
  if (horn < d) k = BONE; d = smin(d, horn, .08);
  // Teeth: two big fangs in front, one at the corner, small ones between.
  let t = min(limb(x, y, z, [.36, -.05, 2.12], [.42, -.62, 2.2], .1, .012), limb(x, y, z, [.55, -.1, 1.02], [.6, -.44, 1.06], .075, .012));
  for (let i = 0; i < 6; i++) { const f = i / 5, zz = .35 + f * 1.5; t = min(t, limb(x, y, z, [.6 - f * .14, -.1, zz], [.61 - f * .14, -.29, zz + .02], .055, .01)); }
  t = min(t, limb(x, y, z, [.12, -.02, 2.38], [.12, -.24, 2.42], .06, .012));
  if (t < d) k = BONE; d = min(d, t);
  return [d, k];
};
const jaw = (X, y, z) => {   // hung from its own hinge at (0, -.2, -.45)
  const x = abs(X); let d = limb(x * .84, y, z, [0, -.26, -.1], [0, -.3, 2.2], .52, .3);
  d = smin(d, chain(x, y, z, [[.7, -.02, .0, .16], [.52, -.1, 1.2, .1], [.36, -.06, 2.1, .1], [0, -.06, 2.42, .1]], .1), .12);
  d = smin(d, limb(x, y, z, [0, -.5, 2.1], [0, -.82, 2.35], .16, .04), .15);
  d = smax(d, y + .07 - .1 * clamp(x * 1.6), .08);
  for (const [a, b, r] of [[[.6, -.3, .1], [1.15, -.62, -.75], .14], [[.5, -.45, .5], [.95, -.9, -.2], .12]]) d = smin(d, limb(x, y, z, a, b, r, .02), .1);
  let k = y > -.2 && x < .45 ? MOUTH : SKIN;
  let t = limb(x, y, z, [.32, -.1, 2.2], [.36, .38, 2.24], .085, .012);
  for (let i = 0; i < 6; i++) { const f = i / 5, zz = .6 + f * 1.4; t = min(t, limb(x, y, z, [.5 - f * .16, -.08, zz], [.51 - f * .16, .14, zz], .05, .01)); }
  if (t < d) k = BONE; return [min(d, t), k];
};
const tongue = (x, y, z) => { const d = chain(x * .5, y, z, [[0, 0, 0, .12], [0, .06, .9, .13], [0, -.02, 1.8, .1], [0, .2, 2.5, .05], [0, .42, 2.8, .015]], .1); return [d, MOUTH]; };
// A leg, reaching back along the body from the shoulder: thick thigh, elbow, wrist, four claws.
const leg = (x, y, z) => {
  let d = chain(x, y, z, [[0, 0, 0, .62], [.55, -.75, -.55, .46], [.95, -1.3, -1.15, .3], [1.05, -1.25, -.45, .24], [1.15, -1.35, .3, .2]], .3), k = SKIN;
  d = smin(d, limb(x, y, z, [.95, -1.25, -1.1], [.9, -1.0, -1.95], .18, .02), .1);
  d = smin(d, egg(x, y, z, [1.17, -1.42, .5], [.32, .2, .34]), .15);
  for (const [a, b] of [[-.55, .1], [-.18, .25], [.2, .25], [.55, .1]]) {
    const K = [1.17 + sin(a) * .42, -1.36, .55 + cos(a) * .36, .13], E = [1.17 + sin(a) * .78, -1.52, .55 + cos(a) * .74, .1]; d = smin(d, chain(x, y, z, [[1.17, -1.42, .5, .14], K, E], .06), .07);
    const c = chain(x, y, z, [[...E.slice(0, 3), .085], [E[0] + sin(a) * .2, E[1] - .1 - b * .1, E[2] + cos(a) * .2, .06], [E[0] + sin(a) * .26, E[1] - .42, E[2] + cos(a) * .3, .008]], .03); if (c < d) k = BONE; d = min(d, c);
  }
  const th = chain(x, y, z, [[1.05, -1.4, .35, .13], [.72, -1.55, .3, .1], [.62, -1.86, .38, .01]], .05); if (th < d) k = BONE; d = min(d, th);
  return [d, k];
};
// Him. Seated is astride something; the origin is where he sits. Kinds: 0 cloth, 1 hat, 2 skin and hands
const torso = (d0, x, y, z) => { let d = min(d0, 9); d = smin(d, limb(x, y, z * 1.12, [0, .12, 0], [0, .78, .1], .27, .25), .1); d = smin(d, limb(abs(x), y, z, [0, .8, .1], [.24, .8, .08], .16, .13), .08); d = smin(d, limb(x, y, z, [0, .85, .1], [0, 1.02, .15], .09, .09), .05); return d; };
const hat = (x, y, z) => { const c = cos(-.16), s = sin(-.16), Y = (y - 1.28) * c - (z - .16) * s, Z = (y - 1.28) * s + (z - .16) * c, r = hypot(x, Z), q = Y - (.36 - r * .56); return max(max(q * .86, -(q + .05) * .86), r - .66); };
const him = (legs, arms) => (x, y, z) => {
  let d = 9, k = 0; for (const c of legs) d = smin(d, chain(x, y, z, c, .06), .1); d = torso(d, x, y, z);
  for (const c of arms) d = smin(d, chain(x, y, z, c, .04), .05);
  const head = egg(x, y, z, [0, 1.17, .17], [.155, .19, .17]); if (head < d) k = 2; d = smin(d, head, .03);
  const h = hat(x, y, z); if (h < d) k = 1; return [min(d, h), k];
};
const astride = [[[.12, .1, .05, .19], [.5, .02, .42, .15], [.56, -.5, .22, .11], [.6, -.62, .42, .07]], [[-.12, .1, .05, .19], [-.5, .02, .42, .15], [-.56, -.5, .22, .11], [-.6, -.62, .42, .07]]];
const standing = [[[.1, .1, 0, .2], [.24, -.42, .12, .15], [.26, -.95, -.02, .1], [.28, -1.0, .2, .06]], [[-.1, .1, 0, .2], [-.22, -.42, .02, .15], [-.27, -.95, -.18, .1], [-.28, -1.0, .04, .06]]];
const A = (s, ...p) => p.map(([x, y, z, r]) => [x * s, y, z, r]);
const hold = (s) => A(s, [.27, .8, .1, .12], [.42, .48, .3, .1], [.24, .42, .66, .07], [.2, .4, .74, .065]);
const up = (s) => A(s, [.27, .8, .08, .12], [.52, 1.12, .05, .095], [.5, 1.6, .1, .065], [.5, 1.72, .12, .07]);
const back = (s) => A(s, [.27, .8, .1, .12], [.46, .6, -.2, .1], [.62, .92, -.42, .07], [.66, 1.0, -.46, .07]);
const bars = (s) => A(s, [.27, .78, .12, .12], [.46, .52, .36, .1], [.44, .5, .78, .07], [.43, .5, .84, .07]);

const PARTS = {
  skull: [skull, [-1.95, -.8, -2.1], [1.95, 3.15, 2.75], .055, [[-1.6, -.8, -3.6], [1.6, 3.15, -2.1]]],
  jaw: [jaw, [-1.3, -1.1, -.95], [1.3, .55, 2.75], .055], tongue: [tongue, [-.4, -.3, -.3], [.4, .6, 2.95], .06],
  leg: [leg, [-.8, -2.2, -2.2], [2.3, .8, 1.9], .07],
  ride: [him(astride, [hold(1), hold(-1)]), [-1, -.8, -.8], [1, 1.8, 1.05], .036], wave: [him(astride, [hold(1), up(-1)]), [-1, -.8, -.8], [1, 1.9, 1.05], .036],
  throw: [him(astride, [hold(1), back(-1)]), [-1, -.8, -.8], [1, 1.8, 1.05], .036], bike: [him(astride, [bars(1), bars(-1)]), [-1, -.8, -.8], [1, 1.8, 1.05], .036],
  stand: [him(standing, [A(1, [.27, .8, .1, .12], [.44, .42, .02, .1], [.4, .08, .14, .07], [.4, .02, .16, .07]), A(-1, [.27, .8, .1, .12], [.44, .42, .02, .1], [.4, .08, .14, .07], [.4, .02, .16, .07])]), [-1, -1.2, -.8], [1, 1.8, 1.0], .036],
  cheer: [him(standing, [up(1), up(-1)]), [-1, -1.2, -.8], [1, 1.95, 1.0], .036]
};
PARTS.skull[1][2] = -3.65;

// The deadline: a face made of storm. Kinds: 0 hide, 1 horn and tooth, 2 mouth, 3 hair
const mane = (X, y, z, lo, hi, n, seed) => { const x = abs(X); let d = 9; for (let i = 0; i < n; i++) { const a = lo + (hi - lo) * i / (n - 1), r = 1.55 + .42 * sin(i * 2.7 + seed), c = cos(a), s = sin(a), z0 = -.2 - .16 * (i % 3); d = smin(d, chain(x, y, z, [[c * .8, .32 + s * .85, z0, .27], [c * 1.22, .34 + s * 1.2 + .06, z0 - .12, .19], [c * r + .05 * sin(i), .36 + s * r + .22, z0 - .22, .09], [c * r * 1.08 - .16 * s, .36 + s * r * 1.02 + .46, z0 - .12, .012]], .1), .09); } return d; };
const demon = (X, y, z) => {
  const x = abs(X); let d = egg(x, y, z, [0, .38, -.1], [.96, .95, .86]);
  d = smin(d, chain(x, y, z, [[.05, .46, .82, .15], [.36, .62, .8, .19], [.72, .9, .55, .16], [.98, 1.14, .15, .05]], .1), .16);
  d = smin(d, egg(x, y, z, [.66, .03, .5], [.36, .27, .38]), .2);
  d = smin(d, limb(x, y, z, [0, .45, .8], [0, .15, .98], .13, .17), .14); d = smin(d, egg(x, y, z, [.17, .08, .95], [.17, .13, .18]), .1); d = smax(d, -egg(x, y, z, [.13, .02, 1.08], [.075, .06, .12]), .04);
  d = smin(d, chain(x, y, z, [[.28, .12, .93, .07], [.52, -.04, .82, .08], [.74, -.3, .55, .07]], .08), .07);
  d = smin(d, chain(x, y, z, [[0, -.17, .98, .11], [.36, -.17, .88, .12], [.72, -.36, .5, .11]], .08), .09);
  // Frown lines, in rings from between the brows.
  if (y > .55 && z > 0) d += .022 * sin(hypot(x * .8, y - .3) * 42) * clamp((y - .6) * 4) * clamp((1.25 - y) * 4);
  d = smax(d, -egg(x, y, z, [.43, .37, .86], [.29, .15, .26]), .08);
  d = smax(d, -(y + .3 - .1 * x * x), .07); d = smax(d, -egg(x, y, z, [0, -.42, .3], [.6, .42, .95]), .06); d = smax(d, -limb(x, y, z, [0, -.3, .0], [0, 2, -.2], .36, .4), .08);
  let k = y < .1 && x < .56 && z < .86 && z > -.7 ? MOUTH : SKIN;
  const hair = mane(X, y, z, -.5, 1.42, 9, 0); if (hair < d) k = 3; d = smin(d, hair, .1);
  const ear = limb(x, y, z, [.9, .32, .0], [1.34, .74, -.05], .19, .02); if (ear < d) k = SKIN; d = smin(d, ear, .1);
  const horn = chain(x, y, z, [[.42, 1.08, .42, .2], [.66, 1.5, .56, .17], [.8, 1.98, .46, .11], [.7, 2.5, .2, .012]], .08) + .016 * sin(y * 30); if (horn < d) k = BONE; d = smin(d, horn, .07);
  let t = limb(x, y, z, [.44, -.16, .84], [.5, -.62, .92], .1, .012); for (let i = 0; i < 5; i++) { const a = i * .1 + .05; t = min(t, limb(x, y, z, [a, -.2, .96 - a * .16], [a, -.36, .97 - a * .16], .052, .03)); } for (let i = 0; i < 2; i++) t = min(t, limb(x, y, z, [.56 + i * .08, -.26 - i * .05, .74 - i * .14], [.56 + i * .08, -.42 - i * .05, .74 - i * .14], .055, .02));
  if (t < d) k = BONE; return [min(d, t), k];
};
const demonJaw = (X, y, z) => {   // hung from (0, -.1, -.15)
  const x = abs(X); let d = chain(x, y, z, [[.86, -.02, -.1, .2], [.76, -.5, .2, .22], [.52, -.72, .66, .2], [0, -.76, .9, .2]], .12);
  d = smin(d, egg(x, y, z, [0, -.86, .86], [.32, .22, .24]), .16); d = smin(d, limb(x * .7, y, z, [0, -.86, .1], [0, -.84, .7], .28, .2), .14); d = smax(d, y + .54 - .5 * x * x, .06); d = smin(d, chain(x, y, z, [[.86, -.02, -.1, .2], [.76, -.5, .2, .19]], .1), .1);
  let k = x < .46 && y > -.72 && z < .82 ? MOUTH : SKIN;
  let h = 9; for (let i = 0; i < 6; i++) { const a = i * .15, l = 1.5 - a * .55 + .12 * sin(i * 2.3); h = smin(h, chain(x, y, z, [[a, -.86, .84 - a * .55, .13], [a * 1.15, -1.14, .9 - a * .6, .1], [a * 1.3 + .05, -l, .72 - a * .6, .012]], .05), .05); } if (h < d) k = 3; d = smin(d, h, .07);
  let t = chain(x, y, z, [[.4, -.52, .84, .12], [.5, -.24, .94, .09], [.5, .08, .88, .012]], .04); for (let i = 0; i < 4; i++) { const a = i * .085 + .045; t = min(t, limb(x, y, z, [a, -.6, .93 - a * .12], [a, -.43, .94 - a * .12], .048, .026)); }
  if (t < d) k = BONE; return [min(d, t), k];
};
const DEMON = { demon: [demon, [-2.3, -.8, -1.3], [2.3, 2.7, 1.35], .042], demonJaw: [demonJaw, [-1.25, -1.75, -.6], [1.25, .3, 1.3], .042] };

const net = (f, lo, hi, step) => {
  const n = lo.map((a, i) => floor((hi[i] - a) / step) + 2), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)[0];
  const at = new Int32Array(D.length).fill(-1), P = [], N = [], K = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const v = (a, b, d) => D[id(i + a, j + b, k + d)];
    const edge = (a, b) => { const p = v(...a), q = v(...b); if ((p < 0) === (q < 0)) return; const t = p / (p - q); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++; };
    for (const a of [0, 1]) for (const b of [0, 1]) { edge([0, a, b], [1, a, b]); edge([a, 0, b], [a, 1, b]); edge([a, b, 0], [a, b, 1]); }
    if (!c) continue; at[id(i, j, k)] = P.length / 3; const x = lo[0] + (i + sx / c) * step, y = lo[1] + (j + sy / c) * step, z = lo[2] + (k + sz / c) * step, e = step * .35;
    const gx = f(x + e, y, z)[0] - f(x - e, y, z)[0], gy = f(x, y + e, z)[0] - f(x, y - e, z)[0], gz = f(x, y, z + e)[0] - f(x, y, z - e)[0], l = hypot(gx, gy, gz) || 1; P.push(x, y, z); N.push(gx / l, gy / l, gz / l); K.push(f(x, y, z)[1]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[id(i, j, k)] < 0; const quad = (p, q, r, s, flip) => { if (min(p, q, r, s) < 0) return; if (flip) I.push(p, q, r, p, r, s); else I.push(p, r, q, p, s, r); };
    if (a !== D[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], a);
    if (a !== D[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], a);
    if (a !== D[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], a);
  }
  return { P, N, K, I };
};

const bake = (PARTS, file) => {
const head = [], chunks = []; let off = 0;
const push = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = Buffer.alloc((4 - b.length % 4) % 4); chunks.push(b, pad); const o = off; off += b.length + pad.length; return o; };
for (const [name, [f, lo, hi, step]] of Object.entries(PARTS)) {
  const t = Date.now(), { P, N, K, I } = net(f, lo, hi, step), n = P.length / 3, size = hi.map((h, i) => h - lo[i] + step * 2);
  const p = new Uint16Array(n * 3), m = new Int8Array(n * 4), wide = n > 65535, ix = wide ? new Uint32Array(I) : new Uint16Array(I);
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { p[i * 3 + a] = clamp((P[i * 3 + a] - lo[a]) / size[a]) * 65535; m[i * 4 + a] = N[i * 3 + a] * 127; } m[i * 4 + 3] = K[i]; }
  head.push({ name, n, count: I.length, wide, lo, size, p: push(p), m: push(m), i: push(ix) });
  console.log(name, n, "points", I.length / 3, "faces", Date.now() - t, "ms");
}
let json = JSON.stringify(head); json += " ".repeat((4 - (json.length + 4) % 4) % 4); const len = Buffer.alloc(4); len.writeUInt32LE(json.length);
const out = Buffer.concat([len, Buffer.from(json), ...chunks]); writeFileSync("public/media/sumi/" + file, out); console.log(file, (out.length / 1024 | 0) + " KB");
};
const only = process.argv[2]; if (only !== "demon") bake(PARTS, "dragon.bin"); if (only !== "dragon") bake(DEMON, "demon.bin");
