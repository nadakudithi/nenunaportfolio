import * as THREE from "three";
import { clamp, lerp, rand } from "./kit";
import { PX } from "./sky";

/*
  The big one. Not a picture of an explosion but the inside of one: a lump of
  gas with a density and a temperature at every point, looked through a step at
  a time. Hot gas gives off light, soot stops it, and what's behind soot is in
  its shade, which is where the folds come from. Round it go the things that
  leave faster than the fire does: sparks drawn as long as they travel while the
  shutter's open, burning lumps with smoke coming off them, and the wave.
*/

/*
  A block of noise the size of a sugar lump, that repeats. Red: billows, the way
  smoke bulges (how near the nearest of a lot of scattered points is, at three
  sizes). Green: the same again but finer, for the edges.
*/
let lump = null;
function billows() {
  if (lump) return lump;
  const S = 64, data = new Uint8Array(S ** 3 * 2);
  const near = (C, seed) => {
    const p = new Float32Array(C ** 3 * 3), out = new Float32Array(S ** 3), step = C / S; for (let i = 0; i < p.length; i++) p[i] = rand(i * 1.37 + seed);
    for (let z = 0, n = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, n++) {
      const fx = x * step, fy = y * step, fz = z * step, cx = Math.floor(fx), cy = Math.floor(fy), cz = Math.floor(fz); let m = 9;
      for (let k = -1; k < 2; k++) { const zz = ((cz + k + C) % C) * C; for (let j = -1; j < 2; j++) { const yy = (zz + (cy + j + C) % C) * C; for (let i = -1; i < 2; i++) { const q = (yy + (cx + i + C) % C) * 3, a = cx + i + p[q] - fx, b = cy + j + p[q + 1] - fy, c = cz + k + p[q + 2] - fz, d = a * a + b * b + c * c; if (d < m) m = d; } } }
      out[n] = 1 - Math.min(1, Math.sqrt(m));
    }
    return out;
  };
  const a = near(4, 1), b = near(8, 50), c = near(16, 90); for (let i = 0; i < a.length; i++) { data[i * 2] = clamp(a[i] * .58 + b[i] * .29 + c[i] * .13) * 255; data[i * 2 + 1] = clamp(b[i] * .45 + c[i] * .55) * 255; }
  lump = new THREE.Data3DTexture(data, S, S, S); lump.format = THREE.RGFormat; lump.type = THREE.UnsignedByteType; lump.minFilter = lump.magFilter = THREE.LinearFilter; lump.wrapS = lump.wrapT = lump.wrapR = THREE.RepeatWrapping; lump.unpackAlignment = 1; lump.needsUpdate = true; return lump;
}

const HEAT = `vec3 fire(float h) { vec3 c = mix(vec3(0.), vec3(.95, .1, .012), smoothstep(.02, .36, h)); c = mix(c, vec3(1.9, .5, .06), smoothstep(.3, .7, h)); c = mix(c, vec3(3.1, 1.75, .62), smoothstep(.7, 1.15, h)); return mix(c, vec3(6.5, 5.6, 4.4), smoothstep(1.2, 1.75, h)); }`;

