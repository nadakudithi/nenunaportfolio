/* A red room, a toy tower and a hammer. Daruma-otoshi: knock out the slabs one at a time without knocking him over. */
import { FAT, THREE, clamp, crate, dice, gold, inn, lacquer, lerp, many, matte, mesh, out, place, puck, ramp, rod, rough, smooth, timber, words, box } from "./kit";
import { T } from "./times";
import { BASE, O, SLAB, fell, strikes } from "./places";
import { before } from "./content";

const PAINT = [["#f2b01e", "#1a0f0a"], ["#0f7f6b", "#fff1dc"], ["#1d4aa8", "#fff1dc"], ["#f4e8d3", "#1a0f0a"]];
export function createHall({ scene }) {
  const g = new THREE.Group(); scene.add(g);
  const floor = mesh(new THREE.CircleGeometry(150, 64), matte("#b3220f", { roughness: .7, bumpMap: rough(24), bumpScale: .4 }), { cast: false }); floor.rotation.x = -Math.PI / 2; floor.material.bumpMap.repeat.set(1, 1); g.add(floor);
  // The floor isn't as solid as it looks: it opens under him when he's hit off the stand.
  const hole = { value: new THREE.Vector3() }; floor.material.onBeforeCompile = (s) => { s.uniforms.uHole = hole; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vG;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = vec2(position.x, -position.y);"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vG; uniform vec3 uHole;").replace("#include <color_fragment>", "#include <color_fragment>\nfloat edge = length(vG - uHole.xy) - uHole.z; if (edge < 0.) discard; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .82, .55), (1. - smoothstep(.0, .35, edge)) * step(.01, uHole.z));"); };
  const c = crate(g); c.add(lacquer("#15100f"), place(puck(3.5, BASE, .1), [0, BASE / 2, 0])); c.add(gold(), place(new THREE.TorusGeometry(3.5, .05, 10, 90), [0, BASE / 2, 0], [Math.PI / 2, 0, 0])); c.close();
  const R = 2.75, slabs = before.map((b, i) => {
    const s = new THREE.Group(), [paint, ink] = PAINT[i]; s.add(mesh(puck(R, SLAB, .2, 96), lacquer(paint, { roughness: .42, bumpMap: rough(9), bumpScale: .3 })));
    const band = words(2048, 512, (x, w, h) => { x.fillStyle = ink; x.font = `400 330px ${FAT}`; x.textAlign = "center"; x.textBaseline = "middle"; const wide = x.measureText(b.word).width; const fit = Math.min(1, 1330 / wide); x.setTransform(fit, 0, 0, fit, w / 2, h / 2 + 8); x.fillText(b.word, 0, 0); });
    const a = 2.05, label = mesh(new THREE.CylinderGeometry(R + .006, R + .006, SLAB * .94, 64, 1, true, -a / 2, a), new THREE.MeshPhysicalMaterial({ map: band, transparent: true, roughness: .4, clearcoat: 1, clearcoatRoughness: .1 }), { cast: false }); s.add(label); g.add(s); return s;
  });
  // The hammer. Its head points along x; nobody ever says who's holding it.
  const hammer = new THREE.Group(), k = crate(hammer); k.add(timber(), place(puck(1.25, 4.4, .16), [-2.2, 0, 0], [0, 0, Math.PI / 2])); k.add(lacquer("#17100e"), ...[-.75, -3.65].map((x) => place(new THREE.CylinderGeometry(1.275, 1.275, .34, 48, 1, true), [x, 0, 0], [0, 0, Math.PI / 2]))); k.add(timber("#d8a86c", "#8c5a2c"), place(rod(.3, .36, 17), [-2.2, 8.4, 0])); k.close(); g.add(hammer);
  const dir = new THREE.Vector3(-.9, 0, .43).normalize(), off = new THREE.Vector3(.35, .12, -.93).normalize(), q = new THREE.Vector3(), up = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  return { group: g, from: -1, to: T.gates[0] - .2, update({ v, doll }) {
    hole.value.set(doll.p.x, lerp(-6, doll.p.z, smooth(v, T.off, T.off + .3)), 8 * smooth(v, T.off + .06, T.off + .3) + 90 * smooth(v, T.off + .34, T.off + .7));
    let stack = BASE; slabs.forEach((s, i) => { const u = (v - T.hits[i]) / .55; if (u <= 0) { let y = BASE + SLAB * (i + .5); for (let j = 0; j < i; j++) y -= SLAB * fell(v, j); s.position.set(0, y, 0); s.rotation.set(0, 0, 0); s.visible = true; } else { const t = Math.min(1, u); s.visible = u < 1; s.position.copy(dir).multiplyScalar(t * 30 * (1 - .25 * t)); s.position.y = BASE + SLAB / 2 - inn(t) * 3 + Math.sin(t * 3) * .5; s.rotation.set(t * .7, -t * 5, t * .5); } });
    // Wind up while you read, then don't.
    let n = strikes.findIndex((h) => v < h + .28); if (n < 0) n = strikes.length - 1; const h = strikes[n], t = v - h, last = n === 4, to = last ? off : dir, y = last ? BASE + 1 : BASE + SLAB / 2;
    const prev = n ? strikes[n - 1] + .28 : T.tower, wind = smooth(v, prev, prev + .5), gap = t < -.13 ? lerp(24, 6.5, wind) + 2.2 * smooth(t, -.75, -.2) : t < 0 ? lerp(8.7, 0, inn((t + .13) / .13)) : lerp(0, -1.2, out(t / .05)) + 26 * smooth(t, .07, .28);
    const reach = last ? 1 : 2.75; q.copy(to).multiplyScalar(-(reach + gap)); hammer.position.set(q.x, y + Math.max(0, gap) * .16, q.z);
    X.copy(to); up.set(.35, .82, .5); up.addScaledVector(X, -up.dot(X)).normalize(); Z.crossVectors(X, up); hammer.quaternion.setFromRotationMatrix(M.makeBasis(X, up, Z)); hammer.rotateZ(-Math.max(0, gap) * .025); hammer.visible = v > T.tower - .1 && gap < 25;
  } };
}

