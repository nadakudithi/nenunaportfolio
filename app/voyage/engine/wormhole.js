import * as THREE from "three";
import { NOISE, T, col } from "./kit";

/*
  Wormholes. From outside: a ball of glass with somewhere else inside it. What
  you see in it is the real tunnel, drawn to its own picture and sampled at the
  same place on screen, so when the ball has swallowed the whole view the cut
  to the tunnel can't be seen. The far end is only light, until we're through.
  Its depth is written as if it were flat, and as far off as its far side, so a
  planet beyond it is hidden and the ship can still fly inside.
*/

export function mouth(radius, hex) {
  const g = new THREE.Group();
  const uniforms = { uT: T, uIn: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uC: { value: col(hex) }, uOn: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vN, vV; void main() { vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; gl_Position = projectionMatrix * m; vec4 far_ = projectionMatrix * vec4(0., 0., (modelViewMatrix * vec4(0., 0., 0., 1.)).z - ${(radius * 1.02).toFixed(2)}, 1.); gl_Position.z = far_.z / far_.w * gl_Position.w; }`,
    fragmentShader: NOISE + `varying vec3 vN, vV; uniform sampler2D uIn; uniform vec2 uRes; uniform vec3 uC; uniform float uT, uOn;
      void main() {
        vec3 N = normalize(vN); float f = clamp(dot(N, normalize(vV)), 0., 1.), rim = 1. - f;
        vec2 uv = gl_FragCoord.xy / uRes;
        float bend = pow(rim, 3.4);
        uv -= N.xy * bend * .42; uv += (vec2(noise(vec3(N.xy * 4., uT * .6)), noise(vec3(N.yx * 4., uT * .6 + 5.))) - .5) * .05 * rim;
        vec3 c = texture2D(uIn, clamp(uv, .002, .998)).rgb;
        c += uC * pow(rim, 5.) * 5. + vec3(1.) * pow(rim, 14.) * 5.;
        gl_FragColor = vec4(c, 1.);
      }`
  }));
  ball.renderOrder = -2;
  // Space dragged round the outside of it.
  const drag = new THREE.Mesh(new THREE.PlaneGeometry(radius * 6.4, radius * 6.4), new THREE.ShaderMaterial({
    uniforms: { uT: T, uC: uniforms.uC }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 v; void main() { v = position.xy / ${radius.toFixed(2)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + `varying vec2 v; uniform float uT; uniform vec3 uC; void main() { float r = length(v), a = atan(v.y, v.x); float w = a + 2.6 / max(r, .3) - uT * .35; float n = ridge(vec3(cos(w) * 1.7, sin(w) * 1.7, r * 1.9 - uT * .22)); float n2 = noise(vec3(cos(w) * 9., sin(w) * 9., r * 6. - uT)); float k = smoothstep(3.2, 1., r) * smoothstep(.86, 1.02, r); vec3 c = uC * pow(n, 3.) * 2.6 * k * (.5 + n2) + vec3(.8, .92, 1.) * exp(-abs(r - 1.01) * 26.) * 1.4; gl_FragColor = vec4(c, 1.); }`
  }));
  drag.renderOrder = -3;
  g.add(drag, ball);
  g.see = (texture, w, h) => { uniforms.uIn.value = texture; uniforms.uRes.value.set(w, h); };
  g.face = (camera) => drag.quaternion.copy(camera.quaternion);
  return g;
}

const WALLS = [
  // 0 · silk: torn sheets of light
  `vec3 wall(float a, float z, float k) { vec3 q = vec3(cos(a) * 1.6, sin(a) * 1.6, z * .35); q += fbm3(q * 1.3 + k) * 1.6; float n = ridge(q + k * 7.); float t = noise(vec3(cos(a) * 14., sin(a) * 14., z * .5 + k)); return mix(uA, uB, noise(q * .8 + 3.)) * pow(n, 3.2) * 2.4 + uC * pow(t, 7.) * 2.4; }`,
  // 1 · signal: frames and scan-lines, like flying down a film
  `vec3 wall(float a, float z, float k) { float n = 14. + k * 6.; vec2 g = vec2(a / 6.28318 * n, z * .9); vec2 id = floor(g), f = fract(g); id.x = mod(id.x, n); float h = h21(id + k * 31.); vec2 b = abs(f - .5); float box = smoothstep(.46, .42, max(b.x, b.y)); float on = step(.52, h); float fl = .5 + .5 * sin(uT * (2. + h * 9.) + h * 40.); vec3 c = mix(uA, uB, fract(h * 7.)); float scan = .6 + .4 * sin(f.y * 60. + uT * 9.); vec3 o = c * box * on * fl * scan * (h > .9 ? 2.8 : .75); o += uC * smoothstep(.47, .5, max(b.x, b.y)) * .35; return o; }`,
  // 2 · water: caustics, looking up from very deep
  `vec3 wall(float a, float z, float k) { vec3 q = vec3(cos(a) * 2.4, sin(a) * 2.4, z * .5); q += sin(q.yzx * 1.8 + uT * .7 + k) * .4; float n = 1. - abs(noise(q * 1.6 + uT * .2) * 2. - 1.); float m = 1. - abs(noise(q * 3.1 - uT * .25 + 7.) * 2. - 1.); float bub = pow(noise(vec3(cos(a) * 11., sin(a) * 11., z * 2.2)), 16.); return mix(uA, uB, n) * (.1 + pow(n * m, 4.) * 3.6) + uC * bub * 9.; }`,
  // 3 · petals: folded, kaleidoscopic, warm
  `vec3 wall(float a, float z, float k) { float s = 6.28318 / 10.; float b = abs(mod(a + sin(z * .22) * 1.1 + k, s) - s * .5); vec2 p = vec2(b * 5., z * .55); float n = sin(p.x * 5. + sin(p.y * 2. + k) * 2.4) * .5 + .5; float r = sin(p.y * 3.4 - b * 9. + k * 2.) * .5 + .5; float e = pow(n * r, 3.); float v = pow(r, 14.); return mix(uA, uB, r) * e * 2.2 + uC * v * 1.1 + uA * .04; }`,
  // 4 · shear: everything pulled into thread by what's ahead
  `vec3 wall(float a, float z, float k) { float w = a + z * .16; float t = noise(vec3(cos(w) * 26., sin(w) * 26., z * .12 + k)); float t2 = noise(vec3(cos(w * 1.) * 7., sin(w) * 7., z * .3 - k)); float hot = pow(t, 5.) * smoothstep(.35, .75, t2); return mix(uA, uB, t2) * hot * 5. + uC * pow(t, 18.) * 16.; }`
];

// The inside: a bending tube, three walls deep, with the way out at its end.
export function tunnel(kind, a, b, c) {
  const uniforms = {
    uT: T, uA: { value: col(a) }, uB: { value: col(b) }, uC: { value: col(c) }, uZ: { value: 0 }, uS: { value: 0 }, uTan: { value: new THREE.Vector2(1, 1) }, uTurn: { value: 0 }, uAim: { value: new THREE.Vector2() },
    uHole: { value: 0 }, uRush: { value: 0 }
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, .9999, 1.); }`,
    fragmentShader: NOISE + `
      varying vec2 v; uniform vec3 uA, uB, uC; uniform float uT, uZ, uS, uTurn, uHole, uRush; uniform vec2 uTan, uAim;
      ${WALLS[kind]}
      void main() {
        vec2 s = (v * 2. - 1.) * uTan;
        float ease = smoothstep(0., .1, uS) * smoothstep(1., .8, uS);
        // Where the tube goes: it wanders, and settles as the end comes up.
        vec2 bend = vec2(sin(uZ * .11), cos(uZ * .083) * .7) * .5 * ease;
        vec3 sum = vec3(0.); float left = 1.;
        for (int i = 0; i < 3; i++) {
          float k = float(i), R = 1. + k * .85;
          float d = R / max(length(s), .02);
          for (int j = 0; j < 2; j++) d = R / max(length(s - bend * (1. - exp(-d * .16))), .02);
          vec2 q = s - bend * (1. - exp(-d * .16));
          float ang = atan(q.y, q.x) + uTurn * (1. - k * .25) + d * .035 * (k - 1.);
          vec3 w = wall(ang, d * (1.6 - k * .2) + uZ * (1. - k * .2), k);
          float fog = exp(-d * .062) * smoothstep(.0, .7, d);
          sum += w * fog * left * (1. - k * .22);
          left *= .8;
          // Rings of light going by.
          float ring = pow(.5 + .5 * cos((d * 1.6 + uZ) * .42), 60.); sum += mix(uB, vec3(1.), .4) * ring * fog * .55 * (k < .5 ? 1. : 0.);
        }
        vec2 e = s - bend; float r = length(e);
        // Light from the far end, and at last the far end itself.
        sum += mix(uB, uC, .5) * (.02 / (r + .03)) * (.6 + uS) * (1. + uRush * .6);
        if (uHole > 0.) { float f = r / uHole; sum = mix(sum, mix(uB, vec3(1.), .8) * 5., smoothstep(1., .1, f)); sum += mix(uB, vec3(1.), .5) * exp(-f * 1.5) * 1.6; }
        gl_FragColor = vec4(sum, 1.);
      }`
  }));
  quad.frustumCulled = false; quad.renderOrder = -20;
  const scene = new THREE.Scene(); scene.add(quad);
  const sun = new THREE.DirectionalLight(b, 2.2); sun.position.set(-3, 5, 4); scene.add(sun, new THREE.HemisphereLight(a, c, 1.1));
  return { scene, uniforms, quad };
}
