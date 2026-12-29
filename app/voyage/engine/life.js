import * as THREE from "three";
import { bake } from "./bake";
import { NOISE, T, clamp, col, flare, glow, lerp, mesh, rand, smooth } from "./kit";
import { ringOf, world } from "./planets";
import { block, gloss, metal } from "./props";
import { rocks } from "./stone";
import { throws } from "./surface";
import { EXTRA, LONG } from "../content";

/*
  Everything else that's out there. None of it is the story; it's what makes
  each stop feel like somewhere, and gives the emptiness a near, a middle and a
  far. Each builder makes one kind of thing, as few draws as it can, with an
  update(time) that keeps it going by itself. At the bottom, what each stop gets.
*/

export { rocks };
const TAU = Math.PI * 2, V = (a) => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0);

// ---- Rocks (stone.js) ----
// A river of them, from one place to another, keeping clear of the ship's lane.
const belt = (count, hex, a, b, spread, { clear = 9, big = 3.4, ...o } = {}) => { const A = V(a), B = V(b); return rocks(count, hex, (i, p) => { p.lerpVectors(A, B, rand(i + 11)); const th = rand(i + 21) * TAU, r = rand(i + 31) ** .6; p.x += Math.cos(th) * r * spread[0]; p.y += Math.sin(th) * r * spread[1]; p.z += (rand(i + 41) - .5) * spread[2]; const size = .14 + rand(i + 51) ** 5 * big, d = Math.hypot(p.x, p.y), room = clear + size; if (d < room) { p.x *= room / (d || 1); p.y *= room / (d || 1); if (d < .1) p.x = room; } return size; }, o); };

