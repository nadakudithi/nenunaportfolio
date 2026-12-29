/* His breath. Puffs of flame cut the way a woodblock would cut them: cream, vermilion, dark red, then ink. */
import * as THREE from "three";
import { inkMaterial } from "./stage";
const V = THREE.Vector3;

export function createFire(small) {
  const N = small ? 150 : 300, g = new THREE.InstancedBufferGeometry(), from = new Float32Array(N * 4).fill(-99), vel = new Float32Array(N * 4); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const A = new THREE.InstancedBufferAttribute(from, 4), B = new THREE.InstancedBufferAttribute(vel, 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aFrom", A); g.setAttribute("aVel", B);
  const mesh = new THREE.Mesh(g, inkMaterial({ side: THREE.DoubleSide, vertex: `in vec4 aFrom, aVel; out vec2 vQ; out vec3 vP; out float vD, vT, vS;
    void main() { float life = .6 + .45 * aVel.w, t = (uTime - aFrom.w) / life; vT = t; vS = aVel.w; vec3 p = aFrom.xyz + aVel.xyz * life * (t - .38 * t * t); float r = t * 5.; p += vec3(sin(aVel.w * 40. + uTime * 5.) * .35 * r, 2.6 * t * t + cos(aVel.w * 70. + uTime * 4.) * .3 * r, 0.);
      vec4 m = viewMatrix * vec4(p, 1.); float size = mix(.45, 3.6 + 1.6 * aVel.w, sqrt(clamp(t, 0., 1.))); vec2 d = (viewMatrix * vec4(aVel.xyz, 0.)).xy; float l = length(d); d = l > .01 ? d / l : vec2(1., 0.); vec2 q = position.xy; m.xy += (d * q.x * (1.35 - .3 * t) + vec2(-d.y, d.x) * q.y) * size; if (t < 0. || t > 1.) m = vec4(0., 0., 9999., 1.); vQ = q; vP = p; vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragment: `in vec2 vQ; in vec3 vP; in float vD, vT, vS; void main() { vec2 q = vQ * vec2(1.2, 1.8) + vec2(-uTime * 1.6, vS * 31.); float f = fbm3(q) - .5, r = length(vQ) + f * 1.05, edge = .92 - .62 * vT * vT; if (r > edge || vD < 9. + 7. * vS) discard;
      float hot = (1. - vT) * 1.12 - r * .55 - f * .5; vec3 c = hot > .62 ? vec3(.98, .92, .78) : hot > .24 ? vec3(.93, .29, .13) : hot > .04 ? vec3(.6, .09, .05) : uNight > .5 ? vec3(.3, .29, .28) : vec3(.07); oColor = vec4(c, hot > .24 ? .45 : 0.); info(vec3(0., 0., 1.), vD, hot > .24 ? .35 : .8); }` })); mesh.frustumCulled = false; mesh.visible = false;
  let i = 0, owed = 0, last = -99; const d = new V(), u = new V(), w = new V();
  return {
    mesh,
    // Breathe: from where, which way, and how fast he's going himself.
    blow(now, dt, at, dir, carry) {
      owed += dt * (small ? 110 : 220); last = now; u.set(-dir.z, 0, dir.x).normalize(); w.crossVectors(dir, u).normalize();
      while (owed > 1) { owed--; const a = Math.random() * 6.283, r = Math.random() * .16, s = 62 + Math.random() * 34, back = Math.random() * dt, o = i * 4; d.copy(dir).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).multiplyScalar(s).add(carry); from[o] = at.x + d.x * back; from[o + 1] = at.y + d.y * back; from[o + 2] = at.z + d.z * back; from[o + 3] = now - back; vel[o] = d.x; vel[o + 1] = d.y; vel[o + 2] = d.z; vel[o + 3] = Math.random(); i = (i + 1) % N; }
      A.needsUpdate = B.needsUpdate = true;
    },
    update(now) { mesh.visible = now - last < 1.2; }
  };
}
