import * as THREE from "three";
import { bake } from "./bake";
import { inferno } from "./blast";
import { T, clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { metal } from "./props";
import { BOX, throws } from "./surface";

/*
  What a fight's made of: bolts, blades and the light they leave behind them,
  sparks, fire, and the raiders. Nothing in here keeps time of its own. Each is
  told what second of the scene it is, so it all runs backwards as well.
*/

const UP = new THREE.Vector3(0, 1, 0), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
export const RED = "#ff2a1c", BLUE = "#3fb8ff";

// ---- Anything made of light: white hot in the middle, its own colour at the edge ----
const hot = (hex, power = 1) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: col(hex) }, uP: { value: power } },
  vertexShader: `varying vec3 vN, vV; void main() { mat4 m = modelViewMatrix; vec3 n = normal;
    #ifdef USE_INSTANCING
      m = modelViewMatrix * instanceMatrix;
    #endif
    vec4 e = m * vec4(position, 1.); vN = normalize(mat3(m) * n); vV = normalize(-e.xyz); gl_Position = projectionMatrix * e; }`,
  fragmentShader: `varying vec3 vN, vV; uniform vec3 uC; uniform float uP; void main() { float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(uC * 3.2, uC * .8 + vec3(3.4), smoothstep(.3, .85, f)) * uP, 1.); }`
});
const haze = (hex, power = 1, soft = 3.2) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: col(hex) }, uP: { value: power } },
  vertexShader: `varying vec3 vN, vV; varying float vY; void main() { mat4 m = modelViewMatrix; vY = uv.y;
    #ifdef USE_INSTANCING
      m = modelViewMatrix * instanceMatrix;
    #endif
    vec4 e = m * vec4(position, 1.); vN = normalize(mat3(m) * normal); vV = normalize(-e.xyz); gl_Position = projectionMatrix * e; }`,
  fragmentShader: `varying vec3 vN, vV; varying float vY; uniform vec3 uC; uniform float uP; void main() { float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * pow(f, ${soft.toFixed(1)}) * uP, 1.); }`
});

/*
  Bolts. Each is { t, from, to, v }: it leaves at t and goes straight, at v a
  second, till it gets there. size is how long and how thick.
*/
export function bolts(list, hex, [long, thick]) {
  const N = 26, g = new THREE.Group(), o = new THREE.Object3D(), cores = new THREE.InstancedMesh(new THREE.CapsuleGeometry(1, 1, 5, 10).scale(1, 1 / 3, 1), hot(hex, 1.2), N), airs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), haze(hex, .7, 5), N);
  [cores, airs].forEach((m) => { m.frustumCulled = false; g.add(m); });
  const shots = list.map((b) => { const way = b.to.clone().sub(b.from), far = way.length(); way.normalize(); return { ...b, far, way, end: b.t + far / b.v, turn: new THREE.Quaternion().setFromUnitVectors(UP, way) }; });
  g.set = (s) => {
    let n = 0; for (const b of shots) {
      if (s < b.t || s > b.end || n >= N) continue; const gone = (s - b.t) * b.v, l = Math.min(long, gone + .02, b.far - gone + .1);
      o.position.copy(b.from).addScaledVector(b.way, gone - l / 2); o.quaternion.copy(b.turn); o.scale.set(thick, l, thick); o.updateMatrix(); cores.setMatrixAt(n, o.matrix); o.scale.set(thick * 5, l * .8, thick * 5); o.updateMatrix(); airs.setMatrixAt(n, o.matrix); n++;
    }
    cores.count = airs.count = n; g.visible = n > 0; if (n) cores.instanceMatrix.needsUpdate = airs.instanceMatrix.needsUpdate = true;
  };
  g.shots = shots; return g;
}

