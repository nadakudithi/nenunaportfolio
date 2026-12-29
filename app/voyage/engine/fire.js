import * as THREE from "three";
import { T, rand } from "./kit";
import { PX } from "./sky";

/*
  Fire that stays. What games call volumetric fire: not pictures of flames but a
  small column of burning gas, looked through a step at a time. A flame's mostly
  see-through; what shines is thin sheets of it, where the fuel meets the air,
  torn upwards into tongues. Above them it goes to soot, lit from underneath by
  what's still burning. With it go the embers, the light on the floor, and the
  shimmer of hot air (near(), for the lens in voyage.js).
*/

// Smooth noise that repeats. Red and green: two lots of slow drifting; blue: ridges, for the sheets.
let grain = null;
function drift() {
  if (grain) return grain;
  const S = 48, data = new Uint8Array(S ** 3 * 4), fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, k) => a + (b - a) * k;
  const lattice = (C, seed) => { const g = new Float32Array(C ** 3 * 3); for (let i = 0; i < C ** 3; i++) { const z = rand(i * 1.7 + seed) * 2 - 1, a = rand(i * 2.3 + seed + 9) * 6.2832, r = Math.sqrt(1 - z * z); g.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 3); } return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fade(fx), v = fade(fy), w = fade(fz);
    const d = (i, j, k) => { const q = (((Z + k) % C) * C * C + ((Y + j) % C) * C + ((X + i) % C)) * 3; return g[q] * (fx - i) + g[q + 1] * (fy - j) + g[q + 2] * (fz - k); };
    return mix(mix(mix(d(0, 0, 0), d(1, 0, 0), u), mix(d(0, 1, 0), d(1, 1, 0), u), v), mix(mix(d(0, 0, 1), d(1, 0, 1), u), mix(d(0, 1, 1), d(1, 1, 1), u), v), w); }; };
  const SIZES = [4, 8, 16], sets = [3, 40, 90].map((seed) => SIZES.map((c, i) => [c / S, lattice(c, seed + i * 11)])), byte = (x) => Math.max(0, Math.min(255, x * 255));
  for (let z = 0, n = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, n += 4) {
    const sum = (set) => set.reduce((s, [c, f], i) => s + f(x * c, y * c, z * c) / 2 ** i, 0); data[n] = byte(.5 + sum(sets[0]) * .72); data[n + 1] = byte(.5 + sum(sets[1]) * .72);
    data[n + 2] = byte(sets[2].reduce((s, [c, f], i) => s + (1 - Math.min(1, Math.abs(f(x * c, y * c, z * c)) * 2.6)) * [.55, .3, .15][i], 0)); data[n + 3] = 255;
  }
  grain = new THREE.Data3DTexture(data, S, S, S); grain.minFilter = grain.magFilter = THREE.LinearFilter; grain.wrapS = grain.wrapT = grain.wrapR = THREE.RepeatWrapping; grain.needsUpdate = true; return grain;
}