/*
  The fire. balls: [when it goes, where, how big it gets, how fast it burns out].
  They're drawn as one, so where two meet they run into each other.
*/
export function inferno(balls, { sun = [.4, .5, -.6], steps = 46 } = {}) {
  const N = balls.length, u = { uN: { value: billows() }, uB: { value: balls.map(() => new THREE.Vector4()) }, uA: { value: balls.map(() => new THREE.Vector4()) }, uSun: { value: new THREE.Vector3(...sun).normalize() }, uJ: { value: 0 } }, coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u, defines: { BALLS: N, STEPS: coarse ? Math.min(30, Math.round(steps * .7)) : steps },
    // The whole screen, stood as far off as the front of the fire is: what's nearer than that is in front of it, and we can fly right up to it.
    vertexShader: `uniform vec4 uB[BALLS]; varying vec3 vW; void main() { float d = 1e5; for (int i = 0; i < BALLS; i++) if (uB[i].w > .001) d = min(d, -(viewMatrix * vec4(uB[i].xyz, 1.)).z - uB[i].w * .78); d = max(d, .3);
      // Only the part of the screen it could be on.
      vec2 lo = vec2(1.), hi = vec2(-1.), P = vec2(projectionMatrix[0][0], projectionMatrix[1][1]); for (int i = 0; i < BALLS; i++) if (uB[i].w > .001) { vec3 c = (viewMatrix * vec4(uB[i].xyz, 1.)).xyz; float r = uB[i].w * 1.32, z = -c.z; if (z < -r) continue; if (z < r * 1.1) { lo = vec2(-1.); hi = vec2(1.); } else { vec2 a = c.xy - r, b = c.xy + r; lo = min(lo, min(a / (z - r), a / (z + r)) * P); hi = max(hi, max(b / (z - r), b / (z + r)) * P); } }
      vec2 at = mix(clamp(lo, -1., 1.), max(clamp(lo, -1., 1.), clamp(hi, -1., 1.)), position.xy * .5 + .5); vec3 e = vec3(at.x / projectionMatrix[0][0], at.y / projectionMatrix[1][1], -1.); vW = cameraPosition + e * mat3(viewMatrix); gl_Position = vec4(at * d, projectionMatrix[2][2] * -d + projectionMatrix[3][2], d); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D uN; uniform vec4 uB[BALLS], uA[BALLS]; uniform vec3 uSun; uniform float uJ; varying vec3 vW;
      ${HEAT}
      // How thick it is here, and how hot. uB: middle and size. uA: heat, how far it's come apart, how far it's rolled, and which it is.
      // And which way out of the lump this is, for which side of it the sun's on.
      vec3 gas(vec3 p, bool fine) {
        vec3 o = vec3(0.);
        for (int i = 0; i < BALLS; i++) {
          float R = uB[i].w; if (R < .001) continue; vec3 q = (p - uB[i].xyz) / R; float d = length(q); if (d > 1.3) continue;
          vec3 s = q * .46 + uA[i].w * vec3(.37, .71, .53) + vec3(0., -uA[i].z, uA[i].z * .6); float a = texture(uN, s).r, b = texture(uN, s * 2.6 + a * .22).r, c = fine ? texture(uN, s * 6.3 + b * .3).g : .5;
          // It goes out in fingers: whatever got a head start keeps it.
          float g = texture(uN, q / max(d, .05) * .34 + uA[i].w * .27).r; float f = smoothstep(0., .16, (.34 + a * .62 + (g - .35) * .44 - d * .96 - (1. - b) * .46 - (1. - c) * .2)); f *= smoothstep(uA[i].y - .16, uA[i].y + .16, b * .62 + c * .38 + .06);
          // Hottest inside, and in the creases; the bulges have been out in the cold longest.
          float h = uA[i].x + (.55 - b) * .95 + (g - .55) * 1.1 + (a - .5) * .7 - d * .5 + (.5 - c) * .5; if (f > o.x) o = vec3(f, h, dot(q, uSun) / max(d, .05));
        }
        return o;
      }
      void main() {
        vec3 eye = cameraPosition, way = normalize(vW - eye); float t0 = 1e6, t1 = 0., big = 0.;
        for (int i = 0; i < BALLS; i++) { float R = uB[i].w; if (R < .001) continue; vec3 o = eye - uB[i].xyz; float b = dot(o, way), k = b * b - dot(o, o) + R * R * 1.69; if (k < 0.) continue; k = sqrt(k); if (k - b < 0.) continue; t0 = min(t0, max(0., -b - k)); t1 = max(t1, k - b); big = max(big, R); }
        if (t1 <= t0) discard;
        float dt = (t1 - t0) / float(STEPS), t = t0 + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uJ), clear = 1.; vec3 sum = vec3(0.);
        for (int i = 0; i < STEPS; i++) {
          vec3 p = eye + way * t; t += dt; vec3 g = gas(p, true); if (g.x < .012) continue;
          float a = 1. - exp(-g.x * dt * 17. / big);
          // Shade: how much of it there is between here and the sun, and between here and open space. And light from the fire underneath.
          vec3 s1 = gas(p + uSun * big * .13, false), s2 = gas(p - way * big * .07, false); float lit = exp(-s1.x * 2.9) * smoothstep(-.75, .7, g.z), open_ = 1. - s2.x * .7, under = max(0., s2.y) * .5 + max(0., g.y);
          vec3 soot = vec3(.062, .052, .05); vec3 c = soot * (vec3(2.5, 2.1, 1.95) * lit + vec3(.1, .075, .16)) * open_ + vec3(.45, .1, .02) * under * under * .35 + fire(g.y) * (.35 + .65 * open_);
          sum += clear * a * c; clear *= 1. - a; if (clear < .02) { clear = 0.; break; }
        }
        gl_FragColor = vec4(sum, 1. - clear);
      }`
  })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; m.scale.setScalar(1e-4);
  // One lump, by hand: where, how big it gets, how far through its 13 it is, and which it is.
  const lay = (i, x, y, z, size, a, id) => { const on = a > 0 && a < 13, k = a / 13; u.uB.value[i].set(x, y, z, on ? size * (1 - Math.exp(-a * 2.6)) * (.86 + .42 * k) + .02 * size : 0); if (on) u.uA.value[i].set(1.62 * Math.exp(-a * .27) - .22 - k * .25, lerp(-.2, 1.1, clamp((k - .16) / .84) ** 1.05), a * .035, id); return on; };
  m.lay = (list, seed) => { let any = false; for (let i = 0; i < N; i++) any = (list[i] ? lay(i, ...list[i]) : lay(i, 0, 0, 0, 0, 0, 0)) || any; m.visible = any; u.uJ.value = (seed * 7.13) % 1; };
  // age: how long since the first of them. How hot they are goes down fast and then slowly; how big they are does the opposite.
  m.set = (age) => {
    let any = false;
    balls.forEach(([t, at, size, life], i) => { any = lay(i, at[0], at[1], at[2], size, (age - t) * 13 / life, i + 1) || any; });
    m.visible = any; u.uJ.value = (age * 7.13) % 1;
  };
  return m;
}

