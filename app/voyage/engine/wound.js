import * as THREE from "three";
import { T, clamp, flare } from "./kit";
import { PX } from "./sky";

/*
  What the raid does to the ship: a hole burnt in one wing, sparking, with smoke
  coming off it. It goes along with the ship, through the wormhole too, until the
  dock sees to it. set(k, go): how bad it is, and how fast we're going (smoke
  streams out behind, or, standing still, goes up).
*/
const AT = [1.05, .1, .42];

export function wound(n = 130) {
  const g = new THREE.Group(), seed = new Float32Array(n * 4), geo = new THREE.BufferGeometry(); for (let i = 0; i < n * 4; i++) { const x = Math.sin(i * 91.7 + 3.1) * 43758.5; seed[i] = x - Math.floor(x); }
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute("aS", new THREE.BufferAttribute(seed, 4));
  const uniforms = { uT: T, uPX: PX, uK: { value: 0 }, uGo: { value: 0 } };
  const smoke = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aS; uniform float uT, uPX, uK, uGo; varying float vA, vH; varying float vR;
      void main() { float a = fract(aS.x + uT * mix(.32, .75, uGo) * (.8 + aS.y * .4)), far = pow(a, 1.25); vec3 way = mix(vec3(.12, 1.5, .5), vec3(.1, .42, 6.2), uGo);
        vec3 p = way * far; p.x += sin(aS.z * 6.28 + a * 5. + uT) * .3 * a; p.y += cos(aS.w * 6.28 + a * 4.) * .22 * a; p += (aS.yzw - .5) * vec3(.2, .06, .26) * (1. + a);
        vA = uK * smoothstep(0., .05, a) * pow(1. - a, 1.5); vH = exp(-a * 13.) ; vR = aS.w * 6.28 + a * 1.5; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(260., uPX * (.12 + a * .85) * (.7 + aS.y * .6) * 900. / max(.4, -m.z)); }`,
    fragmentShader: `varying float vA, vH, vR; void main() { vec2 q = gl_PointCoord - .5; float c = cos(vR), s = sin(vR); q = mat2(c, -s, s, c) * q; float r = length(q) * 2., k = smoothstep(1., .15, r + sin(atan(q.y, q.x) * 5.) * .09 * r); vec3 o = mix(vec3(.2, .205, .235), vec3(2.6, .7, .16), vH * .8); float a = k * vA * mix(.42, .85, vH); if (a < .004) discard; gl_FragColor = vec4(o, a); }`
  }));
  smoke.frustumCulled = false; smoke.renderOrder = 6;
  // The burn itself, flat on the wing, still hot round the rim.
  const burn = new THREE.Mesh(new THREE.CircleGeometry(.3, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, uniforms, vertexShader: `varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 v; uniform float uT, uK; void main() { float a = atan(v.y, v.x), r = length(v) * (1. + .16 * sin(a * 5. + 1.) + .09 * sin(a * 11.) + .05 * sin(a * 23.)), hot = exp(-abs(r - .4) * 15.) * (.55 + .45 * sin(uT * 7. + a * 3.)); float k = smoothstep(1., .5, r) * uK; gl_FragColor = vec4(vec3(.008, .007, .008) + vec3(2.4, .55, .1) * hot, k * .95); }` }));
  burn.rotation.set(-Math.PI / 2, 0, 0); burn.position.y = -.012; const spit = flare("#ffb070", 1.15, 0, 1); g.position.set(...AT); g.add(burn, smoke, spit); g.visible = false;
  g.set = (k, go = 0) => {
    g.visible = k > .01; uniforms.uK.value = k; uniforms.uGo.value += (clamp(go * 1.6) - uniforms.uGo.value) * .05; if (!g.visible) return;
    const t = T.value; spit.material.uniforms.uP.value = k * (Math.sin(t * 7.3) + Math.sin(t * 11.9) > .85 ? 1.1 + Math.sin(t * 83) * .9 : .12);
  };
  return g;
}
