import * as THREE from "three";
import { NOISE, T, col, lerp, rand, smooth } from "./kit";

/*
  Docking with something that won't stop spinning. The station's blown a seal
  and the leak has wound it up to forty-four turns a minute, so the ship has to
  turn just as fast to get in.

  It's filmed: eight shots, cut together, running on their own clock of seconds.
  A shot is filmed either from the world, where the planet's still and the
  station turns, or from aboard, where the station's still and it's everything
  else that goes round. Swapping between the two is the whole scene.
*/

export const SPIN = 4.6;                       // radians a second: forty-four turns a minute
export const FROM = .104, TO = .2, LONG = 30;   // where in the stop it happens, and how many seconds it is
// Then down to the wheel, and over to the switch that starts it all up again.
export const DOWN = .3015, RUN = .3165, LAND = LONG + 6, SET = 7.6, PRESS = LAND + 3.3;
export const film_ = (t) => (t < TO ? seconds(t) : t < DOWN ? LONG + (t - TO) / (DOWN - TO) * 6 : LAND + Math.min(1, (t - DOWN) / (RUN - DOWN)) * SET);
export const at = (s) => FROM + s / LONG * (TO - FROM);
export const seconds = (t) => (t - FROM) / (TO - FROM) * LONG;
export const ROLL = [10.8, 14.2], TOUCH = 21.6, BURN = [22.9, 32.4];

// The burners take their time about it: the whole of the last shot, and on until he's on his way down.
// How fast the station's turning, and how much of that the ship's turning with it.
export const rate = (t) => { const s = film_(t); return s < BURN[0] ? SPIN : lerp(SPIN, .17, smooth(BURN[0], BURN[1], s)); };
export const matched = (t) => smooth(ROLL[0], ROLL[1], seconds(t));
// How far the ship is from the axle, by seconds.
export const APPROACH = [[0, 33], [4.5, 27.5], [8, 25], [10.8, 23], [14.2, 18], [18, 10.5], [20.2, 7.3], [TOUCH, 5.25]];

/*
  [seconds from, to], who's filming, then where the camera starts and ends and
  what it looks at. near: the camera's measured from the ship, not the axle;
  both: so is what it's looking at.
*/
const SHOTS = [
  { s: [0, 4.5], world: true, fov: 37, a: [-22, 17, 55], b: [-19, 14.5, 50], look: [[3, 0, 2], [2.5, 0, 2]] },
  { s: [4.5, 8], world: true, fov: 34, near: true, a: [1.3, 1.15, 7.4], b: [.9, .95, 6.2], look: [[0, -.2, 0], [0, 0, 0]] },
  { s: [8, 10.8], world: true, fov: 46, near: true, both: true, wide: 0, a: [.17, .27, -1.43], b: [.13, .265, -1.38], look: [[-.02, .245, -.95], [-.01, .25, -.95]] },
  { s: [10.8, 14.2], world: true, fov: 46, near: true, a: [0, 1.5, 8.2], b: [0, 1, 6.2], look: [[0, 0, 0], [0, 0, 0]] },
  { s: [14.2, 18], fov: 52, near: true, a: [2.3, 1.25, 4.6], b: [1.7, .8, 3.7], look: [[0, .1, 3], [0, .1, 3]] },
  { s: [18, 20.2], world: true, fov: 40, a: [-23, 10, 24], b: [-21, 8.5, 22], look: [[2, -3, 1], [1, -2, 2]] },
  { s: [20.2, 22.9], fov: 36, a: [3.5, 1.2, 6.8], b: [3.2, 1, 6.5], look: [[0, .05, 4.2], [0, .05, 4]] },
  { s: [22.9, 30], world: true, fov: 42, a: [-10, 7, 27], b: [-21, 15, 50], look: [[1, 0, 1], [2, 0, 0]] }
];
export const film = (AT) => {
  const place = (p, near) => (near ? p : p.map((v, i) => v + AT[i]));
  return SHOTS.map(({ s, a, b, look, near, both, ...rest }, i) => ({ ...rest, id: i + 1, near, both, from: at(s[0]), to: at(s[1]), keys: [[at(s[0]), ...place(a, near), ...place(look[0], both)], [at(s[1]), ...place(b, near), ...place(look[1], both)]] }));
};