// Sparks. Each is as long on screen as the way it goes while the shutter's open, and slows down as if there were still some air.
export function shower(bursts, { count = 2600, shutter = .05 } = {}) {
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = count;
  const c = new Float32Array(count * 4), d = new Float32Array(count * 4), v = new THREE.Vector3();
  for (let i = 0; i < count; i++) { const [t, at, power] = bursts[i % bursts.length]; c.set([...at, t], i * 4); v.set(rand(i) - .5, rand(i + .31) - .5, rand(i + .57) - .5).normalize(); d.set([v.x, v.y, v.z, power * (.25 + rand(i + .83) ** 2.2)], i * 4); }
  geo.setAttribute("aC", new THREE.InstancedBufferAttribute(c, 4)); geo.setAttribute("aD", new THREE.InstancedBufferAttribute(d, 4));
  const u = { uAge: { value: -1 }, uPX: PX, uAsp: { value: 1 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec4 aC, aD; uniform float uAge, uAsp; varying float vH; varying vec2 vQ; void main() {
      float a = uAge - aC.w, s = fract(aD.w * 13.7), life = 1.6 + s * 4.6; vQ = position.xy; vH = 0.; gl_Position = vec4(2., 2., 2., 1.); if (a < 0. || a > life) return;
      float k = .55; vec3 p = aC.xyz + aD.xyz * aD.w * (1. - exp(-k * a)) / k, w = aD.xyz * aD.w * exp(-k * a) * ${shutter}; vec4 A = projectionMatrix * viewMatrix * vec4(p - w, 1.), B = projectionMatrix * viewMatrix * vec4(p, 1.); if (A.w < .5 || B.w < .5) return;
      vec2 n = (B.xy / B.w - A.xy / A.w) * vec2(uAsp, 1.); float l = length(n); n = l > 1e-5 ? vec2(-n.y, n.x) / l : vec2(0., 1.); vec4 e = mix(A, B, position.x); float wide = max(.0011, (.05 + s * .1) * projectionMatrix[1][1] / e.w); e.xy += n * vec2(1. / uAsp, 1.) * position.y * wide * e.w; gl_Position = e; vH = pow(1. - a / life, 1.3) * (.6 + s); }`,
    fragmentShader: `varying float vH; varying vec2 vQ; void main() { float k = (1. - abs(vQ.y)) * smoothstep(0., .8, vQ.x); vec3 c = mix(vec3(1.6, .22, .03), vec3(5., 2.7, 1.), smoothstep(.2, .8, vH)); gl_FragColor = vec4(c * k * min(1., vH * 1.6), 1.); }` }));
  m.frustumCulled = false; m.renderOrder = 7; m.set = (age, asp = 1.78) => { u.uAge.value = age; u.uAsp.value = asp; m.visible = age > 0 && age < 9; }; m.set(-1); return m;
}

/*
  Lumps on fire, and the smoke they leave hanging along the way they went. path:
  where lump i is after so long, written once here for the smoke and once more
  for the lumps themselves (in where()).
*/
const DRAG = .34;
export function comets(list, { puffs = 46, gap = .085 } = {}) {
  const n = list.length * puffs, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3), ways = list.map(([, , way, speed]) => new THREE.Vector3(...way).normalize().multiplyScalar(speed));
  list.forEach(([t, at, , , size], i) => { for (let j = 0; j < puffs; j++) { const k = i * puffs + j; a.set([...at, t], k * 4); b.set([...ways[i].toArray(), j * gap], k * 4); c.set([size, rand(k), rand(k + .5)], k * 3); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute("aA", new THREE.BufferAttribute(a, 4)); geo.setAttribute("aB", new THREE.BufferAttribute(b, 4)); geo.setAttribute("aC", new THREE.BufferAttribute(c, 3));
  const u = { uAge: { value: -1 }, uPX: PX, uN: { value: billows() } }, m = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
    vertexShader: `attribute vec4 aA, aB; attribute vec3 aC; uniform float uAge, uPX; varying float vK, vS; void main() {
      float now = uAge - aA.w, a = now - aB.w, life = 2.4 + aC.y * 2.4; vK = a / life; vS = aC.z; gl_Position = vec4(2., 2., 2., 1.); if (a < 0. || a > life) return; float w = (1. - exp(-${DRAG} * aB.w)) / ${DRAG};
      vec3 p = aA.xyz + aB.xyz * w + (vec3(aC.y, aC.z, fract(aC.y * 7.)) - .5) * aC.x * (.5 + a * .9); vec4 e = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; gl_PointSize = min(uPX * 260., uPX * aC.x * (.8 + sqrt(a) * 1.5) * 900. / max(1., -e.z)); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D uN; varying float vK, vS; ${HEAT} void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2., n = texture(uN, vec3(q * .7 + vS * 3., vS + vK * .2)).r, f = smoothstep(0., .4, 1. - r - (1. - n) * .75); if (f < .01) discard; float h = 1.05 - vK * 4.6 + (n - .5) * .9, a = f * pow(1. - vK, 1.4) * .62; gl_FragColor = vec4((vec3(.05, .043, .052) * (1. + (.5 - gl_PointCoord.y) * 1.2) + fire(h)) * a, a); }` }));
  m.frustumCulled = false; m.renderOrder = 6; m.set = (age) => { u.uAge.value = age; m.visible = age > 0 && age < 10; }; m.set(-1);
  m.where = (i, age, out) => { const s = Math.max(0, age - list[i][0]); return out.set(...list[i][1]).addScaledVector(ways[i], (1 - Math.exp(-DRAG * s)) / DRAG); }; return m;
}

/*
  The wave. A thin skin of squeezed gas going out faster than anything else, seen
  mostly edge on, and a sheet of glowing dust thrown flat across it. What it does
  to the picture behind it is the lens's business (voyage.js, uShock).
*/
export function wave(at, tilt = [-1.22, .16, .2]) {
  const g = new THREE.Group(), u = { uK: { value: 0 }, uR: { value: 1 }, uN: { value: billows() } };
  const skin = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `varying vec3 vN, vV; void main() { vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4(position, 1.); vV = -e.xyz; gl_Position = projectionMatrix * e; }`, fragmentShader: `uniform float uK; varying vec3 vN, vV; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(vec3(.35, .55, 1.), vec3(1., .9, .8), f) * (pow(f, 7.) * 1.5 + pow(f, 28.) * 2.) * uK, 1.); }` }));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D uN; uniform float uK, uR; varying vec2 v; void main() { float r = length(v), a = atan(v.y, v.x); if (r > 1.) discard; float n = texture(uN, vec3(cos(a) * 1.7, sin(a) * 1.7, r * .5 - uR * .004)).r, m = texture(uN, vec3(cos(a) * 5., sin(a) * 5., r * 1.4)).g; float edge = exp(-abs(r - .95 - (n - .5) * .05) * 62.), back = smoothstep(.35, .95, r) * smoothstep(1., .93, r) * (n * m * 1.9); gl_FragColor = vec4((vec3(4.2, 2.5, 1.35) * edge * (.35 + m) + vec3(1.5, .55, .2) * back) * uK, 1.); }` }));
  sheet.rotation.set(...tilt); g.position.set(...at); g.add(skin, sheet); [skin, sheet].forEach((q) => { q.frustumCulled = false; q.renderOrder = 7; });
  // r: how far out it's got; k: how much of it's left.
  g.set = (r, k) => { g.visible = k > .004 && r > .5; if (!g.visible) return; u.uK.value = k; u.uR.value = r; skin.scale.setScalar(r); sheet.scale.setScalar(r * 1.28); }; g.set(0, 0); return g;
}
