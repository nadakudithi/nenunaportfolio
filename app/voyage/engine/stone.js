import * as THREE from "three";
import { clamp, col, lerp, rand } from "./kit";
import { throws } from "./surface";

/*
  Rock. Real ones are broken, not moulded: flat faces where they split, chipped
  along the edges, then a few billion years of things hitting them. So each is
  cut by a handful of planes, cratered, and roughened, down to about the size of
  a fist; everything smaller than that is in the surface. The ones close to the
  camera are drawn with fifty times as many triangles as the ones far off.
*/

const fade = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = fade(x - a), v = fade(y - b), w = fade(z - c); return lerp(lerp(lerp(hash(a, b, c), hash(a + 1, b, c), u), lerp(hash(a, b + 1, c), hash(a + 1, b + 1, c), u), v), lerp(lerp(hash(a, b, c + 1), hash(a + 1, b, c + 1), u), lerp(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), u), v), w); };
// Sharp along its crests, the way broken stone is.
export const craggy = (x, y, z, octaves = 5) => { let v = 0, a = .5; for (let i = 0; i < octaves; i++) { const n = 1 - Math.abs(noise(x, y, z) * 2 - 1); v += a * n * n; const p = x * .8 - z * .6, q = x * .6 + z * .8; x = p * 2.07 + 11.3; z = q * 2.07 + 3.1; y = y * 2.07 + 7.7; a *= .5; } return v; };

// ---- Four rocks, each at three levels of detail ----
const LEVELS = [64, 24, 9];
const quarry = () => [0, 1, 2, 3].map((s) => {
  const r = (n) => rand(s * 91.7 + n), way = (n) => { const z = r(n) * 2 - 1, a = r(n + .37) * 6.283, k = Math.sqrt(1 - z * z); return [Math.cos(a) * k, z, Math.sin(a) * k]; };
  const cuts = Array.from({ length: 15 }, (_, i) => [...way(i + 1), .74 + r(i + 40) * .3]), pits = Array.from({ length: [9, 5, 13, 3][s] }, (_, i) => [...way(i + 60), .1 + r(i + 80) ** 2.4 * .42, .55 + r(i + 95) * .45]);
  const K = [15, 26, 12, 20][s], grain = [.17, .12, .19, .22][s], size = [[1.08, .82, .98], [1.24, .72, .86], [.92, .9, 1.04], [1.02, .66, 1.16]][s], beds = way(200);
  const far = (x, y, z) => {
    // The planes it broke along, their corners knocked off.
    let sum = 0; for (const [a, b, c, h] of cuts) { const d = a * x + b * y + c * z; if (d > .12) sum += Math.exp(-K * h / d); } let q = Math.min(1.16, -Math.log(sum + 1e-9) / K) * .84 + .15;
    const big = craggy(x * 1.7 + s * 9, y * 1.7, z * 1.7, 6); q += (big - .42) * grain + (noise(x * 1.3 + 40, y * 1.3 + s, z * 1.3) - .5) * .16;
    if (s === 1 || s === 3) { const l = (x * beds[0] + y * beds[1] + z * beds[2]) * 4.2 + noise(x * 2.2, y * 2.2, z * 2.2) * 2.4, u = l - Math.floor(l); q += (Math.min(u * 1.25, 1) - .6) * .03 * clamp((noise(x * 1.9 + 8, y * 1.9, z * 1.9) - .38) * 4); }
    for (const [a, b, c, w, deep] of pits) { const d = Math.sqrt(Math.max(0, 2 - 2 * (a * x + b * y + c * z))) / w * (.9 + big * .24); if (d < 1.7) q += (d < 1 ? (d * d - 1) * w * .3 + .055 * w : .055 * w * Math.max(0, 1 - (d - 1) / .7) ** 2) * deep; }
    return q;
  };
  return LEVELS.map((n) => {
    const W = n + 3, M = n + 1, pos = new Float32Array(6 * M * M * 3), nor = new Float32Array(6 * M * M * 3), worn = new Float32Array(6 * M * M), ix = []; let k = 0; const P = new Float32Array(W * W * 3), Q = new Float32Array(W * W);
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, sg = f & 1 ? -1 : 1, base = k;
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = Math.tan(((i - 1) / n * 2 - 1) * .7853982), b = Math.tan(((j - 1) / n * 2 - 1) * .7853982), l = 1 / Math.sqrt(1 + a * a + b * b), d = [0, 0, 0]; d[ax] = sg * l; d[(ax + 1) % 3] = a * l; d[(ax + 2) % 3] = b * l * sg; const o = j * W + i, q = Q[o] = far(d[0], d[1], d[2]); for (let c = 0; c < 3; c++) P[o * 3 + c] = d[c] * q * size[c]; }
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++, k++) {
        const o = (j + 1) * W + i + 1, u = [0, 1, 2].map((c) => P[(o + 1) * 3 + c] - P[(o - 1) * 3 + c]), v = [0, 1, 2].map((c) => P[(o + W) * 3 + c] - P[(o - W) * 3 + c]), x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = 1 / (Math.hypot(x, y, z) || 1);
        for (let c = 0; c < 3; c++) pos[k * 3 + c] = P[o * 3 + c]; nor[k * 3] = x * l; nor[k * 3 + 1] = y * l; nor[k * 3 + 2] = z * l;
        // Which way it bends here: edges get worn pale, hollows hold the dark.
        worn[k] = clamp((Q[o] - (Q[o - 1] + Q[o + 1] + Q[o - W] + Q[o + W]) / 4) * n * n / 26, -1, 1);
        if (i < n && j < n) { const a = base + j * M + i; ix.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("aWorn", new THREE.BufferAttribute(worn, 1)); g.setIndex(ix); return g;
  });
});
let shapes = null; const cut = () => (shapes ??= quarry());
export const pebble = (k = 0) => cut()[k % 4][2].clone();

