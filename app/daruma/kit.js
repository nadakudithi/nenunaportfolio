import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Numbers.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ramp = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = (x, a = 0, b = 1) => { const t = ramp(x, a, b); return t * t * (3 - 2 * t); }, out = (t) => 1 - (1 - clamp(t)) ** 3, inn = (t) => clamp(t) ** 3, back = (t) => { t = clamp(t) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
export const dice = (seed) => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Surfaces, all made here: smooth noise first, then wood, straw, leaf and paper out of it.
const grid = Array.from({ length: 65536 }, ((r) => () => r())(dice(7)));
const noise = (x, y, wx, wy) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), at = (a, b) => grid[((a % wx + wx) % wx) + ((b % wy + wy) % wy) * 256 & 65535]; return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); };
export const fbm = (x, y, wx, wy, n = 4) => { let s = 0, a = .5, f = 1; for (let k = 0; k < n; k++) { s += a * noise(x * f, y * f, wx * f, wy * f); a *= .5; f *= 2; } return s / (1 - a * 2 + a); };
const rgb = (hex) => { const c = new THREE.Color(hex); c.convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
const paint = (w, h, fn, color = true) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), d = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const p = fn(x / w, y / h); d.data[i] = p[0]; d.data[i + 1] = p[1]; d.data[i + 2] = p[2]; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return wrap(c, color); };
export const wrap = (c, color = true, repeat = true) => { const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const made = {}; const once = (key, fn) => made[key] ||= fn();
export const forget = () => { for (const k in made) { made[k].dispose?.(); delete made[k]; } };

export const wood = (light, dark, size = 512) => once("wood" + light + dark, () => { const a = rgb(light), b = rgb(dark); return paint(size, size, (x, y) => { const bend = fbm(x * 2, y * 4, 2, 4, 3) * 2.2, ring = Math.abs(Math.sin((y * 9 + bend) * Math.PI)), fine = fbm(x * 4, y * 128, 4, 128, 2); return mix(a, b, clamp(.12 + .5 * (1 - ring) ** 3 + .42 * (fine - .32))); }); });
export const speck = (light, dark, n = 24) => once("speck" + light + dark + n, () => { const a = rgb(light), b = rgb(dark); return paint(512, 512, (x, y) => mix(a, b, clamp(fbm(x * n, y * n, n, n, 4) * 1.7 - .35))); });
export const rough = (n = 16) => once("rough" + n, () => paint(256, 256, (x, y) => { const v = 90 + 165 * fbm(x * n, y * n, n, n, 4); return [v, v, v]; }, false));
export const straw = () => once("straw", () => { const a = rgb("#c9b577"), b = rgb("#8d8148"); return paint(512, 512, (x, y) => { const row = y * 64, cell = Math.abs(Math.sin(row * Math.PI)), knot = Math.sin((x * 128 + Math.floor(row) * .5) * Math.PI) ** 2; return mix(a, b, clamp(.75 - .6 * cell + .2 * knot + .5 * (fbm(x * 8, y * 64, 8, 64, 2) - .5))); }); });
export const leaf = () => once("leaf", () => { const a = rgb("#e9b94e"), b = rgb("#a8742a"); return paint(512, 512, (x, y) => { const i = Math.floor(x * 4), j = Math.floor(y * 4), fx = (x * 4) % 1, fy = (y * 4) % 1, edge = Math.min(fx, fy, 1 - fx, 1 - fy) < .012 + .01 * noise(x * 40, y * 40, 40, 40) ? .5 : 0; return mix(a, b, clamp(grid[i + j * 17] * .4 + edge + .5 * fbm(x * 12, y * 12, 12, 12, 4) - .15)); }); });

// Materials. Lacquer is what most of this world is dipped in.
export const lacquer = (color, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, ...more });
export const matte = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .82, ...more });
export const gold = (more = {}) => new THREE.MeshStandardMaterial({ color: "#eab04a", metalness: 1, roughness: .26, ...more });
export const timber = (light = "#e2b984", dark = "#9a6534", more = {}) => { const map = wood(light, dark); return new THREE.MeshPhysicalMaterial({ map, bumpMap: map, bumpScale: .6, roughness: .55, clearcoat: .25, clearcoatRoughness: .4, ...more }); };
export const glow = (color, power = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });

// Shapes.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export const place = (g, p = [0, 0, 0], r = [0, 0, 0], s = 1) => g.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? S.set(...s) : S.setScalar(s)));
export const box = (w, h, d, r = .06, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2));
export const ball = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
export const rod = (a, b, h, seg = 24) => new THREE.CylinderGeometry(a, b, h, seg);
// A round slab with soft edges.
export const puck = (r, h, e = .12, seg = 64) => { const p = [[0, -h / 2]], n = 5; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push([r - e + Math.sin(a) * e, -h / 2 + e - Math.cos(a) * e]); } for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push([r - e + Math.cos(a) * e, h / 2 - e + Math.sin(a) * e]); } p.push([0, h / 2]); return new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), seg); };
export const lathe = (points, seg = 64, fine = 0) => { let p = points.map((q) => new THREE.Vector2(...q)); if (fine) p = new THREE.SplineCurve(p).getPoints(fine).map((q) => (q.x = Math.max(0, q.x), q)); return new THREE.LatheGeometry(p, seg); };
// A stroke with some body: thick here, thin there. radius is a function of 0..1.
export const stroke = (points, radius, { n = 28, seg = 10, flat = 1 } = {}) => {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), frames = curve.computeFrenetFrames(n, false), pos = [], idx = [], c = new THREE.Vector3(), uv = [];
  for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, c); const r = radius(i / n); for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * flat, N = frames.normals[i], B = frames.binormals[i]; pos.push(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y); uv.push(i / n, j / seg); if (i < n && j < seg) { const k = i * (seg + 1) + j; idx.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
export const mesh = (g, m, { cast = true, get = true } = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = get; return o; };
// Collects still things by material so each material is drawn once.
export const crate = (group) => { const by = new Map(); return { add(m, ...gs) { if (!by.has(m)) by.set(m, []); by.get(m).push(...gs); return this; }, close(options) { for (const [m, gs] of by) { const plain = gs.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k); return q; }); group.add(mesh(mergeGeometries(plain), m, options)); } by.clear(); } }; };
export const many = (g, m, n, options) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = options?.cast ?? true; o.receiveShadow = options?.get ?? true; o.frustumCulled = false; o.put = (i, p, r = [0, 0, 0], s = 1) => o.setMatrixAt(i, M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? S.set(...s) : S.setScalar(s))); return o; };
export const fuse = (...gs) => mergeGeometries(gs.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k); return q; }));

// Words painted on things.
export const words = (w, h, draw, repeat = false) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return wrap(c, true, repeat); };
export const FAT = '"Dela Gothic One","Arial Black",sans-serif';
// A picture, cropped to its frame. from: the bottom of the image to keep, 0..1.
const loader = new THREE.TextureLoader();
export const picture = (src, w, h, { crop = 1, ratio = 1, dim = .94 } = {}) => { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const want = w / h, have = ratio / crop; if (want > have) { t.repeat.set(1, crop * have / want); } else { t.repeat.set(want / have, crop); t.offset.x = (1 - want / have) / 2; } const m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(dim, dim, dim) }); return mesh(new THREE.PlaneGeometry(w, h), m, { cast: false, get: false }); };
// The picture in a proper frame, back and all.
export const framed = (src, w, h, m, { rim = .32, deep = .5, ...o } = {}) => { const g = new THREE.Group(), c = crate(g); c.add(m, place(box(w + rim * 2, rim, deep, .08), [0, h / 2 + rim / 2, 0]), place(box(w + rim * 2, rim, deep, .08), [0, -h / 2 - rim / 2, 0]), place(box(rim, h, deep, .08), [-w / 2 - rim / 2, 0, 0]), place(box(rim, h, deep, .08), [w / 2 + rim / 2, 0, 0]), place(box(w, h, .1, .02), [0, 0, -deep / 2 + .06])); c.close(); const p = picture(src, w, h, o); p.position.z = .02; g.add(p); g.picture = p; return g; };
export { THREE };