/*
  What the leak throws out. Every grain leaves the rim on a tangent and keeps
  going straight while the station turns on underneath it, so seen from the
  station the whole lot hangs there as a spiral. It rides on the ring.
*/
export function leak(radius, angle, { count = 5200, life = 2.6, hex = "#ffe9d2" } = {}) {
  const h = new Float32Array(count * 4), p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) h.set([rand(i), rand(i + .31), rand(i + .57), rand(i + .83)], i * 4);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aH", new THREE.BufferAttribute(h, 4));
  const uniforms = { uT: T, uOn: { value: 1 }, uW: { value: SPIN }, uC: { value: col(hex) } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `attribute vec4 aH; uniform float uT, uOn, uW; varying float vA; void main() {
      float age = fract(aH.x + uT / ${life.toFixed(2)}), s = age * ${life.toFixed(2)};
      float a0 = ${angle.toFixed(4)}; vec2 rim = vec2(sin(a0), -cos(a0)) * ${radius.toFixed(2)}, out_ = normalize(rim), tan_ = vec2(-out_.y, out_.x);
      vec2 v = -tan_ * (3.4 + aH.y * 4.) + out_ * (2.2 + aH.z * 3.4) + tan_ * uW * ${radius.toFixed(2)} * .16;
      vec2 q = rim + v * s + (aH.yz - .5) * (.3 + s * 1.7);
      float back = -uW * s * .82; q = mat2(cos(back), sin(back), -sin(back), cos(back)) * q;
      vec4 e = modelViewMatrix * vec4(q, 1.6 + (aH.w - .5) * (.4 + s * 2.4), 1.);
      vA = uOn * pow(1. - age, 1.7) * smoothstep(0., .02, age) * (.35 + aH.w * .9);
      gl_PointSize = clamp((26. + aH.z * aH.z * 90.) * (.5 + age) / -e.z, 1., 9.); gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(uC * vA * (1. - r) * 3.2, 1.); }`
  }));
  m.frustumCulled = false; m.renderOrder = 5;
  m.set = (on, spin) => { uniforms.uOn.value = on; uniforms.uW.value = spin; m.visible = on > .004; };
  return m;
}

// A jet of burning gas: two crossed sheets, long along +y, brightest at the nozzle.
export function jet(length, width, hex) {
  const uniforms = { uT: T, uP: { value: 0 }, uC: { value: col(hex) }, uS: { value: rand(length * 7 + width) * 50 } }, g = new THREE.Group();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + `varying vec2 v; uniform float uT, uP, uS; uniform vec3 uC; void main() { vec2 u = clamp(v, 0., 1.); float x = abs(u.x * 2. - 1.), w = mix(.14, .95, pow(u.y, .7)); float n = noise(vec3(v.x * 5., v.y * 6. - uT * 16., uS + uT)) * .6 + noise(vec3(v.x * 13., v.y * 15. - uT * 26., uS)) * .4; float body = smoothstep(w, w * .1, x) * pow(1. - u.y, 1.5) * smoothstep(0., .02, u.y); float core = smoothstep(w * .5, 0., x) * exp(-v.y * 7.); gl_FragColor = vec4((uC * body * (.35 + n * 1.5) + vec3(1.) * core * 2.4) * uP, 1.); }` });
  const plane = new THREE.PlaneGeometry(width, length).translate(0, length / 2, 0); [0, Math.PI / 2].forEach((y) => { const q = new THREE.Mesh(plane, m); q.rotation.y = y; q.frustumCulled = false; q.renderOrder = 5; g.add(q); });
  g.set = (p) => { uniforms.uP.value = p; g.visible = p > .004; }; g.set(0);
  return g;
}
