import * as THREE from "three";
import { NOISE, T, col, drawWords, rand } from "./kit";

/*
  Deep space. Each galaxy's nebula is painted once, by a heavy shader, onto a
  cube; after that it costs nothing to look at, and the ship reflects it.
*/

export function bakeNebula(renderer, { a, b, c, dark = "#020308", density = 1, seed = 0, lane = 0 }, studio = false) {
  const target = new THREE.WebGLCubeRenderTarget(studio ? 128 : 640, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uA: { value: col(a) }, uB: { value: col(b) }, uC: { value: col(c) }, uD: { value: col(dark) }, uK: { value: density }, uS: { value: seed }, uL: { value: lane }, uStudio: { value: studio ? 1 : 0 } },
    vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + `
      varying vec3 vP; uniform vec3 uA, uB, uC, uD; uniform float uK, uS, uL, uStudio;
      void main() {
        vec3 d = normalize(vP), p = d * 2.1 + uS;
        vec3 w = vec3(fbm(p), fbm(p + 5.2), fbm(p + 9.7)) - .5;
        vec3 q = p + w * 2.4;
        float cloud = smoothstep(.36, .82, fbm(q));
        float veil = ridge(q * 1.15 + 3.);
        float fine = ridge(q * 2.7 + w * 2.);
        float dust = smoothstep(.42, .7, fbm(q * 1.7 + 20.));
        float band = exp(-pow((d.y + .25 * d.x + (w.y) * .5) * 2.6, 2.)) * uL;
        vec3 c = uD;
        c += uA * cloud * (.35 + veil) * .55;
        c += uB * pow(veil, 2.4) * smoothstep(.3, .75, fbm(q + 7.)) * 1.5;
        c += uC * pow(fine, 4.) * cloud * 1.5;
        c += mix(uA, uC, veil) * band * (.4 + fine) * .7;
        c *= mix(1., .12, dust * .85);
        // Unresolved suns, far too small to be points.
        float s = noise(d * 260.); c += pow(s, 34.) * (.12 + cloud * .9 + band * 1.6);
        c = max(vec3(0.), uD + (c - uD) * uK * 1.55);
        // What the ship reflects: the same sky, with long lamps hung in it.
        if (uStudio > .5) {
          vec3 warm = uC / max(uC.r, max(uC.g, uC.b)), cool = uB / max(uB.r, max(uB.g, uB.b));
          c = c * 2.2 + mix(uA, uB, .5) * .22 + vec3(.03, .04, .06);
          c += mix(cool, vec3(1.), .75) * 3.4 * smoothstep(.72, .86, d.y);
          c += mix(warm, vec3(1.), .2) * 2.8 * smoothstep(.12, .05, abs(d.y - .22)) * smoothstep(.1, .5, d.x);
          c += cool * 2.6 * smoothstep(.12, .05, abs(d.y - .1)) * smoothstep(.1, .5, -d.x);
          c += mix(cool, vec3(1.), .5) * 1.6 * smoothstep(.1, .04, abs(d.y - .42)) * smoothstep(.3, .7, d.z);
        }
        gl_FragColor = vec4(c, 1.);
      }`
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), material);
  const scene = new THREE.Scene(); scene.add(ball);
  const camera = new THREE.CubeCamera(.1, 100, target);
  camera.update(renderer, scene);
  ball.geometry.dispose(); material.dispose();
  return target;
}

const DISC = `float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float s = pow(1. - r, 2.4) + smoothstep(.34, .0, r);`;

