/* The old trick from the puppet theatres of Awa: painted doors that slide away to show more doors. These ones play the reel. */
import { THREE, clamp, crate, dice, words, gold, lacquer, leaf, many, matte, mesh, place, puck, box, straw, smooth, rod, ramp, back, out } from "./kit";
import { T } from "./times";
import { DOOR0, DOORS, FLOOR, GAP, HALLWAY } from "./places";
import { mirror } from "./mirror";
import { reel } from "./content";

export function createDoors({ scene, stage, small }) {
  const g = new THREE.Group(); g.position.y = FLOOR; scene.add(g); const W = 17, H = 9.6, len = HALLWAY[0] - HALLWAY[1] + 10, mid = (HALLWAY[0] + HALLWAY[1]) / 2 - 3;
  const floor = mirror(stage, 13, len, { tint: "#0c0503", strength: .62, ripple: .0008, res: small ? 320 : 768 }); floor.position.set(0, 0, mid); g.add(floor);
  const mat = straw().clone(); mat.repeat.set(1, len / 6); mat.needsUpdate = true; for (const k of [-1, 1]) { const t = mesh(new THREE.PlaneGeometry(3.4, len), matte("#ffffff", { map: mat }), { cast: false }); t.rotation.x = -Math.PI / 2; t.position.set(k * 8.2, .02, mid); g.add(t); }
  const c = crate(g), black = lacquer("#120b09", { roughness: .4 }), foil = leaf().clone(); foil.repeat.set(len / 9, 1.1); foil.needsUpdate = true;
  const wall = new THREE.MeshStandardMaterial({ map: foil, color: "#ffd39a", metalness: .45, roughness: .4 }); for (const k of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(len, H + 3), wall, { cast: false }); w.rotation.y = -k * Math.PI / 2; w.position.set(k * 9.9, H / 2 + 1, mid); g.add(w); c.add(black, place(box(.5, .2, len, .04), [k * 6.5, .06, mid]), place(box(.5, .5, len, .05), [k * 9.7, H + .3, mid])); }
  // Irises on gold, the way Korin painted them on his folding screens: no ground, no sky, just a line of them marching along.
  const r = dice(1701), iris = words(small ? 1024 : 2048, small ? 512 : 1024, (x, cw, ch) => {
    x.scale(cw / 2048, ch / 1024); x.lineCap = "round";
    const blade = (bx, by, tx, ty, w, col) => { const mx = (bx + tx) / 2 + (tx - bx) * .1, my = (by + ty) / 2, dx = ty - by, dy = bx - tx, L = Math.hypot(dx, dy); const nx = dx / L * w, ny = dy / L * w; x.fillStyle = col; x.beginPath(); x.moveTo(bx - nx, by - ny); x.quadraticCurveTo(mx - nx * 1.1, my - ny * 1.1, tx, ty); x.quadraticCurveTo(mx + nx * 1.1, my + ny * 1.1, bx + nx, by + ny); x.fill(); };
    const petal = (px, py, a, l, w, col) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(w, -l * .2, w * 1.25, -l, 0, -l); x.bezierCurveTo(-w * 1.25, -l, -w, -l * .2, 0, 0); x.fill(); x.restore(); };
    const flower = (px, py, k) => { petal(px, py, -.35, 74 * k, 30 * k, "#4b66d8"); petal(px, py, .4, 70 * k, 28 * k, "#3f59cc"); petal(px, py, 2.05, 92 * k, 40 * k, "#1c2c8c"); petal(px, py, -2.05, 92 * k, 40 * k, "#22349c"); petal(px, py + 4, Math.PI, 88 * k, 42 * k, "#2a40b0"); x.strokeStyle = "#f3d58a"; x.lineWidth = 5 * k; for (const a of [2.05, -2.05, Math.PI]) { x.beginPath(); x.moveTo(px + Math.sin(a) * 10 * k, py - Math.cos(a) * 10 * k); x.lineTo(px + Math.sin(a) * 38 * k, py - Math.cos(a) * 38 * k); x.stroke(); } };
    const greens = ["#2f6f43", "#3d8450", "#235a3a", "#4b9159"];
    for (let i = 0; i < 9; i++) { const cx = (i + .5) * 2048 / 9 + (r() - .5) * 60, base = 1030 - 150 * Math.abs(((i * .5) % 2) - 1), tall_ = 400 + r() * 170, L = Array.from({ length: 13 }, () => [(r() - .5) * 170, (r() - .5) * 190, .55 + r() * .55, 9 + r() * 8, Math.floor(r() * 4)]), F = Array.from({ length: 2 + Math.floor(r() * 3) }, () => [(r() - .5) * 230, .86 + r() * .34, .95 + r() * .4]);
      for (const o of [-2048, 0, 2048]) { L.forEach(([a, b, h, w, g_]) => blade(cx + a + o, base, cx + a + b + o, base - tall_ * h, w, greens[g_])); F.forEach(([a, h, k]) => { x.strokeStyle = "#2f6f43"; x.lineWidth = 9; x.beginPath(); x.moveTo(cx + a * .4 + o, base - 60); x.quadraticCurveTo(cx + a * .5 + o, base - tall_ * h * .6, cx + a + o, base - tall_ * h); x.stroke(); flower(cx + a + o, base - tall_ * h, k); }); } }
  }, true); iris.repeat.set(len / 21, 1);
  const painted = matte("#ffffff", { map: iris, transparent: true, roughness: .75, polygonOffset: true, polygonOffsetFactor: -2 }); for (const k of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(len, 10.5), painted, { cast: false }); w.rotation.y = -k * Math.PI / 2; w.position.set(k * 9.86, 5.2, mid); g.add(w); }
  // One pillar-and-beam frame per pair of doors; the first is the front of the building.
  for (let i = 0; i < DOORS; i++) { const z = DOOR0 - i * GAP; c.add(black, place(box(21, .7, .9), [0, H + .45, z]), place(box(.8, H + 3, .9), [-W / 2 - .4, H / 2, z]), place(box(.8, H + 3, .9), [W / 2 + .4, H / 2, z]), place(box(21, .35, .6), [0, H + 2.6, z])); c.add(gold(), place(box(W, .09, .96, .02), [0, H + .12, z]), ...[-1, 1].flatMap((k) => [1.1, H - .6].map((y) => place(box(.86, .3, .96, .04), [k * (W / 2 + .4), y, z])))); }
  const face = mesh(new THREE.PlaneGeometry(90, 40), matte("#2a1a10"), { cast: false }); { const s = new THREE.Shape(); s.moveTo(-60, -10); s.lineTo(60, -10); s.lineTo(60, 40); s.lineTo(-60, 40); const o = new THREE.Path(); o.moveTo(-W / 2, 0); o.lineTo(W / 2, 0); o.lineTo(W / 2, H + .2); o.lineTo(-W / 2, H + .2); s.holes.push(o); face.geometry = new THREE.ShapeGeometry(s); face.position.z = DOOR0 + 1.2; } g.add(face); c.close();
  // Paper lamps down both sides.
  const lamp = many(box(.7, 1.7, .7, .05), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb45a").multiplyScalar(1.15) }), DOORS * 2, { cast: false, get: false }), cage = many(box(.86, .12, .86, .03), black, DOORS * 4); for (let i = 0; i < DOORS; i++) for (let k = 0; k < 2; k++) { const x = (k ? 1 : -1) * 8.5, z = DOOR0 - (i + .5) * GAP; lamp.put(i * 2 + k, [x, 1, z]); cage.put((i * 2 + k) * 2, [x, .1, z]); cage.put((i * 2 + k) * 2 + 1, [x, 1.9, z]); } g.add(lamp, cage);

  const w = W / 2 - .24, h = H - .5, dark = new THREE.Color("#0a0605");
  const pane = (src, w, h, half) => { const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "none", crossOrigin: "anonymous" }), m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: dark }), { cast: false, get: false }); return { v, src, m, w, h, half, on: 0, t: null }; };
  const pairs = reel.map((r, i) => {
    const o = new THREE.Group(); o.position.z = DOOR0 - i * GAP; g.add(o); const n = r.src.length, clips = [];
    const leaves = [-1, 1].map((k) => { const d = new THREE.Group(), f = crate(d); f.add(black, place(box(w + .24, .26, .22, .04), [0, h / 2 + .13, 0]), place(box(w + .24, .26, .22, .04), [0, -h / 2 - .13, 0]), place(box(.2, h, .22, .04), [-w / 2, 0, 0]), place(box(.2, h, .22, .04), [w / 2, 0, 0]), place(box(w, h, .08, .02), [0, 0, -.06])); f.add(gold(), place(new THREE.TorusGeometry(.26, .05, 10, 30), [-k * (w / 2 - .55), -.4, .1])); f.close(); d.position.set(k * W / 4, H / 2, 0); o.add(d);
      const mine = n === 1 ? [[r.src[0], w, h, 0, k]] : n === 2 ? [[r.src[k < 0 ? 0 : 1], w, h, 0, 0]] : [[r.src[k < 0 ? 0 : 1], w, h / 2, h / 4, 0], [r.src[k < 0 ? 2 : 3], w, h / 2, -h / 4, 0]];
      mine.forEach(([src, pw, ph, y, half]) => { const twin = half === 1 && clips.find((q) => q.src === src), p = twin ? { ...pane(src, pw, ph, half), v: twin.v, twin } : pane(src, pw, ph, half); p.m.position.set(0, y, .03); d.add(p.m); clips.push(p); }); return d; });
    return { o, leaves, clips, z: DOOR0 - i * GAP };
  });
  return { group: g, from: T.gates[1] - 1.7, to: T.doors[1] + .5, update({ v, now, doll }) {
    floor.tick(now); const dz = doll.p.z;
    pairs.forEach((q) => { const d = dz - q.z, open = smooth(d, 8.4, 2.6); q.leaves.forEach((l, i) => { l.position.x = (i ? 1 : -1) * (W / 4 + open * (W / 2 + .3)); }); const seen = d < 58 && d > -14; q.o.visible = seen; const play = d < 34 && d > 0;
      q.clips.forEach((p) => { if (p.twin) { if (p.twin.t && !p.t) { p.t = p.twin.t; } } else { if (play && !p.t) { p.v.src = p.src; p.t = new THREE.VideoTexture(p.v); p.t.colorSpace = THREE.SRGBColorSpace; } if (play && p.v.paused && !p.asked) { p.asked = true; p.v.play().catch(() => {}).finally(() => { p.asked = false; }); } if (!play && p.t && !p.v.paused) p.v.pause(); }
        if (p.v.readyState >= 2 && p.t && !p.m.material.map) { const tex = p.t; if (p.twin) { p.m.material.map = p.twin.m.material.map ? p.twin.t : null; if (!p.m.material.map) return; } else p.m.material.map = tex; const va = p.v.videoWidth / p.v.videoHeight, a = (p.half ? 2 : 1) * p.w / p.h, k = va > a ? [a / va, 1] : [1, va / a], uv = p.m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { let x = uv.getX(i), y = uv.getY(i); if (p.half) x = x / 2 + (p.half > 0 ? .5 : 0); uv.setXY(i, (x - .5) * k[0] + .5, (y - .5) * k[1] + .5); } uv.needsUpdate = true; p.m.material.needsUpdate = true; }
        if (p.m.material.map && p.on < 1) { p.on = Math.min(1, p.on + .05); p.m.material.color.setScalar(p.on * .96); } }); });
  }, dispose() { pairs.forEach((q) => q.clips.forEach((p) => { p.v.pause(); p.v.removeAttribute("src"); p.v.load(); })); } };
}
