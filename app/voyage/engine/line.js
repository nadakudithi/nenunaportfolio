import * as THREE from "three";
import { NOISE, T, clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { HOME, along, key } from "./flight";
import { mentorWorld } from "./planets";
import { block, canvasSign, gloss, landingPad, metal, robotArm, sparks } from "./props";
import { BOX, decal, hazard, shaft, stencil, throws } from "./surface";
import { galaxy } from "./sky";

/*
  The shipyard as a production line. The ship sets down on a sled at one end of
  the dock and never stops: money gets sorted out as it goes by, then it's through
  the mentor's scanners (which take it to bits), under the welders (who put it
  back together, better), and off the far end. ?intro=bay has the older telling,
  where it all happens on one pad (shipyard, in stories.js).
*/
const START = -54, END = -314, A = .135, B = .865, FLOOR = -1.2, Y = -.6, W = 13, H = 9, MID = 2.6;
const zAt = (t) => START + (END - START) * (t - A) / (B - A);     // where the sled is
const bump = (a, b, c, d, x) => smooth(a, b, x) * smooth(d, c, x);

// A screen of figures nobody could read, coming clear: uK 0…1.
export const ledgerScreen = (w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: T, uK: { value: 0 }, uA: { value: 0 } },
  vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: NOISE + `varying vec2 v; uniform float uT, uK, uA; float box(vec2 p, vec2 c, vec2 s, float b) { vec2 q = abs(p - c) - s; return smoothstep(b, -b, max(q.x, q.y)); }
    void main() { float bl = mix(.09, .003, uK); vec2 p = v * vec2(1.7, 1.); p += (vec2(noise(vec3(v * 7., uT * .6)), noise(vec3(v * 7. + 9., uT * .6))) - .5) * (1. - uK) * .5;
      float edge = max(box(p, vec2(.85, .5), vec2(.84, .49), .004) - box(p, vec2(.85, .5), vec2(.832, .482), .004), 0.); vec3 c = vec3(1., .72, .32) * .05; float s = 0., t = 0.;
      for (int i = 0; i < 6; i++) { float k = float(i), y = .78 - k * .125; s += box(p, vec2(.36, y), vec2(.15 + .08 * h31(vec3(k, 1., 2.)), .014), bl) * .7; t += box(p, vec2(.72, y), vec2(.045, .014), bl); }
      for (int i = 0; i < 7; i++) { float k = float(i), h = .08 + .3 * h31(vec3(k, 4., 2.)) * (.4 + .6 * uK) + k * .025 * uK; s += box(p, vec2(.96 + k * .1, .14 + h * .5), vec2(.032, h * .5), bl); }
      t += box(p, vec2(.36, .9), vec2(.2, .024), bl) * 1.6; float tick = smoothstep(.02, .012, abs(length(p - vec2(1.5, .84)) - .06)) * uK; c += vec3(1., .74, .36) * s + vec3(.45, .85, 1.) * t + vec3(.5, 1., .6) * tick * 1.6 + vec3(1., .75, .4) * edge * 1.4; c *= .9 + .1 * sin(v.y * 340. - uT * 6.); gl_FragColor = vec4(c * uA, uA * .82); }`
}));

