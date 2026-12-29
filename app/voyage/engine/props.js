import * as THREE from "three";
import { NOISE, T, clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { BOX, detail, plain, relief } from "./surface";

// Things that turn up in more than one story.

export const metal = (color, metalness = .6, roughness = .4, extra = {}, life) => detail(new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra }), life);
export const gloss = (color, extra = {}, life = { wear: .3, grime: .35 }) => detail(new THREE.MeshPhysicalMaterial({ color, roughness: .2, metalness: .05, clearcoat: 1, envMapIntensity: 1, ...extra }), life);
export const block = (mat, at, size, rot) => mesh(BOX, mat, at, rot, size);

const padArt = (accent) => {
  const S = 1024, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), r = S / 2;
  g.fillStyle = "#2b3142"; g.fillRect(0, 0, S, S); g.translate(r, r);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 48; i++) { g.fillStyle = (i + j) % 2 ? "#a9b1c3" : "#10131c"; g.beginPath(); const a = (i / 48) * Math.PI * 2, b = ((i + 1) / 48) * Math.PI * 2, o = r * (.995 - j * .055), n = r * (.94 - j * .055); g.arc(0, 0, o, a, b); g.arc(0, 0, n, b, a, true); g.fill(); }
  g.strokeStyle = accent; g.lineWidth = 10; [.8, .42].forEach((k) => { g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.stroke(); });
  g.lineWidth = 4; g.strokeStyle = "#5a6480"; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * r * .44, Math.sin(a) * r * .44); g.lineTo(Math.cos(a) * r * .78, Math.sin(a) * r * .78); g.stroke(); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rand(i) > .5 ? "255,255,255" : "0,0,0"},${rand(i + 2) * .07})`; const a = rand(i + 4) * 7, d = Math.sqrt(rand(i + 6)) * r * .85; g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 2 + rand(i + 8) * 40, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
// The same pad as heights and as roughness, shared by all of them: plates with gaps, bolts, a tread, and rubber laid down.
let padMade = null;
const padMaps = () => {
  if (padMade) return padMade; const S = 1024, r = S / 2, mk = (f) => { const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"); g.fillStyle = f; g.fillRect(0, 0, S, S); g.translate(r, r); return [c, g]; }, [hc, h] = mk("#808080"), [rc, q] = mk("#9a9a9a");
  h.fillStyle = "#8c8c8c"; for (let y = -r; y < r; y += 15) for (let x = -r; x < r; x += 15) { const d = Math.hypot(x, y) / r; if (d > .45 && d < .78) { h.save(); h.translate(x, y); h.rotate(((x + y) / 15) % 2 ? .78 : -.78); h.fillRect(-4.5, -1.4, 9, 2.8); h.restore(); } }
  h.strokeStyle = "#3c3c3c"; h.lineWidth = 4; [.885, .8, .42].forEach((k) => { h.beginPath(); h.arc(0, 0, r * k, 0, 7); h.stroke(); }); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; h.beginPath(); h.moveTo(Math.cos(a) * r * .44, Math.sin(a) * r * .44); h.lineTo(Math.cos(a) * r * .885, Math.sin(a) * r * .885); h.stroke(); q.fillStyle = "rgb(0," + Math.round(105 + rand(i * 3) * 90) + ",0)"; q.beginPath(); q.arc(0, 0, r * .8, a, a + .5236); q.arc(0, 0, r * .42, a + .5236, a, true); q.fill(); }
  h.fillStyle = "#b4b4b4"; for (let i = 0; i < 72; i++) [.84, .46].forEach((k) => { const a = (i + .5) / 72 * 6.2832; if (k < .5 && i % 3) return; h.beginPath(); h.arc(Math.cos(a) * r * k, Math.sin(a) * r * k, 4, 0, 7); h.fill(); });
  for (let i = 0; i < 70; i++) { q.strokeStyle = "rgba(0," + (rand(i) > .5 ? 235 : 60) + ",0," + (.1 + rand(i + 1) * .25) + ")"; q.lineWidth = 2 + rand(i + 2) * 26; q.beginPath(); q.arc((rand(i + 3) - .5) * r, (rand(i + 4) - .5) * r, 60 + rand(i + 5) * 300, rand(i + 6) * 6, rand(i + 6) * 6 + .3 + rand(i + 7)); q.stroke(); }
  return (padMade = { normalMap: relief(hc, 3.2), roughnessMap: plain(rc) });
};
/*
  A landing pad: chequered rim, running lights, and a socket for whatever we've
  brought. Its top is at y 0. lights(k) wakes it up, socket.lit(k) the socket.
*/
export function landingPad(r, accent, socketAt) {
  const g = new THREE.Group(), dark = metal("#232838", .7, .45), hull = metal("#343c54", .8, .35);
  g.add(mesh(new THREE.CylinderGeometry(r, r, .12, 80), [metal("#3b435c", .7, .4), detail(new THREE.MeshStandardMaterial({ map: padArt(accent), ...padMaps(), metalness: .4, roughness: .8 }), { grime: .5, scale: .22, mirror: 1 }), dark], [0, -.06, 0]));
  g.add(mesh(new THREE.CylinderGeometry(r * .96, r * .6, .9, 48), dark, [0, -.57, 0]), mesh(new THREE.TorusGeometry(r * 1.005, .05, 10, 100), hull, [0, -.05, 0], [Math.PI / 2, 0, 0]));
  const bulb = new THREE.MeshBasicMaterial({ color: "#fff" }), n = 24, tint = col(accent);
  const bulbs = swarm(new THREE.SphereGeometry(.05, 10, 8), bulb, n, (i, o) => { const a = (i / n) * Math.PI * 2; o.position.set(Math.cos(a) * r * 1.005, .01, Math.sin(a) * r * 1.005); });
  for (let i = 0; i < n; i++) bulbs.setColorAt(i, tint);
  g.add(bulbs);
  const s = new THREE.Group(); s.position.set(...socketAt); g.add(s);
  const ring = new THREE.MeshBasicMaterial({ color: accent });
  s.add(mesh(new THREE.CylinderGeometry(.24, .32, .16, 32), hull, [0, .08, 0]), mesh(new THREE.TorusGeometry(.2, .022, 10, 40), ring, [0, .165, 0], [Math.PI / 2, 0, 0]));
  const beam = mesh(new THREE.CylinderGeometry(.5, .2, 1, 40, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: col(accent) }, uK: { value: 0 }, uT: T }, vertexShader: `varying vec2 v; varying vec3 vN, vV; void main() { v = uv; vN = normalMatrix * vec3(normal.x, 0., normal.z); vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; gl_Position = projectionMatrix * m; }`, fragmentShader: `varying vec2 v; varying vec3 vN, vV; uniform vec3 uC; uniform float uK, uT; void main() { float f = abs(dot(normalize(vN.xz), normalize(vV.xz))); float a = pow(max(0., 1. - v.y), 2.2) * pow(f, 2.6) * (.8 + .2 * sin(v.y * 26. - uT * 9.)); gl_FragColor = vec4(uC * a * uK, 1.); }` }), [0, .16, 0]);
  s.add(beam);
  const c = new THREE.Color();
  g.update = (time, on, placed) => {
    for (let i = 0; i < n; i++) { const w = .25 + 2.6 * Math.max(0, Math.sin(time * 4 - (i / n) * Math.PI * 4)) ** 8; bulbs.setColorAt(i, c.copy(tint).multiplyScalar((.15 + on * w) + placed * 1.2)); }
    bulbs.instanceColor.needsUpdate = true;
    ring.color.copy(tint).multiplyScalar(.6 + on * (1 + Math.sin(time * 5)) + placed * 3);
    beam.material.uniforms.uK.value = placed * .5; beam.scale.set(1 + placed * .6, .01 + placed * 7, 1 + placed * .6); beam.visible = placed > .01;
  };
  return g;
}

// Rings that run outwards, for splashes, impacts and signals. k 0…1.
export function ripple(hex, size = 1, power = 1) {
  const u = { uC: { value: col(hex) }, uK: { value: 0 }, uP: { value: power } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform vec3 uC; uniform float uK, uP; void main() { float r = length(v); float s = 0.; for (int i = 0; i < 3; i++) { float k = uK - float(i) * .13; if (k > 0.) s += exp(-abs(r - k) * 46.) * (1. - k) / (1. + float(i)); } gl_FragColor = vec4(uC * s * uP * step(r, 1.), 1.); }` }));
  m.scale.setScalar(size); m.visible = false;
  m.set = (k) => { u.uK.value = k; m.visible = k > 0 && k < 1; };
  return m;
}

