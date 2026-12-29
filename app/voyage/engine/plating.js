import * as THREE from "three";
import { clamp, col, lerp, rand } from "./kit";
import { metal } from "./props";

/*
  Plating. Nothing that size is one piece of metal: it's hundreds of plates cut
  to fit, some proud and some sunk, painted on different days, with rivets along
  the seams, vents, hatches, and soot running back from all of it. This is one
  square of that, tiling, laid over a hull from three sides at two sizes.
*/

let sheet = null;
const plates = () => {
  if (sheet) return sheet;
  const S = 1024, H = new Float32Array(S * S), shade = new Float32Array(S * S).fill(.5), seam = new Float32Array(S * S).fill(1); let n = 1; const r = () => rand(n++ * 1.37 + 5);
  const fill = (a, x, y, w, h, v) => { for (let j = Math.max(0, y); j < Math.min(S, y + h); j++) a.fill(v, j * S + Math.max(0, x), j * S + Math.min(S, x + w)); };
  // A plate with its corners cut off, a gap round it, and whatever's bolted to it.
  const plate = (x, y, w, h) => {
    const up = .35 + r() * .5, tint = r() < .1 ? .12 + r() * .1 : .4 + r() * .34, gap = 2; fill(seam, x, y, w, h, 0); fill(H, x, y, w, h, 0); const cut = r() < .35 ? Math.min(w, h) * .16 : 3;
    for (let j = gap; j < h - gap; j++) { const c = Math.max(gap, gap + cut - Math.min(j - gap, h - gap - j)); if (w - c * 2 < 1) continue; fill(H, Math.round(x + c), y + j, Math.round(w - c * 2), 1, up); fill(shade, Math.round(x + c), y + j, Math.round(w - c * 2), 1, tint); fill(seam, Math.round(x + c), y + j, Math.round(w - c * 2), 1, 1); }
    const kind = r();
    if (w > 46 && h > 30 && kind < .2) { // slats
      const m = 9, k = 7; fill(H, x + m, y + m, w - m * 2, h - m * 2, up - .28); fill(seam, x + m, y + m, w - m * 2, h - m * 2, .3); for (let q = m + 2; q < h - m - 4; q += k) { fill(H, x + m + 2, y + q, w - m * 2 - 4, 4, up + .05); fill(seam, x + m + 2, y + q, w - m * 2 - 4, 4, .9); }
    } else if (w > 40 && h > 40 && kind < .5) { // a hatch, let in
      const m = Math.round(8 + r() * 8); fill(seam, x + m, y + m, w - m * 2, h - m * 2, .15); fill(H, x + m, y + m, w - m * 2, h - m * 2, up - .2); fill(H, x + m + 2, y + m + 2, w - m * 2 - 4, h - m * 2 - 4, up + (r() < .5 ? .12 : -.1)); fill(shade, x + m + 2, y + m + 2, w - m * 2 - 4, h - m * 2 - 4, tint + (r() - .5) * .22); fill(seam, x + m + 2, y + m + 2, w - m * 2 - 4, h - m * 2 - 4, 1); if (r() < .6) fill(H, x + m + 6, Math.round(y + h / 2) - 2, 12, 4, up + .4);
    } else if (kind < .68) { // boxes and a pipe or two
      const q = 2 + Math.floor(r() * 4); for (let i = 0; i < q; i++) { const a = 5 + r() * w * .3, b = 5 + r() * h * .25, px = Math.round(x + 6 + r() * Math.max(1, w - a - 12)), py = Math.round(y + 6 + r() * Math.max(1, h - b - 12)); fill(seam, px - 1, py - 1, Math.round(a) + 2, Math.round(b) + 2, .4); fill(H, px, py, Math.round(a), Math.round(b), up + .2 + r() * .4); fill(seam, px, py, Math.round(a), Math.round(b), 1); }
    }
    if (w > 24 && h > 24 && r() < .7) for (let i = 7; i < w - 7; i += 12) [5, h - 7].forEach((q) => { fill(H, x + i, y + q, 2, 2, up + .16); });
    if (w > 24 && h > 24 && r() < .4) for (let i = 7; i < h - 7; i += 12) [5, w - 7].forEach((q) => { fill(H, x + q, y + i, 2, 2, up + .16); });
  };
  const cut = (x, y, w, h, deep) => { const big = Math.max(w, h), stop = deep > 1 && (big < 84 || (deep > 3 && r() < .28)); if (stop || Math.min(w, h) < 20) return plate(x, y, w, h); if (w * (.75 + r() * .5) > h) { const k = Math.round(w * (.28 + r() * .44)); cut(x, y, k, h, deep + 1); cut(x + k, y, w - k, h, deep + 1); } else { const k = Math.round(h * (.28 + r() * .44)); cut(x, y, w, k, deep + 1); cut(x, y + k, w, h - k, deep + 1); } };
  cut(0, 0, S, S, 0);
  const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = y * S + x, dx = (H[y * S + (x + S - 1) % S] - H[y * S + (x + 1) % S]) * 1.5, dy = (H[((y + S - 1) % S) * S + x] - H[((y + 1) % S) * S + x]) * 1.5, k = 1 / Math.sqrt(dx * dx + dy * dy + 1); d[o * 4] = (dx * k * .5 + .5) * 255; d[o * 4 + 1] = (dy * k * .5 + .5) * 255; d[o * 4 + 2] = clamp(shade[o]) * 255; d[o * 4 + 3] = seam[o] * 255; }
  sheet = new THREE.DataTexture(d, S, S); sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.magFilter = THREE.LinearFilter; sheet.generateMipmaps = true; sheet.anisotropy = 8; sheet.needsUpdate = true; return sheet;
};

