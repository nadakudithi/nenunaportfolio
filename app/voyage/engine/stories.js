import * as THREE from "three";
import { NOISE, T, clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { HOME, key, plus } from "./flight";
import { galaxy, stars, starName } from "./sky";
import { duskWorld, homeWorld, mentorWorld, ringOf } from "./planets";
import { block, canvasSign, gloss, landingPad, metal, ripple, robotArm, sparks } from "./props";
import { mouth } from "./wormhole";
import { FOOT } from "./cockpit";
import { HIP, PACE, SIZE, footOf } from "./pilot";
import { DECK, buildStation } from "./station";
import { portrait } from "./tv";
import { pebble, stone } from "./stone";
import { BOX, decal, detail, hazard, shaft, stencil, throws } from "./surface";
import { worlds } from "./worlds";
import { blackout } from "./blackout";
import { colossus } from "./colossus";
import { ledgerScreen, line } from "./line";
import { drop, halt, pictures, roll } from "./screens";
import { wheel } from "./wheel";
import { settle } from "./life";
import { siege } from "./siege";
import { siege as holdout } from "./holdout";
import { takeoff } from "./takeoff";
import { edge } from "./edge";
import { longRoad } from "./longroad";
import { photos, reel } from "../content";

/*
  Six stops, each its own story, told by scrolling:
    1  the launch      a space station, under attack: he makes a stand in the hangar,
                       loses, and gets out as it goes up (siege.js). ?raid=chase has a
                       quiet morning, and the raiders only once he's off (takeoff.js)
    2  the shipyard    the ship goes down a line (line.js): loaded, questioned, taken
                       apart, rebuilt; ?intro=bay does it all in one place, below
    3  the quiet ring  thirteen dead screens to bring back on air, one lap of a spinning
                       station (wheel.js); ?reel=ring flies the older one, below
    4  five worlds     land, leave something, watch it change (worlds.js)
    5  the long road   a motorbike, a road along the rings of a planet, and the end of it
                       (longroad.js); ?off=sea goes fishing for photographs instead, below
    6  the edge        plant a beacon where everyone will see it

  path is where the ship goes, shots where the camera stands for the story,
  hold when it does; gentle gives a stretch a least number of seconds, however
  fast it is scrolled; cues are the sounds, by how far through we are (and where
  they fall on the way back).
  takes are the scenes that play themselves. update runs the scenery, act the ship and pilot when we're really there.
*/

const MOUTH = 9;
const exit = (z, hex) => { const m = mouth(MOUTH, hex); m.position.set(0, 0, z); return m; };
const lights = (group, sun, hex, power, sky, floor, fill = .5) => { const l = new THREE.DirectionalLight(hex, power); l.position.set(...sun).multiplyScalar(50); l.castShadow = true; l.shadow.bias = -.0004; l.shadow.normalBias = .018; l.shadow.radius = 2.4; l.userData = { from: new THREE.Vector3(...sun).normalize(), power }; group.userData.sun = l; group.add(l, new THREE.HemisphereLight(sky, floor, fill)); };
// Arriving at the wormhole: nose first, dead straight.
const into = (z, x = 0) => key(1, [x + HOME[0], HOME[1], z + MOUTH * 1.06 + HOME[2]]);
const V = (a) => new THREE.Vector3(...a);

// ---- 1 · The launch: a space station, and a walk across the deck ------------------------
function hello(far = -250) {
  const g = new THREE.Group(), sun = [-.55, .5, -.68], S = [0, DECK + .6, 2];
  const planet = homeWorld(sun); planet.position.set(-20, -150, 60); planet.scale.setScalar(11); const station = buildStation();
  const name = starName(["SRI", "HARSHA"], { width: 36 }), star = flare("#ffd9b0", 90, 1.5, .5); star.position.set(-170, 90, -260);
  const blast = ripple("#8fd6ff", 6, 2.2); blast.rotation.x = -Math.PI / 2; blast.position.set(0, DECK + .08, 2.6);
  const eye = [-36, 12, -100], aim = [34, 9, 0], door = exit(far, "#7f8cff"), me = portrait("/media/intro/me-in-disco-landscape-1600.jpg"); me.group.position.set(-1.7, DECK, 9.6); me.group.rotation.y = Math.PI + .12; g.add(me.group, planet, station, name, star, blast, door);
  lights(g, sun, "#ffe6cc", 2.7, "#7f98ff", "#2a1c40", .62);
  // He comes from the stores, round the nose, to the foot of the ladder.
  const foot = footOf(S, 0), walk = new THREE.CatmullRomCurve3([[-4.6, DECK, 4.4], [-3.2, DECK, 2.2], [-2.1, DECK, 1.2], [foot.x, DECK, foot.z]].map(V)), long = walk.getLength(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const E = V(eye), A = V(aim), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  let born = null, tread = 0;
  return {
    group: g, door, station, nebula: { a: "#2a3cc0", b: "#8a4bd6", c: "#ff9a7a", seed: 1.7, density: .4 }, env: 1, catch: .95, parks: [[-1, .634]],
    room: { at: [0, -.6, .5], t: .4, env: 1.15, dark: 1, inside: (t) => (t > .172 && t < .728 ? 1 : 0) }, mirror: (t) => (t > .15 && t < .8 ? DECK + .014 : undefined), span: (t) => (t < .15 ? 26 : 8), radius: (t) => (t < .13 ? 0 : t < .3 ? 1.1 : .7),
    grade: { lift: [.012, .008, .03], gain: [1.03, 1, .98], sat: 1.06, con: .16 },
    path: [key(0, S, 0, 1), key(.628, S, 0, 1), key(.66, plus(S, [0, 1, 0]), 0, 1), key(.7, [0, -.7, -8], 0, .6), key(.755, [0, .3, -30], 0, 0), key(.82, [0, .9, -64]), key(.885, [0, .3, -112]), into(far)],
    shots: [[0, ...eye, ...aim], [.045, -35, 11.7, -97, 32, 8.6, 0], [.13, -11, 5.4, -50, -2, 1.6, 0], [.2, -5, 1.1, -18, -.6, -.4, 2], [.25, -4.7, .7, -10.4, -1.4, .2, 3], [.285, -4.3, .05, -6.2, -1.7, -.35, 3], [.313, -3, -.9, -1.5, -.9, -1.75, 1.3], [.365, -2.15, -1.05, -.55, -.5, -1.75, .95], [.44, -2, -.95, -.35, -.4, -1.6, .95], [.5, -1.25, -.95, -.55, -.1, -1.62, .98], [.555, -.62, -1.05, -.95, 0, -1.65, 1], [.605, -1.9, -1.4, -4.2, 0, -1.4, 1.6], [.655, -2.8, -.9, -13, 0, -.9, -1], [.71, -4.6, .7, -26, 0, -.3, -11], [.755, -5.6, 1.9, -43, .1, .4, -29], [.8, -4.9, 1.9, -56, .3, .7, -52], [.835, -3.4, 1.9, -65, .2, .8, -74], [.875, -1.4, 1.6, -89, 0, .5, -104]],
    hold: [[-1, -.5, .835, .885]], focus: (t) => (t < .05 ? 2 : t > .24 ? 0 : undefined), gentle: [[.2, .285, 4.6], [.285, .314, 3], [.596, .63, 4.4], [.63, .68, 3.6]], takes: [[.314, .6, 11.5]],
    cues: [[.03, "port"], [.075, "stardust"], [.17, "field"], [.2, "hangar"], [.178, "tvOn"], [.318, "hatch", .36], [.33, "ladder", .35], [.508, "strap"], [.528, "hatchShut", .568], [.566, "ladderUp", .581], [.583, "startup"], [.63, "liftoff"], [.636, "gearUp"], [.722, "field"], [.735, "launchOut"], [.815, "flyby"]].map(([at, name, back]) => ({ at, name, back })),
    update(t, time, { camera, live }) {
      planet.update(time); me.set(smooth(.165, .225, t)); if (live) born ??= time; const n = clamp((1.35 - camera.aspect) / .8);
      // The name hangs between us and the station, square to where we start (a phone looks further round, at the station itself).
      fwd.copy(A); fwd.x += (2 - A.x) * n * .85; fwd.sub(E).normalize(); right.crossVectors(fwd, up.set(0, 1, 0)).normalize(); up.crossVectors(right, fwd);
      name.scale.setScalar(lerp(.9, .62, n)); name.position.copy(E).addScaledVector(fwd, 46).addScaledVector(right, lerp(-17.5, 0, n)).addScaledVector(up, lerp(7, 13, n)); name.lookAt(E);
      name.set(born === null ? 1 : clamp((time - born) * .26 + (time === 20 ? 1 : .1)), smooth(.05, .15, t));
      station.update(time, { fuel: smooth(.24, .27, t), hit: Math.max(t < .3 ? clamp((t - .165) / .05) : 0, clamp((t - .72) / .06)), go: smooth(.585, .64, t) }); blast.set(clamp((t - .627) / .08) * .999);
    },
    act(t, time, { ship, pilot, play }) {
      ship.hatch(smooth(.318, .362, t) * (1 - smooth(.525, .57, t)), time); ship.steps(smooth(.328, .35, t) * (1 - smooth(.565, .582, t)));
      if (t >= .36) return pilot.board(ship.group, clamp((t - .36) / .14), time, play);
      const k = smooth(.2, .325, t) * .35 + clamp((t - .2) / .125) * .65, dist = long * k, n = Math.floor(dist / PACE); if (n !== tread) { tread = n; if (t > .2) play?.("step", { on: "deck" }); }
      walk.getPointAt(k, p); walk.getTangentAt(Math.min(1, k), q); const stop = smooth(.94, 1, k), look = Math.atan2(-q.x, -q.z);
      pilot.group.visible = t > .1; pilot.group.position.copy(p); pilot.group.scale.setScalar(SIZE); pilot.face(lerp(look, -Math.PI / 2, stop));
      // Helmet up at her on the way over.
      pilot.pose({ walk: dist / PACE * Math.PI, stride: smooth(0, .04, k) * (1 - stop), left: [0, .1, .35], right: [0, .1, .35], head: [.08 + stop * .1, (1 - stop) * -.25] }, time);
    }
  };
}

// ---- 2 · The shipyard: how the ship, and the designer, got made ------------------------------
function shipyard() {
  const g = new THREE.Group(), sun = [-.7, .55, .5], D = [0, -.6, -74], FLOOR = D[1] - .6, d = (x, y, z) => plus(D, [x, y, z]);
  const steel = metal("#3a425c", .8, .42), dark = metal("#1d2230", .7, .5), rust = metal("#b8602e", .4, .6), deck = new THREE.Group(); g.add(deck);
  // The dock: a run of frames you fly in through, open to space.
  const W = 13, H = 9, frames = [], beams = [];
  for (let i = 0; i < 11; i++) {
    const z = -30 - i * 11, f = new THREE.Group(); f.position.set(0, 2.6, z);
    [[0, H, W * 2, .5], [0, -H, W * 2, .5]].forEach(([x, y, w, h]) => f.add(block(steel, [x, y, 0], [w, h, .7]))); [-W, W].forEach((x) => f.add(block(steel, [x, 0, 0], [.5, H * 2, .7])));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, y]) => f.add(block(rust, [x * (W - 1.6), y * (H - 1.6), 0], [4.6, .3, .4], [0, 0, x * y * -.785])));
    const lit = new THREE.MeshBasicMaterial({ color: "#ffb26b" }); [-1, 1].forEach((k) => f.add(block(lit, [k * (W - .32), 0, .38], [.1, H * 1.7, .05]), block(lit, [0, k * (H - .32), .38], [W * 1.6, .1, .05]))); frames.push(lit); deck.add(f);
  }
  [[-W, H], [W, H], [-W, -H], [W, -H]].forEach(([x, y]) => deck.add(block(steel, [x, 2.6 + y, -85], [.8, .8, 112])));
  // Work lights strung along, cables, pipes, crates.
  deck.add(throws(swarm(BOX, dark, 150, (i, o) => { const s = i % 2 ? 1 : -1; const bay = Math.floor(rand(i + 9) * 10); o.position.set(s * (W + .1), 2.6 + (Math.floor(rand(i + 5) * 9) - 4) * 1.9, -35.5 - bay * 11); o.scale.set(.25 + rand(i + 1) * .3, 1.2 + rand(i + 2) * .5, 10.2); })), swarm(new THREE.SphereGeometry(.09, 10, 8), glow("#ffd9a0", 3), 120, (i, o) => { const u = (i % 60) / 60, s = i < 60 ? 1 : -1; o.position.set(s * (W - 2), 2.6 + H - 1.2 - Math.sin((u * 10 % 1) * Math.PI) * 1.4, -30 - u * 110); }));
  const pad = landingPad(5.4, "#ffb26b", [0, -9, 0]); pad.position.set(D[0], FLOOR, D[2]); g.add(pad, block(steel, [0, FLOOR - 4.2, D[2]], [2.2, 6.6, 2.2]), block(steel, [0, FLOOR - 1.3, D[2]], [W * 2, .6, 1.4]));
  const arms = [[-3.7, -2.9], [3.7, -2.7], [-4.1, -.2], [4.3, .9]].map(([x, z], i) => { const a = robotArm(i % 2 ? "#ffb26b" : "#7fd4ff"); a.position.set(D[0] + x, FLOOR, D[2] + z); g.add(a); return a; });
  // The job: money, all over the place until someone sorts it.
  const COINS = 420, coins = swarm(new THREE.CylinderGeometry(.13, .13, .035, 20), new THREE.MeshStandardMaterial({ color: "#ffcf62", metalness: 1, roughness: .22, emissive: "#8a4b00", emissiveIntensity: .45, envMapIntensity: 1.4 }), COINS); g.add(coins);
  const pallets = [[-2.3, .1, 2.35], [2.9, .1, 1.7]].map(([x, y, z]) => { const m = block(rust, d(x, y - .66, z), [1.6, .12, 1.1]); g.add(m); return d(x, y - .6, z); });
  // The unclear screen, coming clear.
  const ledger = ledgerScreen(4.6, 2.7); ; ledger.position.set(...d(3.6, 3, -3.6)); ledger.rotation.y = -.5; g.add(ledger);
  // The mentor: an old star with instruments, a scanner, and a lot of questions.
  const mentor = mentorWorld(1.05); g.add(mentor); const eye = new THREE.PointLight("#7ffff0", 0, 16, 1.7); g.add(eye);
  const scan = new THREE.Group(), teal = glow("#6ffff0", 3); [[0, 1.5, 5.2, .03], [0, -.95, 5.2, .03], [-2.6, .27, .03, 2.45], [2.6, .27, .03, 2.45]].forEach(([x, y, w, h]) => scan.add(block(teal, [x, y, 0], [w, h, .03])));
  scan.add(mesh(new THREE.PlaneGeometry(5.2, 2.45), new THREE.MeshBasicMaterial({ color: col("#35d8c8").multiplyScalar(.4), transparent: true, opacity: .25, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), [0, .27, 0])); g.add(scan);
  const ask = canvasSign("?", "#8ffff0"), yes = canvasSign("!", "#ffd27a");
  const signs = Array.from({ length: 11 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ask, transparent: true, depthWrite: false })); g.add(m); return { m, i }; });
  // The shift.
  const weld = sparks(70, "#bfe4ff"), torch = flare("#cfe9ff", 1.7, 0, 1); g.add(weld, torch);
  // Now: a few small things, already on their way.
  const boats = Array.from({ length: 3 }, (_, i) => { const o = new THREE.Group(); o.add(mesh(new THREE.OctahedronGeometry(.22, 0), gloss(["#c6ff3d", "#ff6fb0", "#7fd4ff"][i], { emissive: ["#c6ff3d", "#ff6fb0", "#7fd4ff"][i], emissiveIntensity: .4 }), [0, 0, 0], [0, 0, 0], [1, .7, 1.8]), (() => { const f = flare("#ffd9a0", 1.3, 1.2); f.position.z = .45; return f; })()); g.add(o); return o; });
  const spiral = galaxy({ radius: 190, count: 46000 }); spiral.position.set(60, -50, -430); spiral.rotation.set(.62, 0, -.34); g.add(spiral);
  const lampA = new THREE.PointLight("#ffcf9a", 120, 26, 1.7), lampB = new THREE.PointLight("#8fc8ff", 90, 26, 1.7); lampA.position.set(...d(-4, 6, 4)); lampB.position.set(...d(5, 5, 5)); g.add(lampA, lampB);
  // Floodlights on the frames, with their beams showing in the haze; and what's painted on the steel.
  [[-7.5, 8.6, 3.5, "#ffcf9a"], [7.5, 8.6, 4.5, "#8fc8ff"], [-6.5, 8.6, -7, "#8fc8ff"], [6.5, 8.6, -7, "#ffcf9a"]].forEach(([x, y, z, h]) => { const o = new THREE.Group(); o.position.set(...d(x, y, z)); o.lookAt(D[0] + x * .12, FLOOR, D[2] + z * .3); o.rotateX(-Math.PI / 2); o.add(block(dark, [0, .12, 0], [.8, .3, .6]), block(glow(h, 5), [0, -.05, 0], [.62, .05, .42]), shaft(h, .3, 2.5, 9, .24)); g.add(o); });
  [[-1, "DOCK 03"], [1, "KEEP CLEAR"]].forEach(([k, s]) => { const m = decal(5.6, .8, stencil(s, "#ffcf9a"), { px: 512, power: 1.6 }); m.position.set(k * (W - .28), 2.6 + 1.9, D[2] + 4.9); m.rotation.y = -k * Math.PI / 2; g.add(m); });
  const door = exit(-290, "#ff6fb0"); g.add(door); lights(g, sun, "#ffe9cf", 2.2, "#7f98ff", "#4a2a2c", .8);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), Q = new THREE.Vector3(), man = d(-2.4, -.6, 1.5); let tread = 0;
  const GO = .705;
  return {
    group: g, door, nebula: { a: "#123a7a", b: "#1fa39a", c: "#ffb36b", seed: 8.3, density: .42, lane: .5 }, env: 1.1, catch: .945, parks: [[.16, .815]],
    room: { at: d(0, 1.2, 1), t: .3, env: 1.2, dark: 0, inside: (t) => (t > .06 && t < .9 ? 1 : 0) }, mirror: (t) => (t > .07 && t < .92 ? FLOOR + .004 : undefined), span: () => 9, radius: () => .9,
    grade: { lift: [.02, .008, .012], gain: [1.05, 1, .94], sat: 1.05, con: .18 }, gentle: [[.226, .256, 3.6], [.37, .42, 4], [.6, .69, 5], [.696, GO + .038, 4.4]], takes: [[.1635, .2262, 6], [GO + .0385, .8135, 6.6]],
    path: [key(0, HOME), key(.05, [0, -.4, -28]), key(.115, d(0, 2.2, 7), .1, .5), key(.16, D, .55, 1), key(.31, D, .8, 1), key(.36, d(0, .5, 0), 1.3, 1), key(.5, d(0, .5, 0), 2.35, 1), key(.55, D, 2.5, 1), key(.7, D, 2.2, 1), key(.742, D, 0, 1), key(.815, D, 0, 1), key(.85, d(0, 1.6, -1), 0, 1), key(.9, d(0, 2.2, -28), 0, 0), key(.95, [0, .4, -190]), into(-290)],
    shots: [[.1, ...d(-4.6, 3.8, 16), ...d(-2, .8, 0)], [.17, ...d(-3.9, 2.3, 9.2), ...d(-2.2, 1, -1)], [.3, ...d(-2.6, 1.9, 8.6), ...d(-2, .95, -1)], [.36, ...d(-1.8, 2.8, 8.8), ...d(-2.5, 1.35, 0)], [.5, ...d(-3.8, 2.4, 8.4), ...d(-2.5, 1.1, 0)], [.56, ...d(-4.3, 1, 6.2), ...d(-2.2, .45, 0)], [.7, ...d(-1.6, 1.3, 6.6), ...d(-1.9, .6, 0)], [.745, ...d(-2.9, .75, 1.2), ...d(-1.1, .12, -1.1)], [.795, ...d(-2.5, .95, 1), ...d(-.9, .2, -1.2)], [.825, ...d(-1.6, 1.9, 8.6), ...d(-1.4, 1.1, -5)], [.88, ...d(-.8, 2.9, 11), ...d(-.6, 2, -20)]],
    hold: [[.08, .15, .85, .905]], focus: (t) => (t > .735 && t < .8 ? D[0] - .5 : D[0]),
    cues: [[.02, "yard"], [.105, "retro"], [.16, "touchdown"], [.166, "hatch", .186], [.173, "ladder", .183], [.232, "hatchShut", .249], [.234, "ladderUp", .244], [.239, "coins"], [.25, "clank"], [.27, "ledger"], [.335, "scan"], [.375, "apart"], [.4, "ask"], [.425, "ask"], [.45, "ask"], [.485, "answer"], [.505, "scan"], [.54, "drawing"], [.56, "weld"], [.6, "clank"], [.625, "weld"], [.66, "clank"], [.695, "power"], [.702, "hatch", .726], [.717, "ladder", .733], [.7905, "hatchShut", .807], [.801, "ladderUp", .811], [.8125, "ignite"], [.815, "launch"], [.835, "launch"], [.855, "launch"], [.885, "launchOut"]].map(([at, name, back]) => ({ at, name, back })),
    update(t, time) {
      spiral.rotation.y = time * .008; pad.update(time, 1, 0);
      frames.forEach((m, i) => { const chase = Math.max(0, Math.sin(time * 3 - i * .7)) ** 6, go = smooth(.74, .8, t); m.color.set(go > .5 ? "#7fffc0" : "#ffb26b").multiplyScalar(.5 + chase * (1.4 + go * 2.4)); });
      // Coins: a cloud, then stacks you could count.
      const show = smooth(.12, .18, t) * (1 - smooth(.325, .35, t)); coins.visible = show > 0;
      if (show) coins.arrange((i, o) => { const k = smooth(.19 + rand(i) * .06, .25 + rand(i) * .06, t), a = rand(i + 1) * 6.28 + time * (.5 + rand(i + 2) * .5), r = 2.6 + rand(i + 3) * 2.8, p = pallets[i % 2], j = Math.floor(i / 2), col_ = j % 15, lvl = Math.floor(j / 15);
        tmp.set(D[0] + Math.cos(a) * r, D[1] + .6 + rand(i + 4) * 3.6 + Math.sin(time + i) * .3, D[2] + Math.sin(a) * r); tmp2.set(p[0] + (col_ % 5 - 2) * .3, p[1] + .02 + lvl * .037, p[2] + (Math.floor(col_ / 5) - 1) * .32);
        o.position.lerpVectors(tmp, tmp2, k); o.position.y += Math.sin(k * Math.PI) * .7; o.rotation.set((1 - k) * (time * 3 + i), 0, (1 - k) * (time * 2 + i * 2)); o.scale.setScalar(show); });
      ledger.material.uniforms.uA.value = smooth(.16, .19, t) * (1 - smooth(.32, .345, t)); ledger.material.uniforms.uK.value = smooth(.23, .285, t); ledger.visible = t > .15 && t < .35;
      // The mentor drifts in, looks, asks, and leaves.
      const here = smooth(.32, .36, t) * (1 - smooth(.505, .54, t)); mentor.visible = here > 0; mentor.position.set(...d(3.3 + (1 - here) * 6, 3.3 + (1 - here) * 3 + Math.sin(time * .8) * .12, -2)); mentor.scale.setScalar(.2 + here * .8); mentor.update(time * 1.6); eye.position.copy(mentor.position); eye.intensity = here * 60;
      const pass = clamp((t - .335) / .045), pass2 = clamp((t - .492) / .035), sweep = pass2 > 0 ? 1 - pass2 : pass; scan.visible = (pass > 0 && pass < 1) || (pass2 > 0 && pass2 < 1); scan.position.set(...d(0, .3, lerp(-3.2, 3.2, sweep)));
      boats.forEach((b, i) => { const k = clamp((t - .812 - i * .02) / .08); b.visible = k > 0 && k < 1; b.position.set(...d((i - 1) * (1 + k * 3.4), .5 + k * 3 + i * .3, -2 - k * k * 90)); b.rotation.z = time * 2 + i; });
    },
    act(t, time, { ship, pilot, play }) {
      const apart = smooth(.37, .42, t) * (1 - smooth(.6, .685, t)), build = t < .5 ? 1 : t < .545 ? 1 - smooth(.505, .54, t) : smooth(.555, .69, t);
      ship.explode(apart); ship.build(build); ship.hatch(smooth(.165, .188, t) * (1 - smooth(.232, .25, t)) + smooth(.7, .728, t) * (1 - smooth(.79, .808, t)), time); ship.steps(smooth(.172, .184, t) * (1 - smooth(.232, .245, t)) + smooth(.715, .735, t) * (1 - smooth(.8, .812, t)));
      // Questions hang off the pieces, and turn into answers.
      signs.forEach(({ m, i }) => { const part = ship.parts[Math.floor(i * ship.parts.length / 11)], k = smooth(.39 + i * .006, .405 + i * .006, t) * (1 - smooth(.5, .52, t)); m.visible = k > 0; if (!m.visible) return; m.position.copy(part.home).addScaledVector(part.out, 1.25); m.position.y += .35 + (i % 3) * .16; ship.group.localToWorld(m.position); const done = t > .48 + i * .0012; m.material.map = done ? yes : ask; m.scale.setScalar(k * (.42 + (done ? .1 : 0) + Math.sin(time * 3 + i) * .03)); });
      // The weld runs along the line between drawn and real.
      const hot = t > .555 && t < .69 ? 1 : 0; Q.set(Math.sin(time * 2.1) * .55, .12 + Math.sin(time * 3.3) * .12, lerp(-3.4, 3.4, build)); ship.group.localToWorld(Q); weld.spray(time, hot, Q); torch.position.copy(Q); torch.material.uniforms.uP.value = hot * (1 + rand(Math.floor(time * 30)) * 1.6);
      const work = smooth(.53, .56, t) * (1 - smooth(.685, .72, t)), load = smooth(.16, .19, t) * (1 - smooth(.3, .33, t));
      arms.forEach((a, i) => { const base = a.position, idle = [base.x * .62, base.y + 3.5 + Math.sin(time * .7 + i) * .14, base.z + (D[2] - base.z) * .3]; const s = i % 2 ? 1 : -1; tmp.set(s * (.35 + .5 * Math.abs(Math.sin(time * .9 + i))), .3, lerp(-3.1, 3.1, build) + (i > 1 ? .3 : -.3)); ship.group.localToWorld(tmp); tmp2.set(...idle);
        if (load && i > 1) { const p = pallets[i - 2], k = .5 + .5 * Math.sin(time * 1.6 + i); tmp2.lerp(Q.set(p[0], p[1] + .5 + k * .9, p[2]), load); }
        tmp2.lerp(tmp, work); a.reach(tmp2.x, tmp2.y, tmp2.z, hot, time + i); });
      // Harsha: at the screen, then thinking, then down there with a torch.
      if (t < .225) return pilot.board(ship.group, 1 - clamp((t - .186) / .039), time, play);
      if (t >= GO + .04) return pilot.board(ship.group, clamp((t - GO - .04) / .045), time, play);
      const think = smooth(.35, .38, t) * (1 - smooth(.51, .53, t)), kneel = smooth(.535, .555, t) * (1 - smooth(.68, .695, t)), point = smooth(.262, .275, t) * (1 - smooth(.29, .32, t));
      // On foot between the ladder and his spot, there and back.
      ship.group.updateMatrixWorld(); tmp.set(...FOOT); ship.group.localToWorld(tmp); tmp2.set(...man); const out = clamp((t - .225) / .03), home = clamp((t - .697) / (GO + .04 - .697)), k = home > 0 ? 1 - home : out, dist = tmp.distanceTo(tmp2) * k, n = Math.floor(dist / PACE); if (n !== tread) { tread = n; if (k > 0 && k < 1) play?.("step", { on: "dock" }); }
      const way = Math.atan2(-(tmp2.x - tmp.x), -(tmp2.z - tmp.z)) + (home > 0 ? Math.PI : 0), rest = -Math.PI / 2 + lerp(.35, .1, kneel) + think * .15, on = k > 0 && k < 1 ? smooth(0, .12, k) * smooth(1, .88, k) : 0; pilot.group.visible = true; pilot.group.scale.setScalar(SIZE); pilot.group.position.lerpVectors(tmp, tmp2, k); pilot.group.position.y = FLOOR;
      pilot.face(rest + Math.atan2(Math.sin(way - rest), Math.cos(way - rest)) * (1 - smooth(.86, 1, k)));
      pilot.pose({ walk: dist / PACE * Math.PI, stride: on, crouch: kneel * .72, lean: kneel * .4, right: [lerp(point * 1.75, 1.25, kneel) + think * 1.15 + .05, .1 + point * .1, .25 + think * 1.75 + kneel * .35], left: [.05 + think * .55 + kneel * .9, .12, .3 + think * 1.1 + kneel * .5], head: [think * .3 + kneel * -.15 + point * .2, Math.sin(time * .6) * .25 * think] }, time);
    }
  };
}

