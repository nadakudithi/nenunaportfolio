/*
  What's painted where. Everything stands on one of the three rows, or hangs in one of the two
  falls, at a depth: z below 0 is behind the road, above 0 is in front of him.

  at is how far along he is when it's painted in (it blooms just before he reaches it).
*/
import { MOON, ROW, clamp, hash } from "./road";

export const memories = [46, 64, 82, 100];
// Where each parcel's hung, right to left.
export const banners = [124.2, 97.2, 72.2, 43, 17.6];
export const FRAMES = { photos: [27, 36.5, 44.5, 53, 62, 71, 79.5], real: 116 };

export function createWorld(route, size) {
  const list = [], add = (d) => { if (d.tex === "pines") d = { edge: .06, soft: .34, ...d, y: d.y - .7 }; list.push({ z: 0, seed: list.length * .37, ...d }); return list[list.length - 1]; }, { wide, W, H } = size, up = wide ? H * .8 : H * .6;
  const on = (row, x) => ({ ground: ROW[row], at: route.row(row, x) });
  const stand = (row, x, d) => add({ x, y: ROW[row] - .12, ...on(row, x), ...d });
  const sway = (amount, folds = 1, speed = 1.4) => [1, amount, folds, speed], hang = (amount, folds = 1.6, speed = 1.2) => [2, amount, folds, speed], swim = (amount) => [3, amount, 5.5, 5];

  /* Far away, along every row */
  [0, 1, 2].forEach((row) => { for (let i = 0; i < 8; i++) stand(row, 4 + i * 25 + hash(i) * 6, { tex: "hills", w: 40, h: 8.5 + hash(i + 4) * 3.4, z: -40, alpha: .62, edge: .02, soft: .42, flip: i % 2, at: undefined, y: ROW[row] - 1.4 }); for (let i = 0; i < 12; i++) add({ wash: 1, x: 6 + i * 16 + hash(i + row * 9) * 8, y: ROW[row] + 8.5 + hash(i * 3 + row) * 7, w: 17, h: 5.5, py: .5, z: -22, ground: ROW[row], tint: row === 2 ? [.94, .93, .905] : [.42, .41, .395], alpha: row === 2 ? .55 : row ? .4 : .46, at: route.row(row, 6 + i * 16), drift: .12 + hash(i) * .2 }); });
  // Grass along the edge of the ink.
  [[0, -14, 118], [1, 0, 168], [2, -4, 138]].forEach(([row, a, b], r) => { for (let x = a; x < b; x += 13.5) add({ tex: "grass", x: x + 6.75, y: ROW[row] - .1, w: 13.6, h: 1.05 + hash(x) * .3, z: .01, ground: ROW[row], bend: sway(.09, 1, 1.9), at: route.row(row, x) - 6, grass: 1, ink: row === 0 ? x : row === 1 ? 418 - x - 13 : 498 + x, flip: r === 1 }); });

  /* Row 1 */
  stand(0, 20.5, { tex: "torii", w: 8.6, h: 8.6, z: -1.4 }); stand(0, 27, { tex: "pines", w: 9.5, h: 10.4, z: -9 }); stand(0, 38, { tex: "bamboo", w: 4.2, h: 9.4, z: 3.4, bend: sway(.03) });
  memories.forEach((x, i) => {
    const w = wide ? 9.6 : Math.min(9, W * .98), h = wide ? 5.4 : Math.min(6.4, up * .56), cx = wide ? x - 3.4 : x, u = clamp(w / h / 1.8), from = [.35, .5, .75, .45][i] * (1 - u);
    add({ tex: ["job", "mentor", "shift", "now"][i], x: cx, y: ROW[0] - .55, w, h: h + .55, z: -1.1, ground: ROW[0], at: route.row(0, x - 1), crop: [from, 0, from + u, 1], edge: .2, soft: .16, slow: 1 });
  });
  stand(0, 57.5, { tex: "papers", w: 1.5, h: 1.45, z: .02 }); stand(0, 53.6, { tex: "papers", w: 1.7, h: 2.5, z: -1.3, flip: 1 }); stand(0, 73, { tex: "bamboo", w: 4.6, h: 10, z: 3.8, bend: sway(.03) }); stand(0, 75, { tex: "pines", w: 9, h: 9.8, z: -8, flip: 1 }); stand(0, 91.5, { tex: "lantern", w: .8, h: 1.6, y: ROW[0] + 6.3, py: 1, z: 1.2, bend: hang(.12) }); stand(0, 93, { tex: "town", w: 24, h: 4.9, z: -14, alpha: .72 });
  stand(0, 110, { tex: "bamboo", w: 5, h: 10.8, z: 3.6, bend: sway(.05, 1, 2.4) }); stand(0, 114, { tex: "pines", w: 11, h: 12, z: -7, bend: sway(.02, 1, 2) }); stand(0, 121, { tex: "sea", w: 40, h: 4, z: -10, alpha: .7 }); stand(0, 158, { tex: "sea", w: 40, h: 4, z: -10, alpha: .7 });
  add({ tex: "wave", name: "wave", x: 158, y: -1.6, w: 33.7, h: 19.7, px: .55, z: -.3, ground: ROW[0], at: route.row(0, 128) });

  /* The fall, in the ink */
  [[153.6, -10, 2.6, .4], [168.2, -21, 3.3, 2.6], [154, -30, 2.4, .9], [167.6, -40, 4, 2.2], [154.4, -52, 3, .2], [168, -60, 2.6, 2.9], [155, -70, 3.8, .7]].forEach(([x, y, w, a], i) => add({ tex: "koi", koi: i, x, y, w, h: w * .43, px: .5, py: .5, rot: a, z: i % 3 ? -2.5 : 1.6, bend: swim(.16), alpha: i % 3 ? .55 : .95, inkOnly: 1 }));

  /* Row 2 */
  const place = (tex, x, w, h, crop, extra) => add({ tex, x, y: ROW[1] - .5, w: wide ? w : w * .84, h: (wide ? h : h * .84) + .5, z: -1.1, ground: ROW[1], at: route.row(1, x + 3), crop, edge: .18, soft: .15, slow: 1, ...extra });
  add({ wash: 2, x: 92, y: ROW[1] + 5, w: 74, h: 38, py: .5, z: -16, ground: ROW[1], tint: [.17, .165, .16], alpha: .93, at: route.row(1, 122) }); add({ tex: "moon", x: 100, y: ROW[1] + 15, w: 7, h: 7, py: .5, z: -15, ground: ROW[1], at: route.row(1, 112) });
  place("well", 138.1, 11.6, 5.8, [.27, 0, 1, 1], { at: route.mark.up - 14 }); place("coins", 110.4, 10.8, 5.6, [0, 0, .705, 1]); place("alley", 84.8, 8.6, 5.9, [0, 0, .53, 1]); place("jam", 60, 13.2, 6, [.2, 0, 1, 1]); place("kitchen", 30.4, 11.6, 5.5, [.215, 0, 1, 1]);
  stand(1, 131.5, { tex: "pines", w: 8, h: 8.8, z: -9 }); stand(1, 117, { tex: "bamboo", w: 4.4, h: 9.6, z: 3.6, bend: sway(.03) }); stand(1, 104, { tex: "town", w: 26, h: 5.3, z: -13, alpha: .9 }); stand(1, 79, { tex: "town", w: 26, h: 5.3, z: -12, alpha: .9, flip: 1 }); [89.4, 86.2, 80, 78.6].forEach((x, i) => stand(1, x, { tex: "lantern", w: .85, h: 1.7, y: ROW[1] + 7.1 - i % 2 * .5, py: 1, z: i % 2 ? 1.4 : -.6, bend: hang(.14, 1.6, 1.1 + i * .1) }));
  stand(1, 65.6, { tex: "bamboo", w: 4.6, h: 10, z: 3.8, bend: sway(.03) }); [[60, 0], [55.8, 1], [51.6, 0]].forEach(([x, f], i) => stand(1, [61.3, 57, 52.8][i], { tex: "rickshaw", w: 2.75, h: 2.24, y: ROW[1] - .26, z: .015, flip: f, hop: i })); stand(1, 34, { tex: "pines", w: 8, h: 8.8, z: -9, flip: 1 }); stand(1, 27, { tex: "hills", w: 36, h: 9, z: -20, alpha: .85, edge: .03, soft: .42, y: ROW[1] - 1.2 });
  banners.forEach((x, i) => { const w = wide ? 13.6 : W * .98, h = wide ? 8.05 : up * .985; add({ tex: "frame", x, y: ROW[1] - .3, w, h: h + .3, z: -.7, ground: ROW[1], at: route.row(1, x + 5), frame: i }); const s = wide ? 5.5 : Math.min(W * .83, up - 3.3), side = i % 2 ? 1 : -1; add({ tex: "thumb" + i, thumb: i, x: wide ? x + side * 3.45 : x, y: ROW[1] + h * .915, w: s, h: s, py: 1, z: -.5, ground: ROW[1], at: route.row(1, x + 6), bend: hang(.018, 2.2, 1.1), edge: .012, soft: .012 }); });
  // The kitchen's steam, which is what the clouds at the edge are made of.
  for (let i = 0; i < 16; i++) { const u = i / 15; add({ wash: 1, x: 25 - u * 33 + (hash(i) - .5) * 3, y: ROW[1] + 5 + u * 3.4 + hash(i + 5) * 2.5 - (u > .75 ? (u - .75) * 26 : 0), w: 7 + u * 9, h: 4 + u * 4, py: .5, z: i % 3 ? -1.6 : 2.4, ground: ROW[1], tint: [.95, .94, .915], alpha: .75, at: route.row(1, 31 - u * 24), drift: -.5 }); }

  /* The second fall: cloud, cranes, a cliff with pines on it, and at last the sun */
  const deep = (y) => route.deep(1, y); for (let i = 0; i < 22; i++) { const u = i / 21, y = -84 - u * 66, z = [-14, -5, 2.6][i % 3]; add({ wash: 1, x: -5 + (hash(i * 7) - .5) * 26 - (z > 0 ? 3 : 0), y, w: 12 + hash(i) * 10, h: 5 + hash(i + 9) * 3, py: .5, z, tint: [.95, .94, .915], alpha: .85 - u * .3, at: deep(y + 6), drift: (hash(i) - .5) * .8 }); }
  add({ tex: "sun", name: "sun", x: -24, y: -124, w: 17, h: 17, py: .5, z: -24, at: deep(-96) }); [[1, -92, 6], [2, -108, 5], [3.4, -121, 7], [4, -137, 5.6]].forEach(([x, y, w], i) => add({ tex: "pines", x: x + 1.5, y: y - 3, w, h: w * 1.09, z: i % 2 ? .3 : -.3, at: deep(y + 7), flip: 1, bend: sway(.03) }));
  for (let i = 0; i < 9; i++) add({ tex: "crane", crane: i, x: -10, y: -92 - i * 6.4, w: 3.2, h: 3, py: .5, z: [-6, -1.5, 2, -9][i % 4], at: deep(-84 - i * 5.6) });

  /* Row 3 */
  add({ tex: "sun", x: 69, y: ROW[2] + 23, w: 16, h: 16, py: .5, z: -39, ground: ROW[2], at: route.row(2, 12) }); stand(2, 47, { tex: "fuji", w: 78, h: 33, z: -36, y: ROW[2] - .5, at: route.row(2, 8) }); stand(2, -3, { tex: "pines", w: 8, h: 8.8, z: -3 });
  for (let i = 0; i < 4; i++) stand(2, 34 + i * 24, { tex: "sea", w: 40, h: 2.6, z: -9, alpha: .75, at: route.row(2, 26 + i * 24) });
  const ph = wide ? 4.1 : Math.min(5.6, up * .48), hung = ROW[2] + (wide ? 7.4 : up * .88); FRAMES.photos.forEach((x, i) => { const a = [1100 / 619, .75, 1100 / 619, .75, 4 / 3, .75, 4 / 3][i], h = a < 1 ? ph * 1.1 : ph * .92; add({ tex: "rope", x, y: hung + .42, w: [9.5, 8.6, 8.4, 8.9, 9.1, 8.9, 8.7][i] + .3, h: 1, py: 1, z: -.62, ground: ROW[2], at: route.row(2, x - 2) }); add({ tex: "photo" + i, photo: i, x, y: hung - .5, w: h * a, h, py: 1, z: -.55, ground: ROW[2], at: route.row(2, x + .5), bend: hang(.035, 2, 2.2), edge: .014, soft: .012 }); });
  [31.7, 48.8, 66.5, 84].forEach((x) => stand(2, x, { tex: "post", w: .5, h: wide ? 8 : up * .94, z: -.6 })); [24, 58, 91, 97, 103.5].forEach((x, i) => stand(2, x, { tex: i < 2 ? "bamboo" : "trunks", w: i < 2 ? 4.8 : 5.6, h: 11.5, z: 4.2, bend: i < 2 ? sway(.03) : undefined })); [92, 104, 127].forEach((x, i) => stand(2, x, { tex: "pines", w: 9.5, h: 10.4, z: -5 - i * 2, flip: i % 2 }));
  const rw = wide ? 7.4 : W * .92; add({ tex: "frame", x: FRAMES.real, y: ROW[2] - .3, w: rw * 1.16, h: (wide ? 8.05 : up * .9) + .3, z: -.7, ground: ROW[2], at: route.row(2, FRAMES.real - 3) }); add({ tex: "real", photo: 9, x: FRAMES.real, y: ROW[2] + (wide ? 7.35 : up * .82), w: rw, h: rw * .75, py: 1, z: -.5, ground: ROW[2], at: route.row(2, FRAMES.real), bend: hang(.015, 2, 1), edge: .012, soft: .012 });
  add({ wash: 2, x: MOON[0] - 12, y: MOON[1] - 12, w: 92, h: 78, py: .5, z: -11, tint: [.085, .083, .082], alpha: .97, at: route.row(2, 118) }); add({ tex: "moon", name: "moon", x: MOON[0], y: MOON[1], w: MOON[2] * 2.6, h: MOON[2] * 2.6, py: .5, z: -6, at: route.row(2, 126) });
  [[133, 0], [139, 1], [145, 0]].forEach(([x, f]) => stand(2, x, { tex: "lantern", w: .95, h: 1.9, y: ROW[2] + 5.9 + f * .5, py: 1, z: f ? 1.2 : -1, bend: hang(.16) }));
  for (let i = 0; i < 6; i++) add({ wash: 1, x: MOON[0] - 24 + i * 9, y: MOON[1] - 9 + hash(i + 2) * 12, w: 17, h: 4.4, py: .5, z: i % 2 ? -4 : 2, tint: [.3, .29, .28], alpha: .55, at: route.mark.ramp + 6, drift: .5 });
  // Birds, now and then.
  [[0, 14], [0, 88], [1, 126], [1, 46], [2, 20], [2, 72]].forEach(([row, x], i) => { for (let k = 0; k < 3; k++) add({ tex: "crane", crane: 20 + i * 4 + k, x: x + k * 2.6, y: ROW[row] + 8 + k * .8, w: 2.6, h: 2.4, py: .5, z: -14, ground: ROW[row], at: route.row(row, x), pass: 1, alpha: .85 }); });
  return list.sort((a, b) => a.z - b.z);
}
