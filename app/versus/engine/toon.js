import * as THREE from "three";

/*
  The look: flat printed colour, an ink line round everything, halftone dots
  where light turns to shadow, and one hard ink shadow on the floor.

  Colours are authored in sRGB and written out untouched, so a hex here is the
  hex on screen. Every material reads the shared set G, which the stage fills
  in from a round's palette just before it draws that round.
*/

export const G = {
  uTime: { value: 0 },
  uDpr: { value: 1 },
  uKey: { value: new THREE.Vector3(.45, .8, .5).normalize() },
  uTint: { value: new THREE.Color("#5560a0") },
  uRim: { value: new THREE.Color("#ffffff") },
  uInk: { value: new THREE.Color("#14141c") },
  uCast: { value: new THREE.Color("#14141c") },
  uFog: { value: new THREE.Color("#ffffff") },
  uFogR: { value: new THREE.Vector2(14, 60) }
};

const tmpColor = new THREE.Color();
export const rgb = (hex) => { tmpColor.set(hex); return [tmpColor.r, tmpColor.g, tmpColor.b]; };

export const HALFTONE = `
  float halftone(vec2 frag, float amount, float size) {
    vec2 p = mat2(.7071, -.7071, .7071, .7071) * frag / size;
    vec2 g = fract(p) - .5;
    float r = sqrt(clamp(amount, 0., 1.)) * .76;
    return 1. - smoothstep(r - .09, r + .09, length(g));
  }
`;
export const NOISE = `
  float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 hash2(vec2 p) { return vec2(hash1(p), hash1(p + 17.3)); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 11.7; a *= .5; } return v; }
`;

// aM: metal, sequins, glow, flex. aS: smoothed normal, for an unbroken outline.
const VERTEX_HEAD = `
  attribute vec3 aC; attribute vec4 aM; attribute vec3 aS;
  uniform vec3 uWind; uniform float uFlap; uniform float uTime;
  vec3 bend(vec3 p) {
    float f = aM.w;
    if (f > 0.) {
      p += uWind * f * f;
      float w = sin(uTime * 6.5 - p.y * 11. + p.x * 7.) * f * uFlap;
      p.xz += vec2(w * .035, w * .06);
    }
    return p;
  }
  mat4 world() {
    #ifdef USE_INSTANCING
      return modelMatrix * instanceMatrix;
    #else
      return modelMatrix;
    #endif
  }
`;

const fillVertex = VERTEX_HEAD + `
  varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec4 vM; varying vec3 vP;
  void main() {
    vec3 p = bend(position);
    mat4 m = world();
    vec4 w = m * vec4(p, 1.);
    vN = mat3(m) * normal; vW = w.xyz; vM = aM; vP = position;
    vC = aC;
    #ifdef USE_INSTANCING_COLOR
      vC *= instanceColor.rgb;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const fillFragment = HALFTONE + `
  varying vec3 vN; varying vec3 vW; varying vec3 vC; varying vec4 vM; varying vec3 vP;
  uniform vec3 uKey, uTint, uRim, uInk, uFog, uFlash; uniform vec2 uFogR; uniform float uDpr, uTime, uFlashA;
  float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vW);
    float nv = max(dot(N, V), 0.);
    float l = dot(N, uKey) * .5 + .5;
    float sh = 1. - smoothstep(.36, .62, l);
    float d = halftone(gl_FragCoord.xy / uDpr, sh, 5.);
    vec3 col = mix(vC, vC * uTint, d);
    // Chrome: a bright sky, a dark horizon, a mid floor.
    if (vM.x > .01) {
      vec3 R = reflect(-V, N);
      float b = R.y + .12 * R.x;
      vec3 m = mix(vC * .45, vC * 1.05, smoothstep(-.7, -.05, b));
      m = mix(m, uInk, smoothstep(-.06, .0, b) * (1. - smoothstep(.1, .16, b)));
      m = mix(m, vec3(1.), smoothstep(.42, .47, b) * .92);
      m = mix(m, uRim, smoothstep(.86, .9, b) * .5);
      col = mix(col, m, vM.x);
    }
    // Sequins: little cells, each tipped its own way, so they glint as he moves.
    if (vM.y > .01) {
      vec3 c = floor(vP * vec3(58., 64., 58.));
      float a = h3(c);
      float tip = sin(a * 40. + dot(N, V) * 26. + dot(vW, vec3(5., 7., 5.)));
      col = mix(col, vec3(.86, .92, 1.), vM.y * smoothstep(.86, .97, tip) * (.35 + .65 * l));
      col += vM.y * .05 * a;
    }
    float rim = smoothstep(.62, .74, 1. - nv) * smoothstep(.3, .62, dot(N, normalize(vec3(-uKey.x, .55, -uKey.z))) * .5 + .5);
    col = mix(col, uRim, rim * .85 * (1. - vM.z));
    col = mix(col, vC, vM.z);
    float fog = smoothstep(uFogR.x, uFogR.y, distance(cameraPosition, vW));
    col = mix(col, uFog, fog);
    col = mix(col, uFlash, uFlashA);
    gl_FragColor = vec4(col, 1.);
  }