// ---- 3 · The quiet ring: thirteen screens, none of them working -------------------------------
function quietRing({ calm }) {
  const g = new THREE.Group(), sun = [-.5, .5, .62], R = 104, N = reel.length, FROM = .12, TO = .87, A0 = .64, STEP = 1.86 / 12, CX = -34, CZ = -142, GAP = (TO - FROM) / (N - 1);
  const ang = (i) => A0 + i * STEP, spot = (a, r, y = 0) => new THREE.Vector3(CX + Math.sin(a) * r, y, CZ + Math.cos(a) * r), when = (i) => FROM + i * GAP;
  // We come in along one side of the ring and bend with it, so there is never a corner to turn.
  const dust = ringOf(70, 164, "#ff4fa0", "#5a35ff", 5); dust.position.set(CX, -2.4, CZ);
  const rocks = swarm(pebble(2), stone("#8d7bc4"), 900, (i, o) => { const a = i % 5 ? .1 + rand(i) * 2.95 : rand(i) * 6.283, r = 76 + rand(i + 4) ** .7 * 74; o.position.set(CX + Math.sin(a) * r, -2.4 + (rand(i + 9) - .5) * 1.8, CZ + Math.cos(a) * r); if (Math.abs(r - R) < 7) o.position.y = -3.6 - rand(i + 2) * 2; o.rotation.set(i, i * 2, i * 3); o.scale.set(.08 + rand(i + 5) ** 5 * 1.3, .08 + rand(i + 5) ** 5 * .9, .08 + rand(i + 5) ** 5 * 1.1); });
  g.add(dust, rocks);
  // The transmitter in the middle, dark until the screens come back.
  const mast = new THREE.Group(), steel = metal("#454c6e", .85, .35), shell = gloss("#e6e9f6", { roughness: .35, side: THREE.DoubleSide }), panel = BOX; mast.position.set(CX, -2, CZ); mast.scale.setScalar(2.1); g.add(mast);
  mast.add(mesh(new THREE.CylinderGeometry(2.2, 5, 34, 10, 6), steel, [0, -9, 0]), mesh(new THREE.CylinderGeometry(6.5, 7.5, 3, 40), steel, [0, -3, 0]), mesh(new THREE.TorusGeometry(9, .6, 14, 90), steel, [0, -3, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 6; i++) mast.add(block(steel, [Math.cos(i * 1.047) * 5, -3, Math.sin(i * 1.047) * 5], [10, .5, .7], [0, -i * 1.047, 0]));
  const dishes = [[0, 13, 13, .5], [2.1, 6, 7, .9], [4.2, 7, 6, .8]].map(([a, y, r, tilt]) => { const h = new THREE.Group(); h.position.set(Math.sin(a) * (r > 10 ? 0 : 6), y, Math.cos(a) * (r > 10 ? 0 : 6)); h.rotation.y = a; const bowl = new THREE.Group(); bowl.rotation.x = tilt; bowl.add(mesh(new THREE.SphereGeometry(r * 1.2, 48, 16, 0, 6.2832, Math.PI - .95, .95), shell, [0, r * 1.2, 0]), mesh(new THREE.ConeGeometry(.5, 2, 16), steel, [0, r * .75, 0], [Math.PI, 0, 0])); for (let i = 0; i < 3; i++) { const q = i * 2.094; bowl.add(mesh(new THREE.CylinderGeometry(.09, .09, r * 1.15, 8), steel, [Math.cos(q) * r * .45, r * .55, Math.sin(q) * r * .45], [Math.sin(q) * -.9, 0, Math.cos(q) * .9])); } h.add(bowl, mesh(new THREE.CylinderGeometry(.8, 1.2, 5, 16), steel, [0, -2, 0])); mast.add(h); return h; });
  const lampMat = Array.from({ length: N }, () => new THREE.MeshBasicMaterial({ color: "#221030" })); lampMat.forEach((m, i) => mast.add(mesh(new THREE.TorusGeometry(lerp(3.1, 2.3, i / N) + .5, .13, 8, 60), m, [0, -1 + i * .75, 0], [Math.PI / 2, 0, 0])));
  const crown = flare("#ff8fd0", 96, 0, .6); crown.position.set(CX, 32, CZ); g.add(crown); const waves = [0, 1, 2].map(() => { const w = ripple("#ff7fd0", 190, 1.6); w.rotation.x = -Math.PI / 2; w.position.set(CX, 2, CZ); g.add(w); return w; });
  const frame = metal("#0d0a18", .8, .3), chrome = metal("#d9ddf0", 1, .15), pink = "#ff4fa0", blue = "#4fdcff";
  const W = 9.6, H = 5.4;
  const screens = reel.map((item, i) => {
    const h = new THREE.Group(), a = ang(i) + .06, tint = i % 2 ? pink : blue, strip = new THREE.MeshBasicMaterial({ color: tint }); h.position.copy(spot(a, R - 9.5, 1.7)); h.lookAt(spot(a - .125, R + 2, .6));
    h.add(mesh(panel, frame, [0, 0, -.22], [0, 0, 0], [W + .5, H + .5, .3]), mesh(panel, strip, [0, -H / 2 - .34, -.1], [0, 0, 0], [W * .6, .05, .1]));
    [1, -1].forEach((k) => { h.add(mesh(panel, chrome, [k * 1.2, H / 2 + .75, -.5], [0, 0, 0], [1.6, .07, .07])); for (let j = 0; j < 2; j++) h.add(mesh(panel, frame, [k * (2.4 + j * 1.15), H / 2 + .8, -.5], [.35, 0, 0], [1.05, .8, .04]), mesh(panel, strip, [k * (2.4 + j * 1.15), H / 2 + 1.2, -.36], [0, 0, 0], [1.05, .03, .03])); });
    h.add(mesh(new THREE.CylinderGeometry(.3, .4, .5, 20), chrome, [W / 2 + .2, -H / 2 + .1, .1], [Math.PI / 2, 0, 0]));
    const media = pictures(item, W, H, h);
    const hit = ripple(tint, 6.5, 2.4); hit.position.z = .3; h.add(hit); g.add(h);
    return { h, media, y: h.position.y, strip, tint: col(tint), hit };
  });
  // Power cells, one fired at each screen as we come up to it.
  const cells = Array.from({ length: 3 }, () => { const o = new THREE.Group(); o.add(mesh(new THREE.CapsuleGeometry(.11, .3, 6, 14), glow("#eaffff", 3), [0, 0, 0], [Math.PI / 2, 0, 0]), flare("#7fe8ff", 2.6, 1.6, .5)); o.visible = false; g.add(o); return o; });
  const LEAD = .62, path = [key(0, HOME), key(.05, [5, .6, -30])], shots = [], cues = [];
  for (let i = 0; i < N; i++) {
    const t = when(i), a = ang(i), p = spot(a - .078, R + .8, 1.15), l = screens[i].h.position, next = spot(a + .046, R);
    path.push(key(t, spot(a - .0055, R + 1.75, -.1).toArray())); shots.push([t, p.x, p.y, p.z, lerp(l.x, next.x, .24), 1.1, lerp(l.z, next.z, .24)]);
    cues.push({ at: t - GAP * LEAD, name: "shoot", n: i }, { at: t - GAP * .28, name: "tune", n: i });
  }
  const last = spot(ang(N - 1) + .14, R + 4, 2), zEnd = last.z - 170, xEnd = last.x - 38, door = exit(zEnd, "#38c8ff"); door.position.x = xEnd; g.add(door);
  path.push(key(.9, last.toArray()), key(.945, [lerp(last.x, xEnd, .72), 1.4, lerp(last.z, zEnd, .38)]), into(zEnd, xEnd)); cues.push({ at: .885, name: "onair" }, { at: .915, name: "whoosh" });
  lights(g, sun, "#ffd6f0", 3, "#a56bff", "#ff3d8f", .9);
  const clipAt = (t) => clamp((t - FROM) / (TO - FROM)) * (N - 1), from = new THREE.Vector3(), to = new THREE.Vector3(), aim = new THREE.Vector3(), dead = col("#1a0e26");
  return {
    group: g, door, nebula: { a: "#5a1a9a", b: "#d02a86", c: "#4fd8ff", seed: 14.2, density: .5 }, grade: { lift: [.016, 0, .026], gain: [1.02, .99, 1.03], sat: 1.05, con: .16 }, env: 1.1, catch: .95, parks: [], path, shots, hold: [[.05, .115, .88, .925]], cues,
    back: 6.5, focus: (t) => { const c = clipAt(t), k = Math.floor(c), n = Math.min(N - 1, k + 1); return aim.copy(screens[k].h.position).lerp(screens[n].h.position, smooth(.25, .75, c - k)); },
    clipAt: (t) => Math.round(clipAt(t)), clips: () => screens.map((s) => s.media.some((m) => m.texture)),
    update(t, time, { live }) {
      const c = clipAt(t); dishes.forEach((d, i) => { d.rotation.y += .0022 * (i % 2 ? -1 : 1) * (calm ? 0 : 1); });
      screens.forEach((s, i) => { const on = smooth(when(i) - GAP * .28, when(i) - GAP * .04, t); roll(s.media, live && Math.abs(i - c) < 1.6 && t > .03 && t < .96, on, calm); s.h.position.y = s.y + Math.sin(time * .6 + i * 1.7) * .16; s.strip.color.copy(dead).lerp(from.copy(s.tint).multiplyScalar(2.6) && s.tint, on).multiplyScalar(1 + on * 1.6); s.hit.set(clamp((t - when(i) + GAP * .28) / (GAP * .27)) * .999); lampMat[i].color.copy(dead).lerp(s.tint, on).multiplyScalar(1 + on * 2.4); });
      const all = smooth(.88, .91, t); crown.material.uniforms.uP.value = all * (1.3 + Math.sin(time * 5) * .2); waves.forEach((w, i) => w.set(all ? ((time * .32 + i / 3) % 1) * all : 0));
    },
    act(t, time, { ship }) {
      cells.forEach((o) => { o.visible = false; });
      for (let i = 0; i < N; i++) { const k = (t - when(i) + GAP * LEAD) / (GAP * (LEAD - .28)); if (k <= 0 || k >= 1) continue; const o = cells[i % 3]; o.visible = true; from.set(-.3, -.05, -2.2).applyMatrix4(ship.group.matrixWorld); to.copy(screens[i].h.position); o.position.lerpVectors(from, to, k * k * (2 - k)); o.position.y += Math.sin(k * Math.PI) * 1.4; o.lookAt(to); }
    },
    stop() { screens.forEach((s) => halt(s.media)); },
    dispose() { screens.forEach((s) => drop(s.media)); }
  };
}

// ---- 5 · The slow sea: engines off, sitting on the wing, fishing --------------------------------
function slowSea() {
  const g = new THREE.Group(), sun = [.12, .13, -1], R = 130, F = [0, -3.6, -46], f = (x, y, z) => plus(F, [x, y, z]);
  const planet = duskWorld(R, sun); planet.position.set(F[0], F[1] - R, F[2]); planet.body.rotation.z = 0;
  const disc = mesh(new THREE.CircleGeometry(19, 80), new THREE.ShaderMaterial({ uniforms: { uT: T }, vertexShader: `varying vec2 v; void main() { v = position.xy / 19.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform float uT; void main() { float y = v.y * .5 + .5; vec3 c = mix(vec3(1., .16, .22), vec3(1., .74, .35), y) * 1.7; float w = .02 + (1. - y) * .06; if (y < .55 && fract(y * 11. - uT * .06) < w * 7.) discard; gl_FragColor = vec4(c, 1.); }` }), [30, 12, -250]);
  const aura = flare("#ff8f6b", 150, .8); aura.position.set(30, 12, -252); g.add(planet, disc, aura);
  const SHIP = f(1.5, .3, -.3), YAW = 1.05, C = Math.cos(YAW), Z = Math.sin(YAW);
  // Ship space to the world, for sitting on the wing.
  const onShip = (x, y, z, v = new THREE.Vector3()) => v.set(SHIP[0] + x * C + z * Z, SHIP[1] + y, SHIP[2] - x * Z + z * C);
  // A string of bulbs from horizon to horizon, to peg the photographs on.
  const N = photos.length, FROM = .195, GAP = .0795, slot = (u, v = new THREE.Vector3()) => v.set(F[0] + lerp(-11.5, 10.5, u), F[1] + 7.6 - Math.sin(u * Math.PI) * 1.7, F[2] - 9 + Math.sin(u * Math.PI) * -3);
  const line = Array.from({ length: 60 }, (_, i) => slot(i / 59)); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 120, .018, 5), metal("#2a1c34", .2, .8)));
  const bulbs = swarm(new THREE.SphereGeometry(.075, 12, 8), new THREE.MeshBasicMaterial({ color: "#fff" }), 34, (i, o) => { slot((i + .5) / 34, o.position); o.position.y -= .1; }), warm = col("#ffc27a"), bc = new THREE.Color(); for (let i = 0; i < 34; i++) bulbs.setColorAt(i, warm); g.add(bulbs);
  const paper = new THREE.MeshStandardMaterial({ color: "#fff6ea", roughness: .7, emissive: "#ffe2cc", emissiveIntensity: .24 }), load = new THREE.TextureLoader();
  const cards = photos.map((url, i) => { const h = new THREE.Group(), map = load.load(url); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; h.add(block(paper, [0, 0, 0], [1.72, 2, .03]), mesh(new THREE.PlaneGeometry(1.53, 1.53), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.02, 1.02, 1.02) }), [0, .1, .02]), mesh(new THREE.PlaneGeometry(1.72, 2), paper, [0, 0, -.02], [0, Math.PI, 0])); h.visible = false; g.add(h); return { h, map, i, t: FROM + i * GAP, fit: false, ring: ripple("#ffe0c0", 2.6, 1.6) }; });
  const float = f(-1.75, .06, 1.9); cards.forEach((c) => { c.ring.rotation.x = -Math.PI / 2; c.ring.position.set(float[0], F[1] + .05, float[2]); g.add(c.ring); });
  const bob = new THREE.Group(); bob.add(mesh(new THREE.SphereGeometry(.085, 20, 14), gloss("#ff3b30")), mesh(new THREE.SphereGeometry(.086, 20, 10, 0, 6.3, 0, 1.4), gloss("#ffffff")), mesh(new THREE.CylinderGeometry(.01, .01, .16, 8), gloss("#ffffff"), [0, .13, 0])); g.add(bob);
  const rod = mesh(new THREE.CylinderGeometry(.007, .017, 1.9, 8).translate(0, .95, 0), metal("#c98a4a", .3, .4)); g.add(rod);
  const cord = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(24 * 3), 3)), new THREE.LineBasicMaterial({ color: "#fff2e2", transparent: true, opacity: .75 })); cord.frustumCulled = false; g.add(cord);
  const wake = [0, 1].map((i) => { const w = ripple("#ffd2b8", 5, .5); w.rotation.x = -Math.PI / 2; w.position.set(SHIP[0], F[1] + .04, SHIP[2]); w.renderOrder = i; g.add(w); return w; });
  const motes = swarm(new THREE.SphereGeometry(1, 8, 6), glow("#ffd2a0", 2), 120); g.add(motes);
  const door = exit(-215, "#ff8a5c"); door.position.y = 4; g.add(door); lights(g, [.3, .4, -.8], "#ff9f7a", 2.6, "#ffb0a0", "#4a4fd0", 1.6); const fill = new THREE.PointLight("#ffd9c0", 30, 14, 1.6); fill.position.set(...f(-2, 3, 6)); g.add(fill);
  const hip = onShip(-1.58, -.06, .12), hand = new THREE.Vector3(), tip = new THREE.Vector3(), way = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), hold = V(f(-2.15, 1.75, 1.2));
  const END = FROM + N * GAP, catchOf = (t) => clamp(Math.floor((t - FROM) / GAP), 0, N - 1);
  return {
    group: g, door, nebula: { a: "#5a4bd0", b: "#ff8a9a", c: "#ffd0a0", dark: "#160a2c", seed: 31, density: .72 }, grade: { lift: [.02, .004, .03], gain: [1.02, .98, .97], sat: 1.04, con: .2 }, env: 1.2, catch: .955, parks: [[.135, .878]], takes: [[.1385, .1905, 6], [.8355, .884, 5.6]],
    path: [key(0, HOME), key(.05, [0, -.3, -24]), key(.1, f(1.5, 2.6, 5), .5, .8), key(.135, SHIP, YAW, 1), key(.885, SHIP, YAW, 1), key(.913, f(1.4, 2.2, -.6), .2, 1), key(.945, f(0, 4, -34), 0, 0), key(1, [0, 4 + HOME[1], -215 + MOUTH * 1.06 + HOME[2]])],
    shots: [[.07, ...f(-2.4, 2.6, 15), ...f(-1.4, 1.6, 0)], [.14, ...f(-1.4, 1.4, 5.6), ...f(-.5, 1, 0)], [.185, ...f(-1.2, 1.35, 5.2), ...f(-.4, .95, 0)], [.215, ...f(-1.2, 1.3, 5.3), ...f(-.95, 1.35, 0)], [.45, ...f(-.9, 1.2, 5.1), ...f(-.9, 1.35, 0)], [.8, ...f(-1.5, 1.35, 5.4), ...f(-1, 1.45, 0)], [.835, ...f(-1.4, 1.5, 5.8), ...f(-.8, 1.4, 0)], [.87, ...f(-1.6, 1.8, 8.4), ...f(-.5, 2.2, 0)], [.925, ...f(-1, 3, 12), ...f(-.4, 3.4, -14)]],
    hold: [[.045, .1, .895, .95]], back: 4, focus: () => F[0] - .7,
    cues: [{ at: .09, name: "retro" }, { at: .133, name: "splashdown" }, { at: .142, name: "hatch", back: .157 }, ...cards.flatMap((c) => [{ at: c.t + .004, name: "reel", n: c.i }, { at: c.t + .026, name: "splash", n: c.i }, { at: c.t + .066, name: "snap", n: c.i }]), { at: .866, name: "hatchShut", back: .88 }, { at: .885, name: "ignite" }, { at: .93, name: "whoosh" }],
    update(t, time) {
      planet.update(time);
      cards.forEach((c) => {
        const im = c.map.image; if (!c.fit && im?.width) { c.fit = true; const k = im.width / im.height; if (k > 1) { c.map.repeat.set(1 / k, 1); c.map.offset.set((1 - 1 / k) / 2, 0); } else { c.map.repeat.set(1, k); c.map.offset.set(0, (1 - k) / 2); } }
        // Up out of the water, held where you can see it, then pegged on the line.
        const u = (t - c.t) / GAP, rise = smooth(.24, .46, u), peg = smooth(.76, 1.02, u); c.h.visible = u > .24; c.ring.set(clamp((u - .28) / .6) * .999); if (!c.h.visible) return;
        slot((c.i + .5) / N, v); v.y -= 1.12; c.h.position.set(float[0], F[1] - 1.2, float[2]).lerp(hold, rise).lerp(v, peg); c.h.position.y += Math.sin(peg * Math.PI) * 1.1; c.h.scale.setScalar(lerp(.95, 1.02, peg));
        c.h.rotation.set((1 - rise) * -.5, (1 - rise) * 1.4 + peg * lerp(.25, -.25, c.i / (N - 1)) - (1 - peg) * .02, Math.sin(time * 1.3 + c.i * 2) * .05 + (1 - rise) * .5);
      });
      const lit = (t - FROM) / (END - FROM) * 34; for (let i = 0; i < 34; i++) bulbs.setColorAt(i, bc.copy(warm).multiplyScalar(i < lit ? 3 + Math.sin(time * 2 + i * 1.7) * .8 : .35)); bulbs.instanceColor.needsUpdate = true;
      wake.forEach((w, i) => w.set(t > .12 && t < .91 ? (time * .16 + i * .5) % 1 : 0));
      motes.arrange((i, o) => { o.position.set((rand(i) - .5) * 26, F[1] + rand(i + 4) * 7 + Math.sin(time * .5 + i) * .4, 6 - rand(i + 8) * 70); o.scale.setScalar(.012 + rand(i + 2) * .024); });
    },
    act(t, time, { ship, pilot, play }) {
      const bobbing = smooth(.125, .15, t) * (1 - smooth(.865, .88, t)); ship.group.position.y += Math.sin(time * .9) * .05 * bobbing; ship.group.rotation.z += Math.sin(time * .7) * .035 * bobbing; ship.group.rotation.x += Math.sin(time * .8 + 1) * .02 * bobbing;
      ship.hatch(smooth(.14, .158, t) * (1 - smooth(.864, .882, t)), time);
      // Up out of the seat, over the sill, and along the wing to sit; the same way home.
      const out = clamp((t - .156) / .032), back = clamp((t - .838) / .03), u = Math.min(out, 1 - back), CLIMB = .62; rod.visible = cord.visible = bob.visible = u >= .97;
      if (u < CLIMB) return pilot.board(ship.group, 1 - u / CLIMB * .42, time, play);
      const w = (u - CLIMB) / (1 - CLIMB); const sit = smooth(.62, 1, w), stand = smooth(0, .2, w); pilot.board(ship.group, .58, time); way.copy(pilot.group.position); v.copy(hip); v.y -= HIP * SIZE - .02 - Math.sin(time * .9) * .05; hand.copy(hip); hand.y += .09;
      const go = smooth(0, .7, w); pilot.group.position.lerpVectors(way, hand, go).lerp(v, sit); pilot.group.position.y += Math.sin(go * Math.PI) * .12 * stand; pilot.face(lerp(YAW - Math.PI / 2 + (back > 0 ? 0 : 0), 2.62, smooth(.1, .75, w)));
      const c = cards[catchOf(t)], n = (t - c.t) / GAP, pull = t > FROM && t < END ? smooth(0, .1, n) * (1 - smooth(.42, .6, n)) : 0, reel_ = pull * Math.sin(time * 16) * .13;
      pilot.pose({ sit, crouch: (1 - sit) * .22, walk: w * 14, stride: (1 - sit) * stand, lean: -.12 * pull + .06, left: [lerp(.5, 1.1, sit) + pull * .4 + reel_, lerp(.5, .02, sit), .75], right: [lerp(.5, 1.1, sit) + pull * .45 - reel_, lerp(.5, .02, sit), .65], head: [.08 + pull * .3, Math.sin(time * .4) * .12] }, time); pilot.group.updateMatrixWorld(true);
      pilot.hands(hand); rod.position.copy(hand); const bend = lerp(.62, .28, pull); v.set(float[0] - hand.x, 0, float[2] - hand.z).normalize(); way.copy(v).multiplyScalar(Math.sin(bend * 1.6)).addScaledVector(UP, Math.cos(bend * 1.6)).normalize(); rod.quaternion.setFromUnitVectors(UP, way); tip.copy(hand).addScaledVector(way, 1.9);
      const hooked = t > FROM && n > .24 && n < .78 && t < END; bob.visible = !hooked; bob.position.set(float[0], F[1] + .05 + Math.sin(time * 1.6) * .03 - (n > 0 && n < .24 ? Math.abs(Math.sin(time * 14)) * .09 : 0), float[2]);
      if (hooked) { c.h.updateMatrixWorld(); v.set(0, 1, 0).applyMatrix4(c.h.matrixWorld); } else v.copy(bob.position); const a = cord.geometry.attributes.position; for (let i = 0; i < 24; i++) { const k = i / 23; a.setXYZ(i, lerp(tip.x, v.x, k), lerp(tip.y, v.y, k) - Math.sin(k * Math.PI) * .22 * (1 - pull), lerp(tip.z, v.z, k)); } a.needsUpdate = true;
    }
  };
}

// If we've come from the raid, the wing smokes until it's been taken off us.
const mended = (yard, fine) => (fine ? yard : { ...yard, hurt: (t) => 1 - smooth(.375, .43, t) });
export const buildSectors = (options) => [options.later ? hello() : options.chase ? takeoff(hello(-300), -300) : (options.parry ? holdout : siege)(hello(-300), -300), mended(options.bay ? shipyard() : line(lights, exit), options.later), (options.ring ? quietRing : wheel)(options), options.worlds ? worlds(lights, exit) : (options.giant ? colossus : blackout)(lights, exit), options.sea ? slowSea() : longRoad(lights, exit, options), edge(lights)].map((s, i) => { s.stars = stars(); s.group.add(s.stars); return s.own || (options.ring && i === 2) ? s : settle(s, i, options); });