// A two-boned robot arm with a welding tip, that reaches for a point.
export function robotArm(hex) {
  const L1 = 2.7, L2 = 2.6, g = new THREE.Group(), paint = gloss("#c4611f", { roughness: .4, envMapIntensity: .7 }), dark = metal("#2b3145", .8, .35), lit = glow(hex, 2.4);
  const yaw = new THREE.Group(), up = new THREE.Group(), low = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.42, .55, .5, 28), dark, [0, .25, 0]), yaw); yaw.position.y = .55; yaw.add(up, mesh(new THREE.SphereGeometry(.3, 24, 16), dark)); low.position.y = L1; up.add(low);
  up.add(mesh(new THREE.CapsuleGeometry(.15, L1 - .5, 8, 18), paint, [0, L1 / 2, 0]), block(dark, [.16, L1 / 2, 0], [.06, L1 * .6, .16]), mesh(new THREE.TorusGeometry(.155, .02, 8, 28), lit, [0, L1 * .8, 0], [Math.PI / 2, 0, 0]));
  low.add(mesh(new THREE.SphereGeometry(.22, 22, 16), dark), mesh(new THREE.CapsuleGeometry(.1, L2 - .5, 8, 16), paint, [0, L2 / 2 - .1, 0]), mesh(new THREE.CylinderGeometry(.035, .11, .36, 16), dark, [0, L2 - .18, 0]));
  const tip = new THREE.Vector3(), spark = flare("#bfe9ff", 1.5, 0, 1); g.add(spark);
  const v = new THREE.Vector3();
  g.reach = (x, y, z, heat = 0, time = 0) => {
    v.set(x, y, z); g.worldToLocal(v); tip.copy(v); v.y -= .55;
    const d = Math.hypot(v.x, v.z), D = clamp(Math.hypot(d, v.y), .4, L1 + L2 - .02);
    yaw.rotation.y = Math.atan2(v.x, v.z);
    const base = Math.atan2(v.y, d) + Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
    up.rotation.x = Math.PI / 2 - base; low.rotation.x = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    spark.position.copy(tip); spark.material.uniforms.uP.value = heat * (.7 + .9 * rand(Math.floor(time * 24)));
  };
  return g;
}

