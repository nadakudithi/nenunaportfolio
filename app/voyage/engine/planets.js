import * as THREE from "three";
import { NOISE, T, clamp, col, flare, glow, mesh, rand, smooth, swarm } from "./kit";
import { dropper, gloss } from "./props";

/*
  The worlds. Each one is what the work is about: the hydration app is an
  ocean, idle cash grows into towers, eighty buggies drive an island, the
  shopping basket is woven round its own planet.

  They share one surface shader; `land` is the GLSL that paints each world,
  given p (the point on the unit sphere), and may set: c colour, e light it
  gives off, g gloss, and h height (which also tilts the ground).
*/

const HEAD = NOISE + `
  uniform float uT, uGrow; uniform vec3 uA, uB, uC, uD, uSun;
  float height(vec3 p);
  // How far a change has spread from the pole, where the pad is.
  float reach(vec3 p) { float a = acos(clamp(p.y, -1., 1.)) / 3.14159; return uGrow * 1.32 - a - (noise(p * 5.) - .5) * .16; }
  float spread(vec3 p) { return smoothstep(0., .1, reach(p)); }
  float front(vec3 p) { float x = reach(p) - .03; return exp(-x * x * 900.) * step(.001, uGrow) * step(uGrow, .999); }
`;
export function world({ r, land, height = "return 0.;", a = "#fff", b = "#888", c = "#444", d = "#000", sun = [-.6, .5, .6], air = "#7fb8ff", airPower = 1, bump = .5, lift = 0, clouds = null, spin = .02, tilt = .2, ambient = .035, detail = 128 }) {
  const group = new THREE.Group();
  const uniforms = { uT: T, uGrow: { value: 0 }, uA: { value: col(a) }, uB: { value: col(b) }, uC: { value: col(c) }, uD: { value: col(d) }, uSun: { value: new THREE.Vector3(...sun).normalize() }, uSpin: { value: new THREE.Matrix3() }, uLit: { value: 1 }, uOver: { value: new THREE.Matrix3() } };
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, detail, Math.round(detail * .7)), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: HEAD + `float height(vec3 p) { ${height} } varying vec3 vP, vN, vW; void main() { vP = normalize(position); vec3 q = position * (1. + height(vP) * ${lift.toFixed(4)}); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(q, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: HEAD + `float height(vec3 p) { ${height} } varying vec3 vP, vN, vW; uniform float uLit; uniform mat3 uSpin, uOver;
      void main() {
        vec3 p = normalize(vP), c = uA, e = vec3(0.); float g = 0., h = height(p);
        { ${land} }
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = uSun;
        // Tilt the ground by its slope.
        vec3 t1 = normalize(cross(p, abs(p.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), t2 = cross(p, t1);
        float s = .006; float hx = height(normalize(p + t1 * s)) - h, hy = height(normalize(p + t2 * s)) - h;
        N = normalize(N - (uSpin * (t1 * hx + t2 * hy)) / s * ${(bump * .1).toFixed(4)});
        float day = smoothstep(-.12, .55, dot(N, L)), wrap = smoothstep(-.3, .2, dot(normalize(vN), L));
        vec3 H = normalize(L + V);
        // Weather puts the ground beneath it in the shade, a little off to one side.
        ${clouds ? "{ vec3 o = uOver * normalize(uSpin * p + L * .035), q = o * vec3(2.4, 4.4, 2.4) + vec3(uT * .012, 0., 0.); q += (fbm3(q + 4.) - .5) * 1.9; day *= 1. - .62 * smoothstep(.5, .78, fbm(q)); }" : ""}
        // Where day meets night the light has come the long way through the air, and only the red is left.
        float low = dot(normalize(vN), L), dusk = exp(-(low - .06) * (low - .06) * 34.);
        vec3 o = c * (day * 1.12 * uLit * mix(vec3(1.), vec3(1.25, .68, .42), dusk * .8) + ${ambient.toFixed(3)});
        o += pow(max(0., dot(N, H)), mix(12., 220., g)) * g * 2.6 * wrap;
        float rim = pow(clamp(1. - dot(normalize(vN), V), 0., 1.), 3.);
        o += mix(uAir, vec3(1., .42, .2) * dot(uAir, vec3(.5)), dusk * .7) * rim * (.1 + wrap) * ${(airPower * .85).toFixed(3)};
        o += e * mix(1.3, .55, day);
        gl_FragColor = vec4(o, 1.);
      }`.replace("uniform float uLit;", "uniform float uLit; uniform vec3 uAir;")
  }));
  uniforms.uAir = { value: col(air) };
  group.add(body);
  let sky = null;
  if (clouds) {
    sky = new THREE.Mesh(new THREE.SphereGeometry(r * 1.018, 96, 64), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...uniforms, uK: { value: col(clouds) } },
      vertexShader: `varying vec3 vP, vN; void main() { vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: NOISE + `varying vec3 vP, vN; uniform vec3 uSun, uK; uniform float uT; void main() { vec3 q = vP * vec3(2.4, 4.4, 2.4) + vec3(uT * .012, 0., 0.); q += (fbm3(q + 4.) - .5) * 1.9; float n = smoothstep(.5, .78, fbm(q)); float day = smoothstep(-.15, .5, dot(normalize(vN), uSun)); gl_FragColor = vec4(uK * (day * 1.25 + .02), n * .82); }`
    }));
    group.add(sky);
  }
  const haze = new THREE.Mesh(new THREE.SphereGeometry(r * 1.16, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `varying vec3 vN, vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN, vW; uniform vec3 uSun, uAir; void main() { vec3 V = normalize(cameraPosition - vW); float f = pow(max(0., dot(normalize(vN), -V)), 3.2) * 3.; float day = smoothstep(-.5, .6, dot(normalize(vN), uSun)); float low = dot(normalize(vN), uSun), dusk = exp(-(low + .05) * (low + .05) * 16.); gl_FragColor = vec4(mix(uAir, vec3(1., .42, .2) * dot(uAir, vec3(.5)), dusk * .75) * f * day * ${airPower.toFixed(2)}, 1.); }`
  }));
  group.add(haze);
  body.rotation.z = tilt;
  const m4 = new THREE.Matrix4();
  group.body = body; group.uniforms = uniforms; group.radius = r;
  group.update = (time) => { body.rotation.y = time * spin; if (sky) sky.rotation.y = time * spin * 1.3; if (sky) { sky.updateMatrixWorld(); uniforms.uOver.value.setFromMatrix4(m4.extractRotation(sky.matrixWorld)).transpose(); } body.updateMatrixWorld(); uniforms.uSpin.value.setFromMatrix4(m4.extractRotation(body.matrixWorld)); };
  return group;
}