export function line(lights, exit) {
  const g = new THREE.Group(), sun = [-.7, .55, .5], MIDZ = (START + END) / 2, LONG = START - END;
  const steel = metal("#3a425c", .8, .42), dark = metal("#1d2230", .7, .5), rust = metal("#b8602e", .4, .6);
  // Lots of boxes at once: [x, y, z, w, h, d, turn].
  const many = (mat, list, cast = true) => { const m = throws(swarm(BOX, mat, list.length, (i, o) => { const [x, y, z, w, h, d, r = 0] = list[i]; o.position.set(x, y, z); o.scale.set(w, h, d); o.rotation.z = r; }), cast); g.add(m); return m; };

  // ---- The dock: frames all the way, and a track down the middle ----
  const N = 26, at = (i) => -30 - i * 11.6, bars = [], braces = [], tubes = [];
  for (let i = 0; i < N; i++) { const z = at(i); bars.push([0, MID + H, z, W * 2, .5, .7], [0, MID - H, z, W * 2, .5, .7], [-W, MID, z, .5, H * 2, .7], [W, MID, z, .5, H * 2, .7]); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, y]) => braces.push([x * (W - 1.6), MID + y * (H - 1.6), z, 4.6, .3, .4, x * y * -.785])); [-1, 1].forEach((k) => tubes.push([k * (W - .32), MID, z + .38, .1, H * 1.7, .05], [0, MID + k * (H - .32), z + .38, W * 1.6, .1, .05])); }
  [[-W, H], [W, H], [-W, -H], [W, -H]].forEach(([x, y]) => bars.push([x, MID + y, -175, .8, .8, 292]));
  [-1, 1].forEach((k) => bars.push([k * 3.1, 5.6, MIDZ, .5, .42, LONG + 14], [k * 8.4, FLOOR - .3, MIDZ, .3, .5, LONG + 14])); for (let i = 0; i < 24; i++) bars.push([0, FLOOR - 1.2, START - i * 11, W * 2, .6, 1.2], [0, FLOOR - 4, START - i * 11, 1.6, 5, 1.6]);
  many(steel, bars); many(rust, braces); const lit = many(new THREE.MeshBasicMaterial({ color: "#fff" }), tubes, false), tint = new THREE.Color(), warm = col("#ffb26b"), go = col("#7fffc0");
  many(dark, Array.from({ length: 300 }, (_, i) => { const s = i % 2 ? 1 : -1, bay = Math.floor(rand(i + 9) * (N - 1)); return [s * (W + .1), MID + (Math.floor(rand(i + 5) * 9) - 4) * 1.9, at(bay) - 5.8, .25 + rand(i + 1) * .3, 1.2 + rand(i + 2) * .5, 10.8]; }));
  g.add(throws(swarm(new THREE.SphereGeometry(.09, 10, 8), glow("#ffd9a0", 3), 260, (i, o) => { const u = (i % 130) / 130, s = i < 130 ? 1 : -1; o.position.set(s * (W - 2), MID + H - 1.2 - Math.sin((u * 25 % 1) * Math.PI) * 1.4, -30 - u * 286); }), false));
  // The track, its rails, walkways either side, and what's written on them.
  g.add(block(metal("#2b3247", .6, .5, {}, { grime: .5, scale: .16, mirror: 1 }), [0, FLOOR - .15, MIDZ], [7.2, .3, LONG + 16])); [-1, 1].forEach((k) => { g.add(block(steel, [k * 7.6, FLOOR - .2, MIDZ], [3.2, .16, LONG + 16]), throws(block(glow("#ffb26b", 1.8), [k * 1.5, FLOOR + .012, MIDZ], [.07, .02, LONG + 12]), false)); const m = decal(LONG + 12, .42, hazard(), { px: 4096, worn: 2 }); m.position.set(k * 3.3, FLOOR + .014, MIDZ); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); g.add(m); });
  [["1", "THE JOB"], ["2", "THE MENTOR"], ["3", "THE SHIFT"], ["4", "NOW"]].forEach(([n, s], i) => { const z = zAt([.15, .345, .54, .725][i]) - 9; [-1, 1].forEach((k) => { const m = decal(9, 1.5, stencil("BAY " + n + "  " + s, "#ffcf9a"), { px: 1024, power: 1.7 }); m.position.set(k * (W - .3), MID + 5.1, z); m.rotation.y = -k * Math.PI / 2; g.add(m); }); const f = decal(2.6, 2.6, stencil(n, "#e9edf7"), { px: 256, worn: 1 }); f.position.set(0, FLOOR + .016, z + 6); f.rotation.x = -Math.PI / 2; g.add(f); });
  // The night shift, watching it all go by.
  const CREW = 42, spot = (i) => [(i % 2 ? 1 : -1) * (7 + rand(i) * 1.3), FLOOR - .12, START - 8 - (i + rand(i + 3) * .7) / CREW * (LONG - 14)], suit = metal("#3f5f8a", .1, .8), hat = gloss("#ffb02e", { roughness: .4 });
  const crew = [[new THREE.CapsuleGeometry(.13, .42, 6, 12), suit, .36], [new THREE.SphereGeometry(.115, 16, 12), metal("#c98f68", 0, .7), .78], [new THREE.SphereGeometry(.14, 18, 10, 0, 6.2832, 0, 1.6), hat, .81]].map(([geo, mat, y]) => { const m = swarm(geo, mat, CREW); m.up = y; g.add(m); return m; });
  many(rust, Array.from({ length: 64 }, (_, i) => { const s = i % 2 ? 1 : -1, w = .7 + rand(i) * .7; return [s * (8 + rand(i + 5) * .9), FLOOR + .3, START - 4 - rand(i + 7) * LONG, w, .7 + rand(i + 2) * .6, w]; }));
  // Floodlights with their beams in the haze, all the way along.
  for (let i = 0; i < 16; i++) { const k = i % 2 ? 1 : -1, h = i % 4 < 2 ? "#ffcf9a" : "#8fc8ff", o = new THREE.Group(), z = START - 3 - i * 16.6; o.position.set(k * 7, 8.2, z); o.lookAt(k * .8, FLOOR, z - 3); o.rotateX(-Math.PI / 2); o.add(block(dark, [0, .12, 0], [.8, .3, .6]), block(glow(h, 5), [0, -.05, 0], [.62, .05, .42]), shaft(h, .3, 2.5, 9.6, .2)); g.add(o); }

  // ---- The sled ----
  const sled = new THREE.Group(), pad = landingPad(2.75, "#ffb26b", [0, -9, 0]); pad.scale.y = .5; pad.position.y = 0; sled.add(pad); [-1, 1].forEach((k) => [-1, 1].forEach((j) => sled.add(block(rust, [k * 1.5, -.44, j * 1.7], [.26, .4, .9])))); g.add(sled); const RIDE = FLOOR + .6;   // (its top)

  // ---- 1 · Money, all over the place until someone sorts it ----
  const TALL = 10, STACKS = 108, COINS = TALL * STACKS, coins = swarm(new THREE.CylinderGeometry(.15, .15, .045, 20), new THREE.MeshStandardMaterial({ color: "#ffcf62", metalness: 1, roughness: .22, emissive: "#8a4b00", emissiveIntensity: .45, envMapIntensity: 1.4 }), COINS); g.add(coins);
  const FROM = zAt(.15) - 4, TO = zAt(.325); many(dark, [-1, 1].map((k) => [k * 4.75, FLOOR + .22, (FROM + TO) / 2, 1.8, .44, FROM - TO + 3])); const stackAt = (s) => { const k = s % 2 ? 1 : -1, n = s >> 1; return [k * (4.25 + (n % 3) * .5), lerp(FROM, TO, Math.floor(n / 3) / 17)]; };
  const ledgers = [-1, 1].flatMap((k) => [0, 1, 2, 3].map((i) => { const m = ledgerScreen(9.2, 5.4), z = lerp(FROM, TO, (i + .5) / 4); m.position.set(k * 9.6, 3.3, z); m.rotation.y = -k * Math.PI / 2; g.add(m); return m; }));

  // ---- 2 · The mentor: scanners, and a lot of questions ----
  const mentor = mentorWorld(1.15); g.add(mentor); const eye = new THREE.PointLight("#7ffff0", 0, 18, 1.7); g.add(eye);
  const SCAN = [.362, .392, .422, .5].map((t) => zAt(t)), teal = glow("#6ffff0", 3), gates = SCAN.map((z) => { const o = new THREE.Group(); o.position.set(0, 1.5, z); [[0, 3, 11, .1], [0, -2.6, 11, .1], [-5.5, .2, .1, 5.7], [5.5, .2, .1, 5.7]].forEach(([x, y, w, h]) => o.add(throws(block(teal, [x, y, 0], [w, h, .1]), false), block(dark, [x * 1.03, y * 1.05, .02], [w + .3, h + .3, .3]))); const film = mesh(new THREE.PlaneGeometry(11, 5.6), new THREE.MeshBasicMaterial({ color: "#35d8c8", transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), [0, .2, 0]); o.add(film); g.add(o); return { z, film: film.material }; }), sea = col("#35d8c8");
  const ask = canvasSign("?", "#8ffff0"), yes = canvasSign("!", "#ffd27a"), signs = Array.from({ length: 11 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ask, transparent: true, depthWrite: false })); g.add(m); return { m, i }; });

  // ---- 3 · The shift: welders, hanging from the gantry ----
  const arms = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = robotArm(i % 2 ? "#ffb26b" : "#7fd4ff"), k = i % 2 ? 1 : -1; a.position.set(k * 3.1, 5.4, zAt(.575 + (i >> 1) * .035)); a.rotation.x = Math.PI; g.add(a); return a; });
  const weld = sparks(90, "#bfe4ff"), torch = flare("#cfe9ff", 1.7, 0, 1); g.add(weld, torch);

  // ---- 4 · Now: a few small things, already on their way ----
  const HUES = ["#c6ff3d", "#ff6fb0", "#7fd4ff"], boats = Array.from({ length: 6 }, (_, i) => { const o = new THREE.Group(), h = HUES[i % 3]; o.add(mesh(new THREE.OctahedronGeometry(.36, 0), gloss(h, { emissive: h, emissiveIntensity: .5 }), [0, 0, 0], [0, 0, 0], [1, .7, 2]), (() => { const f = flare("#ffd9a0", 2, 1.2); f.position.z = .8; return f; })()); const k = i % 2 ? 1 : -1; o.home = [k * 6.6, FLOOR + .75, zAt(.745) - (i >> 1) * 9]; g.add(o, block(steel, [k * 6.6, FLOOR + .15, o.home[2]], [1.3, .3, 3])); return o; });
  const spiral = galaxy({ radius: 190, count: 46000 }); spiral.position.set(60, -50, -518); spiral.rotation.set(.62, 0, -.34); g.add(spiral);
  const lampA = new THREE.PointLight("#ffcf9a", 120, 26, 1.7), lampB = new THREE.PointLight("#8fc8ff", 90, 26, 1.7); g.add(lampA, lampB);
  const door = exit(-386, "#ff6fb0"); g.add(door); lights(g, sun, "#ffe9cf", 2.2, "#7f98ff", "#4a2a2c", .8);

  // ---- The camera, by where the ship is: it goes right round while we ride ----
  const EYES = [[.09, 0, 1.8, 9, 0, .7, -8], [.15, -3.8, 2.3, 7.4, -1.4, .9, -3], [.22, -5.7, 1.9, 2.2, -.5, 1.1, -2.4], [.3, -5, 2.4, -4.4, .5, .9, -1.2], [.36, -3.9, 2.1, -7.4, 1.5, .9, -.4], [.44, -4.5, 3.1, -5.6, 1.5, .8, -1.2], [.51, -4.7, 2.3, .2, -.2, .6, -1.9], [.57, -5.2, 1.1, 4, -1.6, .6, -.6], [.64, -3.6, .8, 6.2, -1.7, .6, -1], [.71, -2.8, 1.4, 7.4, -1.8, .9, -3], [.79, -2.2, 1.7, 7.8, -1.7, 1.1, -7], [.9, -.6, 1.9, 9, -.5, 1.2, -14]];
  const path = [key(0, HOME), key(.045, [0, -.3, -20]), key(.095, [0, 1.3, -41], 0, .35), key(A, [0, RIDE + .6, START], 0, 1), key((A + B) / 2, [0, RIDE + .6, MIDZ], 0, 1), key(B, [0, RIDE + .6, END], 0, 1), key(.9, [0, 1, END - 15], 0, .1), key(.95, [0, .3, END - 38], 0, 0), key(1, [HOME[0], HOME[1], -386 + 9.54 + HOME[2]])];
  const spotted = new Float32Array(6), here = new Float32Array(5), shots = []; for (let i = 0; i <= 120; i++) { const t = lerp(.09, .9, i / 120), [x, y, z, a, b, c] = along(EYES, t, spotted), [, sy, sz] = along(path, t, here); shots.push([t, x, sy + y, sz + z, a, sy + b, sz + c]); }

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), Q = new THREE.Vector3(), focus = new THREE.Vector3();
  const buildAt = (t) => (t < .5 ? 1 : t < .545 ? 1 - smooth(.505, .54, t) : smooth(.56, .7, t));
  return {
    group: g, door, life: "line", nebula: { a: "#123a7a", b: "#1fa39a", c: "#ffb36b", seed: 8.3, density: .42, lane: .5 }, env: 1.1, catch: .945, parks: [[A, B]],
    room: { at: [0, .6, zAt(.3)], t: .3, env: 1.2, dark: 0, inside: (t) => (t > .06 && t < .9 ? 1 : 0) }, mirror: (t) => (t > .07 && t < .9 ? FLOOR + .004 : undefined), span: () => 9, radius: () => .9, brisk: () => 24, rush: () => 1.35,
    grade: { lift: [.02, .008, .012], gain: [1.05, 1, .94], sat: 1.05, con: .18 },
    path, shots, hold: [[.075, .14, .885, .93]], focus: (t) => { along(path, t, here); return focus.set(here[0], here[1] - .5, here[2]); },
    cues: [[.02, "yard"], [.085, "retro"], [A, "touchdown"], [.142, "servo", { sec: 5, k: .7 }], [.15, "hatch", .17], [.165, "coins"], [.2, "ledger"], [.27, "ledger"], [.335, "servo", { sec: 4, k: .5, n: 1 }], [.355, "scan"], [.372, "apart"], [.395, "ask"], [.42, "ask"], [.445, "ask"], [.485, "answer"], [.497, "scan"], [.525, "drawing"], [.56, "weld"], [.6, "weld"], [.645, "weld"], [.7, "power"], [.72, "hatchShut", .75], [.765, "launch"], [.785, "launch"], [.79, "ignite"], [.805, "launch"], [B, "launchOut"]].map(([t, name, more]) => ({ at: t, name, ...(typeof more === "object" ? { n: more } : { back: more }) })),
    update(t, time) {
      const zs = clamp(zAt(t), END, START); spiral.rotation.y = time * .008; pad.update(time, 1, 0); sled.position.set(0, RIDE, zs);
      const near = clamp(zAt(t), END - 20, START + 20); lampA.position.set(-4, 5.4, near + 4); lampB.position.set(5, 4.4, near + 5);
      const off = smooth(.72, .8, t); for (let i = 0; i < N * 4; i++) { const f = i >> 2, chase = Math.max(0, Math.sin(time * (3 + off * 5) - f * .7)) ** 6; lit.setColorAt(i, tint.copy(warm).lerp(go, off * smooth(END + 90, END + 40, at(f))).multiplyScalar(.5 + chase * (1.4 + off * 2.4))); } lit.instanceColor.needsUpdate = true;
      // They turn to watch, and the ones it's just gone past put their arms up (or would).
      crew.forEach((m) => m.arrange((i, o) => { const [x, y, z] = spot(i), by = bump(-9, -2, 5, 16, z - zs); o.position.set(x, y + m.up + Math.abs(Math.sin(time * 5 + i * 2)) * .14 * by, z); o.rotation.y = Math.atan2(-x, zs - z); }));
      // It sorts itself out just ahead of us.
      coins.visible = t > .06 && t < .5; if (coins.visible) { const show = smooth(.06, .1, t); coins.arrange((i, o) => { const s = Math.floor(i / TALL), lvl = i % TALL, [x, z] = stackAt(s), k = smooth(0, 1, (z - zs + 12.5 + rand(i) * 2) / 9), r = 2.2 + rand(i + 3) * 4.4, a = rand(i + 1) * 6.28 + time * (.35 + rand(i + 2) * .4), full = 4 + Math.floor(rand(s + 50) * 7);
        tmp.set(Math.cos(a) * r, 1.6 + Math.sin(a) * r * .62 + Math.sin(time + i) * .2, z + (rand(i + 6) - .5) * 9 + 1.5); tmp2.set(x, FLOOR + .465 + Math.min(lvl, full) * .047, z + (lvl > full ? .34 : 0)); if (lvl > full) tmp2.y = FLOOR + .465 + (lvl - full - 1) * .047;
        o.position.lerpVectors(tmp, tmp2, k); o.position.y += Math.sin(k * Math.PI) * .8; o.rotation.set((1 - k) * (time * 3 + i), 0, (1 - k) * (time * 2 + i * 2)); o.scale.setScalar(show); }); }
      ledgers.forEach((m) => { const d = m.position.z - zs; m.visible = t > .07 && t < .45; m.material.uniforms.uA.value = smooth(.07, .12, t) * .9; m.material.uniforms.uK.value = smooth(-9, 1, d); });
      // The mentor drifts in alongside, looks, asks, and leaves.
      const by = smooth(.325, .365, t) * (1 - smooth(.51, .55, t)); mentor.visible = by > 0; mentor.position.set(3.7 + (1 - by) * 7, 2.7 + (1 - by) * 3 + Math.sin(time * .8) * .12, zs - 1.6); mentor.scale.setScalar(.2 + by * .8); mentor.update(time * 1.6); eye.position.copy(mentor.position); eye.intensity = by * 60;
      gates.forEach(({ z, film }) => { const hot = Math.exp(-(((zs - z) / 4) ** 2)); film.color.copy(sea).multiplyScalar(.025 + hot * .24); });
      boats.forEach((b, i) => { const k = clamp((t - .765 - (i >> 1) * .02) / .1); b.visible = k < 1; b.position.set(b.home[0] * (1 + k * k * 1.6), b.home[1] + Math.sin(time * 2 + i) * .05 + k * 1.2 + k * k * 9, b.home[2] - k * k * 120); b.rotation.z = k * 5 * (i % 2 ? 1 : -1); });
    },
    act(t, time, { ship }) {
      const apart = smooth(.365, .435, t) * (1 - smooth(.6, .695, t)), build = buildAt(t), zs = clamp(zAt(t), END, START);
      ship.explode(apart); ship.build(build); ship.hatch(smooth(.15, .175, t) * (1 - smooth(.72, .755, t)), time); ship.group.updateMatrixWorld();
      // Questions hang off the pieces, and turn into answers.
      signs.forEach(({ m, i }) => { const part = ship.parts[Math.floor(i * ship.parts.length / 11)], k = smooth(.39 + i * .005, .405 + i * .005, t) * (1 - smooth(.505, .525, t)); m.visible = k > 0; if (!m.visible) return; m.position.copy(part.home).addScaledVector(part.out, 1.25); m.position.y += .35 + (i % 3) * .16; ship.group.localToWorld(m.position); const done = t > .478 + i * .0014; m.material.map = done ? yes : ask; m.scale.setScalar(k * (.46 + (done ? .1 : 0) + Math.sin(time * 3 + i) * .03)); });
      // The weld runs along the line between drawn and real.
      const hot = t > .56 && t < .7 ? 1 : 0; Q.set(Math.sin(time * 2.1) * .55, .12 + Math.sin(time * 3.3) * .12, lerp(-3.4, 3.4, build)); ship.group.localToWorld(Q); weld.spray(time, hot, Q); torch.position.copy(Q); torch.material.uniforms.uP.value = hot * (1 + rand(Math.floor(time * 30)) * 1.6);
      // Each welder works on us while we're under it.
      arms.forEach((a, i) => { const base = a.position, k = i % 2 ? 1 : -1, d = base.z - zs, on = bump(-6.5, -3, 3, 6.5, d) * hot; tmp2.set(base.x * .8, 1.9 + Math.sin(time * .7 + i) * .14, base.z + clamp(-d, -3, 3) * .4); tmp.set(k * (.3 + .5 * Math.abs(Math.sin(time * .9 + i))), .3, clamp(-d * .2, -1.4, 1.4) + lerp(-2.4, 2.4, build) * .6); ship.group.localToWorld(tmp); tmp2.lerp(tmp, on); a.reach(tmp2.x, tmp2.y, tmp2.z, on, time + i); });
    }
  };
}
