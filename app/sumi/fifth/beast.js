/*
  The dragon. A spine of 512 points, worked out afresh each frame from wherever it's flying,
  and everything else hangs off that: the body, the fins, the mane, the whiskers, the legs.
  On the page it's lying flat (uFlat), and is only a line.
*/
import * as THREE from "three";
import { inkMaterial } from "./stage";

const N = 512, V = THREE.Vector3;
const SPINE = /* glsl */`
uniform sampler2D uSpine; uniform float uLong, uFlatTo, uGrow, uTail, uFat, uRoad; const float N = 512.;
vec3 row(float u, float r) { float x = clamp(u, 0., 1.) * (N - 1.), i = floor(x), f = x - i; return mix(texelFetch(uSpine, ivec2(int(i), int(r)), 0).xyz, texelFetch(uSpine, ivec2(int(min(i + 1., N - 1.)), int(r)), 0).xyz, f); }
float flatAt(float u) { return smoothstep(uFlatTo, uFlatTo + .12, u); }
// How thick he is, s from the nose, in the same units as the world.
float girth(float s) { float e = max(0., uLong - s); return (.97 + .42 * smoothstep(2., 14., s)) * smoothstep(0., uTail, e) * (.62 + .38 * smoothstep(uTail * .6, uTail * 1.6, e)) * uFat + .03; }
`;
const HIDE = /* glsl */`
vec3 hide(vec3 n, vec3 v, float along, float speck, float lift) {
  float lit = dot(n, uLight) * .5 + .5, rim = pow(1. - max(0., dot(n, v)), 2.6), dry = noise(vec2(along * 1.3, speck * 26.)) * .6 + noise(vec2(along * 5., speck * 70.)) * .4;
  float t = .035 + .045 * smoothstep(.45, .8, lit) + lift; t += smoothstep(.76, 1.02, lit + (dry - .5) * .6) * .34; t += rim * (.12 + .3 * uNight) * smoothstep(.3, .7, dry + .2); return vec3(t, t * .99, t * .965);
}`;

