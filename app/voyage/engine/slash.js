import * as THREE from "three";
import { clamp, col } from "./kit";

/*
  What very fast sword work leaves behind it: the arc of a cut hanging in the
  air, where somebody was a moment ago, the line they went along, and what comes
  up off the floor. Like everything in arms.js it's told what second it is, so
  it runs backwards as well.
*/
const LIGHT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
const GRAIN = `float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), f.x), f.y); }`;

// ---- Arcs. Each { t, at, turn, size, hex, sweep, long }: turn puts x along the middle of it and y the way it was swung ----
export function arcs(events, { pool = 9 } = {}) {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1, 44, 3), sets = Array.from({ length: pool }, () => {
    const u = { uK: { value: 0 }, uR: { value: 1 }, uSweep: { value: 2.4 }, uSeed: { value: 0 }, uC: { value: new THREE.Color() } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...LIGHT, uniforms: u,
      // Thin at both ends, fat in the middle, and still opening as it goes.
      vertexShader: `uniform float uK, uR, uSweep; varying vec2 vU; void main() { vU = uv; float a = (uv.x - .5) * uSweep, fat = pow(sin(3.14159 * clamp(uv.x * .92 + .04, 0., 1.)), .8), r = uR * (1. + uK * .16) * (1. - (1. - uv.y) * .62 * fat); gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, sin(a) * r, 0., 1.); }`,
      fragmentShader: `${GRAIN} varying vec2 vU; uniform float uK, uSeed; uniform vec3 uC; void main() {
        float front = uK * 3.4, lead = smoothstep(front, front - .1, vU.x), tail = smoothstep(front - 2.6, front - .5, vU.x);
        float hair = nn(vec2(vU.x * 2.6 - uK * 3. + uSeed, vU.y * 24. + uSeed * 7.)) * .65 + nn(vec2(vU.x * 7. + uSeed, vU.y * 60.)) * .35, edge = pow(vU.y, 4.) * smoothstep(1., .97, vU.y) * (.35 + hair * .9);
        float body = smoothstep(uK * .95 + .1, uK * .95 + .5, hair) * vU.y * vU.y, k = lead * tail * pow(1. - uK, 1.3);
        gl_FragColor = vec4((uC * body * 2.2 + mix(uC * 2.4, vec3(4.), .5) * edge * pow(1. - uK, 2.4)) * k, 1.); }` })); m.frustumCulled = false; m.visible = false; g.add(m); return { m, u }; });
  g.set = (s) => { let n = 0; for (const e of events) { const k = (s - e.t) / (e.long || .3); if (k < 0 || k >= 1) continue; if (n >= pool) break; const { m, u } = sets[n++]; m.visible = true; m.position.copy(e.at); m.quaternion.copy(e.turn); u.uK.value = k; u.uR.value = e.size; u.uSweep.value = e.sweep || 2.6; u.uSeed.value = e.t * 13.7 % 10; u.uC.value.copy(col(e.hex)); } for (; n < pool; n++) sets[n].m.visible = false; };
  return g;
}

// ---- Where he was: his outline, left standing in the air for a moment. shape() is asked for the first time it's wanted ----
export const outline = (root) => {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), n3 = new THREE.Matrix3(), P = [], Q = [], I = [];
  (function walk(o) {
    if (!o.visible) return; const g = o.geometry, mat = o.material;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(mat) && !mat.transparent && g.attributes.normal) { m.multiplyMatrices(back, o.matrixWorld); n3.getNormalMatrix(m); const p = g.attributes.position, q = g.attributes.normal, from = P.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(n3).normalize(); Q.push(v.x, v.y, v.z); } if (g.index) for (let i = 0; i < g.index.count; i++) I.push(from + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(from + i); }
    o.children.forEach(walk);
  })(root);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); return g;
};
export function ghosts(hex, where, { many = 8, every = .026 } = {}) {
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(many), 1), o = new THREE.Object3D();
  const first = new THREE.BufferGeometry(); first.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9), 3)); first.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(9), 3)); first.setAttribute("aK", fade);
  const m = new THREE.InstancedMesh(first, new THREE.ShaderMaterial({ ...LIGHT, side: THREE.FrontSide, uniforms: { uC: { value: col(hex) } }, vertexShader: `attribute float aK; varying float vK; varying vec3 vN, vV; void main() { mat4 q = modelViewMatrix * instanceMatrix; vec4 e = q * vec4(position, 1.); vN = normalize(mat3(q) * normal); vV = normalize(-e.xyz); vK = aK; gl_Position = projectionMatrix * e; }`, fragmentShader: `varying float vK; varying vec3 vN, vV; uniform vec3 uC; void main() { float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.7); gl_FragColor = vec4(uC * (f * .75 + .3) * vK, 1.); }` }), many);
  m.frustumCulled = false; m.count = 0; m.visible = false; let had = false;
  m.dress = (geometry) => { if (had) return; had = true; geometry.setAttribute("aK", fade); m.geometry = geometry; };
  m.bare = () => !had;
  m.set = (s) => {
    let n = 0; if (had) for (let j = 0, q = Math.floor(s / every) * every; j < many; j++, q -= every) { const age = (s - q) / (many * every), w = where(q); if (!w || age < .06 || age > 1) continue; o.position.copy(w.p); o.quaternion.copy(w.turn); o.scale.setScalar(w.size); o.updateMatrix(); m.setMatrixAt(n, o.matrix); fade.array[n++] = (1 - age) ** 1.6 * w.k; }
    m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; fade.needsUpdate = true; }
  };
  return m;
}

