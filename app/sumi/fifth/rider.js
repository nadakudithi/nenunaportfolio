/* Him: a shadow in a straw hat, five red parcels on his back, a red scarf that never settles. And the bike. */
import * as THREE from "three";
import { inkMaterial } from "./stage";
const V = THREE.Vector3;
const VERT = `in float kind; out vec3 vN, vP, vL; out float vK, vD; void main() { vN = normalMatrix * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = position; vK = kind; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`;

export const solid = (tint, { line = 1 } = {}) => inkMaterial({ side: THREE.DoubleSide, uniforms: { uTint: { value: new THREE.Color(...tint) } }, vertex: `out vec3 vN, vP; out float vD; void main() { vec4 q = vec4(position, 1.); vec3 n = normal;
#ifdef USE_INSTANCING
  q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
#endif
  vN = normalMatrix * n; vec4 w = modelMatrix * q; vP = w.xyz; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
  fragment: `in vec3 vN, vP; in float vD; uniform vec3 uTint; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float l = dot(n * mat3(viewMatrix), uLight) * .5 + .5, dry = noise(vP.xy * 3. + vP.z * 5.) * .6 + noise(vP.yz * 9.) * .4; vec3 c = uTint * (.55 + .6 * smoothstep(.3, .75, l + (dry - .5) * .35)); oColor = vec4(fade(c + uFlash * .15, vD, vP.y), 0.); info(n, vD, thin(vD) * ${line.toFixed(2)}); }` });

export function createRider(parts) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const cloth = inkMaterial({ side: THREE.DoubleSide, vertex: VERT, fragment: `in vec3 vN, vP, vL; in float vK, vD; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 wn = n * mat3(viewMatrix), v = normalize(cameraPosition - vP); float l = dot(wn, uLight) * .5 + .5, rim = pow(1. - max(0., dot(wn, v)), 2.); float t = .035 + .16 * smoothstep(.72, .98, l + (noise(vL.xy * vec2(18., 3.)) - .5) * .4);
    if (vK > .5 && vK < 1.5) { float a = atan(vL.x, vL.z - .16), r = length(vL.xz - vec2(0., .16)); t = .07 + .5 * smoothstep(.5, .9, l) * (.35 + .65 * step(.5, noise(vec2(a * 14., r * 3.)))) + .1 * step(.86, fract(r * 9.)); }
    t += rim * .12; oColor = vec4(fade(vec3(t, t * .99, t * .96) + uFlash * .1, vD, vP.y), 0.); info(n, vD, 1.); }` });
  const poses = {}; ["ride", "wave", "throw", "bike", "stand", "cheer"].forEach((k) => { const m = new THREE.Mesh(parts[k], cloth); m.visible = k === "ride"; body.add(m); poses[k] = m; });
  const red = solid([.8, .15, .09]), dark = solid([.1, .1, .1]), pack = new THREE.Group(), box = new THREE.BoxGeometry(.5, .2, .34), string = new THREE.BoxGeometry(.52, .03, .36), knot = new THREE.BoxGeometry(.05, .21, .36), parcels = [];
  for (let i = 0; i < 5; i++) { const p = new THREE.Group(); p.add(new THREE.Mesh(box, red), new THREE.Mesh(string, dark), new THREE.Mesh(knot, dark)); p.position.set(0, .3 + i * .225, -.46); p.rotation.y = (i % 2 - .5) * .1; pack.add(p); parcels.push(p); }
  for (const x of [-.27, .27]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.35, 6), dark); s.position.set(x, .75, -.33); pack.add(s); } body.add(pack);

  // The bike.
  const bike = new THREE.Group(), ink = solid([.09, .09, .09]), steel = solid([.6, .59, .56]), add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); bike.add(o); return o; };
  const rod = (a, b, r, m = ink) => { const A = new V(...a), B = new V(...b), o = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m, 0, 0, 0); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new V(0, 1, 0), B.sub(A).normalize()); return o; };
  const wheels = [1.12, -.95].map((z) => { const w = new THREE.Group(); const tyre = new THREE.Mesh(new THREE.TorusGeometry(.5, .115, 10, 30), ink); tyre.rotation.y = Math.PI / 2; w.add(tyre); const hub = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .22, 12), steel); hub.rotation.z = Math.PI / 2; w.add(hub); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .94, 4), steel); s.rotation.x = i / 9 * Math.PI; w.add(s); } w.position.set(0, -.62, z); bike.add(w); return w; });
  { const tank = add(new THREE.SphereGeometry(1, 20, 14), ink, 0, .14, .38); tank.scale.set(.23, .22, .47); const seat = add(new THREE.CapsuleGeometry(.17, .72, 6, 12), ink, 0, .02, -.42, Math.PI / 2); seat.scale.set(1.15, 1, .6); add(new THREE.CylinderGeometry(.19, .23, .5, 14), steel, 0, -.34, .2, -.2); for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(.25, .25, .025, 14), ink, 0, -.5 + i * .09, .24 - i * .018, -.2); add(new THREE.CapsuleGeometry(.2, .3, 6, 10), steel, 0, -.66, .06, Math.PI / 2);
    rod([.12, -.62, 1.12], [.12, .42, .74], .045, steel); rod([-.12, -.62, 1.12], [-.12, .42, .74], .045, steel); rod([-.44, .5, .78], [.44, .5, .78], .035); rod([0, .1, .8], [0, -.6, .3], .05); rod([.1, -.62, -.95], [.08, -.6, -.05], .045); rod([-.1, -.62, -.95], [-.08, -.6, -.05], .045); rod([.14, -.6, -.92], [.14, .02, -.75], .04, steel); rod([-.14, -.6, -.92], [-.14, .02, -.75], .04, steel); rod([.2, -.62, .2], [.22, -.52, -1.35], .075, steel);
    add(new THREE.SphereGeometry(.17, 14, 10), steel, 0, .3, 1.0); add(new THREE.BoxGeometry(.24, .05, .5), ink, 0, -.02, 1.1, -.15); add(new THREE.BoxGeometry(.24, .05, .42), ink, 0, .0, -1.12, .3); add(new THREE.BoxGeometry(.13, .09, .06), red, 0, .04, -1.33); }
  bike.position.y = 0; bike.visible = false; group.add(bike);

  // The scarf: two tails of cloth on a string of points.
  const N = 13, tails = [0, 1].map((k) => { const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, inkMaterial({ side: THREE.DoubleSide, vertex: `out vec3 vP; out float vD; void main() { vP = position; vec4 m = viewMatrix * vec4(position, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`, fragment: `in vec3 vP; in float vD; void main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float l = abs(dot(n, uLight)); vec3 c = vec3(.8, .13, .08) * (.62 + .5 * l); oColor = vec4(fade(c, vD, vP.y), 0.); info(vec3(0., 0., 1.), vD, 1.); }` })); m.frustumCulled = false; return { m, pos, g, k, p: Array.from({ length: N }, () => new V()), long: k ? .19 : .25 }; });
  const root = new V(), dir = new V(), want = new V(), e = new V(), d = new V(); let fresh = true;
  return {
    group, body, bike, wheels, parcels, tails, scarf: tails.map((t) => t.m),
    pose(name) { for (const k in poses) poses[k].visible = k === name; },
    fresh() { fresh = true; },
    // wind: which way it blows, already as long as it is strong.
    flutter(time, dt, wind, camera, scale) {
      group.updateMatrixWorld(true);
      for (const t of tails) {
        root.set(t.k ? .1 : -.08, 1.0, -.02).applyMatrix4(body.matrixWorld); dir.copy(wind).normalize(); const step = t.long * scale, side = e.crossVectors(dir, want.set(0, 1, 0)).normalize().clone(), upw = d.crossVectors(side, dir).clone();
        for (let i = 0; i < N; i++) { const k = i / (N - 1), a = time * 9 - i * .85 + t.k * 1.7; want.copy(root).addScaledVector(dir, i * step).addScaledVector(upw, Math.sin(a) * .34 * k * scale + (t.k ? .3 : -.1) * k * scale - k * k * .3 * scale).addScaledVector(side, Math.sin(a * .73 + 1) * .5 * k * scale); if (fresh || t.p[i].distanceToSquared(want) > 90) t.p[i].copy(want); else t.p[i].lerp(want, i ? 1 - Math.exp(-dt * (34 - 20 * k)) : 1); }
        for (let i = 0; i < N; i++) { d.subVectors(t.p[Math.min(N - 1, i + 1)], t.p[Math.max(0, i - 1)]).normalize(); e.subVectors(camera, t.p[i]).cross(d).normalize().lerp(upw, .5).normalize(); const w = (.085 + .1 * Math.sin(Math.min(1, i / (N - 1) * 1.5) * 1.57)) * scale; for (let q = 0; q < 2; q++) { const o = (i * 2 + q) * 3, s = q ? w : -w; t.pos[o] = t.p[i].x + e.x * s; t.pos[o + 1] = t.p[i].y + e.y * s; t.pos[o + 2] = t.p[i].z + e.z * s; } } t.g.attributes.position.needsUpdate = true;
      } fresh = false;
    }
  };
}