const TOP = 3.1, WIDE = 1.12;   // how tall and how far across the box round a fire is, in sizes
/*
  Each place is [x, y, z, how big, which switch it's on]; up says which way it
  leans, since outside there's no up. floor: where the ground is, if there is any.
*/
export function blaze(places, { up = [0, 1, 0], switches = 8, floor, steps = 20, sparks = 9 } = {}) {
  const g = new THREE.Group(), n = places.length, on = new Float32Array(switches), U = new THREE.Vector3(...up).normalize(), coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const u = { uT: T, uPX: PX, uN: { value: drift() }, uOn: { value: on }, uUp: { value: U } }, P = new Float32Array(n * 4), K = new Float32Array(n * 2); places.forEach(([x, y, z, size, sw = 0], i) => { P.set([x, y, z, size], i * 4); K.set([sw, rand(i * 3.1 + .7)], i * 2); });
  const cards = () => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.instanceCount = n; q.setAttribute("aP", new THREE.InstancedBufferAttribute(P, 4)); q.setAttribute("aK", new THREE.InstancedBufferAttribute(K, 2)); return q; };
  const over = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u };
  // It wavers, and now and then it jumps.
  const FLICK = `float flicker(float s) { float t = uT * (1. + s * .3) + s * 40.; return .78 + .12 * sin(t * 9.1) * sin(t * 5.3) + .1 * sin(t * 17. + sin(t * 3.) * 3.); }`;

  const body = new THREE.Mesh(cards(), new THREE.ShaderMaterial({ ...over, defines: { STEPS: coarse ? 14 : steps, TOP: TOP.toFixed(2), WIDE: WIDE.toFixed(2) },
    vertexShader: `attribute vec4 aP; attribute vec2 aK; uniform float uOn[${switches}]; uniform vec3 uUp; varying vec3 vW; varying vec4 vP; varying vec2 vK;
      void main() { float k = uOn[int(aK.x + .5)]; vK = vec2(k, aK.y); vP = vec4((modelMatrix * vec4(aP.xyz, 1.)).xyz, aP.w); vec3 mid = vP.xyz + uUp * aP.w * TOP * .5, to = cameraPosition - mid; float far = length(to); to /= far; vec3 side = normalize(cross(uUp, to)), high = cross(to, side); float lean = abs(dot(to, uUp)), push = min(far * .5, aP.w * .5), grow = 1.16 * (far - push) / far;
        vec3 w = mid + to * push + (side * position.x * WIDE + high * position.y * (TOP * .5 * sqrt(1. - lean * lean) + WIDE * lean + .15)) * aP.w * grow; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); if (k < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D uN; uniform float uT; uniform vec3 uUp; varying vec3 vW; varying vec4 vP; varying vec2 vK;
      vec3 glow(float h) { vec3 c = mix(vec3(.55, .035, .004), vec3(2.3, .42, .035), smoothstep(.0, .42, h)); c = mix(c, vec3(4.2, 1.7, .26), smoothstep(.35, .8, h)); return mix(c, vec3(5.6, 3.9, 1.7), smoothstep(.8, 1.35, h)); }
      void main() {
        float S = vP.w, seed = vK.y * 7.; vec3 a = normalize(abs(uUp.y) > .9 ? vec3(1., 0., 0.) : cross(uUp, vec3(0., 1., 0.))), b = cross(a, uUp); mat3 B = mat3(a, uUp, b);
        vec3 o = (cameraPosition - vP.xyz) * B / S, d = normalize(vW - cameraPosition) * B, inv = 1. / (d + vec3(1e-5)), p0 = (vec3(-WIDE, 0., -WIDE) - o) * inv, p1 = (vec3(WIDE, TOP, WIDE) - o) * inv, lo = min(p0, p1), hi = max(p0, p1); float t0 = max(max(lo.x, max(lo.y, lo.z)), .02), t1 = min(hi.x, min(hi.y, hi.z)); if (t1 <= t0) discard;
        // (nothing of it outside a barrel that fits the box)
        float qa = dot(d.xz, d.xz) + 1e-6, qb = dot(o.xz, d.xz), qc = dot(o.xz, o.xz) - 1.21, qd = qb * qb - qa * qc; if (qd <= 0.) discard; qd = sqrt(qd); t0 = max(t0, (-qb - qd) / qa); t1 = min(t1, (-qb + qd) / qa); if (t1 <= t0) discard;
        // Small fires are quick and big ones are slow. That's most of what tells you how big one is.
        float v = uT * 1.15 / sqrt(S) + seed * 3., dt = (t1 - t0) / float(STEPS), t = t0 + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uT * 7.) * 61., vec2(.06711056, .00583715)))), clear = 1.; vec3 sum = vec3(0.);
        for (int i = 0; i < STEPS; i++) {
          vec3 q = o + d * t; t += dt; float y = q.y; vec4 s = texture(uN, vec3(seed, y * .085 - v * .11, seed * .4)); q.xz += (s.rg - .5) * .85 * y * smoothstep(0., .8, y);
          float r = length(q.xz * vec2(1., 1.25 + vK.y * .4)); if (r > .72 + y * .3) continue;
          vec3 p = vec3(q.x, y * .5 - v * .5, q.z) + seed; vec4 A = texture(uN, p * vec3(.66, .52, .66)); float most = .92 - r / (.62 + .1 * smoothstep(0., .35, y)) - y * .34 - y * y * .13 + (A.r - .5) * (1.7 + y * 2.) - (1. - vK.x) * 1.3, dark = .95 - r / (.42 + y * .24) + (A.r - .5) * 2.4;
          // The slow noise says whether there can be anything here at all; mostly there can't.
          if (most + .2 + y * .25 < 0. && (y < .85 || dark + .38 < 0.)) continue; vec4 C = texture(uN, p * vec3(1.9, 1.35, 1.9) + (A.rgb - .5) * .55);
          float f = most + (C.g - .5) * (.8 + y);
          float burn = smoothstep(0., .4, f), sheet = burn * (.12 + 2.1 * C.b * C.b * C.b) * smoothstep(0., .42, y + (A.g - .5) * .5);
          float soot = smoothstep(.85, 1.8, y) * smoothstep(TOP, 2.1, y) * smoothstep(0., .8, dark + (C.g - .5) * 1.5) * vK.x;
          float k = 1. - exp(-(sheet * 1.5 + soot * 1.5) * dt * 1.6); vec3 lit = vec3(.017, .015, .019) + vec3(.34, .085, .014) * exp(-(y - .85) * 1.7) * (.4 + C.r);
          sum += clear * (glow(f * .7 + C.b * .5 - .06 - y * .2) * sheet * dt * 2.7 + lit * soot * k); clear *= 1. - k; if (clear < .03) break;
        }
        gl_FragColor = vec4(sum, 1. - clear); if (gl_FragColor.a < .003) discard;
      }` })); body.renderOrder = 5;

  // Embers: up on the draught, round in the eddies, out.
  const m = n * sparks, bits = new THREE.BufferGeometry(), eP = new Float32Array(m * 3), eS = new Float32Array(m * 4), eK = new Float32Array(m * 2); for (let i = 0; i < m; i++) { const q = places[Math.floor(i / sparks)]; eP.set(q.slice(0, 3), i * 3); eS.set([rand(i + .1), rand(i + .43), rand(i + .71), rand(i + .87)], i * 4); eK.set([q[3], q[4] || 0], i * 2); }
  bits.setAttribute("position", new THREE.BufferAttribute(eP, 3)); bits.setAttribute("aS", new THREE.BufferAttribute(eS, 4)); bits.setAttribute("aK", new THREE.BufferAttribute(eK, 2));
  const embers = new THREE.Points(bits, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec4 aS; attribute vec2 aK; uniform float uT, uPX, uOn[${switches}]; uniform vec3 uUp; varying float vH; void main() { float S = aK.x, t = uT * (.28 + aS.y * .3) / sqrt(S) + aS.x * 9., a = fract(t), turn = floor(t) * 2.4 + aS.z * 6.3; vec3 p = position + (vec3(aS.y, 0., aS.w) - .5) * S * .7 * vec3(1., 0., 1.); p += uUp * S * (.3 + a * (2.6 + aS.w * 3.4)); p += vec3(sin(turn + a * 7.), sin(turn * 1.7 + a * 5.) * .3, cos(turn * 1.3 + a * 6.)) * S * a * .75;
      vH = uOn[int(aK.y + .5)] * smoothstep(0., .08, a) * pow(1. - a, 1.5) * (.6 + .4 * sin(uT * 30. + aS.x * 50.)); vec4 e = modelViewMatrix * vec4(p, 1.); gl_Position = vH < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * e; gl_PointSize = clamp(uPX * S * (.018 + aS.z * .022) * 900. / max(.3, -e.z), uPX * 1.3, uPX * 9.); }`,
    fragmentShader: `varying float vH; void main() { float k = smoothstep(1., .1, length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(mix(vec3(1.4, .16, .02), vec3(4.6, 2., .6), vH) * k * min(1., vH * 2.), 1.); }` })); embers.renderOrder = 7;
  g.add(body, embers);

  // What it throws on the ground.
  if (floor !== undefined) { const pool = new THREE.Mesh(cards(), new THREE.ShaderMaterial({ ...over, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aP; attribute vec2 aK; uniform float uT, uOn[${switches}]; varying vec2 vQ; varying float vL; ${FLICK} void main() { float up = max(0., aP.y - (${floor.toFixed(4)})), R = aP.w * 2.6 + up * 1.2; vQ = position.xy; vL = uOn[int(aK.x + .5)] * flicker(aK.y) * aP.w / (aP.w + up * 1.4); gl_Position = projectionMatrix * modelViewMatrix * vec4(aP.x + position.x * R, ${(floor + .017).toFixed(4)}, aP.z + position.y * R, 1.); if (vL < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vL; void main() { float r = dot(vQ, vQ), k = pow(max(0., 1. - r), 2.) / (1. + r * 9.); gl_FragColor = vec4(vec3(.62, .17, .028) * k * vL, 1.); }` })); pool.renderOrder = 4; g.add(pool); }
  g.children.forEach((q) => { q.frustumCulled = false; });

  // The ones whose heat you'd notice from here: [where the hot air is, how wide, how strong].
  const hot = places.map(() => ({ at: new THREE.Vector3(), r: 0, k: 0, big: 0 }));
  g.near = (eye, most = 6) => { places.forEach(([x, y, z, size, sw = 0], i) => { const h = hot[i]; h.at.set(x, y, z).addScaledVector(U, size * 2); h.r = size * 1.15; h.k = on[sw]; h.big = h.k * size / Math.max(.6, h.at.distanceTo(eye)); }); return hot.filter((h) => h.big > .03).sort((a, b) => b.big - a.big).slice(0, most); };
  g.on = on; return g;
}