/*
  A blade: a hilt, a line of light out of it, and the light it drags through the
  air when it's swung. where(s, hilt, way) says where it was at any moment.
*/
export function blade(hex, long, where) {
  const g = new THREE.Group(), stick = new THREE.Group(), core = new THREE.Mesh(new THREE.CapsuleGeometry(.0088, 1, 6, 14).translate(0, .5, 0), hot(hex, 1.25)), air = new THREE.Mesh(new THREE.CapsuleGeometry(.046, 1, 8, 20).translate(0, .5, 0), haze(hex, .7)), steel = metal("#c9d2e2", 1, .22), dark = metal("#14171f", .6, .5);
  stick.add(mesh(new THREE.CylinderGeometry(.0135, .0125, .14, 16), steel, [0, -.04, 0]), mesh(new THREE.CylinderGeometry(.0165, .0145, .03, 16), dark, [0, .025, 0]), mesh(new THREE.CylinderGeometry(.0155, .0155, .05, 12), dark, [0, -.06, 0]), mesh(new THREE.SphereGeometry(.015, 12, 8), steel, [0, -.112, 0]), mesh(new THREE.BoxGeometry(.008, .02, .012), glow(hex, 3), [.014, -.012, 0]));
  const K = 22, AT = [.3, .62, .9, 1.02], M = 4, p = new Float32Array((K + 1) * M * 3), a = new Float32Array((K + 1) * M), ix = []; for (let i = 0; i < K; i++) for (let m = 0; m < M - 1; m++) { const q = i * M + m; ix.push(q, q + 1, q + M, q + 1, q + M + 1, q + M); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(p, 3)); tg.setAttribute("aA", new THREE.BufferAttribute(a, 1)); tg.setIndex(ix);
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: col(hex) } }, vertexShader: `attribute float aA; varying float vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying float vA; uniform vec3 uC; void main() { gl_FragColor = vec4(uC * vA * (.7 + vA * 1.6), 1.); }` }));
  trail.frustumCulled = false; g.add(stick, trail); stick.add(core, air); g.heart = new THREE.Object3D(); g.heart.position.y = long * .55; stick.add(g.heart);
  const h = new THREE.Vector3(), w = new THREE.Vector3(), h0 = new THREE.Vector3(), w0 = new THREE.Vector3();
  g.tip = new THREE.Vector3(); g.mid = new THREE.Vector3(); g.hilt = h; g.way = w;
  // on: how much of it is out. s: when it is.
  g.set = (s, on, time) => {
    where(s, h, w); stick.position.copy(h); stick.quaternion.setFromUnitVectors(UP, w); const l = long * on; core.visible = air.visible = on > .01; core.scale.set(1, l, 1); air.scale.set(1, l * 1.02, 1);
    const buzz = 1 + Math.sin(time * 71) * .05 + Math.sin(time * 113) * .04; core.material.uniforms.uP.value = 1.25 * buzz; air.material.uniforms.uP.value = .62 * buzz; g.tip.copy(h).addScaledVector(w, l); g.mid.copy(h).addScaledVector(w, l * .55);
    trail.visible = on > .6; if (!trail.visible) return; let gone = 0;
    for (let j = 0; j <= K; j++) {
      where(s - j * .0052, h0, w0); v1.copy(h0).addScaledVector(w0, long); if (j) gone += v1.distanceTo(v0); v0.copy(v1); const k = (1 - j / K) ** 2.4 * smooth(.02, .4, gone);
      for (let m = 0; m < M; m++) { v2.copy(h0).addScaledVector(w0, long * AT[m]); v2.toArray(p, (j * M + m) * 3); a[j * M + m] = k * [0, .16, .5, 0][m]; }
    }
    for (let m = 0; m < M; m++) a[m] = a[M + m] * .9; tg.attributes.position.needsUpdate = tg.attributes.aA.needsUpdate = true;
  };
  return g;
}

