/*
  Where he flies. One unbroken track, in world units (his head is about four long): off the
  page, back through it, between the peaks, through four paper walls, under a wave and into the sea, round and
  round the reel, up into the storm, down a demon's throat, out over the clouds, and into the shape of a word.
*/
import * as THREE from "three";
const V = THREE.Vector3;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const WALLS = [-330, -404, -478, -552], SEA = -45;
export const AXIS = { z0: -720, z1: -960, y0: -90, y1: -104, r: 12.5, turns: 6 };
export const SCROLLS = [0, 1, 2, 3, 4].map((i) => ({ x: i % 2 ? -10 : 10, y: 40, z: -1130 - 76 * i }));
export const CLOUDS = 128, AFTER = -234, WORD = new V(0, 172, -2060 + AFTER), DEMON = new V(0, 64, -1511 + AFTER);
// 己, in one go: across, down, back, down, across, and up.
const word = [[-17, 23, -9], [-4, 23.6, -2], [10, 23.4, 5], [16.5, 20, 9], [17, 12, 5], [16.4, 4.5, -2], [10, 2, -6], [-4, 1.8, 0], [-13, 1.6, 7], [-17, -2, 9], [-17.2, -10, 4], [-16.6, -18, -4], [-11, -21.4, -8], [2, -21.6, -2], [12, -21, 5], [17.4, -18, 7], [18.4, -10.5, 5]];

const P = [];
const go = (x, y, z, name, up) => P.push({ p: new V(x, y, z), name, up });
go(0, 0, 1.2, "start", [0, .5, 1]); go(9, 3, 9); go(11, 12, 21); go(-3, 14, 29); go(-13, 4, 25); go(-6, -2, 11); go(0, 0, -.6, "page"); go(0, 0, -16);
go(0, -3, -46); go(9, -4, -84); go(-3, 2, -122); go(-16, 1, -160); go(-6, -4, -204, "peaks"); go(-7, -3, -244); go(-1, -15, -276);
WALLS.forEach((z, i) => { const s = i % 2 ? -1 : 1; go(s * 7, -6.5, z + 34, "hold" + i); go(s * 5, -6.6, z + 20); go(0, 0, z, "wall" + i); go(-s * 3, -5, z - 13); if (i < 3) go(-s * 2, -17, z - 25); });
go(0, 5, -592); go(0, 3, -618); go(3, -14, -642); go(1, -22, -670); go(0, -25, -701, "sea"); go(0, -40, -720); go(0, -66, -724);
for (let i = 0; i <= AXIS.turns * 8; i++) { const k = i / (AXIS.turns * 8), a = Math.PI / 2 - k * AXIS.turns * Math.PI * 2; go(Math.cos(a) * AXIS.r, lerp(AXIS.y0, AXIS.y1, k) + Math.sin(a) * AXIS.r, lerp(AXIS.z0, AXIS.z1, k), i ? i === AXIS.turns * 8 ? "coil1" : null : "coil0", [-Math.cos(a) * .9, -Math.sin(a) * .9 + .25, .35]); }
go(0, -86, -986); go(0, -68, -1006); go(0, SEA, -1015, "gush"); go(0, -8, -1024); go(3, 20, -1042); go(-3, 30, -1066); go(-7, 23, -1090);
SCROLLS.forEach((c, i) => { const s = Math.sign(c.x); go(-s * 11, 32.8, c.z + 21, "stop" + i); go(-s * 15, 29.4, c.z + 5); go(-s * 6, 32, c.z - 9, "past" + i); go(s * 7, 41, c.z - 21); go(s * 10, 25, c.z - 38); });
go(2, 31, -1502); go(-6, 42, -1542); go(5, 38, -1584); go(-3, 44, -1626); go(0, 39, -1668); go(0, 33, -1705, "maw"); go(0, 39, -1727); go(0, 62, -1744); go(0, 94, -1749);
const on = (x, y, z, name) => go(x, y, z + AFTER, name); on(0, CLOUDS, -1518, "above"); on(0, 158, -1532); on(0, 167, -1566); on(3, 162, -1610, "day"); on(-4, 164, -1670); on(4, 160, -1735); on(-4, 164, -1800); on(3, 161, -1865); on(0, 166, -1920, "jump"); on(-12, 176, -1965); on(-30, 192, -2010); on(-36, 197, -2050); on(-27, 196, -2068);
word.forEach(([x, y, z], i) => go(WORD.x + x, WORD.y + y, WORD.z + z, i ? i === word.length - 1 ? "end" : null : "word", [-.1, .55, .85]));