// Far stars: a shell round the camera, sized and tinted like real ones.
export function stars(count = 7000) {
  const p = new Float32Array(count * 3), k = new Float32Array(count * 2), c = new Float32Array(count * 3);
  const tint = ["#ffffff", "#bcd4ff", "#ffe3c0", "#ffc09a", "#9fc0ff"].map(col);
  for (let i = 0; i < count; i++) {
    const u = rand(i) * 2 - 1, a = rand(i + .5) * Math.PI * 2, r = Math.sqrt(1 - u * u) * 380;
    p.set([Math.cos(a) * r, u * 380, Math.sin(a) * r], i * 3);
    k.set([.7 + rand(i + 3.1) ** 9 * 4.6, rand(i + 7.7) * 6.28], i * 2);
    tint[Math.floor(rand(i + 1.3) * 5)].toArray(c, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aK", new THREE.BufferAttribute(k, 2)); g.setAttribute("aC", new THREE.BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uPx: PX },
    vertexShader: `attribute vec2 aK; attribute vec3 aC; uniform float uT, uPx; varying vec3 vC; void main() { vC = aC * (.65 + .35 * sin(uT * (1. + fract(aK.y) * 2.) + aK.y)) * (1. + aK.x * .5); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aK.x * 2.1 * uPx; }`,
    fragmentShader: `varying vec3 vC; void main() { ${DISC} gl_FragColor = vec4(vC * s, 1.); }`
  }));
  m.frustumCulled = false; m.renderOrder = -8;
  return m;
}
export const PX = { value: 1 };

// Near dust: a box of motes that wraps round the camera and smears into lines
// with speed. This is most of what makes it feel fast.
export function streaks(count = 1100, size = 60) {
  const p = new Float32Array(count * 6), e = new Float32Array(count * 2), h = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const v = [rand(i) * size, rand(i + .3) * size, rand(i + .7) * size];
    p.set([...v, ...v], i * 6); e.set([0, 1], i * 2); const s = rand(i + 5); h.set([s, s], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aE", new THREE.BufferAttribute(e, 1)); g.setAttribute("aH", new THREE.BufferAttribute(h, 1));
  const uniforms = { uCam: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3(0, 0, .1) }, uC: { value: col("#a9d4ff") }, uA: { value: 1 } };
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `attribute float aE, aH; uniform vec3 uCam, uV; varying float vA; void main() { vec3 p = mod(position - uCam, ${size}.) - ${size / 2}.; float d = length(p); vA = smoothstep(${size / 2}., ${size / 4}., d) * smoothstep(1.5, 5., d) * (.25 + aH) * (1. - aE * .85); p += uCam + uV * aE * (.4 + aH); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; varying float vA; void main() { gl_FragColor = vec4(uC * vA * uA, 1.); }`
  }));
  m.frustumCulled = false; m.renderOrder = 4;
  m.follow = (camera, velocity, power) => { uniforms.uCam.value.copy(camera.position); uniforms.uV.value.copy(velocity); uniforms.uA.value = power; };
  return m;
}

// A spiral galaxy of points, turning.
export function galaxy({ count = 42000, radius = 60, arms = 3, twist = 5, inner = "#ffe2b8", outer = "#5b8cff", spark = "#ff6fa5" }) {
  const p = new Float32Array(count * 3), c = new Float32Array(count * 3), k = new Float32Array(count);
  const a0 = col(inner), a1 = col(outer), a2 = col(spark), m = new THREE.Color();
  const bell = (n) => (rand(n) + rand(n + .21) + rand(n + .43) - 1.5) / 1.5;
  for (let i = 0; i < count; i++) {
    const r = rand(i) ** 1.7, arm = Math.floor(rand(i + .9) * arms) / arms * Math.PI * 2;
    const spread = .12 + .3 * (1 - r), th = arm + r * twist + bell(i + .5) * spread * 2.2;
    const bulge = Math.exp(-r * 9) * .16;
    p.set([Math.cos(th) * r * radius + bell(i + 11) * 1.4, bell(i + 21) * radius * (.022 + bulge), Math.sin(th) * r * radius + bell(i + 31) * 1.4], i * 3);
    m.copy(a0).lerp(a1, Math.min(1, r * 1.7)); if (rand(i + 77) > .93) m.lerp(a2, .85);
    m.multiplyScalar(.35 + rand(i + 5) ** 4 * 2.2 + bulge * 6); m.toArray(c, i * 3);
    k[i] = .5 + rand(i + 3) ** 6 * 2.4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aC", new THREE.BufferAttribute(c, 3)); g.setAttribute("aK", new THREE.BufferAttribute(k, 1));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: PX },
    vertexShader: `attribute vec3 aC; attribute float aK; uniform float uPx; varying vec3 vC; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(uPx * aK * 150. / -v.z, 9. * uPx); vC = aC * smoothstep(1., 12., -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec3 vC; void main() { ${DISC} gl_FragColor = vec4(vC * s * .75, 1.); }`
  }));
  points.frustumCulled = false; points.renderOrder = -6;
  return points;
}

