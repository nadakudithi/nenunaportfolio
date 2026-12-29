/*
  The daruma. A papier-mâché doll with a weight in its bottom, so it can't stay down.
  You paint one eye when you make a wish and the other when it comes true.
  His front faces +z, his middle is at the origin and he's two units tall.
*/
import { FAT, THREE, clamp, gold, lacquer, lathe, mesh, place, rod, rough, smooth, stroke, wrap, ball } from "./kit";

export const FACE = { x: 0, y: .3, w: .7, h: .56 };
const SHAPE = [[0, -1], [.42, -1], [.66, -.97], [.86, -.82], [1.02, -.5], [1.07, -.12], [1.03, .26], [.9, .62], [.66, .92], [.34, 1.08], [0, 1.12]];

export function createDoll(small) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const g = lathe(SHAPE, small ? 96 : 160, small ? 72 : 120), pos = g.attributes.position, v = new THREE.Vector3();
  // Press the face in, with a soft rim round it.
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.z > 0) { const d = Math.hypot((v.x - FACE.x) / FACE.w, (v.y - FACE.y) / FACE.h), dip = smooth(d, 1.02, .84) * .1 - Math.exp(-(((d - 1.08) / .09) ** 2)) * .035, k = 1 - dip / Math.hypot(v.x, v.z, .2); v.x *= 1 - (1 - k) * .4; v.z *= k; pos.setXYZ(i, v.x, v.y, v.z); } }
  g.computeVertexNormals();
  // Paint: seen straight from the front, so the face isn't stretched. The back gets plain red.
  const N = small ? 1024 : 2048, uv = g.attributes.uv; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const back = v.z < 0; uv.setXY(i, (v.x + 1.2) / 2.4, back ? .004 : (v.y + 1.2) / 2.4); }
  const sheet = (fill) => { const c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"); x.fillStyle = fill; x.fillRect(0, 0, N, N); x.setTransform(N / 2.4, 0, 0, -N / 2.4, N / 2, N / 2); return [c, x]; };
  const [colour, c] = sheet("#c4200f"), [shine, s] = sheet("#00500000".slice(0, 7));   // shine: g is roughness, b is metal
  const both = (fn, paint, metal) => { c.fillStyle = c.strokeStyle = paint; s.fillStyle = s.strokeStyle = metal ? "#005248" : "#006000"; fn(c); fn(s); };
  const GOLD = "#f6c057";
  both((x) => { x.beginPath(); x.ellipse(0, FACE.y, FACE.w * 1.045, FACE.h * 1.055, 0, 0, 7); x.fill(); }, GOLD, true);
  both((x) => { x.beginPath(); x.ellipse(0, FACE.y, FACE.w * .985, FACE.h * .985, 0, 0, 7); x.fill(); }, "#f3dcc0", false);
  { const blush = (cx) => { const r = c.createRadialGradient(cx, .1, 0, cx, .1, .2); r.addColorStop(0, "rgba(226,92,70,.55)"); r.addColorStop(1, "rgba(226,92,70,0)"); c.fillStyle = r; c.fillRect(cx - .2, -.1, .4, .4); }; blush(-.42); blush(.42); }
  // Robe folds in gold, and the word for luck on his belly.
  both((x) => { x.lineCap = "round"; for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { x.lineWidth = .036 - i * .004; x.beginPath(); x.moveTo(side * (.2 + i * .13), -.34 - i * .035); x.bezierCurveTo(side * (.46 + i * .1), -.42 - i * .03, side * (.62 + i * .09), -.66, side * (.5 + i * .115), -.99); x.stroke(); } }, GOLD, true);
  both((x) => { x.save(); x.scale(1, -1); x.font = `400 .5px ${FAT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.setTransform(N / 2.4 * .01, 0, 0, N / 2.4 * .01, N / 2, N / 2 + .64 * N / 2.4); x.font = `400 46px ${FAT}`; x.fillText("福", 0, 0); x.restore(); }, GOLD, true);
  // Mouth: not impressed.
  both((x) => { x.lineCap = "round"; x.lineWidth = .05; x.beginPath(); x.moveTo(-.15, -.075); x.quadraticCurveTo(0, .035, .15, -.075); x.stroke(); }, "#a3170c", false);
  const map = wrap(colour, true, false), rm = wrap(shine, false, false);
  const skin = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .07, bumpMap: rough(5), bumpScale: .5 });
  body.add(mesh(g, skin));

  const black = lacquer("#080606", { roughness: .5, clearcoat: .1, specularIntensity: .35 }), front = (x, y) => { let r = 0; for (let i = 0; i < SHAPE.length - 1; i++) { const [a, b] = [SHAPE[i], SHAPE[i + 1]]; if (y >= a[1] && y <= b[1] && b[1] > a[1]) { r = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); break; } } return Math.sqrt(Math.max(.01, r * r - x * x)) - .085; };
  const hair = []; const lock = (pts, r, lift = 0) => { for (const side of [-1, 1]) hair.push(stroke(pts.map(([x, y]) => [x * side, y, front(x, y) + lift]), (t) => r * Math.sin(Math.PI * clamp(t * .86 + .1)) ** .8 * (1 - t * .45) + .004, { flat: 1 })); };
  // Eyebrows like two cranes, beard like two turtles: that's what they're meant to be.
  lock([[.07, .57], [.2, .68], [.38, .7], [.56, .56]], .086, .035); lock([[.09, .54], [.22, .61], [.36, .6], [.49, .5]], .062, .05); lock([[.13, .62], [.24, .75], [.36, .775], [.46, .72]], .046, .02);
  lock([[.06, .06], [.2, .1], [.34, .02], [.4, -.12]], .056, .035); lock([[.24, .0], [.38, .03], [.5, -.02], [.57, .1]], .044, .03); lock([[.12, -.15], [.24, -.12], [.34, -.17], [.38, -.1]], .04, .03);
  hair.push(stroke([[0, -.12, front(0, -.12) + .03], [0, -.17, front(0, -.17) + .04], [0, -.23, front(0, -.23) + .03]], (t) => .034 * (1 - t) + .004));
  hair.forEach((h) => body.add(mesh(h, black)));
  const nose = mesh(ball(.075, 20, 14), new THREE.MeshPhysicalMaterial({ color: "#eed0b0", roughness: .4, clearcoat: 1, clearcoatRoughness: .1 })); nose.scale.set(1.15, .85, .8); nose.position.set(0, .16, front(0, .16) + .01); body.add(nose);

  // Eyes. White until somebody paints them.
  const white = new THREE.MeshPhysicalMaterial({ color: "#f8f4ea", roughness: .22, clearcoat: 1, clearcoatRoughness: .04 }), ringed = lacquer("#080606", { roughness: .5, clearcoat: .1, specularIntensity: .35 }), wet = new THREE.MeshPhysicalMaterial({ color: "#050404", roughness: .14, clearcoat: .25, clearcoatRoughness: .02, specularIntensity: .5 });
  const eyes = [-1, 1].map((side) => {
    const e = new THREE.Group(); e.position.set(side * .275, .355, front(.275, .355) - .02); e.rotation.set(-.06, side * .24, 0);
    const lid = mesh(new THREE.TorusGeometry(.178, .02, 12, 48), ringed); lid.position.z = .035; e.add(lid); const white_ = mesh(ball(.182, 40, 24), white); white_.scale.z = .42; e.add(white_);
    const pupil = mesh(new THREE.SphereGeometry(.187, 40, 16, 0, Math.PI * 2, 0, .62), wet, { cast: false }); pupil.rotation.x = Math.PI / 2; pupil.scale.set(1, .43, 1); const hold = new THREE.Group(); hold.add(pupil); hold.position.z = .003; e.add(hold);
    body.add(e); return { e, hold, set(t) { hold.visible = t > .01; const k = clamp(t); hold.scale.set(k, k, .5 + k * .5); } };
  });
  eyes.forEach((e) => e.set(0));
  return { group, body, eyes, front, dispose() { map.dispose(); rm.dispose(); } };
}

// The brush that does the painting. The tip is at the origin, the handle goes up +y.
export function createBrush() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  b.add(mesh(lathe([[0, 0], [.03, .05], [.085, .2], [.12, .4], [.11, .56], [.08, .62]], 28, 40), lacquer("#0c0a0a", { roughness: .5 })), mesh(place(rod(.1, .1, .16), [0, .66, 0]), gold()), mesh(place(rod(.085, .075, 2.9), [0, 2.15, 0]), lacquer("#2a0f0a")), mesh(place(rod(.09, .09, .12), [0, 3.62, 0]), gold()));
  return g;
}