const STEP = .5;
export function createFlight() {
  const curve = new THREE.CatmullRomCurve3(P.map((q) => q.p), false, "centripetal"), per = 90, n = (P.length - 1) * per, raw = [], far = [0], a = new V(); for (let i = 0; i <= n; i++) { raw.push(curve.getPoint(i / n, new V())); if (i) far.push(far[i - 1] + raw[i].distanceTo(raw[i - 1])); }
  const long = far[n], N = Math.floor(long / STEP), pos = new Float32Array((N + 1) * 3), up = new Float32Array((N + 1) * 3), mark = {}; P.forEach((q, i) => { if (q.name) mark[q.name] = far[i * per]; });
  for (let i = 0, k = 0; i <= N; i++) { const s = i * STEP; while (k < n - 1 && far[k + 1] < s) k++; a.lerpVectors(raw[k], raw[k + 1], clamp((s - far[k]) / (far[k + 1] - far[k] || 1))); a.toArray(pos, i * 3); }
  // Which way his back faces: carried along the track, and always easing towards where it ought to be.
  { const u = new V(0, .5, 1).normalize(), t = new V(), want = new V(), Y = new V(0, 1, 0); let k = 0; for (let i = 0; i <= N; i++) { const s = i * STEP, j = Math.min(N, i + 1), q = Math.max(0, j - 2); t.set(pos[j * 3] - pos[q * 3], pos[j * 3 + 1] - pos[q * 3 + 1], pos[j * 3 + 2] - pos[q * 3 + 2]).normalize(); while (k < P.length - 2 && far[(k + 1) * per] < s) k++; const ask = P[k].up; if (ask) want.fromArray(ask).normalize(); else want.copy(Y); want.addScaledVector(t, -want.dot(t)); const hold = want.length(); if (hold > .05) u.addScaledVector(want.normalize(), .05 * hold); u.addScaledVector(t, -u.dot(t)).normalize(); u.toArray(up, i * 3); } }
  const read = (arr, s, out) => { const x = clamp(s / STEP, 0, N - .001), i = Math.floor(x), k = x - i, j = i * 3; return out.set(arr[j] + (arr[j + 3] - arr[j]) * k, arr[j + 1] + (arr[j + 4] - arr[j + 1]) * k, arr[j + 2] + (arr[j + 5] - arr[j + 2]) * k); };
  const b = new V(), c = new V();
  const api = {
    long, mark, at: (s, out = new V()) => read(pos, s, out), up: (s, out = new V()) => read(up, s, out).normalize(),
    // A calm version of the track for the camera to hang off.
    frame(s, wide, out) { out.p.set(0, 0, 0); out.up.set(0, 0, 0); for (let i = -2; i <= 2; i++) { out.p.addScaledVector(read(pos, s + i * wide / 2, b), .2); out.up.addScaledVector(read(up, s + i * wide / 2, c), .2); } out.t.subVectors(read(pos, s + wide, b), read(pos, s - wide, c)).normalize(); out.up.addScaledVector(out.t, -out.up.dot(out.t)).normalize(); out.side.crossVectors(out.up, out.t).normalize(); return out; }
  };
  return api;
}

// Scroll to distance flown: [screens, distance], smooth and never backwards.
export function pace(keys) {
  const x = keys.map((k) => k[0]), y = keys.map((k) => k[1]), n = x.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])); m[0] = 0;
  return (v) => { v = clamp(v, x[0], x[n - 1]); let i = 0; while (i < n - 2 && v > x[i + 1]) i++; const w = x[i + 1] - x[i], t = (v - x[i]) / w, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * w * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * w * m[i + 1]; };
}
export const track = (keys) => (v, out = []) => { const n = keys.length; let i = 0; while (i < n - 2 && v > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], t = ramp(v, a[0], b[0]); for (let k = 1; k < a.length; k++) out[k - 1] = lerp(a[k], b[k], t); return out; };