/*
  The name, written in stars. They hang scattered as a nebula, fall into
  letters, and blow apart as the ship goes through. uForm 0…1 gathers them,
  uBurst 0…1 throws them.
*/
export function starName(rows, { count = 44000, width = 30 } = {}) {
  const W = 1400, H = 640;
  const canvas = drawWords(rows, { width: W, height: H, size: 250 });
  const data = canvas.getContext("2d").getImageData(0, 0, W, H).data;
  const spots = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 120) spots.push(x, y);
  const to = new Float32Array(count * 3), from = new Float32Array(count * 3), h = new Float32Array(count);
  const n = Math.max(1, spots.length / 2);
  for (let i = 0; i < count; i++) {
    const s = Math.floor(rand(i) * n) * 2;
    to.set([((spots[s] || 0) + rand(i + .2) * 2 - W / 2) / W * width, -((spots[s + 1] || 0) + rand(i + .4) * 2 - H / 2) / W * width, (rand(i + .6) - .5) * 1.1], i * 3);
    const a = rand(i + 1.1) * 6.283, r = 6 + rand(i + 2.2) * 34;
    from.set([Math.cos(a) * r, (rand(i + 3.3) - .5) * 24, Math.sin(a) * r * .8 - 4], i * 3);
    h[i] = rand(i + 9.9);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(to, 3)); g.setAttribute("aF", new THREE.BufferAttribute(from, 3)); g.setAttribute("aH", new THREE.BufferAttribute(h, 1));
  const uniforms = { uT: T, uPx: PX, uForm: { value: 0 }, uBurst: { value: 0 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: NOISE + `attribute vec3 aF; attribute float aH; uniform float uT, uPx, uForm, uBurst; varying vec3 vC;
      void main() {
        float k = smoothstep(aH * .55, aH * .55 + .45, uForm); k = k * k * (3. - 2. * k);
        vec3 swirl = vec3(sin(uT * .3 + aH * 40.), cos(uT * .24 + aH * 70.), sin(uT * .2 + aH * 20.)) * (1. - k) * 2.;
        vec3 p = mix(aF, position, k) + swirl;
        p += (vec3(noise(position * .9 + uT * .25), noise(position * .9 + 9. + uT * .25), 0.) - .5) * .09;
        float b = uBurst * uBurst;
        vec2 dir = normalize(position.xy + vec2(.001) + (aH - .5) * 2.);
        p.xy += dir * b * (5. + aH * 24.); p.z += b * (aH - .2) * 34.;
        vec4 v = modelViewMatrix * vec4(p, 1.);
        float tw = .6 + .4 * sin(uT * 3. + aH * 90.);
        vC = mix(vec3(.35, .62, 1.), vec3(1., .94, .86), smoothstep(.35, .9, aH)) * mix(.5, 2.1, k) * tw * (1. + step(.985, aH) * 4.) * (1. - uBurst * .5);
        gl_PointSize = clamp(uPx * (92. + step(.985, aH) * 130.) * (.45 + aH) / -v.z, 1., 14. * uPx);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec3 vC; void main() { ${DISC} gl_FragColor = vec4(vC * s, 1.); }`
  }));
  points.frustumCulled = false; points.renderOrder = 2;
  points.set = (form, burst) => { uniforms.uForm.value = form; uniforms.uBurst.value = burst; points.visible = burst < 1; };
  return points;
}