// ---- Everything smaller than a fist, tiling: which way it faces, how high it is, how deep the cracks are ----
let skin = null;
const face = () => {
  if (skin) return skin; const S = 512, H = new Float32Array(S * S), crack = new Float32Array(S * S), at = (x, y, n, seed) => { const fx = x / S * n, fy = y / S * n, i = Math.floor(fx), j = Math.floor(fy), u = fade(fx - i), v = fade(fy - j), h = (a, b) => hash(a % n, b % n, seed); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  // Distance to the nearest two stones of a scatter of them: chips, and the gaps between.
  const cells = (x, y, n, seed) => { const fx = x / S * n, fy = y / S * n, i = Math.floor(fx), j = Math.floor(fy); let a = 9, b = 9, id = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = (i + p + n) % n, d = (j + q + n) % n, h = hash(c, d, seed), dx = i + p + h - fx, dy = j + q + hash(c, d, seed + 1) - fy, l = dx * dx + dy * dy; if (l < a) { b = a; a = l; id = h; } else if (l < b) b = l; } return [Math.sqrt(a), Math.sqrt(b), id]; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = y * S + x, wx = (x + (at(x, y, 6, 1) - .5) * 90 + (at(x, y, 26, 3) - .5) * 20 + S) % S, wy = (y + (at(x, y, 6, 2) - .5) * 90 + (at(x, y, 26, 4) - .5) * 20 + S) % S; let v = 0, a = .5; for (let k = 0, n = 5; k < 6; k++, n *= 2) { const r = 1 - Math.abs(at(k < 3 ? wx : x, k < 3 ? wy : y, n, 5 + k) * 2 - 1); v += a * r * r; a *= .55; }
    const [d1, d2, id] = cells(wx, wy, 7, 20), [e1, , e] = cells(x, y, 34, 30), there = clamp((at(x, y, 5, 50) - .5) * 4.5), gap = 1 - there * (1 - clamp((d2 - d1) / .045)); crack[o] = gap; H[o] = v * .62 + id * .13 + gap * .07 - (e > .72 ? clamp(1 - e1 / .42) ** 1.5 * .2 : 0) + (e < .16 ? clamp(1 - e1 / .4) ** .7 * .14 : 0) + hash(x, y, 9) * .035;
  }
  const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = y * S + x, l = y * S + (x + S - 1) % S, r = y * S + (x + 1) % S, u = ((y + S - 1) % S) * S + x, w = ((y + 1) % S) * S + x, dx = (H[l] - H[r]) * 5.5, dy = (H[u] - H[w]) * 5.5, k = 1 / Math.sqrt(dx * dx + dy * dy + 1); d[o * 4] = (dx * k * .5 + .5) * 255; d[o * 4 + 1] = (dy * k * .5 + .5) * 255; d[o * 4 + 2] = clamp(H[o] * 1.25 - .02) * 255; d[o * 4 + 3] = (.25 + crack[o] * .75) * 255; }
  skin = new THREE.DataTexture(d, S, S); skin.wrapS = skin.wrapT = THREE.RepeatWrapping; skin.minFilter = THREE.LinearMipmapLinearFilter; skin.magFilter = THREE.LinearFilter; skin.generateMipmaps = true; skin.anisotropy = 8; skin.needsUpdate = true; return skin;
};