/*
  Sparks, a handful at a time. Each event is { t, at, size, n?, way? }; however
  many there are in the scene only a few are ever flying at once.
*/
export function flying(events, hex, { pool = 8, count = 90, life = .75, drop = 2.6 } = {}) {
  const g = new THREE.Group(), seed = new Float32Array(count * 4); for (let i = 0; i < count; i++) seed.set([rand(i + .1) * 2 - 1, rand(i + .2) * 2 - 1, rand(i + .3) * 2 - 1, rand(i + .4)], i * 4);
  const geo = new THREE.BufferGeometry(), idx = new Float32Array(count * 2), sd = new Float32Array(count * 8); for (let i = 0; i < count; i++) { idx[i * 2 + 1] = 1; for (const k of [0, 1]) sd.set(seed.subarray(i * 4, i * 4 + 4), i * 8 + k * 4); }
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6), 3)); geo.setAttribute("aS", new THREE.BufferAttribute(sd, 4)); geo.setAttribute("aE", new THREE.BufferAttribute(idx, 1));
  const sets = Array.from({ length: pool }, () => { const u = { uAge: { value: 0 }, uSize: { value: 1 }, uWay: { value: new THREE.Vector3() }, uC: { value: col(hex) } }, m = new THREE.LineSegments(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    // Each is a short streak along the way it's going, and it falls.
    vertexShader: `attribute vec4 aS; attribute float aE; uniform float uAge, uSize; uniform vec3 uWay; varying float vA; void main() { float life = ${life.toFixed(2)} * (.35 + aS.w * .65), a = max(0., uAge - aE * .035); vec3 d = normalize(aS.xyz + vec3(.001)) * (.5 + aS.w * 1.6) + uWay * (.4 + aS.w); float slow = (1. - exp(-a * 3.4)) / 3.4; vec3 p = (d * slow * 2.4 - vec3(0., ${drop.toFixed(2)}, 0.) * a * a * .5) * uSize; vA = smoothstep(life, life * .2, uAge) * (1. - aE * .7); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying float vA; uniform vec3 uC; void main() { gl_FragColor = vec4(mix(uC * 3., vec3(5., 4.4, 3.6), vA * .6) * vA, 1.); }` })); m.frustumCulled = false; m.visible = false; const f = flare(hex, 1, 0, .7); g.add(m, f); return { m, u, f }; });
  g.set = (s) => { let n = 0; for (const e of events) { const age = s - e.t; if (age < 0 || age > life) continue; if (n >= pool) break; const q = sets[n++]; q.m.visible = true; q.m.position.copy(e.at); q.u.uAge.value = age; q.u.uSize.value = e.size; e.way ? q.u.uWay.value.copy(e.way) : q.u.uWay.value.set(0, 0, 0); q.f.position.copy(e.at); q.f.material.uniforms.uSize.value = e.size * 1.25; q.f.material.uniforms.uP.value = 1.7 * Math.exp(-age * 19) * (e.glow ?? 1); } for (; n < pool; n++) { sets[n].m.visible = false; sets[n].f.material.uniforms.uP.value = 0; } };
  return g;
}