// ---- Freighters: a spine with boxes on it, a bridge, and three tired engines ----
export function freighter({ boxes = 7, hexes = ["#c8512b", "#d8a13c", "#4d7f8c", "#c9ccd2"], seed = 0, trail = "#8fc8ff" } = {}) {
  const g = new THREE.Group(), t = new THREE.Group(), hull = metal("#8f96a3", .5, .5, {}, { wear: .8, grime: .9 }), dark = metal("#23262f", .7, .5), lit = glow("#ffd9a0", 2.6), long = boxes * 1.18;
  t.add(block(dark, [0, 0, 0], [.34, .34, long + 2.4]), block(hull, [0, .36, 0], [.14, .14, long + 1])); const paint = hexes.map((h) => metal(h, .25, .6, {}, { wear: .9, grime: .9 }));
  for (let k = 0; k < boxes; k++) [[1, .62, 0], [1, -.62, 0], [0, 0, -.72]].forEach(([, x, y], j) => { if (rand(k * 3 + j + seed) < .12) return; t.add(block(paint[Math.floor(rand(k * 3 + j + seed + .5) * paint.length)], [x || (rand(k + seed) - .5) * .02, y || (j < 2 ? 0 : -.72), (k - (boxes - 1) / 2) * 1.18], [.84, .84, 1.08])); });
  for (let k = 0; k <= boxes; k++) t.add(block(hull, [0, -.05, (k - boxes / 2) * 1.18], [2.2, .1, .08]));
  const f = -long / 2 - 1.5; t.add(block(hull, [0, .1, f], [1.5, .9, 1.5]), block(hull, [0, .74, f + .2], [1, .5, .8]), block(dark, [0, .1, f - .85], [1.1, .5, .3]), block(lit, [0, .8, f - .21], [.8, .12, .02]), block(lit, [.51, .8, f + .2], [.02, .1, .5]), block(lit, [-.51, .8, f + .2], [.02, .1, .5]), block(dark, [.3, 1.2, f + .3], [.04, .6, .04]));
  const b = long / 2 + 1.5; t.add(block(hull, [0, 0, b], [2, 1.1, 1.3])); const fires = [-.62, 0, .62].map((x) => { t.add(mesh(new THREE.CylinderGeometry(.24, .34, .6, 20), dark, [x, 0, b + .85], [Math.PI / 2, 0, 0])); const q = flare(trail, 1.7, 1.4, .3); q.position.set(x, 0, b + 1.25); g.add(q); return q; });
  const wash = mesh(new THREE.ConeGeometry(.75, 8, 20, 1, true).translate(0, 4, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: col(trail) } }, vertexShader: `varying float h; void main() { h = position.y / 8.; vec3 p = position; p.xz *= .35 + h * 1.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: `varying float h; uniform vec3 uC; void main() { gl_FragColor = vec4(uC * pow(1. - h, 2.6) * .38, 1.); }` }), [0, 0, b + 1.1], [Math.PI / 2, 0, 0]); g.add(wash);
  bake(t).forEach(([m, geometry]) => g.add(throws(new THREE.Mesh(geometry, m), false)));
  const wink = [["#ff4a3a", 1.2, 0, 0], ["#4aff9a", -1.2, 0, 0], ["#ffffff", 0, 1.55, f + .3]].map(([h, x, y, z], i) => { const w = flare(h, i === 2 ? 1.1 : .8, 0); w.position.set(x, y, z); g.add(w); return w; });
  g.update = (time) => { fires.forEach((q, i) => { q.material.uniforms.uP.value = 1.3 + Math.sin(time * 31 + i * 2) * .15; }); wink.forEach((w, i) => { w.material.uniforms.uP.value = (time * .8 + i * .33 + seed) % 1 < .12 ? 3 : .15; }); };
  return g;
}
// Send something from a to b, over and over, taking its time. It fades out of nowhere, far off.
const sail = (o, a, b, seconds, phase = 0, size = 1) => { const A = V(a), B = V(b), up = o.update, look = new THREE.Matrix4().lookAt(A, B, UP); o.quaternion.setFromRotationMatrix(look); o.update = (time) => { const u = (time / seconds + phase) % 1; o.position.lerpVectors(A, B, u); o.scale.setScalar(size * smooth(0, .04, u) * smooth(1, .96, u) + 1e-4); up?.(time); }; o.update(0); return o; };

// ---- Traffic: ships too far off to be more than lights, in lanes ----
export function traffic(lanes, count = 90) {
  const n = lanes.length * count, p = new Float32Array(n * 6), a = new Float32Array(n * 6), h = new Float32Array(n * 4), c = new Float32Array(n * 6), m = new THREE.Color();
  lanes.forEach(([A, B, hex, wide = 2], l) => { for (let k = 0; k < count; k++) { const i = l * count + k, off = [0, 1, 2].map((d) => (rand(i * 3 + d) - .5) * wide); [0, 1].forEach((e) => { p.set(A.map((v, d) => v + off[d]), (i * 2 + e) * 3); a.set(B.map((v, d) => v - A[d]), (i * 2 + e) * 3); h.set([rand(i + .77), e], (i * 2 + e) * 2); m.set(rand(i) > .82 ? "#ff7a5a" : hex).multiplyScalar(.5 + rand(i + .5) * 1.4).toArray(c, (i * 2 + e) * 3); }); } });
  const g = new THREE.BufferGeometry(); [["position", p, 3], ["aD", a, 3], ["aH", h, 2], ["aC", c, 3]].forEach(([k, v, s]) => g.setAttribute(k, new THREE.BufferAttribute(v, s)));
  const o = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T },
    vertexShader: `attribute vec3 aD, aC; attribute vec2 aH; uniform float uT; varying vec3 vC; void main() { float L = length(aD), u = fract(aH.x + uT * 7. / L); vec3 p = position + aD * u - normalize(aD) * aH.y * 1.5; vC = aC * (1. - aH.y) * smoothstep(0., .08, u) * smoothstep(1., .92, u); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC * 2.2, 1.); }` }));
  o.frustumCulled = false; return o;
}

// ---- Satellites: gold foil, two long blue wings, a dish, and a light that blinks ----
export function satellite(seed = 0) {
  const g = new THREE.Group(), t = new THREE.Group(), foil = metal("#d9a24e", 1, .3, {}, { wear: .3, grime: .5, scale: 1.4 }), pale = gloss("#e8e6df"), dark = metal("#1b2550", .8, .22, {}, { wear: .1, grime: .2 }), grey = metal("#9aa0ac", .8, .35);
  t.add(block(foil, [0, 0, 0], [.9, 1.3, .9]), block(grey, [0, .72, 0], [.7, .12, .7]), mesh(new THREE.SphereGeometry(.62, 32, 16, 0, TAU, 0, .95), pale, [0, .92, 0], [Math.PI, 0, 0]), block(grey, [0, 1.05, 0], [.03, .5, .03])); [-1, 1].forEach((s) => { t.add(block(grey, [s * .9, 0, 0], [.9, .06, .06])); for (let k = 0; k < 4; k++) t.add(block(dark, [s * (1.85 + k * 1.06), 0, 0], [1, .03, 1.25]), block(grey, [s * (1.85 + k * 1.06), .02, 0], [.03, .03, 1.25])); });
  bake(t, .012).forEach(([m, geometry]) => g.add(throws(new THREE.Mesh(geometry, m), false))); const w = flare("#ff5a4a", 1.4, 0, .4); w.position.set(0, -.75, 0); g.add(w);
  g.update = (time) => { g.rotation.set(.4 + seed, time * .07 + seed * 2, Math.sin(time * .05 + seed) * .4); w.material.uniforms.uP.value = (time * .6 + seed) % 1 < .1 ? 3 : 0; }; g.update(0); return g;
}

// ---- A comet: a bright head, a straight blue tail and a curved pale one ----
export function comet(length = 46, hex = "#8fd0ff", dust = "#ffe2b8") {
  const g = new THREE.Group(), tail = (c, bend, wide, power) => { const m = mesh(new THREE.PlaneGeometry(1, 1, 1, 40).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: T, uC: { value: col(c) } },
    // A ribbon along the tail that always turns its face to us.
    vertexShader: `varying vec2 v; void main() { v = uv; vec4 a = modelViewMatrix * vec4(0., 0., 0., 1.), b = modelViewMatrix * vec4(0., 1., 0., 1.); vec3 d = b.xyz - a.xyz; vec3 s = normalize(cross(normalize(d), normalize(a.xyz + d * uv.y))); vec3 q = a.xyz + d * uv.y * ${length.toFixed(1)} + s * ((uv.x - .5) * ${wide.toFixed(1)} * (.12 + uv.y) + uv.y * uv.y * ${bend.toFixed(1)}); gl_Position = projectionMatrix * vec4(q, 1.); }`,
    fragmentShader: NOISE + `varying vec2 v; uniform float uT; uniform vec3 uC; void main() { float x = abs(v.x * 2. - 1.); float n = noise(vec3(v.x * 9., v.y * 5. - uT * .5, 1.)) * .55 + noise(vec3(v.x * 26., v.y * 9. - uT * .9, 4.)) * .45; float a = pow(max(0., 1. - x), 1.6) * pow(max(0., 1. - v.y), 1.8) * (.35 + n * 1.2); gl_FragColor = vec4(uC * a * ${power.toFixed(2)}, 1.); }` })); m.frustumCulled = false; return m; };
  g.add(tail(hex, 0, 9, .95), tail(dust, 9, 15, .5)); const head = flare("#e8f6ff", 6.5, 1.7, .4); g.add(head); return g;
}

// ---- Gas you fly past: soft banks of it that thin out before they reach the glass ----
export function gas(list) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), n = list.length, at = new Float32Array(n * 4), c = new Float32Array(n * 4), m = new THREE.Color(); g.index = q.index; g.attributes.position = q.attributes.position; g.instanceCount = n;
  list.forEach(([x, y, z, size, hex, power = 1], i) => { at.set([x, y, z, size], i * 4); m.set(hex).toArray(c, i * 4); c[i * 4 + 3] = power; }); g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute("aC", new THREE.InstancedBufferAttribute(c, 4));
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T },
    vertexShader: `attribute vec4 aAt, aC; varying vec2 v; varying vec4 vC; varying float vS; void main() { v = position.xy * 2.; vS = aAt.x * .37 + aAt.z * .11; vec4 e = modelViewMatrix * vec4(aAt.xyz, 1.); vC = aC; vC.a *= smoothstep(aAt.w * .2, aAt.w * .9, -e.z) * smoothstep(330., 200., -e.z); e.xy += position.xy * aAt.w; gl_Position = projectionMatrix * e; }`,
    fragmentShader: NOISE + `varying vec2 v; varying vec4 vC; varying float vS; uniform float uT; void main() { float r = length(v); if (r > 1. || vC.a < .003) discard; vec3 p = vec3(v * 1.35, vS + uT * .012); float w = fbm3(p + 3.), n = smoothstep(.3, .85, fbm3(p * 1.6 + w * 1.8)), e = pow(1. - abs(noise(p * 3.4 + w * 2.5) * 2. - 1.), 5.); gl_FragColor = vec4(vC.rgb * (n * .55 + e * n * .9) * pow(1. - r, 1.4) * vC.a, 1.); }` }));
  o.frustumCulled = false; o.renderOrder = -5; return o;
}

// ---- A gas giant with rings, or a plain one; and small dead moons ----
// They're a long way off, so each is lit from our side of the sun: a bright limb and a proper night, never a black disc.
const facing = (sun) => { const v = V(sun); v.z = Math.abs(v.z) * .5 + .42; v.x *= 1.15; return v.normalize().toArray(); };
export function giant(r, sun, [a, b, c, d], { air = b, ring = null, tilt = .35, storm = 1 } = {}) {
  sun = facing(sun);
  const w = world({ r, sun, a, b, c, d, air, airPower: .85, bump: .05, spin: .008, tilt, detail: 96, height: "return 0.;",
    land: `float w1 = fbm3(p * vec3(2., 7., 2.) + 3.); float y = p.y * 9. + (w1 - .5) * 1.5; float s = sin(y) * .5 + .5, f = noise(vec3(p.x * 3., p.y * 42. + w1 * 5., p.z * 3.)); vec3 q = p; q.xz += (noise(vec3(p.y * 14., 2., 5.)) - .5) * 1.4; float curl = ridge(vec3(q.x * 4., p.y * 17. + w1 * 5., q.z * 4.)); c = mix(mix(uA, uB, s), mix(uC, uD, f), .42); c = mix(c, uC, pow(curl, 3.) * .7); float eye = length((p - normalize(vec3(.5, -.28, .82))) * vec3(1., 2.1, 1.)); c = mix(c, uD, smoothstep(.2, .1, eye) * ${storm.toFixed(1)} * .8); c *= .82 + .3 * f;` });
  if (ring) { const o = ringOf(r * 1.35, r * 2.35, ring[0], ring[1], r); o.rotation.set(tilt * .9, 0, tilt * .6); w.add(o); } return w;
}
export const moon = (r, sun, a = "#a9a29c", b = "#4a4542", seed = 0) => world({ r, sun: facing(sun), a, b, air: a, airPower: .08, bump: 3, spin: .012, detail: 64, height: `return fbm(p * 5. + ${seed.toFixed(1)}) - smoothstep(.6, .75, noise(p * 6. + ${seed.toFixed(1)})) * .4 - smoothstep(.66, .74, noise(p * 13. + ${seed.toFixed(1)})) * .16;`, land: "c = mix(uB, uA, smoothstep(.1, .7, h));" });

// ---- Shooting stars: one every so often, somewhere different each time ----
export function meteors(at, size, { every = 3.2, count = 3, hex = "#dff0ff" } = {}) {
  const g = new THREE.Group(), list = Array.from({ length: count }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: col(hex) }, uP: { value: 0 } }, vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform vec3 uC; uniform float uP; void main() { vec2 u = clamp(v, 0., 1.); gl_FragColor = vec4(uC * pow(u.x, 3.) * pow(1. - abs(u.y * 2. - 1.), 2.) * uP, 1.); }` })); g.add(m); return m; });
  g.update = (time) => list.forEach((m, i) => { const c = time / (every * count) + i / count, n = Math.floor(c), u = (c - n) * every * count / 1.1, k = n * 7 + i; m.visible = u < 1; if (!m.visible) return; const a = -.5 - rand(k + .3) * .5, x = (rand(k) - .5) * size[0], y = (rand(k + .1) - .1) * size[1], run = u * 60; m.position.set(at[0] + x + Math.cos(a) * run, at[1] + y + Math.sin(a) * run, at[2]); m.rotation.z = a; m.scale.set(26, .5, 1); m.material.uniforms.uP.value = Math.sin(u * Math.PI) * 3; });
  return g;
}