/*
  lamps are [colour, x, y, z, strength, reach], and light nothing but this.
  tile is how many squares of it go into a metre, relief how deep the seams are,
  paint a second colour some of the plates get, soot how dirty the gaps are.
*/
export function plated(hex, { metalness = .62, roughness = .46, env = 1.3, wear = .8, grime = .8, bevel = .02, scale, ...rest } = {}) {
  return plating(metal(hex, metalness, roughness, { envMapIntensity: env }, { wear, grime, bevel, scale: scale ?? (rest.tile ?? .5) * .6 }), rest);
}
// Or over a metal that's already been made (with detail(), surface.js).
export function plating(m, { tile = .5, relief = 1, paint = null, soot = .7, lamps = [] } = {}) {
  const was = m.onBeforeCompile, u = { uSheet: { value: plates() }, uPer: { value: tile }, uRelief: { value: relief }, uPaint: { value: col(paint || "#fff") }, uPainted: { value: paint ? 1 : 0 }, uSoot: { value: soot } };
  m.onBeforeCompile = (s, r) => {
    was(s, r); Object.assign(s.uniforms, u); const lit = lamps.map(([hex, x, y, z, k, far]) => { const c = col(hex); return `{ vec3 d = vec3(${[x, y, z].map((v) => v.toFixed(2)).join(", ")}) - vHere; float q = dot(d, d), w = clamp(1. - q / ${(far * far).toFixed(1)}, 0., 1.); outgoingLight += diffuseColor.rgb * vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(3)).join(", ")}) * (max(0., dot(normal, normalize(mat3(viewMatrix) * d))) * ${k.toFixed(1)} * w * w / (2. + q)); }`; }).join("\n");
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vT0, vT1, vT2, vHere;")
      .replace("#include <project_vertex>", `#include <project_vertex>
      mat3 tn = normalMatrix; vHere = transformed;
      #ifdef USE_INSTANCING
        vHere = (instanceMatrix * vec4(transformed, 1.)).xyz; tn = normalMatrix * mat3(normalize(instanceMatrix[0].xyz), normalize(instanceMatrix[1].xyz), normalize(instanceMatrix[2].xyz));
      #endif
      vT0 = tn[0]; vT1 = tn[1]; vT2 = tn[2];`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      uniform sampler2D uSheet; uniform float uPer, uRelief, uPainted, uSoot; uniform vec3 uPaint; varying vec3 vT0, vT1, vT2, vHere; vec3 plateLean = vec3(0.);
      vec4 sheetAt(vec3 p, vec3 b, out vec3 lean) { vec4 x = texture2D(uSheet, p.zy), y = texture2D(uSheet, p.xz), z = texture2D(uSheet, p.xy); vec2 a = x.xy * 2. - 1., c = y.xy * 2. - 1., d = z.xy * 2. - 1.; lean = vec3(0., a.y, a.x) * b.x + vec3(c.x, 0., c.y) * b.y + vec3(d.xy, 0.) * b.z; return x * b.x + y * b.y + z * b.z; }`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      { vec3 b = pow(abs(normalize(vMadeN)), vec3(9.)); b /= b.x + b.y + b.z; vec3 l0, l1; vec4 p0 = sheetAt(vMade * uPer, b, l0), p1 = sheetAt(vMade.zxy * uPer * 3.3 + .41, b.zxy, l1);
        plateLean = (l0 + l1.yzx * .55) * uRelief; float gap = p0.a * mix(.55, 1., p1.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, uPaint, uPainted * smoothstep(.24, .2, p0.b)); diffuseColor.rgb *= mix(.62, 1.32, p0.b) * mix(.84, 1.14, p1.b) * mix(1. - uSoot, 1., gap);
        roughnessFactor = clamp(roughnessFactor + (p0.b - .5) * .3 + (1. - gap) * .3, .08, 1.); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      normal = normalize(mat3(vT0, vT1, vT2) * normalize(normalize(vMadeN) + plateLean * .8)) * faceDirection;`); if (lit) s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", lit + "\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "plated" + was.toString() + JSON.stringify(lamps);
  return m;
}

/*
  A skin stretched over ribs. Each rib is [z, half width, height above, depth
  below, x, y, squareness]; between them it curves.
*/
export function skin(ribs, seg = 40, per = 7) {
  const rows = (ribs.length - 1) * per + 1, pos = [], ix = [], M = seg + 1, get = (i, k) => ribs[clamp(i, 0, ribs.length - 1)][k] ?? (k === 6 ? 2.4 : 0);
  const at = (u, k) => { const i = Math.min(ribs.length - 2, Math.floor(u)), f = u - i, a = get(i - 1, k), b = get(i, k), c = get(i + 1, k), d = get(i + 2, k); if (!k) return lerp(b, c, f); const v = .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); return clamp(v, Math.min(b, c), Math.max(b, c)); };
  for (let j = 0; j < rows; j++) { const u = j / per, [z, w, up, low, x, y, e] = [0, 1, 2, 3, 4, 5, 6].map((k) => at(u, k)); for (let i = 0; i < M; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 2 / e; pos.push(x + Math.sign(c) * Math.abs(c) ** p * w, y + Math.sign(s) * Math.abs(s) ** p * (s > 0 ? up : low), z); } }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) { const a = j * M + i; ix.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix.reverse()); g.computeVertexNormals();
  // The seam underneath joins up smoothly.
  const n = g.attributes.normal; for (let j = 0; j < rows; j++) { const a = j * M, b = a + seg, v = [0, 1, 2].map((k) => n.array[a * 3 + k] + n.array[b * 3 + k]), l = Math.hypot(...v) || 1; [a, b].forEach((q) => n.setXYZ(q, v[0] / l, v[1] / l, v[2] / l)); }
  const uv = new Float32Array(pos.length / 3 * 2); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g;
}

