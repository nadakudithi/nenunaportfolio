/*
  The director. Everything is worked out from one number, how far you've scrolled (v, in
  screens), so it plays the same in both directions. Only the living parts run on the clock:
  the way he swims, cloth, rain, cloud, and the ink you stir up.
*/
import * as THREE from "three";
import { air, createStage, loadParts } from "./stage";
import { createBeast } from "./beast";
import { createRider } from "./rider";
import { createWorld } from "./world";
import { AXIS, CLOUDS, SCROLLS, WALLS, WORD, clamp, createFlight, lerp, pace, ramp, rnd, track } from "./flight";
import { createFire } from "./fire";
import { createWave } from "./wave";
import { createDeadline } from "./deadline";
import { SPOTS, T, inDue, inWave, plan, real } from "./times";
const V = THREE.Vector3, PI = Math.PI, box = () => ({ p: new V(), t: new V(), up: new V(), side: new V() }), bump = (v, a, b, c, d) => ramp(v, a, b) * (1 - ramp(v, c, d));

export async function createFilm(root, { canvas, sound, onHere, onLeft, onTone, onDrawn, onEnd, onBurnt }) {
  const stage = createStage(canvas), { camera, scene } = stage, [parts, giant] = await Promise.all([loadParts("/media/sumi/dragon.bin"), loadParts("/media/sumi/demon.bin")]), flight = createFlight(), M = flight.mark, beast = createBeast(parts), rider = createRider(parts); scene.add(beast.group, rider.group, ...rider.scarf);
  stage.resize(); let { w, h: hh } = stage.size, tall = w / hh < 1; const PAGE = { fov: 36, d: tall ? 88 : 62 }, view = () => { const h = 2 * PAGE.d * Math.tan(PAGE.fov * PI / 360); return { w: h * w / hh, h }; };
  const world = await createWorld({ stage, flight, tall, page: view() }); scene.add(world.group); const fire = createFire(stage.small), wave = createWave(stage.small), due = createDeadline(giant, { tall }); scene.add(fire.mesh, wave.group, due.group);

  const L = T.walls, far = pace([...[[0, 0], [T.leave, 0], [.9, M.page * .46], [T.burst, M.page], [2.3, M.page + 62], [3.6, M.page + 165], [4.7, M.peaks + 30], [5.6, M.hold0 - 30],
    ...L.flatMap((v, i) => [[v, M["hold" + i] - 1], [v + 1, M["hold" + i] + 11], [v + 1.36, M["wall" + i]]]), [13.3, M.wall3 + 48], [14.2, M.sea - 30], [T.sea, M.sea], [T.coil, M.coil0], [T.out, M.coil1], [T.gush, M.gush], [27.7, M.stop0 - 42],
    ...T.stops.flatMap((v, i) => [[v, M["stop" + i] - 2], [v + T.hold, M["stop" + i] + 15]]), [39.68, M.past4 + 52], [T.climb, M.maw + 5], [T.above, M.above], [T.day, M.day], [T.bike[1], M.jump], [T.word, M.word - 8], [T.end, M.end], [T.total, M.end]].map(([a, b]) => [real(a), b]), [real(13.35) + 1.5, M.wall3 + 80], [41.25 + 5.4 * .72, M.maw - 78]].sort((a, b) => a[0] - b[0]));
  due.hang((w, out) => flight.at(far(41.2 + 5.4 * w) + 24, out));
  // The camera on its string: angle round him (180 is behind), how far, how high, what it looks at (ahead of his nose), lens.
  const string = track([[0, 180, 22, 3, 8, 50], [1.5, 180, 24, 5, 10, 50], [2.3, 180, 18, 5, 15, 56], [3.3, 180, 15, 4.4, 13, 58], [4.1, 112, 16, 3, -1, 45], [4.7, 48, 13.5, 1.6, -2.5, 42], [5.2, 100, 19, 4, -1, 46], [5.75, 158, 19, 6, 9, 50],
    ...L.flatMap((v) => [[v + .1, 176, 20, 5, 12, 50], [v + 1.2, 180, 21, 5.4, 12, 52], [v + 1.5, 180, 19, 5.4, 13, 56]]), [13.5, 120, 17, 4, 0, 46], [14.2, 150, 18, 5, 5, 52], [14.8, 180, 15, 2, 12, 60], [15.4, 180, 16, 2, 10, 60], [26, 180, 17, 2, 10, 58], [27, 180, 17, 1, 11, 60], [27.6, 128, 19, 0, 0, 50], [28.3, 160, 24, 5, 8, 48],
    ...T.stops.map((v) => [v + 1.8, 168, 24, 6, 9, 50]), [39.6, 170, 21, 7, 8, 52], [40.7, 180, 22, 10, 9, 58], [41.55, 306, 16, 2.6, -2, 45], [42.3, 275, 22, 4, -4, 48], [52, 270, 24, 5, 0, 48]]);
  // The weather. air rgb, sky rgb, night, fog from, fog to, cloud, rain, wind, bleed
  const day = [.871, .859, .831, .79, .78, .755], weather = track([[0, ...day, 0, 150, 520, .3, 0, 0, .9], [1.9, ...day, 0, 90, 380, .5, 0, .8, .8], [2.6, ...day, 0, 34, 230, .8, 0, 1, .6], [5.6, ...day, 0, 60, 260, .8, 0, .8, .6], [12.6, ...day, 0, 70, 280, .9, 0, .8, .6], [13.6, .66, .652, .635, .4, .395, .385, 0, 60, 260, 1.1, .5, 1, .6], [14.5, .3, .297, .29, .2, .2, .195, .3, 50, 220, 1.2, .9, 1, .4], [14.75, .045, .046, .05, .07, .07, .075, 1, 26, 150, .7, 0, .2, .45], [26.6, .045, .046, .05, .07, .07, .075, 1, 26, 150, .7, 0, .2, .45], [27.1, .17, .17, .175, .07, .07, .072, 1, 60, 230, 1.25, 1, .9, .22],
    [39.7, .2, .2, .205, .08, .08, .082, 1, 60, 230, 1.25, .9, 1, .22], [40.95, .42, .416, .405, .2, .2, .2, .6, 60, 260, 1, .3, 1, .4], [41.35, ...day, 0, 110, 560, .45, 0, 1, .6], [47.6, ...day, 0, 130, 620, .45, 0, .8, .5], [51.6, ...day, 0, 260, 1100, .4, 0, .12, .5]]);

  // ---- The line you draw. ----
  const line = { pts: [], far: [], long: 0, done: false, at: 0, auto: null }, E = new V(), Ed = new V(1, 0, 0);
  const lay = (pts, closed) => {   // even it out, round it off, and stretch it if it's too short to be a dragon
    let p = pts; for (let k = 0; k < (closed ? 3 : 1); k++) p = p.length < 3 ? p : p.flatMap((a, i) => i === 0 ? [a] : i === p.length - 1 ? [a] : [[a[0] * .5 + (p[i - 1][0] + p[i + 1][0]) * .25, a[1] * .5 + (p[i - 1][1] + p[i + 1][1]) * .25]]);
    const out = [p[0]]; let left = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let at = .4 - left; while (at <= d) { out.push([lerp(a[0], b[0], at / d), lerp(a[1], b[1], at / d)]); at += .4; } left = d - (at - .4); if (d === 0) left = 0; }
    line.pts = out; line.long = (out.length - 1) * .4;
  };
  const finish = () => { const need = tall ? 30 : 46, q = view(); let p = line.pts; if (p.length < 4) { line.pts = []; line.done = false; line.auto = 0; return; }
    if (line.long < need) { const k = need / line.long, cx = p.reduce((a, b) => a + b[0], 0) / p.length, cy = p.reduce((a, b) => a + b[1], 0) / p.length; p = p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); }
    // Keep the head on the sheet.
    const e = p[p.length - 1], dx = clamp(e[0], -q.w / 2 + 8, q.w / 2 - 7) - e[0], dy = clamp(e[1], -q.h / 2 + (tall ? 9 : 6), q.h / 2 - 6) - e[1]; lay(p.map(([x, y]) => [x + dx, y + dy]), true); if (line.long > 118) { line.pts = line.pts.slice(-295); line.long = 118; } line.done = true; line.at = clock; sound.play("splat"); onDrawn(true); };
  const trail = (d, out) => { const n = line.pts.length - 1, x = clamp(n - d / .4, 0, Math.max(0, n - .001)), i = Math.floor(x), a = line.pts[i], b = line.pts[Math.min(n, i + 1)] || a; return a ? out.set(lerp(a[0], b[0], x - i), lerp(a[1], b[1], x - i), .1) : out.set(0, -99, 0); };
  const own = (() => { const q = view(), out = []; for (let i = 0; i <= 200; i++) { const t = i / 200; if (tall) { out.push([(-.42 + .84 * t + .19 * Math.sin(t * 11)) * q.w, (-.2 + .13 * Math.sin(t * 8.4 + 1.2)) * q.h]); } else { const l = ramp(t, .3, .74) * 2 * PI; out.push([(-.45 + .8 * t + Math.sin(l) * .125) * q.w, (-.33 + .05 * Math.sin(t * 7 + .4) + (1 - Math.cos(l)) * .165) * q.h]); } } return out; })();
  const toSheet = (x, y) => { const q = view(); return [x * q.w / 2, y * q.h / 2]; };

  // ---- State ----
  let clock = 0, V0 = 0, v = 0, was = 0, speed = 0, h = 0, wake = 0, flash = 0, nextFlash = 3, roar = 0, slow = 0, frames = 0, warm = 0; const s = { v: 0, h: 0, stops: [], endFrom: T.word }, aim = new V(0, 0, -1), mouth = new V(), carry = new V(), steer = { x: 0, y: 0, was: 0, at: new Float32Array(4096) }, breath = { on: 0, hold: false, least: 0, burnt: 0, mark: -1 }, hand = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, on: 0, down: false }, tone = { v: "" };
  const F = box(), G = box(), a = new V(), b = new V(), c = new V(), pos = new V(), look = new V(), up = new V(), P = new V(), Lk = new V(), wind = new V(), seat = new V(), from = new V(), mid = new V(), q0 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), e0 = new THREE.Euler();
  const here = (v) => { let i = 0; ["hello", "intro", "reel", "work", "off-duty", "contact"].forEach((k, n) => { if (v >= SPOTS[k] - (k === "contact" ? 1.6 : 1.1)) i = n; }); return i; };
  let last = { here: -1, left: -1, end: null }; const beats = [...root.querySelectorAll("[data-a]")].map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b, on: null }));
  const CUES = [[M.page, "rip"], ...WALLS.map((_, i) => [M["wall" + i], "rip"]), [M.wall0 - 4, "button"], [M.wall2 + 4, "cranes"], [M.sea, "wave"], [M.gush, "gush"], [M.above, "whoosh"], [M.page + 48, "gate"], [M.page + 82, "gate"], [M.page + 116, "gate"]];

  const mix = (k, p, l, fov, u) => { if (k <= 0) return; pos.lerp(p, k); look.lerp(l, k); if (u) up.lerp(u, k).normalize(); lens = lerp(lens, fov, k); }; let lens = 40;
  const wideLens = (f) => tall ? Math.min(82, f * 1.42) : f;

  function frame(now, dt, to) {
    if (!clock) clock = now; dt = Math.min(dt, .1); clock += dt; const t = clock; V0 = clamp(to, 0, real(T.total)); v = plan(V0); const wW = clamp(inWave(V0)), wD = clamp(inDue(V0)), h0 = h; h = far(V0); s.v = v; s.h = h; T.stops.forEach((x, i) => { s.stops[i] = (v - x) / T.hold; });
    speed += ((h - h0) / dt - speed) * (1 - Math.exp(-dt * 7)); const fast = clamp(Math.abs(speed) / 190);

    // The line: yours, or his own if you'd rather watch.
    if (!line.done) { if (v > .02 && line.auto === null && !hand.down) line.auto = 0; if (line.auto !== null) { line.auto = Math.min(1, line.auto + dt / (v > .02 ? .5 : 1.7)); lay(own.slice(0, Math.max(4, Math.round(ramp(line.auto, 0, 1) * 200))), false); if (line.auto >= 1) finish(); } }
    const alive = line.done ? t - line.at : 0; wake = line.done ? clamp((alive - .35) / 1.1) : 0; if (v > .3) wake = Math.max(wake, clamp((v - .3) / .15)); if (line.done && warm < 1 && wake > .25) { warm = 1; roar = 1; sound.play("roar"); }
    const swell = wake <= 0 ? 0 : 1 + 2.2 * (wake - 1) ** 3 + 1.2 * (wake - 1) ** 2;

    // His length: as long as the line, then as long as he needs.
    const base = Math.max(12, line.long), long = lerp(lerp(lerp(lerp(base, 74, ramp(h, 40, M.page + 60)), 232, ramp(h, M.coil0 - 20, M.coil0 + 150)), 84, ramp(h, M.coil1 - 60, M.gush + 60)), 158, ramp(h, M.jump, M.word + 30));
    beast.U.uTail.value = Math.min(16, long * .3) * lerp(1, .45, ramp(h, M.word, M.end)); const fat = lerp(1, 1.75, ramp(h, M.jump + 20, M.word + 60)); beast.U.uFat.value = fat; beast.U.uFlatTo.value = h > long + 30 ? 2 : (h - 1.5) / long + lerp(-.13, 7 / long, wake); beast.group.visible = line.pts.length > 2;
    if (h < 60 && line.pts.length > 3) { trail(0, E); trail(2.4, a); Ed.subVectors(E, a).setZ(0).normalize(); }
    const f0 = flight.at(0, b).clone(), perp = c.set(-Ed.y, Ed.x, 0).multiplyScalar(Ed.x < -.15 ? -1 : 1).clone().add(a.set(0, 0, .55)).normalize().clone();
    // You can pull him about, where there's room. What his head does, the rest of him follows.
    { const room = 3 * bump(v, 2.2, 2.6, 3.3, 3.7) + 6.5 * bump(v, 3.5, 4, 5, 5.7) + (tall ? 5 : 9) * bump(wD, .02, .14, .74, .86) + 2.5 * bump(v, 28, 28.3, 38.6, 39.4); steer.x += (hand.sx * room - steer.x) * (1 - Math.exp(-dt * 3.2)); steer.y += (hand.sy * room * .6 - steer.y) * (1 - Math.exp(-dt * 3.2)); const a = Math.floor(Math.min(h, steer.was) / 4), b = Math.min(2047, Math.floor(h / 4) + 1); for (let i = Math.max(0, a); i <= b; i++) { steer.at[i * 2] = steer.x; steer.at[i * 2 + 1] = steer.y; } steer.was = h; }
    const where = (sN, out) => { const x = h - sN * 1; if (x < 0) return trail(-x, out); flight.at(x, out); { const i = Math.floor(x / 4), f = x / 4 - i, k = Math.exp(-(sN / 16) * (sN / 16)), A = steer.at; out.x += lerp(lerp(A[i * 2], A[i * 2 + 2], f), steer.x, k); out.y += lerp(lerp(A[i * 2 + 1], A[i * 2 + 3], f), steer.y, k); } const k = 1 - ramp(x, 0, 46); if (k > 0) { out.x += (E.x - f0.x) * k; out.y += (E.y - f0.y) * k; const g = Math.exp(-x / 5) * x * .8; out.x += Ed.x * g; out.y += Ed.y * g; } return out; };
    const tilt = (sN, out) => { const x = h - sN; if (x >= 0) { flight.up(x, out); if (x < 30) out.lerp(perp, 1 - x / 30); } else { out.set(0, 0, 1); if (sN < 9 && wake > 0) out.lerp(perp, (1 - ramp(sN, 3, 9)) * wake); } return out.normalize(); };
    const m = beast.mood, page = 1 - ramp(v, .2, .8); m.size = Math.max(0, swell); roar = Math.max(0, roar - dt * .75);
    const bite = Math.max(ramp(roar, 0, .35), breath.on * .85, bump(v, 1.1, 1.5, 1.7, 2), ...L.map((x) => bump(v, x + 1, x + 1.3, x + 1.42, x + 1.6)), bump(v, 26.6, 27, 27.5, 27.9), bump(v, 40.6, 41, 41.5, 41.8) * .8, bump(v, 50.2, 50.9, 60, 61) * .7); m.mouth += (bite + .06 - m.mouth) * (1 - Math.exp(-dt * 11));
    m.turn += ((-hand.sx * (.16 + .3 * breath.on) * (1 - page * .3)) - m.turn) * (1 - Math.exp(-dt * 4)); m.nod += ((-hand.sy * (.1 + .25 * breath.on)) - m.nod) * (1 - Math.exp(-dt * 4)); m.look.set(clamp(-hand.sx * .9, -1, 1) * .5, clamp(hand.sy, -1, 1) * .35, 1).normalize(); m.blink = Math.max(0, 1 - Math.abs(((t * .27) % 1) - .5) * 60) + (wake < .55 ? 1 - wake / .55 : 0);
    beast.pose(t, long, where, tilt, h < 1 ? wake * .22 : lerp(.5, 1, ramp(h, 0, 60)) * lerp(1, .28, ramp(h, M.word - 40, M.end)) * lerp(1, .5, bump(v, 42.1, 42.6, 47.4, 48)));

    // Him.
    const S = 1.55 * lerp(1, 1.5, ramp(v, 49.4, 50.6)), onBike = v > 42.1 && v < T.word + .1, sb = lerp(76, 2.6, clamp((v - T.bike[0]) / (T.bike[1] - T.bike[0]))), eyeAt = v < T.bike[0] ? lerp(5, 76, ramp(v, 41.6, T.bike[0])) : sb; beast.U.uRoad.value = onBike && v < T.bike[1] ? sb : -99;
    const seatAt = onBike ? sb : v >= T.word + .1 ? 3.1 * fat : 5; beast.at(seatAt, G); seat.copy(G.p).addScaledVector(G.up, (seatAt < 4 ? .72 * fat : beast.girth(seatAt)) + (onBike ? 1.16 * S : v >= T.word + .1 ? 1.0 * S + .5 : .02 * S)); m4.makeBasis(G.side, G.up, G.t); rider.group.quaternion.setFromRotationMatrix(m4);
    if (v > T.jump[0] && v < T.word + .1) { const k = clamp((v - T.jump[0]) / (T.word + .1 - T.jump[0])); from.copy(flight.at(M.jump - 2.6, a)); from.y += beast.girth(2.6) + 1.16 * S; beast.at(3.1 * fat, G); a.copy(G.p).addScaledVector(G.up, 3.2); seat.lerpVectors(from, a, k * k * (3 - 2 * k) * .7 + k * .3); seat.y += Math.sin(k * PI) * 17; q0.setFromEuler(e0.set(-.35 * Math.cos(k * PI) * ramp(k, 0, .12) - PI * 2 * ramp(k, .18, .82), PI, 0)); rider.group.quaternion.copy(q0); }
    rider.group.position.copy(seat); rider.group.scale.setScalar(S * clamp(wake * 2 - .8, .001, 1)); rider.group.visible = wake > .4 || v > .5; rider.scarf.forEach((o) => { o.visible = rider.group.visible; }); rider.bike.visible = onBike; rider.wheels.forEach((o) => { o.rotation.x = v * 60 + t * 6; });
    const throwing = s.stops.findIndex((x) => x > .02 && x < .3), left = 5 - s.stops.filter((x) => x > .17).length; rider.pose(v >= T.word + .1 ? "cheer" : onBike ? "bike" : throwing >= 0 ? s.stops[throwing] < .16 ? "throw" : "wave" : (h < 2 && alive > 1.6 && alive < 5) || bump(v, 4.1, 4.3, 5, 5.2) > .5 || bump(v, 41.2, 41.3, 41.6, 41.7) > .5 ? "wave" : "ride"); rider.parcels.forEach((p, i) => { p.visible = i < left; });
    rider.body.rotation.x = clamp(-speed * .0009, -.3, .2) + Math.sin(t * 1.7 - 1) * .05; rider.body.rotation.z = clamp(-m.turn, -.2, .2);
    world.flying.forEach((p, i) => { const x = (s.stops[i] - .16) / .17; p.visible = x > 0 && x < 1; if (!p.visible) return; const k = world.kakes[i].g.position; a.copy(seat).addScaledVector(G.up, 1.5); p.position.lerpVectors(a, b.set(k.x, k.y - 4, k.z + .6), x); p.position.y += Math.sin(x * PI) * 6; p.rotation.set(x * 9, x * 7, x * 4); });

    // The camera.
    const g = string(v, frame.g || (frame.g = [])), wideF = wideLens(g[4]); const calm = 14 * bump(v, 38.8, 39.4, 40.9, 41.5); flight.frame(h - 2, 7 + calm, F); if (h < 46) { where(4, a); F.p.copy(a); } const near = tall ? 1.22 : 1, an = g[0] * PI / 180; flight.frame(h + g[3], 9 + calm, G); P.copy(G.p); if (g[3] < 0) { beast.at(-g[3], G); P.lerp(G.p, ramp(-g[3], 0, 2)); } up.copy(F.up).lerp(a.set(0, 1, 0), v > 14.4 && v < 26.9 ? .2 : .55 * (1 - bump(v, 39.2, 39.7, 41.3, 41.6))).normalize();
    b.copy(F.t).multiplyScalar(Math.cos(an)).addScaledVector(F.side, Math.sin(an)).normalize(); pos.copy(F.p).lerp(P, ramp(-g[3], 2.6, 8)).addScaledVector(b, g[1] * near).addScaledVector(up, g[2]); look.copy(P).addScaledVector(up, 1); lens = wideF;
    // Standing back from the page.
    { const k = 1 - ramp(v, .95, 1.72); a.set(lerp(0, 7, ramp(v, .3, 1.2)), lerp(0, -4, ramp(v, .3, 1.2)), PAGE.d + 6 * bump(v, .3, .8, 1, 1.5)); beast.at(3, G); Lk.set(0, 0, 0).lerp(G.p, .34 * ramp(v, .35, 1)); mix(k, a, Lk, PAGE.fov, c.set(0, 1, 0)); }
    L.forEach((x, i) => { const k = bump(v, x - .5, x + .02, x + .95, x + 1.34), z = WALLS[i], sd = i % 2 ? 1 : -1; if (k > 0) mix(k, a.set(sd * 2.6, 2.2, z + (tall ? 86 : 61) - 5 * clamp(v - x)), Lk.set(0, tall ? 2.6 : -1.2, z), 42, c.set(0, 1, 0)); });
    { const k = bump(v, T.coil + .1, T.coil + .9, T.out - .5, T.out + .15); if (k > 0) { const q = clamp((h - M.coil0) / (M.coil1 - M.coil0)), z = lerp(AXIS.z0 + 46, AXIS.z1 + 15, q), y = lerp(AXIS.y0, AXIS.y1, clamp((AXIS.z0 - z) / (AXIS.z0 - AXIS.z1))); mix(k, a.set(Math.sin(v * 1.1) * (tall ? .3 : 1), y + Math.cos(v * .9) * .5, z), Lk.set(0, y - 1.2, z - 30), tall ? 62 : 52, c.set(Math.sin(v * .5) * .14, 1, 0)); } }
    T.stops.forEach((x, i) => { const k = bump(v, x - .62, x + .02, x + T.hold - .05, x + T.hold + .45), q = SCROLLS[i], sd = Math.sign(q.x), u = clamp((v - x) / T.hold); if (k > 0) mix(k, tall ? a.set(0, 39.6, q.z + 61 - u * 3) : a.set(-sd * (1.5 + u * 1.5), 39.4, q.z + 47 - u * 5), tall ? Lk.set(0, 40.4, q.z) : Lk.set(-sd * .8, 39.9, q.z), tall ? 50 : 41, c.set(0, 1, 0)); });
    { const k = bump(v, 41.5, 41.95, 47.6, 47.95); if (k > 0) { beast.at(eyeAt, G); if (v < T.bike[0]) mid.copy(G.p).addScaledVector(G.up, beast.girth(eyeAt) + 1.16 * S); else mid.copy(seat); mix(k, a.copy(mid).add(b.set(tall ? 17 : 11.5, 3.4, (tall ? 0 : -3.5) + Math.sin(v * 1.4) * (tall ? .8 : 2))), Lk.copy(mid).add(b.set(-6, tall ? 4 : 2.4, tall ? -1 : -4)), tall ? 60 : 50, c.set(0, 1, 0)); } }
    { const k = bump(v, 47.6, 48, 49.1, 49.6); if (k > 0) mix(k, a.copy(seat).add(b.set(18, -4, 12)), Lk.copy(seat), tall ? 60 : 46, c.set(0, 1, 0)); }
    { const k = ramp(v, 48.9, 49.9); if (k > 0) { const an = lerp(1.15, 0, ramp(v, 49.4, 51)), near = 1 - ramp(v, 49.3, 50.7), D = lerp(1, .36, near) * (tall ? 170 : Math.max(118, 118 * 1.6 / (w / hh))), ox = tall ? 0 : -D * .325 * (w / hh) * .46, oy = tall ? -D * .32 * .46 : 0; mix(k, a.set(WORD.x + ox * (1 - an) + Math.sin(an) * D, WORD.y + oy + 14 * an, WORD.z + Math.cos(an) * D).addScaledVector(b.subVectors(seat, WORD), near), Lk.set(WORD.x + ox, WORD.y + oy + 1, WORD.z).lerp(seat, near), 36, c.set(0, 1, 0)); } }
    // Under the wave: low behind him, then out to the side to see all of it.
    { const k = bump(wW, 0, .3, 9, 10) * (1 - ramp(v, 14.05, 14.5)); if (k > 0) { flight.at(h, a); const u = ramp(wW, .1, 1); mix(k, b.set(lerp(-5, tall ? 15 : 50, u), lerp(-9, -19, u), a.z + lerp(38, tall ? 46 : 34, u)), Lk.set(lerp(2, tall ? -7 : -4, u), lerp(8, 6, u), lerp(-690, -676, u)), tall ? 70 : lerp(52, 58, u), c.set(0, 1, 0)); } }
    // Facing it.
    { const k = bump(wD, .02, .2, .84, .97); if (k > 0) { flight.frame(h - 4, 22, F); a.copy(F.p).addScaledVector(F.t, tall ? -33 : -28); a.x = a.x * .5 + steer.x * .3; a.y += 8.5 + steer.y * .2; Lk.copy(due.maw).lerp(P, .3 * (1 - ramp(wD, .3, .8))); Lk.y += lerp(4, 13, ramp(wD, .12, .4)) * (1 - ramp(wD, .7, .95)); mix(k, a, Lk, tall ? 66 : 52, c.set(Math.sin(t * .3) * .03, 1, 0)); } }
    // Your hand leans it, and hard flying shakes it.
    const lean = v < .3 ? .9 : 1.5 * (1 - ramp(v, 50, 51) * .3) * (pos.distanceTo(look) / 30); a.subVectors(look, pos).normalize(); b.crossVectors(a, up).normalize(); c.crossVectors(b, a); pos.addScaledVector(b, hand.sx * lean).addScaledVector(c, hand.sy * lean * .6); const sh = fast * fast * .16 + roar * .1 + breath.on * .06 + ramp(wD, .72, .9) * (1 - ramp(v, 40.2, 40.8)) * .22 + bump(wW, .1, .6, .9, 1) * .08; pos.addScaledVector(b, Math.sin(t * 41) * sh).addScaledVector(c, Math.sin(t * 53 + 1) * sh);
    camera.position.copy(pos); camera.up.copy(up); camera.fov = lens; camera.updateProjectionMatrix(); camera.lookAt(look); camera.updateMatrixWorld();

    // Air.
    const W = weather(v, frame.w || (frame.w = [])); air.uTime.value = t; air.uAir.value.setRGB(W[0], W[1], W[2]); world.sky.uTop.value.setRGB(W[3], W[4], W[5]); air.uNight.value = W[6]; air.uFog.value.set(W[7], W[8]); world.sky.uCloud.value = W[9]; world.rain.uShow.value = W[10]; world.wind.uShow.value = W[11] * (.25 + .75 * fast); stage.last.uBleed.value = W[12]; air.uFloor.value.set(v < 13.3 ? -46 : -400, v < 13.3 ? 34 : 10);
    // Down its throat there's nothing at all.
    { const k = bump(h, M.maw - 2, M.maw + 20, M.above - 6, M.above + 14); if (k > 0) { air.uAir.value.multiplyScalar(1 - k * .97); world.sky.uTop.value.multiplyScalar(1 - k * .97); world.rain.uShow.value *= 1 - k; world.sky.uCloud.value *= 1 - k; if (k > .5) air.uNight.value = 1; } }
    a.copy(F.t).multiplyScalar(-1); world.wind.uDir.value.copy(a); world.wind.uGo.value += dt * (46 + Math.abs(speed) * .7); world.rain.uDir.value.set(.16 - F.t.x * .1, -1, .12).normalize(); stage.last.uUnder.value = bump(v, T.sea, T.sea + .15, T.gush - .15, T.gush);
    const storm = v > T.gush && v < 40.1; if (storm && t > nextFlash) { nextFlash = t + (wD > .16 && wD < 1 ? 1.7 : 3.4) + rnd(Math.floor(t * 9)) * (wD > .16 && wD < 1 ? 2.4 : 4.5); strike(.62); } flash = Math.max(0, flash - dt * 5.2); air.uFlash.value = flash > .3 ? flash : flash * .4; stage.last.uSpeed.value = fast * .85; stage.last.uCut.value = 0;
    wind.copy(F.t).multiplyScalar(-1).lerp(a.set(-.8, .25, .3), h < 2 ? 1 : 0).normalize(); if (v > T.word) wind.set(1, .2, .1).normalize(); rider.flutter(t, dt, wind, camera.position, S);
    world.update(s, t); wave.group.visible = h > M.wall1 && h < M.coil0 + 30; if (wave.group.visible) wave.rise(.1 * ramp(h, M.wall3 - 40, M.wall3 + 40) + .9 * wW);
    due.update(wD, h, M, t, dt, clamp(steer.x / 9 + hand.sx * .4, -1, 1)); camera.updateMatrixWorld();

    // Fire. Yours while you hold; his own when there's a wall to burn or a throat to fly down.
    { const own = Math.max(bump(v, L[3] + .62, L[3] + .72, L[3] + 1.28, L[3] + 1.34), bump(wD, .755, .79, .9, .92)) > .5, dry = v < 2 || (v > 14.3 && v < 27.2) || (v > 41.6), prey = api.auto && !breath.hold && wD > .36 && wD < .74 ? due.next(camera) : null, want = !dry && wake >= 1 && (own || breath.hold || t < breath.least || !!prey); breath.on += ((want ? 1 : 0) - breath.on) * (1 - Math.exp(-dt * (want ? 16 : 7)));
      if (want) { beast.at(1.5, G); mouth.copy(beast.head.position).addScaledVector(G.t, 2.3 * fat).addScaledVector(G.up, -.35); let x = hand.x, y = hand.y; if (own) { if (v < 14) a.set(0, 0, WALLS[3]); else a.copy(due.maw); a.sub(mouth).normalize(); } else if (prey) { a.copy(prey).project(camera); x = a.x; y = a.y; a.copy(prey).sub(mouth).normalize(); } else { a.set(x, y, .5).unproject(camera).sub(camera.position).normalize().multiplyScalar(camera.position.distanceTo(mouth) + 44).add(camera.position).sub(mouth).normalize(); const d = a.dot(G.t); if (d < .25) a.addScaledVector(G.t, .25 - d).normalize(); }
        aim.lerp(a, 1 - Math.exp(-dt * 22)).normalize(); if (breath.on > .3) { fire.blow(t, dt, mouth, aim, carry.copy(G.t).multiplyScalar(clamp(speed, -60, 160))); if (!own && wD > .3) due.scorch(x, y, camera, dt, prey ? .14 : tall ? .34 : .24); } }
      fire.update(t); if (due.burnt !== breath.burnt) { if (due.burnt > breath.burnt) sound.play("burnt"); onBurnt(breath.burnt = due.burnt); }
      const q = Math.floor(clamp((h - M.wall1 + 41) / 20) * 9); if (q !== breath.mark) { if (q > breath.mark && breath.mark >= 0 && q > 0) sound.play("pencil"); breath.mark = q; } }

    // Your hand in the ink.
    hand.sx += (hand.x - hand.sx) * (1 - Math.exp(-dt * 5)); hand.sy += (hand.y - hand.sy) * (1 - Math.exp(-dt * 5)); const K = stage.soak; K.uHand.value.set(hand.x * .5 + .5, hand.y * .5 + .5, clamp(hand.vx * 2.2, -.5, .5), clamp(hand.vy * 2.2, -.5, .5)); const go = Math.hypot(hand.vx, hand.vy); K.uPen.value = (v < .3 && !line.done ? 0 : clamp(go * 16, 0, .85)) + hand.on; hand.on *= Math.exp(-dt * 9); hand.vx *= .6; hand.vy *= .6; K.uKeep.value = lerp(.955, .9, fast);
    stage.render();

    // Words and buttons.
    for (const q of beats) { const on = V0 >= q.a && V0 < q.b; if (on !== q.on) { q.on = on; q.el.dataset.on = on; q.el.querySelectorAll("[data-words]").forEach((x) => { x.dataset.on = on; }); } }
    const now2 = here(V0), end = v > 50.3; if (now2 !== last.here) onHere(last.here = now2); if (left !== last.left) { if (last.left > left && last.left >= 0) sound.play("throw"); onLeft(last.left = left); } if (end !== last.end) onEnd(last.end = end); const tn = W[6] > .5 ? "1" : "0"; if (tn !== tone.v) onTone(tone.v = tn);
    if (Math.abs(h - h0) < 200) for (const [at, name] of CUES) if ((h0 < at) !== (h < at)) sound.play(name); { const g0 = frame.wd ?? wD; if (g0 < .1 && wD >= .1) sound.play("growl", { v: .6 }); if (g0 < .33 && wD >= .33) sound.play("growl"); if (g0 < .75 && wD >= .75) sound.play("growl", { v: 1.2 }); frame.wd = wD; } s.stops.forEach((x, i) => { const y = frame.st?.[i]; if (y !== undefined && y < .57 && x >= .57) { sound.play("seal"); } }); frame.st = [...s.stops];
    sound.set({ music: v < .02 && !line.done ? null : v < 40.9 ? "long-rain" : "after-rain", rain: W[10], under: stage.last.uUnder.value, sea: bump(v, 13.6, 14.4, 14.6, 14.8), fire: breath.on > .05 ? breath.on : 0, wave: bump(wW, 0, .7, 2, 3) * (1 - ramp(v, 14.4, 14.7)), wind: line.done ? .16 + fast * .8 : 0, bike: v > 42.2 && v < 49.2 ? 1 : 0, load: v > 47.6 ? .5 : .35 + fast });

    // Too much for this machine? Draw a little less finely.
    frames++; if (frames > 40 && !document.hidden) { slow = dt > .026 ? slow + dt : Math.max(0, slow - dt * .6); if (slow > 1.6) { slow = 0; frames = 0; if (stage.cost() > 13) stage.lighter(); } }
  }
  function strike(power) { if (flash > .05 || clock - (strike.at || -9) < 1.1) return; strike.at = clock; flash = power; sound.play("thunder"); }

  const api = {
    auto: false, frame, stage, due, fire, wave, breath, steer, state: s, line, flight, beast, rider, world, far, air, get v() { return V0; }, get tall() { return tall; }, spot: (id) => SPOTS[id] ?? 0,
    // Returns whether the shape of the window has changed enough to need building again.
    resize() { const was = tall; stage.resize(); ({ w, h: hh } = stage.size); return (w / hh < 1) !== was; },
    point(x, y, dx, dy) { hand.x = x; hand.y = y; hand.vx = clamp(hand.vx + dx, -.4, .4); hand.vy = clamp(hand.vy + dy, -.4, .4); if (hand.down && !line.done) { const p = toSheet(x, y), l = hand.raw[hand.raw.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .35) { hand.raw.push(p); lay(hand.raw, false); sound.play("brush", { v: .5 }, 140); } } },
    press(x, y) { hand.x = x; hand.y = y; if (v < .06) { if (line.done && clock - line.at < 1.2) return false; hand.down = true; hand.raw = [toSheet(x, y)]; line.done = false; line.auto = null; line.pts = []; line.long = 0; warm = 0; onDrawn(false); return true; } hand.on = 1.5; breath.hold = true; breath.least = clock + .55; if (v > T.gush && v < 39.6) strike(.85); else if (roar < .1 && clock - (breath.said || -9) > 2.5) { breath.said = clock; roar = 1; sound.play("roar"); } return false; },
    lift() { breath.hold = false; if (!hand.down) return; hand.down = false; finish(); },
    own() { if (!line.done && line.auto === null && !hand.down) line.auto = 0; },
    skip() { if (!line.done) { lay(own, false); finish(); line.at -= 9; warm = 1; } }, dispose() { world.dispose(); stage.dispose(); }
  };
  return api;
}