// ---- Rays: great slow dark things with lights in them, that fly over the sea in the evening ----
export function rays(paths) {
  const geo = new THREE.PlaneGeometry(2, 2, 56, 40); geo.rotateX(-Math.PI / 2);
  const g = new THREE.Group(), all = paths.map(([centre, rx, rz, size, rate, hex, phase], i) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: T, uC: { value: col(hex) }, uS: { value: i * 2.1 } },
    vertexShader: `uniform float uT, uS; varying vec2 v; varying vec3 vN, vE; float flap(vec2 p) { float x = abs(p.x); return sin(uT * 1.05 + uS - x * 1.9 + p.y * .5) * x * x * .4 + x * x * .08 - p.y * p.y * .04; }
      void main() { vec2 p = position.xz; v = p; float e = .02; float y = flap(p); vec3 q = vec3(p.x * (1. - abs(y) * .16), y, p.y); vec3 dx = vec3(e, flap(p + vec2(e, 0.)) - y, 0.), dz = vec3(0., flap(p + vec2(0., e)) - y, e); vN = normalMatrix * normalize(cross(dz, dx)); vec4 m = modelViewMatrix * vec4(q, 1.); vE = -m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: NOISE + `uniform float uT, uS; uniform vec3 uC; varying vec2 v; varying vec3 vN, vE;
      // Its outline: wings swept back to points, two horns, and a thread of a tail.
      float inside(vec2 p) { float x = abs(p.x), lead = -.44 + x * .12 + x * x * .5, trail = .34 - x * .62 + x * x * .48; float body = smoothstep(0., .035, p.y - lead) * smoothstep(0., .05, trail - p.y) * (1. - smoothstep(.96, 1., x)); float horn = (1. - smoothstep(.02, .045, abs(x - .12 - (p.y + .42) * -.12))) * step(-.6, p.y) * step(p.y, -.36); float tail = (1. - smoothstep(.004, .012 + .02 * (1. - p.y), x)) * step(.25, p.y); return max(max(body, horn), tail); }
      void main() { float k = inside(v); if (k < .01) discard; float f = pow(1. - abs(dot(normalize(vN), normalize(vE))), 1.7), x = abs(v.x); float edge = k * (1. - inside(v + vec2(-sign(v.x) * -.05, 0.)) * inside(v + vec2(0., .06)) * inside(v - vec2(0., .06))); float vein = pow(1. - abs(noise(vec3(x * 7. + v.y * 3., v.y * 11. - x * 5., uS)) * 2. - 1.), 7.); vec2 c = fract(vec2(x, v.y) * 13.) - .5, id = floor(vec2(x, v.y) * 13.); float spot = smoothstep(.2, .05, length(c + (h21(id) - .5) * .4)) * step(.62, h21(id + 4.)) * (.5 + .5 * sin(uT * 1.6 - x * 6. + h21(id) * 6.)); vec3 o = mix(vec3(.2, .06, .24), uC * .6, .12 + f * .5 + smoothstep(.2, -.5, v.y) * .12) + uC * (vein * .28 + edge * .3) + mix(uC, vec3(1.), .5) * spot * 1.9; gl_FragColor = vec4(o, k * .9); }` })); m.frustumCulled = false; m.renderOrder = 2; m.scale.setScalar(size); g.add(m); return { m, centre, rx, rz, rate, phase, size }; }), p = new THREE.Vector3(), q = new THREE.Vector3(), f = new THREE.Vector3(), u = new THREE.Vector3(), s = new THREE.Vector3(), basis = new THREE.Matrix4();
  // Up, for them, leans towards the shore: we see their backs, not their edges.
  const where = (r, time, v) => { const a = time * r.rate + r.phase; return v.set(r.centre[0] + Math.cos(a) * r.rx, r.centre[1] + Math.sin(a * 2 + r.phase) * r.size * .35, r.centre[2] + Math.sin(a) * r.rz); };
  g.update = (time) => all.forEach((r) => { where(r, time, p); where(r, time + .5 * Math.sign(r.rate), q); r.m.position.copy(p); f.subVectors(p, q).normalize(); u.set(0, .75, 1).addScaledVector(f, -f.dot(u.set(0, .75, 1))).normalize(); s.crossVectors(u, f); r.m.quaternion.setFromRotationMatrix(basis.makeBasis(s, u, f)); }); g.update(0);
  return g;
}

// ---- A ship somebody's still building: ribs, half its skin, and welders' lights ----
export function hulk(seed = 0, long = 26) {
  const g = new THREE.Group(), t = new THREE.Group(), rib = metal("#a8552c", .4, .6, {}, { wear: .8, grime: 1 }), skin = metal("#8b93a3", .55, .45, {}, { wear: .7, grime: .8 }), dark = metal("#23262f", .6, .5), n = 15, wide = (u) => 3.4 * Math.sin(clamp(u * 1.05 + .1) * Math.PI) ** .55 + .4;
  for (let k = 0; k < n; k++) { const u = k / (n - 1), z = (u - .5) * long, w = wide(u); t.add(mesh(new THREE.TorusGeometry(w, .11, 6, 28), rib, [0, 0, z], [0, 0, 0], [1, .72, 1])); if (k < n - 1) for (let j = 0; j < 14; j++) { const a = j / 14 * TAU, w2 = (w + wide((k + 1) / (n - 1))) / 2, done = rand(k * 14 + j + seed * 100) < (u < .5 ? .86 : .3); if (done) t.add(block(skin, [Math.cos(a) * w2, Math.sin(a) * w2 * .72, z + long / n * .53], [.08, w2 * .4, long / n * .98], [0, 0, Math.atan2(Math.sin(a) * .72, Math.cos(a))])); } }
  [0, 1, 2, 3, 4, 5].forEach((j) => { const a = j / 6 * TAU; t.add(block(dark, [Math.cos(a) * 2.6, Math.sin(a) * 1.9, 0], [.12, .12, long * .8])); }); [-1, 1].forEach((s) => t.add(mesh(new THREE.CylinderGeometry(.9, 1.3, 2.4, 24, 1, true), dark, [s * 1.4, 0, long / 2 + .8], [Math.PI / 2, 0, 0]))); [-6, 0, 6].forEach((z) => t.add(block(rib, [0, 5.6, z], [9, .24, .24]), block(rib, [-4.4, 1.6, z], [.2, 8, .2]), block(rib, [4.4, 1.6, z], [.2, 8, .2])));
  bake(t).forEach(([m, geometry]) => g.add(throws(new THREE.Mesh(geometry, m), false))); const arcs = Array.from({ length: 4 }, (_, i) => { const f = flare("#cfe6ff", 3.2, 0, 1); const u = .35 + i * .16, a = rand(i + seed) * TAU; f.position.set(Math.cos(a) * wide(u), Math.sin(a) * wide(u) * .72, (u - .5) * long); g.add(f); return f; }); [-6, 0, 6].forEach((z) => { const f = flare("#ffc27a", 2.4, 1.1, .3); f.position.set(0, 5.4, z); g.add(f); });
  g.update = (time) => arcs.forEach((f, i) => { const on = Math.sin(time * .7 + i * 2.3 + seed) > .1; f.material.uniforms.uP.value = on ? (Math.sin(time * 67 + i) * Math.sin(time * 41) > -.2 ? 2.4 : .3) : 0; });
  return g;
}

/*
  What each stop gets. Everything is placed in the stop's own space, clear of
  the lane the ship flies, and hidden while we're indoors.
*/
const banks = (n, a, b, hexes, { near = 26, far = 70, size = [44, 90], power = .34, seed = 0, tall = 34 } = {}) => gas(Array.from({ length: n }, (_, i) => { const k = i + seed, s = rand(k + 1) > .5 ? 1 : -1; return [s * lerp(near, far, rand(k + 2)), (rand(k + 3) - .45) * tall * 2, lerp(a, b, (i + rand(k + 4)) / n), lerp(size[0], size[1], rand(k + 5)), hexes[i % hexes.length], power * (.6 + rand(k + 6) * .8)]; }));
const pose = (o, at, rot = [0, 0, 0], size = 1) => { o.position.set(...at); o.rotation.set(...rot); o.scale.setScalar(size); return o; };
const aim = (o, dir) => { o.quaternion.setFromUnitVectors(UP, V(dir).normalize()); return o; };

export const LIFE = [
  // Home port: a busy one. Traffic in and out, a freighter leaving with us, a belt to thread, a neighbour with rings.
  { shown: (t) => t < .2 || t > .7, make: (sun) => [
    sail(freighter({ boxes: 9, seed: 1 }), [78, 27, -34], [-46, 40, -230], 95, .2, 1.25), sail(freighter({ boxes: 5, seed: 4, trail: "#ffc08a" }), [46, -13, -230], [-26, -15, 30], 80, .55, 1), sail(freighter({ boxes: 6, seed: 7 }), [70, 26, -30], [-70, 34, -120], 120, .2, 1.4),
    traffic([[[-120, 20, -140], [60, 13, -8], "#a9d4ff", 5], [[70, 9, 4], [-90, -8, -230], "#ffd9a8", 5], [[-60, -6, -10], [90, 40, -260], "#a9d4ff", 7]], 70),
    pose(giant(26, sun, ["#d8a07a", "#8a4b6e", "#ffe0bc", "#5a2f58"], { air: "#ffb08a", ring: ["#ffd8b0", "#b08ad0"], tilt: .42 }), [-104, 34, -300]), pose(moon(4.4, sun, "#b8b2c8", "#565068", 3), [44, 22, -176]),
    belt(150, "#6f6474", [-46, -14, -92], [52, 4, -214], [20, 15, 40]), aim(pose(comet(60), [92, 58, -290]), [.72, .5, .4]), pose(satellite(1), [-13, 7, -84], [0, 0, 0], .9), pose(satellite(3), [17, -7, -150], [0, 0, 0], 1.1),
    banks(9, -60, -240, ["#3a3cc0", "#8a3ac0", "#c04a8a"], { power: .3 }), meteors([0, 40, -260], [260, 80])
  ] },
  // The shipyard: hulls half built on both sides, tugs, scrap, and the planet it's all dug out of.
  { make: (sun) => [
    pose(hulk(1), [-42, 6, -66], [.08, .5, .1], 1.25), pose(hulk(2, 34), [48, -8, -112], [-.05, -.42, -.12], 1.35), pose(hulk(3), [-46, -14, -176], [.1, .3, .2], 1.2),
    sail(freighter({ boxes: 8, seed: 2, trail: "#ffb27a" }), [58, 20, -20], [-34, 13, -250], 90, .3, 1.2), sail(freighter({ boxes: 4, seed: 9 }), [-64, -6, -260], [30, -19, 10], 85, .7, 1),
    traffic([[[-90, 26, -40], [80, 18, -200], "#ffd09a", 6], [[60, -24, -30], [-60, -16, -230], "#9fe0ff", 5]], 60),
    pose(giant(44, sun, ["#2f7a80", "#1a3f58", "#ffce94", "#0f2438"], { air: "#5ad0c8", tilt: .3, ring: ["#ffcf9a", "#5fae9f"] }), [128, -34, -330]), pose(moon(5, sun, "#c08a5c", "#5a3a28", 8), [-62, 34, -240]),
    belt(130, "#7a5c48", [-40, 14, -160], [44, -10, -270], [22, 15, 30]), pose(satellite(2), [-15, 8, -222], [0, 0, 0], 1.1), banks(8, -40, -280, ["#1f7a80", "#c0703a", "#205a9a"], { near: 34, power: .28, seed: 30 }), meteors([0, 50, -290], [240, 70])
  ] },
  // The wheel: the pieces it's shed, a belt round the red planet, a tug that came to look and thought better of it. Hung in the turning sky.
  { shown: (t) => t < .2666 || t > .8544, make: (sun) => [
    belt(170, "#6d4c3c", [-90, 34, -40], [70, 62, -190], [30, 16, 50], { clear: 22, big: 4.2 }), belt(60, "#7d5a46", [-40, -24, 40], [-62, 6, -120], [12, 12, 30], { clear: 20 }),
    sail(freighter({ boxes: 6, seed: 5, trail: "#ffb88a" }), [-74, 24, 62], [-96, 40, -200], 110, .25, 1.3), pose(satellite(4), [-24, 13, 22], [0, 0, 0], 1.2), aim(pose(comet(52, "#ffd2a8", "#ffb27a"), [-120, 74, -210]), [-.5, .7, .3]),
    pose(giant(17, sun, ["#caa884", "#7a5a48", "#f3dcc0", "#4c3830"], { air: "#ffcaa0", ring: ["#f0d2ac", "#8a6a54"], tilt: .5 }), [-150, 40, -290]), gas([[-60, 30, -120, 90, "#a04a20", .32], [-34, -40, -60, 70, "#7a3018", .3], [80, 50, -180, 100, "#b0602c", .3], [30, 46, -90, 60, "#8a4020", .24]])
  ] },
  // Five small worlds, in a crowded neighbourhood.
  { make: (sun) => [
    pose(giant(58, sun, ["#2a5fb8", "#12306a", "#8fe0ff", "#0c1c48"], { air: "#5aa8ff", ring: ["#bfe6ff", "#4a7ad0"], tilt: .38 }), [-176, 46, -330]), pose(giant(30, sun, ["#c47a94", "#5a3a78", "#ffd0b8", "#33204c"], { air: "#ff9ac0", tilt: -.3 }), [170, 52, -560]), pose(moon(7, sun, "#9fb0b8", "#3f4c58", 2), [58, 30, -150]), pose(moon(4, sun, "#b8a48c", "#5c4a3c", 6), [-52, 24, -270]), pose(moon(5.4, sun, "#8fa8a0", "#3a4a48", 9), [60, 34, -430]),
    belt(130, "#5a6674", [-70, 22, -120], [80, 34, -260], [24, 12, 40], { clear: 24 }), belt(130, "#66606c", [80, 24, -380], [-80, 30, -520], [24, 12, 40], { clear: 24 }), belt(110, "#5c6470", [-56, -16, -575], [54, 14, -690], [22, 14, 34], { clear: 13 }), pose(giant(24, sun, ["#3aa890", "#1c5a6a", "#c8ffe0", "#0e2c3c"], { air: "#7affd8", ring: ["#c0ffe8", "#3a8a90"], tilt: .5 }), [-92, 26, -760]),
    sail(freighter({ boxes: 8, seed: 3 }), [-70, 16, -10], [54, 24, -300], 110, .3, 1.3), sail(freighter({ boxes: 6, seed: 8, trail: "#ffc08a" }), [70, 13, -620], [-60, 26, -300], 105, .55, 1.3), sail(freighter({ boxes: 10, seed: 6 }), [-80, 34, -420], [80, 20, -500], 120, .7, 1.4),
    traffic([[[-90, 26, -60], [90, 34, -230], "#a9e0ff", 7], [[100, 30, -300], [-100, 40, -470], "#ffd9a8", 7], [[-70, 18, -540], [90, 44, -640], "#a9e0ff", 6]], 60),
    pose(satellite(1), [-15, 7, -52], [0, 0, 0], 1), pose(satellite(2), [17, 12, -262], [0, 0, 0], 1.2), pose(satellite(5), [-16, 11, -500], [0, 0, 0], 1.1), aim(pose(comet(66, "#a8f0e0"), [-110, 84, -200]), [-.6, .62, .4]), aim(pose(comet(54), [128, 80, -520]), [.7, .55, .3]),
    banks(16, -40, -640, ["#1a5a8a", "#1f8a7a", "#2a3fae"], { near: 40, far: 90, power: .28, seed: 60, tall: 40 }), meteors([0, 60, -420], [300, 80], { every: 2.6 })
  ] },
  // The slow sea: an evening sky with things living in it.
  { make: (sun) => [
    rays([[[-4, 16, -72], 38, 8, 8, .06, "#ffc49a", 1.2], [[-16, 20, -92], 50, 9, 5.5, .07, "#ff9ac0", 2.6], [[14, 29, -116], 60, 12, 13, -.045, "#b99aff", .4], [[-10, 12, -66], 34, 7, 3.6, .08, "#ffd6a0", 1.6]]),
    pose(giant(34, sun, ["#d88a9a", "#8a5ac0", "#ffe0c8", "#5a3a90"], { air: "#ffb0c0", ring: ["#ffe6d0", "#c08ae0"], tilt: .4, storm: 0 }), [-128, 72, -250]), pose(moon(6, sun, "#ffd0b8", "#a0607a", 4), [70, 52, -170]), pose(moon(2.6, sun, "#ffe2d0", "#b0708a", 7), [46, 38, -140]),
    meteors([0, 58, -230], [260, 60], { every: 2, count: 4, hex: "#ffe6d0" })
  ] },
  // The edge: whatever gets this far is on its way in. Gone from the first cut on, so there's only one thing to look at.
  { shown: (t) => t < .4014, make: (sun) => [
    belt(110, "#6a4c40", [44, 12, -30], [-60, 40, -150], [26, 14, 40], { clear: 15, big: 4 }), pose(moon(8, sun, "#a87a60", "#4a3028", 5), [66, 26, -120]), pose(giant(15, sun, ["#d8884a", "#7a3a2a", "#ffd8a0", "#401c18"], { air: "#ffae70", ring: ["#ffcf98", "#a05a3a"], tilt: .6 }), [156, -24, -210]),
    pose(satellite(6), [11, 4.6, -26], [0, 0, 0], .8), aim(pose(comet(48, "#ffc890", "#ff9a6a"), [58, 62, -180]), [.8, .5, .25]), sail(freighter({ boxes: 5, seed: 12, trail: "#ffb27a" }), [80, 30, 10], [40, 44, -240], 130, .3, 1.2), gas([[50, 20, -90, 80, "#a8482a", .3], [-60, 34, -120, 90, "#7a2f50", .3], [30, -30, -70, 60, "#a0582c", .26]]), meteors([30, 50, -220], [200, 60], { every: 3.4, hex: "#ffdcb8" })
  ] }
];

// The sleeper (colossus.js): out in the rocks, with a great ringed world behind it to be seen against.
const ASIDE = {
  // Home port again, with rather more of it behind the station (takeoff.js).
  home: { make: (sun) => [...LIFE[0].make(sun), belt(120, "#6f6474", [58, 20, -226], [-60, -8, -318], [22, 15, 34], { clear: 15 })] },
  // Over the clouds, on the way in and on the way out (blackout.js).
  blackout: { shown: (t) => t < (EXTRA + 2) / LONG || t > (EXTRA + 21.2) / LONG, make: (sun) => [
    pose(giant(80, sun, ["#2a5fb8", "#12306a", "#8fe0ff", "#0c1c48"], { air: "#5aa8ff", ring: ["#bfe6ff", "#4a7ad0"], tilt: .42 }), [150, 120, -760]), pose(moon(7, sun, "#9fb0b8", "#3f4c58", 2), [66, 40, -190]), pose(moon(13, sun, "#b8a48c", "#5c4a3c", 6), [-150, 90, -470]),
    belt(120, "#5a6674", [-70, 34, -120], [80, 46, -235], [26, 12, 40], { clear: 24, big: 4 }), belt(110, "#66606c", [-90, 50, -1000], [90, 20, -1090], [26, 14, 40], { clear: 20, big: 4 }), sail(freighter({ boxes: 8, seed: 3 }), [-80, 20, -20], [60, 30, -330], 110, .3, 1.3), pose(satellite(2), [-19, 9, -70], [0, 0, 0], 1), aim(pose(comet(66, "#a8f0e0"), [-130, 120, -400]), [-.6, .62, .4]), meteors([0, 90, -520], [300, 80], { every: 2.6 })
  ] },
  // The shipyard again, for when the dock runs all the way through it (line.js).
  line: { make: (sun) => [
    pose(hulk(1), [-44, 6, -80], [.08, .5, .1], 1.3), pose(hulk(2, 34), [48, -8, -156], [-.05, -.42, -.12], 1.35), pose(hulk(3), [-46, -10, -256], [.1, .3, .2], 1.25),
    sail(freighter({ boxes: 8, seed: 2, trail: "#ffb27a" }), [64, 26, -20], [40, 22, -350], 90, .3, 1.2), sail(freighter({ boxes: 4, seed: 9 }), [-64, -6, -360], [-36, -19, 10], 85, .7, 1),
    traffic([[[-90, 30, -40], [80, 26, -330], "#ffd09a", 6], [[60, -28, -30], [-60, -24, -350], "#9fe0ff", 5]], 60),
    pose(giant(44, sun, ["#2f7a80", "#1a3f58", "#ffce94", "#0f2438"], { air: "#5ad0c8", tilt: .3, ring: ["#ffcf9a", "#5fae9f"] }), [128, -34, -418]), pose(moon(5, sun, "#c08a5c", "#5a3a28", 8), [-62, 34, -328]),
    belt(110, "#7a5c48", [-60, 24, -330], [54, -10, -398], [22, 15, 24], { clear: 14 }), banks(11, -40, -378, ["#1f7a80", "#c0703a", "#205a9a"], { near: 34, power: .28, seed: 30 }), meteors([0, 50, -378], [240, 70])
  ] },
  colossus: { make: (sun) => [
  pose(giant(96, sun, ["#2a5fb8", "#12306a", "#8fe0ff", "#0c1c48"], { air: "#5aa8ff", ring: ["#bfe6ff", "#4a7ad0"], tilt: .42 }), [-96, 70, -860]), pose(moon(7, sun, "#9fb0b8", "#3f4c58", 2), [66, 40, -170]), pose(moon(11, sun, "#b8a48c", "#5c4a3c", 6), [150, 86, -470]), pose(moon(5, sun, "#8fa8a0", "#3a4a48", 9), [-92, 74, -420]),
  belt(150, "#5a6674", [-60, 14, -120], [70, 26, -215], [26, 16, 50], { clear: 22, big: 5 }), belt(190, "#5c6470", [-150, -66, -300], [150, -58, -350], [22, 12, 90], { clear: 52, big: 7 }), belt(120, "#66606c", [-120, 60, -420], [110, 20, -520], [26, 16, 50], { clear: 34, big: 5 }), belt(26, "#6a7078", [-70, 30, -290], [-64, -30, -350], [10, 40, 40], { clear: 58, big: 2.4 }),
  sail(freighter({ boxes: 8, seed: 3 }), [-110, 30, -190], [80, 12, -470], 130, .3, 1.3), traffic([[[-120, 40, -140], [120, 60, -380], "#a9e0ff", 7]], 50), pose(satellite(2), [-20, 9, -60], [0, 0, 0], 1), aim(pose(comet(66, "#a8f0e0"), [-130, 120, -400]), [-.6, .62, .4]),
  banks(14, -60, -640, ["#1a5a8a", "#1f8a7a", "#2a3fae"], { near: 60, far: 110, power: .28, seed: 60, tall: 60 }), meteors([0, 90, -520], [300, 80], { every: 2.6 })
] } };

// Move a stop in: build its neighbours, and keep them going along with it.
export function settle(stop, i, { calm } = {}) {
  const plan = ASIDE[stop.life] || LIFE[i]; if (!plan) return stop;
  const g = new THREE.Group(), sun = stop.group.userData.sun.userData.from.toArray(), things = plan.make(sun), turning = things.filter((o) => o.update), suns = stop.outside ? things.filter((o) => o.uniforms?.uSun) : []; g.add(...things); g.position.z = stop.shift || 0; (stop.outside || stop.group).add(g);
  const update = stop.update, live = stop.group.userData.sun.userData.from;
  stop.update = function (t, time, ...rest) { update.call(this, t, time, ...rest); g.visible = (stop.lively || plan.shown)?.(t) ?? true; if (!g.visible) return; suns.forEach((o) => o.uniforms.uSun.value.copy(live)); turning.forEach((o) => o.update(calm ? 20 : time)); };
  return stop;
}