// ---- The line somebody went along: a ribbon of light, head to knee, as long as the last fifth of a second. where(s) gives his feet, his up, his size and how fast ----
export function wake(hex, where, { K = 30, step = .0075 } = {}) {
  const M = 5, p = new Float32Array((K + 1) * M * 3), a = new Float32Array((K + 1) * M * 2), ix = []; for (let i = 0; i < K; i++) for (let m = 0; m < M - 1; m++) { const q = i * M + m; ix.push(q, q + 1, q + M, q + 1, q + M + 1, q + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aA", new THREE.BufferAttribute(a, 2)); g.setIndex(ix); const v = new THREE.Vector3(), was = new THREE.Vector3();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uC: { value: col(hex) }, uS: { value: 0 } }, vertexShader: `attribute vec2 aA; varying vec2 vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `${GRAIN} varying vec2 vA; uniform vec3 uC; uniform float uS; void main() { float y = vA.y, n = nn(vec2(vA.x * 5. - uS * 9., y * 22.)), s = smoothstep(.45, .95, n + .1), mid = smoothstep(0., .25, y) * smoothstep(1., .7, y); gl_FragColor = vec4((uC * (.1 + s * 1.5) + vec3(1.6) * s * s * s) * vA.x * mid, 1.); }` })); mesh.frustumCulled = false; mesh.visible = false;
  mesh.set = (s) => { let some = false; for (let j = 0; j <= K; j++) { const w = where(s - j * step), k = (1 - j / K) ** 1.5 * w.k * Math.min(1, j / 4); if (k > .02) some = true; for (let m = 0; m < M; m++) { v.copy(w.p).addScaledVector(w.u, (.1 + .68 * m / (M - 1)) * w.size); v.toArray(p, (j * M + m) * 3); a[(j * M + m) * 2] = k; a[(j * M + m) * 2 + 1] = m / (M - 1); } } was.copy(v); mesh.visible = some; if (some) { mesh.material.uniforms.uS.value = s; g.attributes.position.needsUpdate = g.attributes.aA.needsUpdate = true; } };
  return mesh;
}

// ---- What comes up off the floor when somebody lands on it, or leaves it: { t, at, size } ----
export function dust(events, { pool = 5, long = .8 } = {}) {
  const g = new THREE.Group(), geo = new THREE.CylinderGeometry(1, 1, 1, 48, 5, true).translate(0, .5, 0), sets = Array.from({ length: pool }, () => { const u = { uK: { value: 0 }, uSeed: { value: 0 } }, m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `uniform float uK; varying vec2 vU; void main() { vU = uv; float out_ = 1. - pow(1. - uK, 3.), r = .12 + out_ * (.88 + uv.y * .22), h = uv.y * (.1 + .16 * out_); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * r, h, position.z * r, 1.); }`,
    fragmentShader: `${GRAIN} varying vec2 vU; uniform float uK, uSeed; void main() { float n = nn(vec2(vU.x * 26. + uSeed, vU.y * 2.2 - uK * 1.5)) * .6 + nn(vec2(vU.x * 60. - uSeed, vU.y * 5. - uK * 3.)) * .4, a = smoothstep(.34 + uK * .4, .9, n) * smoothstep(1., .3, vU.y) * smoothstep(0., .3, vU.y) * pow(1. - uK, 1.7); gl_FragColor = vec4(mix(vec3(.3, .32, .42), vec3(1.5, 1.3, 1.15), pow(1. - uK, 9.)), a * .42); }` })); m.frustumCulled = false; m.visible = false; g.add(m); return { m, u }; });
  g.set = (s) => { let n = 0; for (const e of events) { const k = (s - e.t) / long; if (k < 0 || k >= 1) continue; if (n >= pool) break; const { m, u } = sets[n++]; m.visible = true; m.position.copy(e.at); m.scale.setScalar(e.size); u.uK.value = clamp(k); u.uSeed.value = e.t * 3.1 % 9; } for (; n < pool; n++) sets[n].m.visible = false; };
  return g;
}

// Something thrown: where it is after a while, coming down once, hopping once, and then lying as it's told. from and v are [x, y, z]; lie is how it ends up.
export const tossed = (age, { from, v, turn, lie, floor = .07, g = 9 }, o) => {
  const a = Math.max(0, age), down = (v[1] + Math.sqrt(v[1] * v[1] + 2 * g * Math.max(0, from[1] - floor))) / g, up = v[1] * .28 + .5, hop = 2 * up / g, over = a - down, slide = over > 0 ? down + (1 - Math.exp(-over * 5)) * .1 : a;
  o.position.set(from[0] + v[0] * slide, a < down ? from[1] + v[1] * a - g * a * a / 2 : floor + (over < hop ? up * over - g * over * over / 2 : 0), from[2] + v[2] * slide);
  const s = clamp((a - down * .55) / (down * .45 + hop)), k = s * s * (3 - 2 * s); o.rotation.set(turn[0] * Math.min(a, down) * (1 - k) + lie[0] * k, turn[1] * Math.min(a, down) * (1 - k) + lie[1] * k, turn[2] * Math.min(a, down) * (1 - k) + lie[2] * k); return o;
};
