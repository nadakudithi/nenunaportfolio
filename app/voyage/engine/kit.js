import * as THREE from "three";

// Shared odds and ends: noise for the shaders, lofted shapes, easing.

export const T = { value: 0 };            // seconds, for every shader
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const rand = (n) => { const x = Math.sin(n * 78.233 + 4.7) * 43758.5453; return x - Math.floor(x); };
export const col = (hex) => new THREE.Color(hex);

export const NOISE = `
  float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  const mat3 TURN = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);
  float fbm(vec3 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = TURN * p * 2.02; a *= .5; } return v; }
  float fbm3(vec3 p) { float v = 0., a = .5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = TURN * p * 2.02; a *= .5; } return v; }
  float ridge(vec3 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { float n = 1. - abs(noise(p) * 2. - 1.); v += a * n * n; p = TURN * p * 2.1; a *= .5; } return v; }
`;

// A body lofted along z: rings of [z, halfWidth, halfHeight, x, y, squareness].
export function loft(rings, seg = 32) {
  const pos = [], index = [], uv = [];
  rings.forEach(([z, rx, ry, cx = 0, cy = 0, e = 2], r) => {
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(cx + rx * Math.sign(c) * Math.abs(c) ** (2 / e), cy + ry * Math.sign(s) * Math.abs(s) ** (2 / e), z);
      uv.push(i / seg, r / (rings.length - 1));
    }
  });
  const forward = rings[rings.length - 1][0] > rings[0][0];
  const w = seg + 1;
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * w + i, b = a + 1, c = a + w, d = c + 1;
    if (forward) index.push(a, b, c, b, d, c); else index.push(a, c, b, b, c, d);
  }
  [0, rings.length - 1].forEach((r, end) => {
    const [z, , , cx = 0, cy = 0] = rings[r];
    const c = pos.length / 3; pos.push(cx, cy, z); uv.push(.5, end);
    for (let i = 0; i < seg; i++) { const a = r * w + i; if ((end === 1) === forward) index.push(c, a, a + 1); else index.push(c, a + 1, a); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export const mesh = (geometry, material, at = [0, 0, 0], rot = [0, 0, 0], scale = 1) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at); m.rotation.set(...rot);
  if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale);
  return m;
};
export const glow = (hex, power = 1) => new THREE.MeshBasicMaterial({ color: col(hex).multiplyScalar(power) });

// Lots of one thing. place(i, object) positions each.
export const swarm = (geometry, material, count, place) => {
  const m = new THREE.InstancedMesh(geometry, material, count);
  const o = new THREE.Object3D();
  m.frustumCulled = false;
  m.arrange = (fn) => { for (let i = 0; i < count; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); fn(i, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
  if (place) m.arrange(place);
  return m;
};

// A soft round light that always faces us.
const flareGeometry = new THREE.PlaneGeometry(1, 1);
export const flare = (hex, size, power = 1, rays = 0) => {
  const m = new THREE.Mesh(flareGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: col(hex) }, uP: { value: power }, uR: { value: rays }, uSize: { value: size }, uT: T },
    vertexShader: `uniform float uSize; varying vec2 v; void main() { v = position.xy * 2.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 v; uniform vec3 uC; uniform float uP, uR, uT; void main() { float r = length(v); float a = atan(v.y, v.x); float s = pow(max(0., 1. - r), 3.) + .012 / (r * r + .012) * max(0., 1. - r); s += uR * pow(max(0., 1. - r), 2.) * (.5 + .5 * sin(a * 5. + uT * .2)) * (.5 + .5 * sin(a * 9. - uT * .13)); gl_FragColor = vec4(uC * s * uP, 1.); }`
  }));
  m.frustumCulled = false;
  return m;
};

// Words drawn to a canvas (for the hull, and to sample star positions from).
export function drawWords(rows, { size = 200, width = 2048, height = 512, font = "Unbounded", weight = 800, color = "#fff" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `${weight} ${size}px "${font}", "Arial Black", sans-serif`;
  rows.forEach((row, i) => c.fillText(row, width / 2, height / 2 + (i - (rows.length - 1) / 2) * size * 1.08));
  return canvas;
}

export const disposeAll = (root) => root.traverse((o) => {
  o.geometry?.dispose();
  [].concat(o.material || []).forEach((m) => { Object.values(m.uniforms || {}).forEach((u) => u.value?.isTexture && u.value.dispose()); m.map?.dispose(); m.dispose(); });
});