/*
  Something going up. A lump of burning gas that goes from white through orange
  to soot and thins out as it does; bits of whatever it was; and a ring of light. Events are
  { t, at, size, long }.
*/
export function fires(events, { pool = 5 } = {}) {
  const g = new THREE.Group(), scrap = metal("#2a2c34", .7, .5), sets = Array.from({ length: pool }, (_, i) => {
    const u = { uK: { value: 0 } }, m = inferno([0, 1, 2], { steps: 26, sun: [.3, .85, -.3] });
    const halo = flare("#ff9a4a", 1, 0, .4), bits = swarm(BOX, scrap, 22), ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: u.uK }, vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform float uK; void main() { float r = length(v), at = 1. - pow(1. - min(1., uK * 1.5), 2.6); gl_FragColor = vec4(vec3(1., .62, .34) * (exp(-abs(r - at) * 60.) * 1.4 + exp(-max(0., at - r) * 14.) * step(r, at) * .35) * pow(max(0., 1. - uK * 1.5), 1.4) * step(r, 1.), 1.); }` }));
    ring.frustumCulled = false; g.add(m, halo, bits, ring); return { m, u, halo, bits, ring };
  });
  g.lit = { at: new THREE.Vector3(), k: 0, size: 1 };
  g.set = (s) => {
    let n = 0; g.lit.k = 0; g.updateWorldMatrix(true, false);
    for (const e of events) {
      const k = (s - e.t) / e.long; if (k < 0 || k > 1 || n >= pool) continue; const q = sets[n++], grow = 1 - (1 - Math.min(1, k * 1.6)) ** 3.2; q.bits.visible = true; q.u.uK.value = k;
      // The same gas as the big one (blast.js): one lump, and two more that break out of it a moment later.
      q.m.lay([0, 1, 2].map((i) => { const r = (x) => rand(e.t * 7.3 + i * 3.1 + x) - .5; v2.set(r(1), r(2) + .25, r(3)).multiplyScalar(i ? e.size * 1.5 * (.4 + grow * .6) : 0).add(e.at); g.localToWorld(v2); return [v2.x, v2.y, v2.z, e.size * (i ? .95 : 1.35), (k * 1.04 - i * .035) * 13, e.t * 1.7 + i]; }), s);
      q.halo.position.copy(e.at); q.halo.material.uniforms.uSize.value = e.size * 7; q.halo.material.uniforms.uP.value = 1.1 * Math.exp(-k * 9); q.ring.visible = !!e.ring; q.ring.position.copy(e.at); q.ring.rotation.set(-1.25, .3, e.t); q.ring.scale.setScalar(e.size * 5.5);
      q.bits.arrange((i, o) => { v2.set(rand(i + e.t) - .5, rand(i + e.t + .3) - .5, rand(i + e.t + .6) - .5).normalize(); o.position.copy(e.at).addScaledVector(v2, e.size * (.2 + (1 - (1 - k) ** 1.7) * (1.6 + rand(i + 5) * 3))); o.rotation.set(s * 3 + i, s * 2.2 * (rand(i) - .5) * 4, i); const z = e.size * (.05 + rand(i + 9) ** 3 * .24) * smooth(1, .7, k); o.scale.set(z, z * .35, z * 1.5); });
      const glowing = Math.exp(-k * 5.5); if (glowing * e.size > g.lit.k * g.lit.size) { g.lit.k = glowing; g.lit.size = e.size; g.lit.at.copy(e.at); }
    }
    for (; n < pool; n++) { const q = sets[n]; q.m.visible = q.bits.visible = q.ring.visible = false; q.halo.material.uniforms.uP.value = 0; }
  };
  return g;
}

// ---- Putting a hand where it's wanted. The elbow drops, and out to its own side ----
const A = .15, B = .155;
export function reach(chest, { top, low }, side, target, drop = .9) {
  v0.copy(target); chest.worldToLocal(v0).sub(top.position); const d = clamp(v0.length(), .03, A + B - .0006); v0.normalize();
  const c = clamp((d * d - A * A - B * B) / (2 * A * B), -1, 1), bend = Math.acos(c); low.rotation.set(bend, 0, 0);
  // Where the hand would be with the shoulder at rest, and a frame round it; then the same frame round where it's wanted.
  v1.set(0, -A - B * c, -B * Math.sin(bend)).normalize(); v2.set(1, 0, 0); v3.crossVectors(v2, v1).normalize(); m0.makeBasis(v2, v1, v3);
  v3.set(side * .75, -drop, .35); v3.addScaledVector(v0, -v3.dot(v0)).normalize().negate(); v2.crossVectors(v0, v3).normalize(); m1.makeBasis(v2, v0, v3); top.quaternion.setFromRotationMatrix(m1.multiply(m0.transpose()));
}

/*
  A raider. The crew are machines, thin and black, one red eye each; when
  they're hit they only fall over and go dark. Their captain is a head taller, in
  a mask and a long coat. Built like Harsha is, so they can be posed the same way.
*/
export function raider(chief = false) {
  const group = new THREE.Group(), hips = new THREE.Group(), chest = new THREE.Group(), head = new THREE.Group(); group.add(hips); hips.add(chest); chest.add(head); hips.position.y = .44; head.position.y = .45;
  const shell = metal(chief ? "#2b2d38" : "#3a3f4a", .75, .34, { envMapIntensity: 1.7 }, { wear: .7, grime: .6, bevel: .008, scale: 1.2 }), cloth = metal(chief ? "#17171e" : "#1d2028", .2, .8, {}, { wear: .1, grime: .7, bevel: .004 }), trim = metal(chief ? "#a3241a" : "#6b6f7a", .8, .35, {}, { bevel: .004 }), eye = new THREE.MeshBasicMaterial({ color: col(RED).multiplyScalar(5) });
  const put = (parent, ...parts) => { const t = new THREE.Group(); t.add(...parts); bake(t).forEach(([m, geometry]) => parent.add(new THREE.Mesh(geometry, m))); }, box = (mat, at, size, rot) => mesh(BOX, mat, at, rot, size);
  put(chest, box(shell, [0, .235, -.02], [.24, .15, .15], [-.1, 0, 0]), box(shell, [0, .12, -.012], [.17, .12, .12]), box(cloth, [0, .02, 0], [.16, .12, .11]), box(trim, [0, .24, -.1], [.07, .05, .012], [-.1, 0, 0]), box(shell, [0, .22, .085], [.15, .17, .06]), mesh(new THREE.CylinderGeometry(.035, .045, .07, 14), cloth, [0, .34, 0]));
  [-1, 1].forEach((k) => put(chest, box(shell, [k * .165, .3, 0], chief ? [.12, .045, .17] : [.09, .05, .12], [0, 0, k * -.32]), box(trim, [k * .172, .322, 0], chief ? [.1, .012, .14] : [.06, .01, .09], [0, 0, k * -.32])));
  if (chief) put(head, mesh(new THREE.SphereGeometry(1, 28, 20), shell, [0, .01, .012], [0, 0, 0], [.1, .135, .118]), box(trim, [0, .1, -.085], [.014, .12, .06], [-.5, 0, 0]), ...[-1, 1].flatMap((k) => [box(shell, [k * .068, -.045, -.062], [.045, .11, .07], [.12, k * .5, k * .14]), box(trim, [k * .1, .06, .03], [.014, .16, .05], [-.45, 0, k * .22])]));
  else put(head, mesh(new THREE.SphereGeometry(1, 24, 18), shell, [0, .01, .01], [0, 0, 0], [.082, .1, .1]), box(shell, [0, -.055, -.04], [.09, .06, .09]), box(trim, [0, .1, .02], [.02, .03, .13]), box(cloth, [0, .012, -.075], [.13, .035, .05]));
  head.add(...(chief ? [box(eye, [0, -.025, -.108], [.009, .1, .016]), ...[-1, 1].map((k) => box(eye, [k * .036, .034, -.1], [.05, .009, .014], [0, k * .42, k * -.3]))] : [mesh(new THREE.SphereGeometry(.016, 14, 10), eye, [0, .013, -.1])]));
  const limb = (parent, at, long, short, r, end) => { const top = new THREE.Group(), low = new THREE.Group(); top.position.set(...at); low.position.y = -long; put(top, mesh(new THREE.CapsuleGeometry(r * .8, long - r, 4, 12), cloth, [0, -long / 2, 0]), box(shell, [0, -long * .42, -r * .15], [r * 2.1, long * .58, r * 2.1]), mesh(new THREE.SphereGeometry(r, 14, 10), trim, [0, -long, 0])); put(low, mesh(new THREE.CapsuleGeometry(r * .7, short - r, 4, 12), cloth, [0, -short / 2, 0]), box(shell, [0, -short * .55, 0], [r * 2, short * .6, r * 2]), ...end); top.add(low); parent.add(top); return { top, low }; };
  const legs = [-1, 1].map((k) => limb(hips, [k * .068, -.02, 0], .2, .2, .046, [box(shell, [0, -.19, -.028], [.085, .05, .16])])), arms = [-1, 1].map((k) => limb(chest, [k * .15, .285, 0], A, .14, .034, [mesh(new THREE.SphereGeometry(.032, 14, 10), cloth, [0, -B, 0])]));
  // The coat: a sheet from the shoulders, left behind when he moves.
  let coat = null; const W = 12, H = 10; if (chief) { const c = new THREE.PlaneGeometry(1, 1, W, H); coat = throws(new THREE.Mesh(c, metal("#221c26", .1, .8, { side: THREE.DoubleSide }, { wear: 0, grime: .8 }))); coat.frustumCulled = false; chest.add(coat); }
  let gun = null; if (!chief) { gun = new THREE.Group(); put(gun, box(shell, [0, 0, -.06], [.032, .05, .3]), box(cloth, [0, -.045, .03], [.026, .07, .04], [.3, 0, 0]), box(trim, [0, .035, -.04], [.016, .02, .12]), mesh(new THREE.CylinderGeometry(.011, .011, .13, 10), cloth, [0, .004, -.26], [Math.PI / 2, 0, 0]), box(shell, [0, -.005, .12], [.026, .06, .09])); group.add(gun); }
  const spark = flare(RED, .5, 0, .8); group.add(spark);
  return {
    group, chest, arms, head, gun, spark,
    pose({ crouch = 0, lean = 0, twist = 0, split = 0, walk = 0, stride = 0, tilt = 0, nod = 0, look = 0, kneel = 0, limp = 0, wind = 0 }, s) {
      const swing = Math.sin(walk) * .62 * stride, live = 1 - limp, b = Math.sin(s * 1.6 + 1) * .015 * live;
      [1, -1].forEach((k, i) => { const l = legs[i]; l.top.rotation.x = crouch * 1.3 + split * k + swing * k + kneel * (i ? 1.45 : .1); l.top.rotation.z = -k * (.1 + limp * .14); l.low.rotation.x = -(crouch * 2.1 + Math.max(0, -k * Math.cos(walk)) * .8 * stride + kneel * (i ? 1.5 : 1.75)); });
      hips.position.y = .44 - (1 - Math.cos(crouch * 1.3)) * .2 - (1 - Math.cos(crouch * .8)) * .2 - kneel * .185 + Math.abs(Math.cos(walk)) * .016 * stride; chest.rotation.set(-lean + b, twist + swing * .14, tilt); head.rotation.set(nod + lean * .5, look - twist * .6, limp * .3);
      arms.forEach(({ top, low }, i) => { top.rotation.set(.1 - (i ? -1 : 1) * swing * .7 + limp * .4, 0, (i ? 1 : -1) * (.12 + limp * .7)); low.rotation.set(.25 + limp * .3, 0, 0); }); eye.color.copy(col(RED)).multiplyScalar(lerp(5, .06, limp));
      if (!coat) return; const p = coat.geometry.attributes.position; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const x = i / W * 2 - 1, y = j / H, flare_ = .17 + y * .17, a = x * lerp(1.15, 1.5, y); p.setXYZ(j * (W + 1) + i, Math.sin(a) * flare_ + Math.sin(s * 2.1 + y * 2.4 + x) * .02 * y, .31 - y * lerp(.68, .56, Math.min(1, wind)), .03 + Math.cos(a) * flare_ * .72 + y * y * (.05 + wind * .34) + Math.sin(s * 3.3 - y * 4 + x * 2.2) * (.012 + wind * .035) * y); } p.needsUpdate = true; coat.geometry.computeVertexNormals();
    }
  };
}

export { T };