/*
  What it's made of. tile is how many times the pattern goes round something a
  metre across, rough how deep it is, pale a second mineral running through it.
*/
export function stone(hex, { tile = 1.15, rough = 1, pale = null, side = THREE.FrontSide, shine = .86 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: hex, metalness: .02, roughness: shine, side }), base = col(hex), light = pale ? col(pale) : base.clone().lerp(col("#d8d2c6"), .42), u = { uFace: { value: face() }, uTile: { value: tile }, uDeep: { value: rough }, uPale: { value: light } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      attribute float aWorn, aId; uniform float uTile; varying vec3 vOn, vOnN, vR0, vR1, vR2; varying float vWorn;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      mat3 turn = normalMatrix; float size = 1.; vec3 shift = vec3(0.);
      #ifdef USE_INSTANCING
        turn = normalMatrix * mat3(instanceMatrix); size = length(instanceMatrix[0].xyz); shift = fract(vec3(.754, .569, .438) * aId) * 7.;
      #endif
      // Small stones aren't big ones shrunk: the pattern grows slower than they do.
      vOn = position * uTile * pow(max(size, 1e-4), .52) + shift; vOnN = normal; vWorn = aWorn; vR0 = turn[0]; vR1 = turn[1]; vR2 = turn[2];`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      uniform sampler2D uFace; uniform float uDeep; uniform vec3 uPale; varying vec3 vOn, vOnN, vR0, vR1, vR2; varying float vWorn; vec3 leanR = vec3(0.); float highR = 0., gapR = 1.;
      vec4 faceAt(vec3 p, vec3 b, out vec3 lean) { vec4 x = texture2D(uFace, p.zy), y = texture2D(uFace, p.xz), z = texture2D(uFace, p.xy); vec2 a = x.xy * 2. - 1., c = y.xy * 2. - 1., d = z.xy * 2. - 1.; lean = vec3(0., a.y, a.x) * b.x + vec3(c.x, 0., c.y) * b.y + vec3(d.xy, 0.) * b.z; return x * b.x + y * b.y + z * b.z; }`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      { vec3 bl = pow(abs(normalize(vOnN)), vec3(5.)); bl /= bl.x + bl.y + bl.z; vec3 l0, l1, l2; vec4 f0 = faceAt(vOn * .31 + 3.7, bl, l0), f1 = faceAt(vOn, bl, l1), f2 = faceAt(vOn.yzx * 4.3 + 1.3, bl.yzx, l2);
        leanR = (l0 * .8 + l1 + l2.zxy * .55) * uDeep; highR = f0.b * .3 + f1.b * .5 + f2.b * .2; gapR = f1.a * mix(.75, 1., f0.a);
        float vein = smoothstep(.47, .7, f0.b + (f2.b - .5) * .22); vec3 c = mix(diffuseColor.rgb, uPale, vein * .55);
        c *= mix(.42, 1.34, smoothstep(.16, .74, highR)) * mix(.62, 1., gapR); c = mix(c, uPale * 1.12, clamp(vWorn, 0., 1.) * (.3 + highR * .5)); c *= 1. - clamp(-vWorn, 0., 1.) * .5;
        // Crystals: here and there one faces the right way.
        float bit = smoothstep(.8, .93, f2.b) * smoothstep(.5, .7, f1.b); diffuseColor.rgb = c + bit * uPale * .25; roughnessFactor = clamp(roughnessFactor + (.5 - highR) * .28 - bit * .45, .3, 1.); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      normal = normalize(mat3(vR0, vR1, vR2) * normalize(normalize(vOnN) + leanR * .95)) * faceDirection;`);
  };
  m.customProgramCacheKey = () => "stone" + m.onBeforeCompile.toString();
  return m;
}

/*
  A lot of them. place(i, position) puts each one; it returns how big it is.
  Whichever are big on the screen right now get the good geometry.
*/
export const EYE = { at: new THREE.Vector3(), way: new THREE.Vector3(0, 0, -1) };
const NEAR = [.13, .03], ROOM = [6, 40];
export function rocks(count, hex, place, { spin = .25, drift = null, ...look } = {}) {
  const g = new THREE.Group(), mat = stone(hex, look), kinds = cut(), o = new THREE.Object3D(), q = new THREE.Quaternion(), tmp = new THREE.Vector3(), still = !spin && !drift;
  const bins = kinds.map((ls) => ls.map((s, l) => { const n = Math.min(ROOM[l] ?? 1e9, Math.ceil(count / 4)), geo = s.clone(), id = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); geo.setAttribute("aId", id); const m = throws(new THREE.InstancedMesh(geo, mat, n), false); m.frustumCulled = false; g.add(m); return { m, id, n, k: 0 }; }));
  const list = Array.from({ length: count }, (_, i) => { const at = new THREE.Vector3(), size = place(i, at); return { at, size, level: -1, axis: new THREE.Vector3(rand(i + .1) - .5, rand(i + .2) - .5, rand(i + .4) - .5).normalize(), rate: (rand(i + .6) - .5) * 2 * spin / Math.max(.6, Math.sqrt(size)), from: rand(i + .7) * 6.2832 }; });
  // In the group's own space, since some of these get moved.
  const eye = new THREE.Vector3(), way = new THREE.Vector3(), back = new THREE.Matrix4();
  g.update = (time) => {
    back.copy(g.matrixWorld).invert(); eye.copy(EYE.at).applyMatrix4(back); way.copy(EYE.way).transformDirection(back); let moved = !still;
    list.forEach((r) => { tmp.copy(r.at).sub(eye); const d = Math.max(.01, tmp.length() - r.size), seen = r.size / d, l = tmp.dot(way) < -r.size * 1.5 ? 2 : seen > NEAR[0] ? 0 : seen > NEAR[1] ? 1 : 2; if (l !== r.level) { r.level = l; moved = true; } });
    if (!moved) return; bins.forEach((ls) => ls.forEach((b) => { b.k = 0; }));
    list.forEach((r, i) => { if (r.size < .001) return; const ls = bins[i % 4]; let l = r.level; while (l < 2 && ls[l].k >= ls[l].n) l++; const b = ls[l]; if (b.k >= b.n) return; o.position.copy(r.at); let size = r.size; if (drift) size *= drift(i, o.position, time) ?? 1; o.quaternion.copy(q.setFromAxisAngle(r.axis, r.from + time * r.rate)); o.scale.setScalar(size); o.updateMatrix(); b.id.array[b.k] = i + 1; b.m.setMatrixAt(b.k++, o.matrix); });
    bins.forEach((ls) => ls.forEach((b) => { b.m.count = b.k; b.m.visible = b.k > 0; if (b.k) b.m.instanceMatrix.needsUpdate = b.id.needsUpdate = true; }));
  };
  g.update(0); return g;
}
