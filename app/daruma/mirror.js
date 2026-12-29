/* Still water and polished floors: the scene is drawn a second time, upside down and small, and laid on the surface. */
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { THREE } from "./kit";

export function mirror(stage, w, h, { tint, strength = .8, ripple = 0, res = 512 }) {
  const m = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: res, textureHeight: res, multisample: 0, clipBias: .003, shader: {
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTint: { value: new THREE.Color(tint) }, uFog: { value: new THREE.Color() }, uNear: { value: 1 }, uFar: { value: 100 }, uK: { value: new THREE.Vector2(strength, ripple) }, uT: { value: 0 }, uDrop: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying float vD; void main() { vUv = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; vec4 p = modelViewMatrix * vec4(position, 1.); vD = -p.z; gl_Position = projectionMatrix * p; }",
    fragmentShader: `uniform vec3 color, uTint, uFog, uDrop; uniform sampler2D tDiffuse; uniform float uNear, uFar, uT; uniform vec2 uK; varying vec4 vUv; varying vec3 vW; varying float vD;
      float wave(vec2 p) { return sin(p.x * 1.3 + uT * 1.1 + sin(p.y * .9 + uT * .7) * 1.4) * .5 + sin(p.y * 2.3 - uT * 1.6 + sin(p.x * 1.7) * 1.1) * .32 + sin((p.x + p.y) * 4.1 + uT * 2.3) * .12; }
      void main() { vec2 e = vec2(.06, 0.); float r = length(vW.xz - uDrop.xy), ring = uDrop.z < 0. ? 0. : exp(-pow((r - uDrop.z * 13.) / 1.8, 2.)) * exp(-uDrop.z * 1.4) * 3.; vec2 q = vW.xz; float w0 = wave(q); vec2 n = vec2(wave(q + e.xy) - w0, wave(q + e.yx) - w0) / e.x * uK.y; n += normalize(vW.xz - uDrop.xy + .001) * cos(r * 3.4 - uDrop.z * 44.) * ring * .02;
        vec3 view = normalize(cameraPosition - vW); float f = pow(1. - clamp(view.y, 0., 1.), 3.); vec4 at = vUv; at.xy += n * at.w * .5; vec3 c = texture2DProj(tDiffuse, at).rgb; c = min(c, vec3(4.)); c = mix(uTint, c, uK.x * mix(.35, 1., f)); c += uTint * n.x * .8; c = mix(c, uFog, smoothstep(uNear, uFar, vD)); gl_FragColor = vec4(max(c, 0.), 1.); }` } });
  m.rotation.x = -Math.PI / 2; m.receiveShadow = false;
  m.tick = (now) => { const u = m.material.uniforms, a = stage.now; u.uFog.value.copy(a.fog); u.uNear.value = a.near; u.uFar.value = a.far; u.uT.value = now % 1000; };
  return m;
}