// The same room again at the bottom of everything, with somewhere soft to sit.
export function createEnd({ scene, small }) {
  const g = new THREE.Group(); g.position.set(...O.end); scene.add(g);
  const floor = mesh(new THREE.CircleGeometry(150, 64), matte("#b3220f", { roughness: .7, bumpMap: rough(24), bumpScale: .4 }), { cast: false }); floor.rotation.x = -Math.PI / 2; g.add(floor);
  // A zabuton: a square that's been sat on.
  const pad = box(4.6, .62, 4.6, .3, 10), p = pad.attributes.position, a = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const d = Math.max(Math.abs(a.x), Math.abs(a.z)) / 2.3, puff = .55 + .62 * (1 - d ** 3) - .34 * Math.exp(-(a.x * a.x + a.z * a.z) * .5), pinch = 1 - .07 * (1 - Math.abs(Math.abs(a.x) - Math.abs(a.z)) / 2.3) * 0 + .05 * Math.abs(a.x * a.z) / 5; p.setXYZ(i, a.x * pinch, a.y * puff + .31, a.z * pinch); } pad.computeVertexNormals();
  const cloth = words(512, 512, (x, w) => { x.fillStyle = "#17306e"; x.fillRect(0, 0, w, w); x.strokeStyle = "#2c4fa0"; x.lineWidth = 7; for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) for (const r of [40, 26, 12]) { x.beginPath(); x.arc(i * 64 + (j % 2) * 32, j * 32 + 64, r, Math.PI, 0); x.stroke(); } }, true); g.add(mesh(pad, matte("#ffffff", { map: cloth, roughness: .9 })));
  const c = crate(g); for (const x of [-1, 1]) for (const z of [-1, 1]) { c.add(gold({ roughness: .5 }), place(new THREE.SphereGeometry(.11, 14, 10), [x * 2.45, .3, z * 2.45]), place(new THREE.ConeGeometry(.15, .7, 14, 1, true), [x * 2.62, .14, z * 2.62], [z * -1.2, 0, x * 1.2])); } c.close();
  // What falls when the second eye goes in.
  const r = dice(5), N = small ? 160 : 340, shape = new THREE.PlaneGeometry(.2, .26, 3, 3), sp = shape.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.abs(sp.getX(i)) * .6 + sp.getY(i) ** 2 * 1.5); shape.computeVertexNormals();
  const bits = many(shape, matte("#ffffff", { side: THREE.DoubleSide, roughness: .6 }), N, { get: false }), seeds = Array.from({ length: N }, (_, i) => { bits.setColorAt(i, new THREE.Color(["#ffd7dc", "#fff3ea", "#f7b733", "#ffb3c0"][Math.floor(r() * 4)])); return [r() * 22 - 11, r() * 15, r() * 16 - 9, r() * 6, .5 + r()]; }); bits.visible = false; g.add(bits);
  return { group: g, from: T.drop + .4, to: 99, update({ now, won }) { bits.visible = won > 0; if (!won) return; const t = now - won; seeds.forEach(([x, y, z, a_, k], i) => { const fall = t * (2.1 + k) - y * .62 + 3.5, h = 13 - fall * 1.1, low = h < .04; bits.put(i, [x + Math.sin(a_ + (low ? 9 : t * k)) * .8, low ? .04 : h, z], low ? [-1.5, 0, a_] : [t * k * 2 + a_, a_, t * k], h > 13 ? 0 : 1); }); bits.instanceMatrix.needsUpdate = true; } };
}