// Sparks thrown from a moving point: at(i) gives their source.
export function sparks(n, hex) {
  const m = swarm(new THREE.BoxGeometry(.012, .012, .09), glow(hex, 4), n); let on = false;
  m.spray = (time, power, from) => { if (!power && !on) return; on = power > 0; m.visible = on; m.arrange((i, o) => { const life = (time * (1.1 + rand(i)) + rand(i + 3)) % 1, a = rand(i + 7) * 6.28, s = .6 + rand(i + 9) * 1.6; o.position.set(from.x + Math.cos(a) * life * s, from.y + (.9 * rand(i + 11) + .2) * life * 2 - life * life * 2.6, from.z + Math.sin(a) * life * s); o.rotation.set(rand(i) * 3, a, 0); o.scale.setScalar(power * (1 - life)); }); };
  return m;
}

/*
  Things people drop on a planet themselves. add(normal) lets one go above that
  spot; it falls, bounces and stays. land(i) is told when each one arrives.
*/
export function dropper(geometry, material, r, size, { max = 40, stand = 0, hex = "#fff" } = {}) {
  const g = new THREE.Group(), items = [], m = swarm(geometry, material, max, (i, o) => o.scale.setScalar(.0001)); g.add(m);
  const rings = Array.from({ length: 5 }, () => { const q = ripple(hex, size * 5, 2); g.add(q); return q; }), up = new THREE.Vector3(0, 1, 0), z = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3();
  let next = 0, busy = false;
  g.drop = (normal, time) => { items[next % max] = { n: normal.clone().normalize(), t: time, spin: rand(next + 1) * 6, hit: false, ring: rings[next % rings.length] }; next++; busy = true; };
  g.update = (time, land) => {
    if (!busy) return; let live = false;
    m.arrange((i, o) => {
      const q = items[i]; if (!q) { o.scale.setScalar(.0001); return; }
      const age = time - q.t, FALL = .85, k = clamp(age / FALL), after = age - FALL;
      const bounce = after > 0 ? Math.abs(Math.sin(after * 7)) * Math.exp(-after * 4.5) * r * .09 : 0, h = (1 - k * k) * r * .75 + bounce;
      if (after > 0 && !q.hit) { q.hit = true; land?.(q); q.ring.position.copy(q.n).multiplyScalar(r * 1.012); q.ring.quaternion.setFromUnitVectors(z, q.n); q.ring.owner = q; }
      if (after < 1.6) live = true;
      if (q.ring.owner === q) q.ring.set(clamp(after / .9));
      o.position.copy(q.n).multiplyScalar(r * 1.01 + h + size * stand); o.quaternion.setFromUnitVectors(up, q.n); o.rotateY(q.spin + (1 - k) * 5);
      const s = after > 0 ? Math.sin(Math.min(after * 9, Math.PI)) * .3 * Math.exp(-after * 2) : -.12, grow = smooth(0, .12, age) * size;
      o.scale.set(grow * (1 + s), grow * (1 - s), grow * (1 + s));
    });
    busy = live;
  };
  g.clear = () => { items.length = 0; next = 0; busy = true; };
  return g;
}

export const canvasSign = (text, color, size = 256) => {
  const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d");
  g.font = `800 ${size * .8}px "Unbounded", "Arial Black", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(text, size / 2, size * .54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
export { NOISE, lerp };