/*
  A blade of a wing: [x, y, front z, back z, thickness] from root to tip, flat
  underneath, sharp in front, thickest a third of the way back.
*/
export function vane(ribs, per = 8) {
  const across = [[0, 0], [.08, .55], [.3, 1], [.65, .72], [1, .07], [1, -.07], [.65, -.5], [.3, -.7], [.08, -.4], [0, 0]], n = ribs.length, rows = (n - 1) * per + 1, tri = [], P = [];
  const at = (u, k) => { const i = Math.min(n - 2, Math.floor(u)), f = u - i, q = (j) => ribs[clamp(j, 0, n - 1)][k], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); };
  for (let j = 0; j < rows; j++) { const u = j / per, [x, y, f, b, t] = [0, 1, 2, 3, 4].map((k) => at(u, k)); P.push(across.map(([c, h]) => [x, y + h * Math.max(.004, t) / 2, lerp(f, b, c)])); }
  const quad = (a, b, c, d) => tri.push(a, b, c, a, c, d); for (let j = 0; j < rows - 1; j++) for (let i = 0; i < across.length - 1; i++) quad(P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]);
  [P[0], P.at(-1)].forEach((e, k) => { for (let i = 1; i < e.length - 2; i++) tri.push(...(k ? [e[0], e[i], e[i + 1]] : [e[0], e[i + 1], e[i]])); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flat(), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(tri.length * 2), 2)); g.computeVertexNormals(); return g;
}