export function createBeast(parts) {
  const group = new THREE.Group(), data = new Float32Array(N * 3 * 4), spine = new THREE.DataTexture(data, N, 3, THREE.RGBAFormat, THREE.FloatType); spine.needsUpdate = true;
  const U = { uSpine: { value: spine }, uLong: { value: 70 }, uFlatTo: { value: 1 }, uGrow: { value: 1 }, uTail: { value: 16 }, uMouth: { value: 0 }, uHeat: { value: 0 }, uInk: { value: 1 }, uFat: { value: 1 }, uRoad: { value: -99 } };
  const add = (geometry, material, parent = group) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; parent.add(m); return m; };

  // Body: rings along the spine. a = 0 is his back.
  { const R = 820, S = 20, u = [], a = [], ix = []; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { u.push(i / R); a.push(j / S * Math.PI * 2); if (i < R && j < S) { const k = i * (S + 1) + j; ix.push(k, k + 1, k + S + 1, k + 1, k + S + 2, k + S + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(u.length * 3), 3)); g.setAttribute("aU", new THREE.Float32BufferAttribute(u, 1)); g.setAttribute("aA", new THREE.Float32BufferAttribute(a, 1)); g.setIndex(ix);
    add(g, inkMaterial({ side: THREE.DoubleSide, uniforms: U, vertex: SPINE + `in float aU, aA; out vec3 vN, vP; out float vS, vA, vD, vF, vG;
      void main() {
        float u = aU * uGrow, s = 1.5 + aU * (uLong - 1.5); vec3 p = row(aU, 0.), up = row(aU, 1.), side = row(aU, 2.); float r = girth(s), f = flatAt(aU), c = cos(aA), q = sin(aA);
        vec3 n = up * c + side * q; float R = r * (1. + .05 * (1. - abs(c)));
        // Lying on the page: pressed flat, with the ragged edge of a dry brush.
        float rag = (noise(vec2(s * .8, step(0., q) * 9.)) - .5) * .22 + (noise(vec2(s * 7., step(0., q) * 5. + 3.)) - .5) * .1 * smoothstep(8., 50., s); vec3 flatP = p + side * q * r * (1.15 + rag) + up * .02;
        vec3 w = mix(p + n * R, flatP, f); if (aU > uGrow) w = row(uGrow, 0.);
        vN = normalMatrix * n; vec4 m = viewMatrix * vec4(w, 1.); vP = w; vS = s; vA = aA; vD = -m.z; vF = f; vG = r; gl_Position = projectionMatrix * m;
      }`, fragment: HIDE + `in vec3 vN, vP; in float vS, vA, vD, vF, vG; uniform float uInk;
      void main() {
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 wn = n * mat3(viewMatrix), v = normalize(cameraPosition - vP); float belly = smoothstep(.62, .5, abs(vA - 3.14159));
        // Scales, laid like roof tiles, pointing at the tail.
        float K = 16., rows = 1.55; vec2 q = vec2(vA / 6.28318 * K, vS * rows); float best = 9., tone = 0.; vec2 id = vec2(0.);
        for (int j = 0; j < 2; j++) { float y = floor(q.y) - 1. + float(j); float sh = mod(y, 2.) * .5; vec2 c = vec2(floor(q.x + sh) + .5 - sh, y); vec2 d = (q - c) * vec2(1., .43); float k = length(d); if (k < .62) { best = k; id = c; break; } }
        float w = max(fwidth(q.y), fwidth(q.x)) * 1.1, near = 1. - smoothstep(.22, .75, w), edge = smoothstep(.62 - .1 - w * .7, .62 - .03, best) * near, shade = hash(mod(id, vec2(K, 512.)));
        float grain = noise(vec2(vS * 9., vA * 14.));
        vec3 c = hide(wn, v, vS, vA / 6.28318 * 3., .035 * shade * near);
        c = mix(c, vec3(.66, .65, .62), edge * smoothstep(.2, .55, grain + .2 * shade) * .82 * (1. - belly));
        // Belly plates.
        float band = abs(fract(vS * .95) - .5) * 2.; c = mix(c, vec3(.36, .355, .34) * (.6 + .5 * grain), belly * .75); c = mix(c, vec3(.05), belly * smoothstep(.82, .93, band) * near);
        c += uFlash * .25; vec3 wetInk = vec3(.05) + .06 * noise(vec2(vS * 1.2, vA * 3.)) ; float dry = vF * smoothstep(.5, 1., vS / 60.) ; c = mix(c, wetInk, vF);
        if (vF > .5 && noise(vec2(vS * .7, sin(vA) * 16.)) < dry * .62) discard;
        oColor = vec4(fade(c, vD, vP.y + 400. * vF), 0.); info(n, vD, thin(vD) * mix(1., .0, vF));
      }` }));
  }
  // Fins down his back.
  { const n = 210, g = new THREE.InstancedBufferGeometry(), q = [], ix = [], S = 5; for (let i = 0; i <= S; i++) { q.push(0, i / S, 0, 1, i / S, 0); if (i < S) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    g.setAttribute("position", new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.instanceCount = n; g.setAttribute("aI", new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => (i + .5) / n), 1));
    add(g, inkMaterial({ side: THREE.DoubleSide, uniforms: U, vertex: SPINE + `in float aI; out vec3 vN, vP; out float vD, vT;
      void main() { float s0 = 6.9 + aI * (uLong - 8.5), t = position.y, r = girth(s0), h = (1.05 + .5 * hash(vec2(aI * 91., 3.))) * r * (.55 + .45 * smoothstep(3., 12., s0)) * mix(.16, 1., smoothstep(2.5, 8., abs(s0 - uRoad))); float s = s0 + (position.x - .3) * mix(.86, .0, t) + t * t * h * .95, u = clamp((s - 1.5) / (uLong - 1.5), 0., 1.);
        vec3 up = row(u, 1.), side = row(u, 2.), p = row(u, 0.); float wave = sin(uTime * 4. - s0 * .9) * .16 * t * t; vec3 w = p + up * (r * .92 + t * h) + side * (wave + (position.x - .5) * .0); w = mix(w, p, step(uFlatTo + .02, u)); if (u > uGrow) w = p;
        vN = normalMatrix * side; vP = w; vT = t; vec4 m = viewMatrix * vec4(w, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
      fragment: `in vec3 vN, vP; in float vD, vT; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float t = mix(.05, .3, vT * vT) + uFlash * .3; oColor = vec4(fade(vec3(t), vD, vP.y), 0.); info(n, vD, thin(vD)); }` }));
  }
  // Hair: the mane, the tail's plume, tufts at the elbows. All of it streams back along the body.
  const hair = (list, colour) => { const n = list.length, S = 14, g = new THREE.InstancedBufferGeometry(), q = [], ix = []; for (let i = 0; i <= S; i++) { q.push(-1, i / S, 0, 1, i / S, 0); if (i < S) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    g.setAttribute("position", new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.instanceCount = n; g.setAttribute("aH", new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.setAttribute("aK", new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i), 1));
    return add(g, inkMaterial({ side: THREE.DoubleSide, uniforms: U, vertex: SPINE + `in vec4 aH; in float aK; out vec3 vN, vP; out float vD, vT, vK;   // aH: where from (s; past the tail if negative), angle, length, width
      vec3 at(float t) { float s0 = aH.x < 0. ? uLong + aH.x : aH.x, s = s0 + t * aH.z, u = (s - 1.5) / (uLong - 1.5), k = hash(vec2(aK, 2.)); vec3 p, up, side;
        if (u < 0.) { vec3 a = row(0., 0.), b = row(.004, 0.); p = a + normalize(a - b) * (1.5 - s); up = row(0., 1.); side = row(0., 2.); } else if (u > 1.) { vec3 a = row(1., 0.), b = row(.99, 0.); p = a + normalize(a - b) * (s - uLong); up = row(1., 1.); side = row(1., 2.); } else { p = row(u, 0.); up = row(u, 1.); side = row(u, 2.); }
        float a = aH.y + sin(uTime * (2.4 + k) - t * 4. + aK) * .22 * t, r = girth(s0) * .8 + (aH.x < 0. ? .0 : .15) + t * (.5 + k * 1.5) * aH.z * .2 + sin(uTime * 5. - t * 7. + aK * 2.) * .16 * t; return p + (up * cos(a) + side * sin(a)) * r; }
      void main() { float t = position.y; vec3 a = at(t), b = at(min(1., t + .06)), d = normalize(b - a + 1e-5), e = normalize(cross(d, cameraPosition - a)); float w = aH.w * (1. - t) * (.35 + 1.3 * sin(min(1., t * 1.3 + .22) * 3.1416)); vec3 P = a + e * position.x * w; float u = (max(aH.x, 1.5) - 1.5) / uLong; if (aH.x < 0.) u = .97; if (u > uFlatTo || u > uGrow) P = a;
        vN = normalMatrix * normalize(cross(e, d)); vP = P; vT = t; vK = position.x; vec4 m = viewMatrix * vec4(P, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
      fragment: `in vec3 vN, vP; in float vD, vT, vK; void main() { float s = noise(vec2(vK * 3.5, vT * 5.)); vec3 c = mix(${colour}, vec3(.62, .61, .58), smoothstep(.62, .8, s) * .55); c += uFlash * .2; oColor = vec4(fade(c, vD, vP.y), 0.); info(vec3(0., 0., 1.), vD, thin(vD) * .92); }` })); };
  { const r = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, L = [];
    for (let i = 0; i < 92; i++) { const a = (r(i, 1) - .5) * 4.4; L.push([.25 + r(i, 2) * 2.3, a, Math.abs(a) < .75 ? 1.5 + r(i, 3) * .9 : 2.4 + r(i, 3) * 3.6 * (1.1 - Math.abs(a) * .22), .09 + r(i, 4) * .13]); }
    for (let i = 0; i < 26; i++) L.push([-(1.2 + r(i, 5) * 6), r(i, 6) * 6.283, 5 + r(i, 7) * 6, .12 + r(i, 8) * .17]);
    for (const s of [10.6, 31]) for (let i = 0; i < 14; i++) L.push([s + r(i, 9) * 1.4, (i % 2 ? 1 : -1) * (1.5 + r(i, 10) * .7), 2.2 + r(i, 11) * 2.4, .1 + r(i, 12) * .1]); hair(L, "vec3(.05)"); }

  // The head: skull, a jaw on a hinge, a red tongue, eyes, whiskers.
  const head = new THREE.Group(), hinge = new THREE.Group(), brow = new THREE.Group(); group.add(head); head.add(hinge, brow);
  const skin = (extra = {}) => inkMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...extra }, vertex: `in float kind; out vec3 vN, vP, vL; out float vK, vD; void main() { vN = normalMatrix * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = position; vK = kind; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragment: HIDE + `in vec3 vN, vP, vL; in float vK, vD; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 wn = n * mat3(viewMatrix), v = normalize(cameraPosition - vP), c = hide(wn, v, vL.z * 1.5 + vL.x, vL.y + abs(vL.x), 0.);
      // Wrinkles, drawn round the muscles.
      float w = noise(vec2(length(vL.xy - vec2(0., .4)) * 9., vL.z * 2.4)), r = abs(fract(vL.z * 1.9 + w * .8) - .5); c = mix(c, vec3(.5, .49, .47), smoothstep(.06, .0, r) * smoothstep(.45, .75, noise(vL.xz * 5. + vL.y * 3.)) * .55);
      float lit = dot(wn, uLight) * .5 + .5; if (vK > .5 && vK < 1.5) c = vec3(.86, .845, .8) * (.5 + .5 * smoothstep(.15, .7, lit + (noise(vL.yz * vec2(7., 9.)) - .5) * .4)); if (vK > 1.5) c = vec3(.5, .09, .06) * (.35 + .75 * lit);
      c += uFlash * .2; oColor = vec4(fade(c, vD, vP.y), 0.); info(n, vD, thin(vD)); }` });
  const hideMat = skin(); add(parts.skull, hideMat, head); hinge.position.set(0, -.2, -.45); add(parts.jaw, hideMat, hinge); const tongue = add(parts.tongue, hideMat, hinge); tongue.position.set(0, -.18, -.1);
  const eyeMat = inkMaterial({ uniforms: { ...U, uLook: { value: new V(0, 0, 1) }, uLid: { value: 0 } }, vertex: `out vec3 vN, vL; out float vD; void main() { vL = normalize(position); vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragment: `in vec3 vN, vL; in float vD; uniform vec3 uLook; uniform float uLid; void main() { float d = acos(clamp(dot(normalize(vL), normalize(uLook)), -1., 1.)); vec3 c = mix(vec3(.93, .9, .84), vec3(.82, .13, .07), smoothstep(1.02, .96, d)); c = mix(c, vec3(.03), smoothstep(.5, .45, d * (1. + 1.4 * abs(vL.x) * .2))); if (length(vL - normalize(uLook + vec3(.2, .4, .1))) < .24) c = vec3(1.); if (vL.y > 1. - uLid * 2.) c = vec3(.06); oColor = vec4(c, 0.); info(normalize(vN), vD, 1.); }` });
  const ball = new THREE.SphereGeometry(.225, 20, 14), eyes = [1, -1].map((s) => { const e = add(ball, eyeMat, head); e.position.set(s * .67, .63, .44); return e; });
  // Whiskers: out from the nose, then pulled back by the wind.
  { const g = new THREE.InstancedBufferGeometry(), S = 40, q = [], ix = []; for (let i = 0; i <= S; i++) { q.push(-1, i / S, 0, 1, i / S, 0); if (i < S) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } g.setAttribute("position", new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.instanceCount = 6;
    g.setAttribute("aW", new THREE.InstancedBufferAttribute(new Float32Array([1, 10.5, .06, 0, -1, 10.5, .06, 0, .62, 3.2, .07, 1, -.62, 3.2, .07, 1, .3, 2.8, .08, 2, -.3, 2.8, .08, 2]), 4));
    add(g, inkMaterial({ side: THREE.DoubleSide, uniforms: U, vertex: SPINE + `in vec4 aW; out vec3 vN, vP; out float vD;
      vec3 at(float t) { float s = sign(aW.x), k = t * aW.y; vec3 p = aW.w < .5 ? vec3(.5, .22, 2.05) : aW.w < 1.5 ? vec3(.62, -.2, 1.1) : vec3(.18, -.95, 1.9); p.x *= s;
        if (aW.w < .5) p += vec3(s * (1.5 * (1. - exp(-k * .8)) + k * .1), .75 * sin(min(k, 3.) * .8) - k * .02, .9 * (1. - exp(-k * 1.6)) - k * .82 * smoothstep(.4, 3., k)); else p += vec3(s * k * .18 * abs(aW.x) * 2., -k * .32 * (1. - t * .6), -k * .8 * smoothstep(0., .5, t));
        float ph = uTime * 3.6 - k * 1.15 + aW.x * 2.; p += vec3(sin(ph) * .3, cos(ph * .83) * .34, 0.) * smoothstep(.05, .8, t) * (aW.w < .5 ? 1.7 : .7); return (modelMatrix * vec4(p, 1.)).xyz; }
      void main() { float t = position.y; vec3 a = at(t), b = at(t + .02), d = normalize(b - a), e = normalize(cross(d, cameraPosition - a)); float w = aW.z * (1. - t * .85) * length(modelMatrix[0].xyz); vec3 P = a + e * position.x * w; vN = normalMatrix * cross(e, d); vP = P; vec4 m = viewMatrix * vec4(P, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
      fragment: `in vec3 vN, vP; in float vD; void main() { oColor = vec4(fade(vec3(.05 + uFlash * .3), vD, vP.y), 0.); info(vec3(0., 0., 1.), vD, thin(vD) * .95); }` }), head); }
  const legs = [[9.6, 1], [9.6, -1], [30, 1], [30, -1]].map(([s, side], i) => { const m = add(parts.leg, skin()); m.userData = { s, side, i }; m.matrixAutoUpdate = false; return m; });

  const P = new V(), T = new V(), Up = new V(), S = new V(), Q = new V(), M = new THREE.Matrix4(), Z = new V(), pts = Array.from({ length: N }, () => new V()), ups = Array.from({ length: N }, () => new V(0, 1, 0)), sides = Array.from({ length: N }, () => new V(1, 0, 0)), frame = { p: new V(), t: new V(), up: new V(), side: new V() };
  const api = {
    group, head, eyes, U, pts, ups, sides, eye: eyeMat.uniforms, mood: { mouth: 0, blink: 0, look: new V(0, 0, 1), turn: 0, nod: 0, size: 1 },
    // where(s, out) puts a point s behind the nose; tilt(s) is which way his back faces there.
    pose(time, long, where, tilt, wiggle = 1) {
      U.uLong.value = long;
      for (let i = 0; i < N; i++) { const s = 1.5 + i / (N - 1) * (long - 1.5); where(s, pts[i]); }
      for (let i = 0; i < N; i++) { T.subVectors(pts[Math.max(0, i - 1)], pts[Math.min(N - 1, i + 1)]).normalize(); tilt(1.5 + i / (N - 1) * (long - 1.5), Up); S.crossVectors(Up, T).normalize(); Up.crossVectors(T, S).normalize(); ups[i].copy(Up); sides[i].copy(S); }
      // A living thing is never straight.
      for (let i = 0; i < N; i++) { const s = i / (N - 1) * long, k = wiggle * Math.min(1, s / 12); pts[i].addScaledVector(ups[i], Math.sin(s * .21 - time * 1.7) * .62 * k).addScaledVector(sides[i], Math.sin(s * .16 - time * 1.25 + 1) * .8 * k); }
      for (let i = 0; i < N; i++) { const a = i * 4, b = (N + i) * 4, c = (N * 2 + i) * 4; data[a] = pts[i].x; data[a + 1] = pts[i].y; data[a + 2] = pts[i].z; data[b] = ups[i].x; data[b + 1] = ups[i].y; data[b + 2] = ups[i].z; data[c] = sides[i].x; data[c + 1] = sides[i].y; data[c + 2] = sides[i].z; } spine.needsUpdate = true;
      const f = api.at(1.5), m = api.mood, fat = U.uFat.value; head.scale.setScalar(Math.max(.001, fat * m.size)); M.makeBasis(f.side, f.up, f.t); head.quaternion.setFromRotationMatrix(M); head.position.copy(f.p).addScaledVector(f.t, 1.5 * fat * m.size); head.rotateY(m.turn); head.rotateX(m.nod + Math.sin(time * 1.7) * .05 * wiggle);
      hinge.rotation.x = m.mouth * .62 + Math.sin(time * 1.3) * .02; tongue.rotation.x = -m.mouth * .24 + Math.sin(time * 5) * .05 * m.mouth; eyeMat.uniforms.uLook.value.copy(m.look); eyeMat.uniforms.uLid.value = m.blink;
      for (const l of legs) { const { s, side, i } = l.userData, f = api.at(s), sw = Math.sin(time * 1.7 - i * 1.4) * .22; l.visible = (s - 1.5) / long < U.uFlatTo.value && (s - 1.5) / long < U.uGrow.value; M.makeBasis(Q.copy(f.side).multiplyScalar(side), f.up, f.t); l.matrix.copy(M); l.matrix.multiply(M.makeRotationX(sw - .1)); l.matrix.scale(Z.set(fat, fat, fat)); l.matrix.setPosition(Z.copy(f.p).addScaledVector(f.side, side * .75 * fat).addScaledVector(f.up, -.5 * fat)); }
    },
    at(s, out = frame) { const x = Math.min(N - 1.001, Math.max(0, (s - 1.5) / (U.uLong.value - 1.5) * (N - 1))), i = Math.floor(x), k = x - i; out.p.lerpVectors(pts[i], pts[i + 1], k); out.up.lerpVectors(ups[i], ups[i + 1], k).normalize(); out.side.lerpVectors(sides[i], sides[i + 1], k).normalize(); out.t.subVectors(pts[i], pts[i + 1]).normalize(); return out; },
    girth(s) { const e = Math.max(0, U.uLong.value - s), st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, t = U.uTail.value; return (.97 + .42 * st(2, 14, s)) * st(0, t, e) * (.62 + .38 * st(t * .6, t * 1.6, e)) * U.uFat.value + .03; }
  };
  return api;
}
