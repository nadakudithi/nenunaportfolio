import * as THREE from "three";
import { NOISE, T, col, mesh, rand } from "./kit";

/*
  What makes things look made rather than drawn, the way games do it: edges
  that are never quite sharp and wear first, surfaces that are smudged and
  scratched unevenly, plating with real relief, lettering stencilled on, floors
  that mirror what stands on them, and light you can see in the air.
*/

// ---- Boxes with bevelled edges -------------------------------------------------------------
/*
  One unit box for everything. Each corner knows which way is in, so the shader
  can cut the same width of bevel whatever size the box is stretched to. The
  flat faces keep their own normals and only the bevels blend between them.
  Materials that don't know about it just see an ordinary box.
*/
export const BOX = (() => {
  const pos = [], nor = [], uv = [], bev = [], index = [], h = .5, at = {};
  const push = (p, n, inn, edge, t) => { pos.push(...p); nor.push(...n); uv.push(...t); bev.push(...inn, edge); return pos.length / 3 - 1; };
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3, n = [0, 0, 0]; n[a] = s; const quad = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0], inn = [0, 0, 0]; p[a] = s * h; p[b] = i * h; p[c] = j * h; inn[b] = i; inn[c] = j; const t = [(i + 1) / 2, (j + 1) / 2];
      quad.push(push(p, n, inn, 1, t)); at[a + "," + p.map((x) => (x > 0 ? 1 : 0)).join("")] = push(p, n, inn, 0, t);
    }
    if (s > 0) index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]); else index.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2]);
  }
  // Which way round a triangle goes is worked out from where it faces.
  const P = (i) => { const k = 1 - .2; return [0, 1, 2].map((x) => pos[i * 3 + x] - bev[i * 4 + x] * .1 * k); };
  const tri = (i, j, k) => { const [a, b, c] = [P(i), P(j), P(k)], u = b.map((x, q) => x - a[q]), v = c.map((x, q) => x - a[q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0) index.push(i, j, k); else index.push(i, k, j); };
  for (let e = 0; e < 3; e++) for (const x of [0, 1]) for (const y of [0, 1]) {
    // The edge running along axis e joins the faces of the other two.
    const b = (e + 1) % 3, c = (e + 2) % 3, id = (z) => { const k = [0, 0, 0]; k[e] = z; k[b] = x; k[c] = y; return k.join(""); }, q = [at[b + "," + id(0)], at[b + "," + id(1)], at[c + "," + id(1)], at[c + "," + id(0)]];
    tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
  }
  for (let k = 0; k < 8; k++) { const id = [k & 1, (k >> 1) & 1, k >> 2].join(""); tri(at["0," + id], at["1," + id], at["2," + id]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("aBev", new THREE.Float32BufferAttribute(bev, 4)); g.setIndex(index);
  return g;
})();

// ---- Smudges and scratches, tiling: r fine scratches, g blotches, b speckle ----
let grit = null;
const grunge = () => {
  if (grit) return grit;
  const S = 256, d = new Uint8Array(S * S * 4), lat = (n, seed) => { const v = Array.from({ length: n * n }, (_, i) => rand(i + seed)); return (x, y) => { const fx = x / S * n, fy = y / S * n, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w), q = (a, b) => v[(a % n) + (b % n) * n]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; };
  const o = [4, 9, 19, 41].map((n, k) => lat(n, k * 977)), fine = lat(97, 5), scratch = new Float32Array(S * S);
  for (let i = 0; i < 190; i++) { let x = rand(i) * S, y = rand(i + .3) * S; const a = (rand(i + .7) - .5) * 1.5 + (rand(i + 9) > .7 ? 1.57 : 0), n = 14 + rand(i + 2) * 90, k = .25 + rand(i + 4) * .75; for (let j = 0; j < n; j++) { x = (x + Math.cos(a) + S) % S; y = (y + Math.sin(a) + S) % S; const p = (Math.floor(y) % S) * S + (Math.floor(x) % S); scratch[p] = Math.max(scratch[p], k * Math.sin(j / n * 3.14)); } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = y * S + x, b = o[0](x, y) * .42 + o[1](x, y) * .3 + o[2](x, y) * .18 + o[3](x, y) * .1; d[p * 4] = scratch[p] * 255; d[p * 4 + 1] = Math.max(0, Math.min(1, (b - .5) * 2.1 + .5)) * 255; d[p * 4 + 2] = fine(x, y) * 255; d[p * 4 + 3] = 255; }
  grit = new THREE.DataTexture(d, S, S); grit.wrapS = grit.wrapT = THREE.RepeatWrapping; grit.minFilter = THREE.LinearMipmapLinearFilter; grit.magFilter = THREE.LinearFilter; grit.generateMipmaps = true; grit.anisotropy = 4; grit.needsUpdate = true;
  return grit;
};

// ---- Floors that mirror. voyage.js draws the picture; these are what the floors read it with ----
export const MIRROR = { uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorK: { value: 0 }, uMirrorY: { value: 0 } };

/*
  Give a material a life. wear is how much bare metal shows on the edges, grime
  how uneven it is, bevel how wide an edge is cut (in metres), scale the size of
  the smudges, mirror how much of a floor's reflection it takes.
*/
export function detail(m, { wear = .55, grime = .42, bevel = .028, scale = .3, mirror = 0, bump = 0 } = {}) {
  const u = { uWear: { value: wear }, uGrime: { value: grime }, uBevel: { value: bevel }, uSmudge: { value: scale }, uShine: { value: mirror }, uBump: { value: bump } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, MIRROR, { uGrit: { value: grunge() } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      attribute vec4 aBev; uniform float uBevel; uniform mat4 uMirrorM; varying vec3 vMade, vMadeN; varying float vEdge, vHigh; varying vec4 vMir;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      mat4 mm = modelMatrix; vec3 shift = vec3(0.);
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix; shift = vec3(.37, .71, .19) * float(gl_InstanceID);
      #endif
      vec3 big = vec3(length(mm[0].xyz), length(mm[1].xyz), length(mm[2].xyz));
      transformed -= aBev.xyz * min(uBevel, min(big.x, min(big.y, big.z)) * .22) / big;
      vMade = transformed * big + shift; vMadeN = normal; vEdge = 1. - aBev.w; vec4 wm = mm * vec4(transformed, 1.); vHigh = wm.y; vMir = uMirrorM * wm;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      uniform sampler2D uGrit, uMirror; uniform float uWear, uGrime, uSmudge, uShine, uMirrorK, uMirrorY, uBump; varying vec3 vMade, vMadeN; varying float vEdge, vHigh; varying vec4 vMir; float shine = 0.;
      vec4 gritAt(float k) { vec3 b = pow(abs(vMadeN), vec3(4.)); b /= b.x + b.y + b.z; return texture2D(uGrit, vMade.zy * k) * b.x + texture2D(uGrit, vMade.xz * k) * b.y + texture2D(uGrit, vMade.xy * k) * b.z; }`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      vec4 gA = gritAt(uSmudge), gB = gritAt(uSmudge * 3.7);
      roughnessFactor = clamp(roughnessFactor + ((gA.g - .5) * .5 + (gB.g - .5) * .24 + gB.r * .2) * uGrime, .04, 1.);
      diffuseColor.rgb *= 1. - ((1. - gA.g) * .34 + (1. - gB.b) * .1) * uGrime; diffuseColor.rgb += gB.r * .035 * uGrime;
      float bare = vEdge * smoothstep(.5, .72, gA.g * .55 + gB.g * .55) * uWear; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .5 + vec3(.2, .21, .235), bare); metalnessFactor = mix(metalnessFactor, .95, bare); roughnessFactor = mix(roughnessFactor, .28, bare);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if (uBump > 0.) {
        // Stone: pitted and grained, right down to where it's lit from the side.
        float hh = ((1. - gA.g) * -1.1 + gritAt(uSmudge * 2.3).g * .3 + gB.b * .3 + gritAt(uSmudge * 11.).g * .1) * uBump; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2));
      }`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
      shine = uShine * uMirrorK * step(abs(vHigh - uMirrorY), .3);
      #if defined( RE_IndirectSpecular )
        radiance *= 1. - shine;
      #endif`)
      .replace("#include <opaque_fragment>", `
      if (shine > .001) {
        // Broken up by the surface, and softer the rougher it is.
        vec2 at = vMir.xy / vMir.w + (normal.xz - normalize(vNormal).xz) * .018; float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.);
        vec3 back = textureLod(uMirror, at, roughnessFactor * 7.5).rgb; outgoingLight += min(back, vec3(6.)) * mix(.1 + metalnessFactor * .22, .95, f) * (1.15 - roughnessFactor) * shine;
      }
      #include <opaque_fragment>`);
  };
  m.userData.detail = u;
  return m;
}

// ---- Relief: a drawing of heights becomes a normal map ----
export function relief(canvas, strength = 2) {
  const w = canvas.width, h = canvas.height, s = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) { const up = ((y + h - 1) % h) * w, dn = ((y + 1) % h) * w, row = y * w; for (let x = 0; x < w; x++) { const l = (x + w - 1) % w, r = (x + 1) % w, dx = (s[(row + l) * 4] - s[(row + r) * 4]) / 255 * strength, dy = (s[(dn + x) * 4] - s[(up + x) * 4]) / 255 * strength, k = 1 / Math.sqrt(dx * dx + dy * dy + 1), p = (h - 1 - y) * w + x; o[p * 4] = (dx * k * .5 + .5) * 255; o[p * 4 + 1] = (dy * k * .5 + .5) * 255; o[p * 4 + 2] = (k * .5 + .5) * 255; o[p * 4 + 3] = 255; } }
  const t = new THREE.DataTexture(o, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
export const plain = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// ---- Lettering, stencilled on and chipped. draw(g, w, h) paints it ----
export function decal(w, h, draw, { px = 256, worn = .5, seed = 1, power = 1 } = {}) {
  const c = document.createElement("canvas"); c.width = Math.round(px * w / Math.max(w, h)); c.height = Math.round(px * h / Math.max(w, h)); const g = c.getContext("2d"); draw(g, c.width, c.height);
  g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 150 * worn; i++) { g.fillStyle = "rgba(0,0,0," + (.25 + rand(i + seed) * .75) + ")"; const q = rand(i + seed + .5) ** 3 * px * .05 + .6; g.fillRect(rand(i * 1.7 + seed) * c.width, rand(i * 2.3 + seed) * c.height, q * (1 + rand(i + 3) * 3), q); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .6, metalness: .1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.material.color.multiplyScalar(power); return m;
}
export const stencil = (text, color = "#e9edf7", font = 800) => (g, w, h) => { g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; const rows = [].concat(text); let s = h / rows.length * .82; g.font = font + " " + s + "px Unbounded, Arial Black, sans-serif"; const wide = Math.max(...rows.map((r) => g.measureText(r).width)); if (wide > w * .94) { s *= w * .94 / wide; g.font = font + " " + s + "px Unbounded, Arial Black, sans-serif"; } rows.forEach((r, i) => g.fillText(r, w / 2, h / 2 + (i - (rows.length - 1) / 2) * s * 1.1)); };
export const hazard = (a = "#e8b13a", b = "#12151f") => (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = a; for (let x = -h; x < w + h; x += h * 1.3) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * .65, h); g.lineTo(x + h * 1.65, 0); g.lineTo(x + h, 0); g.fill(); } };

// ---- Light in the air: a soft cone under a lamp, with dust turning in it ----
export function shaft(hex, top, bottom, h, power = 1) {
  const m = mesh(new THREE.CylinderGeometry(top, bottom, h, 40, 1, true).translate(0, -h / 2, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: T, uC: { value: col(hex) }, uP: { value: power } },
    vertexShader: `varying vec2 v; varying vec3 vN, vV, vW; void main() { v = uv; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vV = -p.xyz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: NOISE + `varying vec2 v; varying vec3 vN, vV, vW; uniform vec3 uC; uniform float uT, uP; void main() { float f = abs(dot(normalize(vN), normalize(vV))), near = smoothstep(.3, 2.5, length(vV)); float n = .62 + .76 * noise(vW * .9 + vec3(uT * .07, -uT * .05, uT * .04)); gl_FragColor = vec4(uC * pow(f, 2.2) * smoothstep(0., .35, v.y) * mix(.35, 1., v.y * v.y) * n * near * uP, 1.); }`
  }));
  m.renderOrder = 3; return m;
}

// Everything solid takes a shadow; everything solid and single throws one. Crowds only if they ask to.
export const shadows = (root) => root.traverse((o) => { const m = [].concat(o.material)[0]; if (!o.isMesh || ![].concat(o.material).some((q) => q?.isMeshStandardMaterial)) return; o.receiveShadow = true; o.castShadow = o.userData.cast ?? (!m.transparent && !o.isInstancedMesh); });
export const throws = (o, yes = true) => { o.userData.cast = yes; return o; };