// A flat ring of ice and dust, with gaps.
export const ringOf = (inner, outer, a, b, seed = 0) => {
  const g = new THREE.RingGeometry(inner, outer, 160, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: col(a) }, uB: { value: col(b) }, uI: { value: inner }, uO: { value: outer }, uS: { value: seed } },
    vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + `varying vec3 vP; uniform vec3 uA, uB; uniform float uI, uO, uS; void main() { float r = (length(vP.xz) - uI) / (uO - uI); float n = noise(vec3(r * 34., uS, 0.)) * .6 + noise(vec3(r * 110., uS, 2.)) * .4; float a = smoothstep(0., .04, r) * smoothstep(1., .9, r) * smoothstep(.26, .62, n) * (1. - .85 * smoothstep(.02, .0, abs(r - .62) - .015)); float grit = noise(vP * 9.); gl_FragColor = vec4(mix(uA, uB, n) * (.72 + grit * .32), a * .85); }`
  }));
  return m;
};
const standard = (color, metalness = .3, roughness = .5, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const onSphere = (i, n) => { const y = 1 - ((i + .5) / n) * 2, a = i * 2.399963, r = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
const UP = new THREE.Vector3(0, 1, 0);

// ---- Hello ------------------------------------------------------------------------
export function homeWorld(sun) {
  const w = world({ r: 9, sun, a: "#141c4a", b: "#4a5fd0", c: "#ff9a6b", air: "#6f9bff", airPower: 1.25, bump: 1.2, spin: .012, clouds: "#cfdcff", height: "return fbm(p * 2.6 + 4.);",
    land: `float sea = smoothstep(.5, .47, h); c = mix(mix(uB, vec3(.85, .8, .95), smoothstep(.55, .75, h)), uA, sea); g = sea * .8; float city = smoothstep(.72, .86, noise(p * 46.)) * smoothstep(.5, .54, h) * smoothstep(.62, .5, h); e = uC * city * 2.2;` });
  const ring = ringOf(12, 21, "#8fa8ff", "#ffd2b0", 3); ring.rotation.set(.32, 0, .22); w.add(ring);
  const moon = world({ r: 1.3, sun, a: "#c9c4d6", b: "#77718a", air: "#9fa8ff", airPower: .2, bump: 3, height: "float n = noise(p * 5.); return fbm(p * 7.) - smoothstep(.62, .75, n) * .5;", land: "c = mix(uB, uA, smoothstep(.1, .7, h));" });
  w.add(moon);
  const up = w.update; w.update = (t) => { up(t); moon.position.set(Math.cos(t * .05 + 2.4) * 16, 3.5, Math.sin(t * .05 + 2.4) * 16); moon.update(t); };
  return w;
}

// The mentor: question every screen. An old star inside an instrument for looking.
export function mentorWorld(r) {
  const w = new THREE.Group(); w.radius = r;
  const star = new THREE.Mesh(new THREE.SphereGeometry(r * .62, 80, 60), new THREE.ShaderMaterial({ uniforms: { uT: T }, vertexShader: `varying vec3 vP, vN, vV; void main() { vP = normalize(position); vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: NOISE + `varying vec3 vP, vN, vV; uniform float uT; void main() { vec3 q = vP * 3.4; q += (fbm3(q + uT * .06) - .5) * 1.6; float n = ridge(q + uT * .04), f = dot(normalize(vN), normalize(vV)); vec3 c = mix(vec3(.02, .5, .48), vec3(.65, 1., .85), smoothstep(.25, .75, n)); c += vec3(1., .95, .7) * pow(n, 5.) * 2.; gl_FragColor = vec4(c * (.35 + f) * 1.25, 1.); }` }));
  w.add(star, flare("#3fe0c8", r * 4.6, .5, .4));
  const brass = standard("#e9c27a", 1, .2, { envMapIntensity: 1.8 }), dark = standard("#17332f", .8, .4), lit = glow("#9ffff0", 2.5);
  const hoops = [1, 1.2, 1.42, 1.66].map((k, i) => {
    const g = new THREE.Group(), R = r * k, n = 36 + i * 12;
    g.add(mesh(new THREE.TorusGeometry(R, r * .022, 10, 140), brass), mesh(new THREE.TorusGeometry(R * 1.035, r * .009, 6, 140), dark));
    g.add(swarm(new THREE.BoxGeometry(r * .012, r * .075, r * .012), brass, n, (j, o) => { const a = (j / n) * 6.283; o.position.set(Math.cos(a) * R * .97, Math.sin(a) * R * .97, 0); o.rotation.z = a - Math.PI / 2; o.scale.y = j % 6 ? .55 : 1.3; }));
    g.add(mesh(new THREE.SphereGeometry(r * .06, 20, 14), i % 2 ? lit : brass, [R, 0, 0]), mesh(new THREE.TorusGeometry(r * .1, r * .012, 8, 30), brass, [-R, 0, 0], [0, Math.PI / 2, 0]));
    w.add(g); return g;
  });
  w.update = (t) => { star.rotation.y = t * .04; hoops.forEach((g, i) => g.rotation.set(t * (.09 + i * .02) * (i % 2 ? -1 : 1) + i, t * .13 / (i + 1) + i * .7, 0)); };
  return w;
}
/*
  ---- Work: five projects, five worlds -------------------------------------------
  Each is missing something when we get there. uGrow runs the change out from
  the pad at the pole, 0 to 1. drops is what people can let fall on it after.
*/
const PAD = .5;   // keep things this far (in radians) from the pad
// How much of the change has reached instance i, standing at v.
const reached = (v, grow, wide = .1) => clamp((grow * 1.32 - Math.acos(clamp(v.y, -1, 1)) / Math.PI) / wide);

// Hydrate AI: a planet that's forgotten to drink. We leave one drop.
export function oceanWorld(r, sun) {
  const w = world({ r, sun, a: "#02355f", b: "#12a9c9", c: "#dffcff", air: "#8fdcff", airPower: 1.1, bump: 1.1, lift: .04, spin: 0, tilt: 0,
    height: "float k = spread(p); float dry = 1. - pow(1. - abs(noise(p * 7. + noise(p * 3.)) * 2. - 1.), 5.) * .8; if (k <= 0.) return dry * .7; vec3 q = p * 4.; q += vec3(sin(q.y * 2. + uT * .5), cos(q.z * 2. - uT * .4), sin(q.x * 2. + uT * .3)) * .35; return mix(dry * .7, ridge(q + uT * .05) * .8 + noise(p * 24. + uT * .7) * .1, k);",
    land: "float k = spread(p); float n = fbm3(p * 6.); vec3 clay = mix(vec3(.36, .12, .05), vec3(.72, .34, .16), n); float crack = pow(1. - abs(noise(p * 7. + noise(p * 3.)) * 2. - 1.), 5.) + .6 * pow(1. - abs(noise(p * 17.) * 2. - 1.), 8.); clay *= 1. - clamp(crack, 0., 1.) * .85; vec3 sea = mix(uA, uB, smoothstep(.25, .75, h)); sea = mix(sea, uC, smoothstep(.62, .82, h)); c = mix(clay, sea, k); g = k; vec3 q = p * 9. + uT * .15; float ca = pow(1. - abs(noise(q + noise(q * 1.7)) * 2. - 1.), 9.); e = vec3(.05, .75, .85) * ca * .5 * k + vec3(.5, .95, 1.) * front(p) * 2.6;" });
  const water = new THREE.MeshPhysicalMaterial({ color: "#7fdcff", metalness: .05, roughness: .02, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: .7 });
  const n = 90, drops = swarm(new THREE.SphereGeometry(1, 28, 20), water, n); w.add(drops);
  w.drops = dropper(new THREE.SphereGeometry(1, 28, 20), water, r, r * .05, { stand: .6, hex: "#9ff0ff" }); w.add(w.drops);
  const up = w.update; w.update = (t) => { up(t); const grow = smooth(.35, 1, w.uniforms.uGrow.value); drops.visible = grow > 0; if (!grow) return; drops.arrange((i, o) => { const big = i < 3, a = rand(i) * 6.283 + t * (big ? .12 : .16 + rand(i + 2) * .1), R = r * (big ? 1.5 + i * .2 : 1.28 + rand(i + 7) * .3) * (.7 + grow * .3), wob = Math.sin(t * 3 + i * 2) * .08; o.position.set(Math.cos(a) * R, Math.sin(a * 2 + i) * r * .22 + (rand(i + 3) - .5) * r * .1 - r * .1, Math.sin(a) * R); const s = r * grow * (big ? .13 - i * .025 : .008 + rand(i + 1) ** 3 * .034); o.scale.set(s * (1 + wob), s * (1 - wob), s * (1 + wob * .5)); }); };
  return w;
}
// Yield Enhancer: cash lying idle in the dust. We plant one coin.
export function yieldWorld(r, sun) {
  const w = world({ r, sun, a: "#10221c", b: "#1f4a38", c: "#ffce5e", air: "#ffd36b", airPower: .7, bump: 1.8, lift: .03, spin: 0, tilt: 0, height: "return fbm(p * 4.);",
    land: "float k = spread(p); vec3 dull = mix(vec3(.10, .11, .12), vec3(.27, .27, .26), smoothstep(.3, .7, h)); c = mix(dull, mix(uA, uB, smoothstep(.35, .65, h)), k); float v = pow(1. - abs(noise(p * 6. + fbm3(p * 5.)) * 2. - 1.), 14.); e = uC * (v * 2.4 * k + front(p) * 2.4); g = .3 * k;" });
  const coin = new THREE.CylinderGeometry(1, 1, .22, 24), gold = (e) => new THREE.MeshStandardMaterial({ color: "#ffcf62", metalness: 1, roughness: .24, emissive: "#8a4b00", emissiveIntensity: e, envMapIntensity: 1.3 });
  // Idle: heaps of dull coins nobody's touched.
  const idle = swarm(coin, new THREE.MeshStandardMaterial({ color: "#8f8a74", metalness: .8, roughness: .55 }), 260), heaps = Array.from({ length: 26 }, (_, i) => onSphere(i, 26)), v = new THREE.Vector3(), s = new THREE.Vector3();
  const n = 460, tower = new THREE.BoxGeometry(1, 1, 1); tower.translate(0, .5, 0);
  const towers = swarm(tower, gold(.5), n), caps = swarm(new THREE.BoxGeometry(1, 1, 1), glow("#fff0b8", 2.2), n); w.add(idle, towers, caps);
  w.drops = dropper(coin, gold(.4), r, r * .055, { stand: .11, hex: "#ffe08a" }); w.add(w.drops);
  const H = Array.from({ length: n }, (_, i) => { const q = onSphere(i, n), hill = Math.max(0, Math.sin(q.x * 4 + 1) * Math.cos(q.z * 4) * .6 + .45); return Math.acos(q.y) < PAD + .1 ? 0 : .02 + hill * hill * .6; });
  let last = -1;
  const up = w.update; w.update = (t) => {
    up(t); const grow = w.uniforms.uGrow.value; if (grow === last && (grow === 0 || grow === 1)) return; last = grow;
    idle.arrange((i, o) => { const h = heaps[i % 26]; if (Math.acos(h.y) < PAD) { o.scale.setScalar(.0001); return; } const lvl = Math.floor(i / 26); v.set(rand(i) - .5, rand(i + 3) - .5, rand(i + 6) - .5).multiplyScalar(.13 * (1 - lvl / 14)); s.copy(h).add(v).normalize(); o.position.copy(s).multiplyScalar(r * (1.012 + lvl * .0035)); o.quaternion.setFromUnitVectors(UP, s); o.rotateX((rand(i + 8) - .5) * .7); o.scale.setScalar(r * .028 * (1 - reached(h, grow)) + .0001); });
    const lift = (i) => { const q = onSphere(i, n), k = reached(q, grow, .22), over = k * k * (3 - 2 * k) + Math.sin(k * Math.PI) * .22; return [q, r * H[i] * over + .0001, H[i] ? smooth(0, .3, k) : 0]; };
    towers.arrange((i, o) => { const [q, h, k] = lift(i); o.position.copy(q).multiplyScalar(r * .985); o.quaternion.setFromUnitVectors(UP, q); o.scale.set(r * .034 * k + .0001, h + r * .02 * k, r * .034 * k + .0001); });
    caps.arrange((i, o) => { const [q, h, k] = lift(i); o.position.copy(q).multiplyScalar(r * .985 + h + r * .02 * k); o.quaternion.setFromUnitVectors(UP, q); o.scale.set(r * .029 * k + .0001, r * .007, r * .029 * k + .0001); });
  };
  return w;
}
// FinFlex AI: a finance app nobody under thirty would open. We drop a paint bomb.
export function flexWorld(r, sun) {
  const w = world({ r, sun, a: "#93dc00", b: "#ff1aa8", c: "#4416ff", d: "#00b8e0", air: "#ff8fe0", airPower: .6, bump: .4, spin: 0, tilt: 0, ambient: .07, height: "float k = spread(p); if (k <= 0.) return .5; vec3 q = p * 1.5; q += sin(q.yzx * 2.6 + uT * .22) * .55; return mix(.5, fbm3(q * 1.2), k);",
    land: "float k = spread(p); vec2 ll = vec2(atan(p.z, p.x) * 34. / 6.28318, p.y * 13.); vec2 gr = abs(fract(ll) - .5); float line = smoothstep(.44, .49, max(gr.x, gr.y)); float cell = h21(floor(ll)); vec3 dull = mix(vec3(.30, .30, .28), vec3(.40, .39, .36), cell); dull = mix(dull, vec3(.17, .17, .17), line); dull = mix(dull, vec3(.2), step(.35, cell) * step(gr.y, .1) * step(gr.x, .1 + cell * .3)); float x = h * 9. + uT * .12; float f = fract(x); float s = floor(mod(x, 4.)); vec3 c0 = s < 1. ? uA : s < 2. ? uB : s < 3. ? uC : uD; vec3 c1 = s < 1. ? uB : s < 2. ? uC : s < 3. ? uD : uA; float fw = fwidth(x); vec3 loud = mix(c0, c1, smoothstep(1. - fw * 1.5, 1., f)); float ch = step(.5, fract((floor(ll.x) + floor(p.y * 9. + 40.)) * .5)); loud = mix(loud, mix(vec3(.01), vec3(.95), ch), smoothstep(.225, .222, abs(p.y - .12))); float hard = step(.5, k); c = mix(dull, loud, hard); g = .95 * hard; e = mix(uB, uD, noise(p * 6.)) * front(p) * 2.2;" });
  const mats = ["#c6ff3d", "#ff4fd0", "#14f0ff", "#ffffff", "#ff8a1f"].map((c) => gloss(c, { roughness: .16, emissive: c, emissiveIntensity: .14, envMapIntensity: .9 }));
  const kinds = [new THREE.TorusGeometry(.5, .2, 16, 40), new THREE.CapsuleGeometry(.26, .6, 8, 18), new THREE.OctahedronGeometry(.55, 0), new THREE.TorusKnotGeometry(.36, .13, 90, 12), new THREE.IcosahedronGeometry(.45, 0)];
  const toys = Array.from({ length: 15 }, (_, i) => { const m = mesh(kinds[i % 5], mats[(i * 2 + 1) % 5]); w.add(m); return m; });
  w.drops = dropper(kinds[3], mats[1], r, r * .11, { stand: .5, hex: "#ff8fe6" }); w.add(w.drops);
  const up = w.update; w.update = (t) => { up(t); const grow = w.uniforms.uGrow.value; toys.forEach((m, i) => { const k = smooth(.25 + i * .03, .5 + i * .03, grow), a = (i / 15) * 6.283 + t * .14, R = r * (1 + k * (.38 + (i % 3) * .14)); m.visible = k > 0; m.position.set(Math.cos(a) * R, Math.sin(a * 3 + i) * r * .22 - r * .15, Math.sin(a) * R); m.rotation.set(t * .6 + i, t * .5 + i * 2, 0); m.scale.setScalar(r * .13 * (k + Math.sin(k * Math.PI) * .5) + .0001); }); };
  return w;
}
// ResortOps: eighty buggies, all lost in the dark. We put up one beacon.
export function resortWorld(r, sun) {
  const w = world({ r, sun, a: "#0b7f93", b: "#2fae5e", c: "#ffe2a6", d: "#0e5a3a", air: "#7ff0e0", airPower: .9, bump: 1.5, lift: .05, spin: 0, tilt: 0, height: "return fbm(p * 2.5 + 7.);",
    land: "float k = spread(p); float land = smoothstep(.485, .495, h); vec3 sea = mix(uA, vec3(.25, .95, .85), smoothstep(.4, .485, h)); vec3 ground = mix(uC, uB, smoothstep(.505, .53, h)); ground = mix(ground, uD, smoothstep(.55, .66, h) * (.6 + noise(p * 60.) * .5)); c = mix(sea, ground, land); float grey = dot(c, vec3(.3, .6, .1)); c = mix(mix(vec3(grey), vec3(.25, .33, .6), .5) * grey * .55, c, k); g = (1. - land) * (.3 + .6 * k); float road = smoothstep(.0035, .0015, abs(h - .54)) + smoothstep(.003, .001, abs(h - .515)); e = vec3(1., .75, .4) * (road * land * k * .8 + front(p) * 1.8);" });
  const N = 80, pin = new THREE.CylinderGeometry(.5, .5, 1, 6);
  const cars = swarm(new THREE.BoxGeometry(1, .5, 1.7), new THREE.MeshStandardMaterial({ color: "#ffffff", metalness: .2, roughness: .3, emissive: "#ffffff", emissiveIntensity: .3 }), N), lost = swarm(new THREE.SphereGeometry(1, 8, 6), glow("#ff3b30", 3), N), found = swarm(new THREE.SphereGeometry(1, 10, 8), glow("#ffd27a", 3.6), N), pins = swarm(pin, glow("#ffffff", 1.2), N);
  w.add(cars, lost, found, pins);
  // A map pin.
  const cone = new THREE.LatheGeometry([[0, 0], [.16, .3], [.42, .78], [.5, 1.1], [.42, 1.42], [.2, 1.58], [0, 1.6]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  w.drops = dropper(cone, gloss("#ff5a3d", { emissive: "#ff5a3d", emissiveIntensity: .25 }), r, r * .09, { stand: -.05, hex: "#ffc27a" }); w.add(w.drops);
  const A = [], B = []; for (let i = 0; i < N; i++) { A.push(onSphere((i * 37) % N, N)); B.push(new THREE.Vector3().crossVectors(A[i], onSphere((i * 11 + 5) % N, N)).normalize()); }
  const p = new THREE.Vector3(), f = new THREE.Vector3(), x = new THREE.Vector3(), M = new THREE.Matrix4();
  const up = w.update; w.update = (t) => {
    up(t); const grow = w.uniforms.uGrow.value;
    const spot = (i, o, h) => {
      const k = smooth(0, 1, reached(A[i], grow, .2)), a = k * Math.sin(t * .1 * (.5 + rand(i)) + i) * .75, turn = (1 - k) * (rand(i + 4) * 6 + Math.sin(t * .8 + i) * .5);
      p.copy(A[i]).multiplyScalar(Math.cos(a)).addScaledVector(B[i], Math.sin(a)); f.copy(A[i]).multiplyScalar(-Math.sin(a)).addScaledVector(B[i], Math.cos(a)).applyAxisAngle(p, turn);
      x.crossVectors(p, f).normalize(); o.quaternion.setFromRotationMatrix(M.makeBasis(x, p, f)); o.position.copy(p).multiplyScalar(r * h);
      return Math.acos(clamp(p.y, -1, 1)) < PAD - .06 ? 0 : 1 + k;       // under the pad: out of sight
    };
    cars.arrange((i, o) => { o.scale.setScalar(r * .016 * (spot(i, o, 1.035) ? 1 : .0001)); });
    pins.arrange((i, o) => { const k = Math.max(0, spot(i, o, 1.035) - 1); o.position.multiplyScalar(1 + k * .036); o.scale.set(r * .0018 * k + .0001, r * .07 * k + .0001, r * .0018 * k + .0001); });
    found.arrange((i, o) => { const k = Math.max(0, spot(i, o, 1.035) - 1); o.position.multiplyScalar(1 + k * .076); o.scale.setScalar(r * (.0085 + .003 * Math.sin(t * 3 + i)) * k + .0001); });
    lost.arrange((i, o) => { const s = spot(i, o, 1.052), blink = Math.sin(t * (3 + rand(i) * 4) + i * 3) > 0 ? 1 : .35; o.scale.setScalar(s && s < 1.9 ? r * .0062 * blink * (2 - s) : .0001); });
  };
  return w;
}
// BigBasket: bare soil and an empty kitchen. We leave a basket.
export function basketWorld(r, sun) {
  const w = world({ r, sun, a: "#5fae2e", b: "#c9dc4f", c: "#2f6b22", d: "#e8a93a", air: "#d8ff8a", airPower: .7, bump: 1, lift: .025, spin: 0, tilt: 0, height: "return fbm(p * 3.);",
    land: "float k = spread(p); vec3 soil = mix(vec3(.17, .09, .05), vec3(.36, .21, .12), fbm3(p * 9.)); vec3 q = p * 7. + fbm3(p * 3.) * .8; vec3 id = floor(q); float s = h31(id); vec3 farm = s < .3 ? uA : s < .55 ? uB : s < .8 ? uC : uD; float rows = .5 + .5 * sin(dot(fract(q), normalize(vec3(s, 1. - s, .5))) * 60.); farm *= .78 + rows * .3; vec3 f = abs(fract(q) - .5); float hedge = smoothstep(.45, .49, max(f.x, max(f.y, f.z))); farm = mix(farm, uC * .4, hedge); soil *= .8 + .2 * rows; c = mix(soil, farm, k); e = vec3(.8, 1., .3) * front(p) * 1.6;" });
  const cane = new THREE.MeshStandardMaterial({ color: "#d9964a", metalness: .05, roughness: .55, envMapIntensity: .7 }), basket = new THREE.Group(), staves = 34, bands = 7;
  class Hoop extends THREE.Curve { constructor(y, k) { super(); this.y = y; this.k = k; } getPoint(t, out = new THREE.Vector3()) { const a = t * 6.283185, wob = 1.13 + .028 * Math.cos(a * staves / 2 + this.k * Math.PI), R = Math.sqrt(1 - this.y * this.y) * r * wob; return out.set(Math.cos(a) * R, this.y * r * wob, Math.sin(a) * R); } }
  for (let b = 0; b < bands; b++) basket.add(new THREE.Mesh(new THREE.TubeGeometry(new Hoop(-.12 - b * .115, b % 2), 272, r * .032, 6, true), cane));
  class Stave extends THREE.Curve { constructor(a, k) { super(); this.a = a; this.k = k; } getPoint(t, out = new THREE.Vector3()) { const y = -.03 - t * .9, R = Math.sqrt(1 - y * y), q = (-(y + .12)) / .115, wob = 1.13 - .028 * Math.cos((q + this.k) * Math.PI) * (q > -.4 ? 1 : 0); return out.set(Math.cos(this.a) * R * r * wob, y * r * wob, Math.sin(this.a) * R * r * wob); } }
  for (let i = 0; i < staves; i++) basket.add(new THREE.Mesh(new THREE.TubeGeometry(new Stave((i / staves) * 6.283185, i % 2), 40, r * .024, 6), cane));
  basket.add(mesh(new THREE.TorusGeometry(r * 1.16, r * .06, 12, 120), cane, [0, -.02 * r, 0], [Math.PI / 2, 0, 0])); w.add(basket);
  const leaf = gloss("#3f8f2a", { roughness: .38 }), stem = new THREE.CapsuleGeometry(.05, .3, 4, 8), ball = new THREE.SphereGeometry(1, 40, 30);
  const goods = [["#ff8a1f", [1, .95, 1]], ["#e8322a", [1.05, .86, 1.05]], ["#b6e03a", [.8, .8, 1.05]], ["#5a2a7a", [.72, 1.35, .72]], ["#ffd83a", [.75, .75, 1.15]], ["#2f9a3a", [1, .85, 1]]].map(([c, s], i) => { const o = new THREE.Group(); o.add(mesh(ball, gloss(c, { roughness: .38, envMapIntensity: .8 }), [0, 0, 0], [0, 0, 0], s), mesh(stem, leaf, [0, s[1] + .08, 0], [0, 0, .2]), mesh(new THREE.SphereGeometry(.34, 14, 10), leaf, [.24, s[1] + .1, 0], [0, 0, -.4], [1, .16, .5])); w.add(o); return { o, i }; });
  w.drops = dropper(new THREE.SphereGeometry(1, 28, 20), gloss("#ff8a1f", { roughness: .35 }), r, r * .05, { stand: .8, hex: "#e8ff9a" }); w.add(w.drops);
  const up = w.update; w.update = (t) => { up(t); const grow = w.uniforms.uGrow.value, k = smooth(.45, .95, grow); basket.visible = k > 0; basket.position.y = -(1 - k) * r * 1.3; basket.scale.setScalar(.6 + k * .4); basket.rotation.y = t * .03; goods.forEach(({ o, i }) => { const j = smooth(.4 + i * .06, .62 + i * .06, grow), a = (i / 6) * 6.283 + t * .11, R = r * (1.1 + j * .5); o.visible = j > 0; o.position.set(Math.cos(a) * R, r * (.1 + .16 * Math.sin(a * 2 + i)) * j, Math.sin(a) * R); o.rotation.set(t * .3 + i, t * .4, i); o.scale.setScalar(r * (.12 + (i % 3) * .03) * (j + Math.sin(j * Math.PI) * .3) + .0001); }); };
  return w;
}

// ---- Off-duty: a slow sea at the end of the day ------------------------------------------------
export function duskWorld(r, sun) {
  return world({ r, sun, a: "#1c2a6b", b: "#ff8f7a", c: "#ffd9a8", air: "#ff9a86", airPower: 1.2, bump: .55, spin: .004, ambient: .1, detail: 200, clouds: "#ffc4b4", height: "vec3 q = p * 34.; return noise(q + vec3(uT * .25, 0., uT * .2)) * .5 + noise(q * 2.3 - uT * .3) * .3 + ridge(p * 9. + uT * .02) * .4;",
    land: `float s = fbm3(p * vec3(4., 4., 11.) + uT * .01); c = mix(uA, uB, smoothstep(.3, .75, s) * .3); g = .8; vec3 q = p * vec3(70., 8., 420.) + vec3(uT * .3, 0., uT * 1.1); q.x += noise(p * 60.) * 3.; float glim = pow(noise(q), 6.) + pow(noise(q * 2.3 + 5.), 8.) * .7; float path = exp(-pow((p.x - .1) * 6.5, 2.)); e = mix(uB, uC, path) * glim * (.12 + path * 2.6);` });
}
export { smooth, clamp };