`;
const lineVertex = VERTEX_HEAD + `
  uniform float uLine; varying float vD;
  void main() {
    mat4 m = world();
    vec4 w = m * vec4(bend(position), 1.);
    vec3 n = normalize(mat3(m) * aS + 1e-5);
    float d = distance(cameraPosition, w.xyz);
    w.xyz += n * uLine * clamp(.35 + d * .13, .5, 4.);
    vD = d;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const lineFragment = `
  uniform vec3 uInk, uFog, uFlash; uniform vec2 uFogR; uniform float uFlashA; varying float vD;
  void main() {
    vec3 c = mix(uInk, uFog, smoothstep(uFogR.x, uFogR.y, vD));
    gl_FragColor = vec4(mix(c, uFlash, uFlashA), 1.);
  }
`;
// The cast shadow: the same body pressed flat onto the floor along the light.
const castVertex = VERTEX_HEAD + `
  uniform vec3 uKey; varying float vD;
  void main() {
    vec4 w = world() * vec4(bend(position), 1.);
    float h = max(w.y, 0.);
    w.xz -= uKey.xz / uKey.y * h;
    w.y = .012;
    vD = distance(cameraPosition, w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const castFragment = `
  uniform vec3 uCast, uFog; uniform vec2 uFogR; varying float vD;
  void main() { gl_FragColor = vec4(mix(uCast, uFog, smoothstep(uFogR.x, uFogR.y, vD)), 1.); }
`;

// One set of materials per character (each has its own wind and hit flash).
export function toonSet({ line = .0085 } = {}) {
  const own = {
    uWind: { value: new THREE.Vector3() }, uFlap: { value: 1 },
    uFlash: { value: new THREE.Color("#fff") }, uFlashA: { value: 0 }, uLine: { value: line }
  };
  const uniforms = { ...G, ...own };
  return {
    own,
    fill: new THREE.ShaderMaterial({ uniforms, vertexShader: fillVertex, fragmentShader: fillFragment, side: THREE.DoubleSide }),
    line: new THREE.ShaderMaterial({ uniforms, vertexShader: lineVertex, fragmentShader: lineFragment, side: THREE.BackSide }),
    cast: new THREE.ShaderMaterial({ uniforms, vertexShader: castVertex, fragmentShader: castFragment, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  };
}

// ---- Geometry ------------------------------------------------------------------
const key = (x, y, z) => Math.round(x * 2000) + "," + Math.round(y * 2000) + "," + Math.round(z * 2000);

// Collects primitives, paints each one, and merges them into one geometry.
export class Shape {
  constructor() { this.parts = []; }
  add(geometry, paint = {}, place = null) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (place) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...(place.at || [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.rot || [0, 0, 0]))),
        new THREE.Vector3(...(place.scale || [1, 1, 1]))
      );
      g.applyMatrix4(m);
    }
    if (paint.flat) g.computeVertexNormals();
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const n = pos.count;
    const color = new Float32Array(n * 3);
    const mat = new Float32Array(n * 4);
    const smooth = new Float32Array(n * 3);
    const base = rgb(paint.color || "#fff");
    const sums = new Map();
    for (let i = 0; i < n; i++) {
      const k = key(pos.getX(i), pos.getY(i), pos.getZ(i));
      let s = sums.get(k);
      if (!s) sums.set(k, s = [0, 0, 0]);
      s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i);
    }
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const c = typeof paint.paint === "function" ? rgb(paint.paint(x, y, z)) : base;
      color.set(c, i * 3);
      mat.set([paint.metal || 0, paint.sequin || 0, paint.glow || 0, typeof paint.flex === "function" ? paint.flex(x, y, z) : paint.flex || 0], i * 4);
      const s = sums.get(key(x, y, z));
      const l = Math.hypot(...s) || 1;
      smooth.set([s[0] / l, s[1] / l, s[2] / l], i * 3);
    }
    this.parts.push({ position: pos.array, normal: nor.array, aC: color, aM: mat, aS: smooth, n });
    g.dispose();
    return this;
  }
  box(w, h, d, paint, at, rot) { return this.add(new THREE.BoxGeometry(w, h, d), paint, { at, rot }); }
  ball(r, paint, at, scale) { return this.add(new THREE.SphereGeometry(r, 18, 12), paint, { at, scale }); }
  build() {
    const total = this.parts.reduce((a, p) => a + p.n, 0);
    const out = new THREE.BufferGeometry();
    [["position", 3], ["normal", 3], ["aC", 3], ["aM", 4], ["aS", 3]].forEach(([name, size]) => {
      const array = new Float32Array(total * size);
      let o = 0;
      this.parts.forEach((p) => { array.set(p[name], o); o += p.n * size; });
      out.setAttribute(name, new THREE.BufferAttribute(array, size));
    });
    out.computeBoundingSphere();
    return out;
  }
}

// A body lofted through rings: [y, halfWidth, halfDepth, x, z, squareness].
export function loft(rings, seg = 20) {
  const pos = [];
  const index = [];
  rings.forEach(([y, rx, rz, cx = 0, cz = 0, e = 2]) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2 + (seg <= 6 ? Math.PI / seg : 0);
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(cx + rx * Math.sign(c) * Math.abs(c) ** (2 / e), y, cz + rz * Math.sign(s) * Math.abs(s) ** (2 / e));
    }
  });
  const up = rings[rings.length - 1][0] > rings[0][0];
  const quad = (a, b, c, d) => (up ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c));
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      quad(r * seg + i, r * seg + j, (r + 1) * seg + i, (r + 1) * seg + j);
    }
  }
  const cap = (ring, flip) => {
    const [y, , , cx = 0, cz = 0] = rings[ring];
    const c = pos.length / 3;
    pos.push(cx, y, cz);
    for (let i = 0; i < seg; i++) {
      const a = ring * seg + i, b = ring * seg + (i + 1) % seg;
      if (flip) index.push(c, a, b); else index.push(c, b, a);
    }
  };
  cap(0, up);
  cap(rings.length - 1, !up);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// A curved sheet from a function (u, v) → [x, y, z], both 0…1.
export function sheet(fn, nu = 12, nv = 6) {
  const pos = [], index = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i;
    index.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// A painted shape as a drawable thing: fill, outline and (optionally) shadow.
export function solid(geometry, set, { cast = true, line = true } = {}) {
  const group = new THREE.Group();
  const add = (material, order) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
  };
  add(set.fill, 1);
  if (line) add(set.line, 1);
  if (cast) add(set.cast, 0);
  return group;
}

// Many copies of one shape (sheets, blocks, matches, embers).
export function crowd(geometry, set, count, { cast = false, line = true } = {}) {
  const group = new THREE.Group();
  const meshes = [set.fill, line && set.line, cast && set.cast].filter(Boolean).map((material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const o = new THREE.Object3D();
  group.set = (i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => {
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix();
    meshes.forEach((mesh) => mesh.setMatrixAt(i, o.matrix));
  };
  group.done = () => meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
  group.tint = (i, hex) => { meshes[0].setColorAt(i, tmpColor.set(hex)); };
  return group;
}

// A flat picture: photos, clips, lettering. crop = the picture's own aspect,
// box = the mesh's, so it fills the frame like object-fit: cover.
export function picture(texture, { transparent = false, crop = 1, box = 1, fog = true, glow = 0, tint = "#ffffff" } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uMap: { value: texture }, uFit: { value: new THREE.Vector2(crop, box) }, uAlpha: { value: 1 }, uFogOn: { value: fog ? 1 : 0 }, uSnow: { value: glow }, uCol: { value: new THREE.Color(tint) } },
    transparent, side: THREE.DoubleSide, depthWrite: !transparent,
    vertexShader: `varying vec2 vUv; varying float vD; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vD = distance(cameraPosition, w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: NOISE + `
      uniform sampler2D uMap; uniform vec2 uFit, uFogR; uniform vec3 uFog, uCol; uniform float uAlpha, uFogOn, uSnow, uTime; varying vec2 vUv; varying float vD;
      void main() {
        vec2 s = uFit.x > uFit.y ? vec2(uFit.y / uFit.x, 1.) : vec2(1., uFit.x / uFit.y);
        vec4 t = texture2D(uMap, (vUv - .5) * s + .5);
        t.rgb *= uCol;
        if (uSnow > 0.) {
          float n = hash1(floor(vUv * vec2(90., 62.)) + floor(uTime * 18.));
          t = mix(t, vec4(mix(vec3(.12, .05, .3), vec3(.75, .95, 1.), n), 1.), uSnow);
          t.rgb *= .9 + .1 * sin(vUv.y * 320.);
        }
        t.a *= uAlpha;
        if (t.a < .01) discard;
        t.rgb = mix(t.rgb, uFog, uFogOn * smoothstep(uFogR.x, uFogR.y, vD));
        gl_FragColor = t;
      }`
  });
}

export const loader = new THREE.TextureLoader();
export const loadPicture = (url) => {
  const t = loader.load(url);
  t.generateMipmaps = true;
  t.anisotropy = 4;
  return t;
};

// Lettering drawn to a texture.
export function letters(text, { font = "Dela Gothic One", size = 220, color = "#fff", stroke = "", strokeWidth = 0, pad = 40, gap = .98 } = {}) {
  const rows = String(text).split("\n");
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  const face = `${size}px "${font}", "Arial Black", sans-serif`;
  c.font = face;
  const width = Math.max(...rows.map((r) => c.measureText(r).width));
  canvas.width = Math.min(4096, Math.ceil(width + pad * 2));
  canvas.height = Math.ceil(size * gap * rows.length + size * .3 + pad * 2);
  c.font = face;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  rows.forEach((r, i) => {
    const y = pad + size * .65 + i * size * gap;
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = strokeWidth; c.strokeText(r, canvas.width / 2, y); }
    c.fillStyle = color;
    c.fillText(r, canvas.width / 2, y);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return { texture, aspect: canvas.width / canvas.height };
}
