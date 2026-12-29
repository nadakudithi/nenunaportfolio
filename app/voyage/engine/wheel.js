import * as THREE from "three";
import { reach } from "./arms";
import { bake } from "./bake";
import { clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { APPROACH, BURN, DOWN, LAND, PRESS, RUN, SET, film_, FROM as DOCKING, LONG, ROLL, SPIN, TO as DOCKED, TOUCH, at as when, film, jet, leak, matched, rate, seconds } from "./docking";
import { HOME, key } from "./flight";
import { SIZE } from "./pilot";
import { world } from "./planets";
import { block, gloss, metal, ripple } from "./props";
import { drop, halt, pictures, roll } from "./screens";
import { BOX, decal, stencil, throws } from "./surface";
import { mouth } from "./wormhole";
import { reel } from "../content";

/*
  3 · The quiet ring. A station built as a wheel, so that turning it presses
  you to the floor. Everybody's gone, nobody stopped it, and the thirteen
  screens round its one long corridor are dead.

  You can't dock with something that's spinning, so the ship starts spinning
  with it (docking.js). From then on we turn too: the station looks still and
  it's the sky that goes round. That is all the trick there is: `still` slows the
  wheel for us and `sky` turns everything outside it instead. When a shot's
  filmed from outside, `base` turns the whole lot back again.

  Inside, it's as dead as it looked. There's one switch, by the foot of the lift:
  he walks over and presses it, and the lights go all the way round and come back
  to him, bringing every screen up on the way. Then he runs one lap, and the ring rolls under him. He and the camera never
  really move; lap() turns the wheel, a thirteenth of the way for each screen.
  Everything in the wheel is placed as if it were at the bottom, upright, then
  swung round to its own angle (r is how far from the axle, a the angle).
*/

const N = reel.length, SLOT = Math.PI * 2 / N, HALF = SLOT / 2;
const R = 11, TOP = 7.9, WIDE = 2.4, LANE = .4;     // floor, ceiling, half the corridor, where he runs
const AT = [0, 0, -80], DOCK = AT[2] + 5.25;        // the axle, and the ship when it's clamped on
const TALL = .95;                                   // he's drawn bigger in here than beside the ship
const FROM = .327, TO = .8, AHEAD = .41;            // the lap, and how far ahead of him a screen is when it's his
const TAU = Math.PI * 2;
const spot = (r, a, z = 0) => [Math.sin(a) * r, -Math.cos(a) * r, z];
const off = (x, y, z) => [AT[0] + x, AT[1] + y, AT[2] + z];

// A slab that follows the curve.
function arc(r0, r1, z0, z1, a0, a1) {
  const n = Math.max(1, Math.ceil((a1 - a0) / .05)), pos = [], nor = [], uv = [], index = [];
  const face = (p, q, normal) => { const s = pos.length / 3; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); [p, q].forEach(([r, z], k) => { pos.push(...spot(r, a, z)); nor.push(...normal(a)); uv.push(a * r1, k); }); } for (let i = 0; i < n; i++) { const o = s + i * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } };
  const cap = (a, sign) => { const s = pos.length / 3; [[r0, z0], [r1, z0], [r1, z1], [r0, z1]].forEach(([r, z]) => { pos.push(...spot(r, a, z)); nor.push(Math.cos(a) * sign, Math.sin(a) * sign, 0); uv.push(r, z); }); if (sign > 0) index.push(s, s + 1, s + 2, s, s + 2, s + 3); else index.push(s, s + 2, s + 1, s, s + 3, s + 2); };
  face([r1, z0], [r1, z1], (a) => [Math.sin(a), -Math.cos(a), 0]); face([r0, z1], [r0, z0], (a) => [-Math.sin(a), Math.cos(a), 0]);
  face([r1, z1], [r0, z1], () => [0, 0, 1]); face([r0, z0], [r1, z0], () => [0, 0, -1]); cap(a0, -1); cap(a1, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  return g;
}

// Something that turns, and can be brought to rest facing the way it started.
// coast is how far it'd roll on by itself while it's being stopped.
const turner = () => {
  let free = 0, goal = 0;
  return (run, by, coast = 0) => {
    if (run >= 1) goal = null; else if (goal === null && Math.abs(coast) > 1) goal = Math.round((free + coast) / TAU) * TAU; else if (goal === null) { const s = Math.sign(by) || 1; goal = Math.ceil(s * free / TAU + .08) * TAU * s; if (Math.abs(goal - free) > 3.7) goal -= TAU * s; }
    if (run <= 0) free = goal; else free += by * run;
    return goal === null ? free : lerp(free, goal, 1 - run);
  };
};

export function wheel({ calm }) {
  const g = new THREE.Group(), ring = new THREE.Group(), sky = new THREE.Group(), sun = new THREE.Vector3(.82, .42, .3).normalize(), from = sun.clone(), Z = new THREE.Vector3(0, 0, 1);
  ring.position.set(...AT); sky.position.set(...AT); g.add(ring, sky);
  // The lights a scene needs: one sun, that throws shadows, and what bounces back off the planet.
  const l = new THREE.DirectionalLight("#fff0dc", 3.6); l.castShadow = true; l.shadow.bias = -.0005; l.shadow.normalBias = .03; l.shadow.radius = 2.2; l.userData = { from, power: 3.6 }; g.userData.sun = l; g.add(l, new THREE.HemisphereLight("#ffd9b8", "#7a3018", .32));

  // A rust-red world with nobody on it either.
  const mars = world({ r: 118, sun: sun.toArray(), a: "#b97b50", b: "#75402a", c: "#dfbd97", d: "#3d2119", air: "#ffb58a", airPower: .95, bump: .8, spin: .003, tilt: .4, detail: 192, clouds: "#d6a878",
    height: "vec3 w = p + (fbm3(p * 2.2) - .5) * .5; float n = fbm(w * 3.2 + 2.); float cut = 1. - abs(noise(w * 2.6 + 9.) * 2. - 1.); float grit = fbm(p * 26.); return n * .62 - pow(cut, 9.) * .13 + grit * .05 + ridge(w * 6.) * .09;",
    land: "c = mix(uB, uA, smoothstep(.36, .62, h)); c = mix(c, uD, smoothstep(.42, .28, h) * .8); c = mix(c, uC, smoothstep(.56, .74, h) * .55); float dune = noise(vec3(p.x * 60., p.y * 240., p.z * 60.) + fbm3(p * 11.) * 7.); c *= .84 + dune * .32; float cap = smoothstep(.9, .95, abs(p.y) + (noise(p * 14.) - .5) * .08); c = mix(c, vec3(.72, .63, .56), cap * .9); c = mix(c, uC, smoothstep(.5, .8, fbm3(p * vec3(2., 5., 2.) + vec3(uT * .004, 0., 0.) + 20.)) * .35);" });
  mars.position.set(64, -128, -150); sky.add(mars);
  const moon = world({ r: 5, sun: sun.toArray(), a: "#a08a7a", b: "#4c3f3a", air: "#ffb48a", airPower: .1, bump: 3.2, spin: .01, detail: 64, height: "return fbm(p * 5.) - smoothstep(.6, .75, noise(p * 6.)) * .4;", land: "c = mix(uB, uA, smoothstep(.1, .7, h));" }); moon.position.set(-86, 52, -230); sky.add(moon);

  // ---- What it's made of ----
  const pale = gloss("#f1eee6", { roughness: .42, clearcoat: .25 }, { wear: .7, grime: .5, scale: .4 }), hull = metal("#d4d2cb", .25, .5, {}, { wear: .8, grime: 1, scale: .35 }), grey = metal("#7b818c", .65, .42, {}, { wear: .7, grime: .7 }), dark = metal("#272a33", .7, .48), deck = metal("#a7adb8", .35, .42, {}, { wear: .5, grime: .45, scale: .4 }), rust = gloss("#e2622a", { roughness: .4 }, { wear: .8, grime: .6 }), foil = metal("#d09a4c", 1, .32, {}, { wear: .2, grime: .9, scale: 1.4 }), rubber = metal("#2b2e37", .1, .7, {}, { grime: .3 }), white = new THREE.MeshBasicMaterial({ color: "#fff" }), soil = metal("#2c1a12", 0, 1);
  const glass = new THREE.MeshPhysicalMaterial({ color: "#cfe4ff", metalness: 0, roughness: .03, transparent: true, opacity: .07, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });

  /*
    One thirteenth of the corridor, drawn thirteen times: deck, walls, a big
    window on the left, a tall one at each joint on the right, sky overhead.
  */
  const slot = new THREE.Group(), put = (m, r, a, z, size, turn = 0) => slot.add(mesh(BOX, m, spot(r, a, z), [0, 0, a + turn], size)), bend = (m, ...x) => slot.add(new THREE.Mesh(arc(...x), m));
  const J = .055, side = HALF - J, eye = .15;                      // half a joint window, half a wall panel, half a big window
  bend(rubber, R, R + .1, -.72, .72 + LANE, -HALF, HALF); bend(dark, R + .1, R + .3, -2.7, 2.7, -HALF, HALF);
  for (let k = 0; k < 4; k++) { const a = lerp(-HALF, HALF, (k + .5) / 4), w = HALF / 4 - .006; [[-2.4, -1.62], [-1.56, -.78], [1.18, 1.76], [1.82, 2.4]].forEach(([x, y]) => bend(deck, R - .035, R + .1, x, y, a - w, a + w)); for (let j = 0; j < 7; j++) bend(dark, R - .012, R + .01, -.62, 1.02, a - w + j * w / 3.4, a - w + j * w / 3.4 + .006); }
  // Right: panels, lockers, a trough of seedlings that somehow made it, pipes and a rail.
  bend(pale, TOP, 8.62, -2.7, -WIDE, -HALF, HALF); bend(pale, 10.32, R, -2.7, -WIDE, -HALF, HALF); bend(pale, 8.62, 10.32, -2.62, -WIDE + .02, -side, side); bend(dark, 8.66, 10.28, -2.66, -WIDE + .035, -.165, .165); bend(rust, 10.36, 10.45, -2.42, -WIDE + .02, -side, side);
  [-1, 1].forEach((s) => { put(grey, 9.47, s * (side + .006), -2.36, [.09, 1.86, .16]); }); bend(grey, 8.52, 8.62, -2.44, -2.26, HALF - J - .01, HALF + J + .01); bend(grey, 10.3, 10.42, -2.44, -2.2, HALF - J - .01, HALF + J + .01);
  bend(pale, 10.52, R, WIDE * -1, -2.02, -side + .01, side - .01); bend(soil, 10.5, 10.56, -2.36, -2.07, -side + .03, side - .03); bend(rust, 10.5, 10.58, -2.05, -2.0, -side + .01, side - .01);
  for (let k = 0; k < 6; k++) put(k % 3 ? grey : pale, 10.78, lerp(-side + .03, side - .03, k / 5), -2.0, [.5, .34, .04]);
  [[8.1, .05, grey], [8.24, .035, rust], [8.35, .03, dark]].forEach(([r, w, m]) => bend(m, r - w, r + w, -2.34 - w, -2.34 + w, -HALF, HALF)); for (let k = 0; k < 5; k++) put(dark, 8.24, lerp(-HALF, HALF, (k + .5) / 5), -2.35, [.05, .5, .12]);
  // Left.
  bend(pale, TOP, 8.55, WIDE, 2.7, -HALF, HALF); bend(pale, 10.15, R, WIDE, 2.7, -HALF, HALF); [-1, 1].forEach((s) => { bend(pale, 8.55, 10.15, WIDE, 2.7, s > 0 ? eye : -HALF, s > 0 ? HALF : -eye); put(grey, 9.35, s * eye, 2.4, [.08, 1.7, .2]); }); bend(grey, 8.48, 8.56, 2.28, 2.46, -eye, eye); bend(grey, 10.14, 10.24, 2.22, 2.46, -eye, eye); bend(rust, 10.42, 10.5, 2.385, 2.42, -HALF, HALF);
  bend(grey, 10.5, R, 2.06, WIDE, -.12, .12); bend(pale, 10.44, 10.5, 2.0, WIDE, -.125, .125); [.17, -.17].forEach((a) => put(dark, 10.4, a, 2.28, [.5, 1.1, .2])); bend(grey, 8.2, 8.3, 2.26, 2.36, -HALF, HALF);
  // Overhead: panels either side of a strip of sky, ribs where the pieces join.
  [-1, 1].forEach((s) => { const [a, b] = s < 0 ? [-2.7, -1.5] : [1.5, 2.7]; bend(pale, TOP - .24, TOP, a, b, -HALF, HALF); bend(grey, TOP - .02, TOP + .1, s < 0 ? -1.63 : 1.5, s < 0 ? -1.5 : 1.63, -HALF, HALF); for (let k = 0; k < 3; k++) put(k === 1 ? dark : pale, TOP + .05, (k - 1) * .15, s * 2.02, [.95, .1, .6]); });
  [-1, 1].forEach((s) => { const a = HALF + s * (J + .022); bend(grey, TOP - .1, TOP + .2, -WIDE, WIDE, a - .012, a + .012); bend(grey, TOP, R, WIDE - .17, WIDE, a - .012, a + .012); bend(grey, TOP, R, -WIDE, -WIDE + .17, a - .012, a + .012); }); bend(hull, TOP - .24, TOP - .1, -1.5, 1.5, -.012, .012);
  // Outside: a heavy box of plating with everything bolted to it.
  bend(hull, R + .3, R + .62, -2.86, 2.86, -HALF + .012, HALF - .012); bend(dark, R + .2, R + .4, -2.8, 2.8, -HALF, HALF);
  [-1, 1].forEach((s) => { const [a, b] = s < 0 ? [-2.86, -2.7] : [2.7, 2.86], open = s < 0 ? null : eye; bend(hull, 10.2, R + .3, a, b, -HALF + .01, HALF - .01); bend(hull, TOP - .24, 8.5, a, b, -HALF + .01, HALF - .01); if (open) [-1, 1].forEach((k) => bend(hull, 8.5, 10.2, a, b, k > 0 ? open + .02 : -HALF + .01, k > 0 ? HALF - .01 : -open - .02)); else bend(hull, 8.5, 10.2, a, b, -side + .02, side - .02); });
  bend(rust, 10.24, 10.34, 2.84, 2.9, -HALF + .012, HALF - .012);
  for (let k = 0; k < 74; k++) { const z = rand(k + 1) > .5, a = lerp(-HALF, HALF, rand(k * 3 + 2)) * .92, r = z ? lerp(10.5, 11.4, rand(k + 7)) : R + .66, s = [.08 + rand(k + 3) ** 2 * .6, .05 + rand(k + 4) * .16, .05 + rand(k + 5) * .1], m = [hull, grey, dark, grey][k % 4]; if (z) put(m, rand(k + 9) > .6 ? lerp(7.75, 8.4, rand(k + 8)) : r, a, 2.9, s); else put(m, r, a, lerp(-2.7, 2.7, rand(k + 6)), [s[0], s[2], s[1] * 3]); }
  put(hull, R + .95, 0, 0, [3.5, .62, 3.9]); put(grey, R + 1.3, 0, 0, [2.7, .16, 3]); [-1, 1].forEach((s) => { put(dark, R + 1.0, s * .115, 0, [.16, .7, 4.1]); put(foil, R + .9, 0, s * 2.15, [2.3, .5, .5]); }); for (let k = 0; k < 5; k++) put(dark, R + 1.4, (k - 2) * .045, 0, [.1, .08, 2.6]);
  const solid = bake(slot).map(([m, geometry]) => { const s = throws(swarm(geometry, m, N, (i, o) => { o.rotation.z = -(i + .5) * SLOT; })); ring.add(s); return s; }), tinted = solid.filter((s) => [pale, deck, grey].includes(s.material));
  tinted.forEach((s) => { for (let i = 0; i < N; i++) s.setColorAt(i, col("#fff")); });
  const panes = new THREE.Group(); [[TOP - .16, TOP - .14, -1.5, 1.5, -HALF, HALF], [8.55, 10.15, 2.56, 2.58, -eye, eye], [8.62, 10.32, -2.56, -2.54, HALF - J, HALF + J]].forEach((x) => panes.add(new THREE.Mesh(arc(...x), glass)));
  bake(panes).forEach(([m, geometry]) => { const s = swarm(geometry, m, N, (i, o) => { o.rotation.z = -(i + .5) * SLOT; }); s.renderOrder = 2; ring.add(s); });
  // Its lights: along the ceiling, along the floor, and the glow behind each screen.
  const strips = (list) => { const t = new THREE.Group(); list.forEach((x) => t.add(new THREE.Mesh(arc(...x), white))); const s = swarm(bake(t)[0][1], white, N, (i, o) => { o.rotation.z = -(i + .5) * SLOT; }); for (let i = 0; i < N; i++) s.setColorAt(i, col("#000")); ring.add(s); return s; };
  const over = strips([[TOP + .1, TOP + .125, -1.71, -1.64, -HALF + .03, HALF - .03], [TOP + .1, TOP + .125, 1.64, 1.71, -HALF + .03, HALF - .03], [8.6, 8.63, 2.25, 2.3, -eye + .01, eye - .01]]), under = strips([[R - .06, R - .02, -.76, -.72, -HALF, HALF], [R - .06, R - .02, 1.12, 1.16, -HALF, HALF]]), halo = strips([[8.6, 8.66, -2.37, -2.34, -.16, .16], [10.28, 10.34, -2.37, -2.34, -.16, .16], [10.44, 10.46, -2.03, -1.99, -side + .02, side - .02]]), lamps = strips([[8.44, 8.49, 2.87, 2.91, -eye, eye], [R + .5, R + .54, 2.87, 2.91, -HALF * .8, HALF * .8]]);
  // Contact plates in the deck. His weight on one is what wakes the module.
  const plate = throws(swarm(new THREE.CylinderGeometry(.36, .4, .05, 40), metal("#c8ced9", .9, .25), N, (i, o) => { const a = -(i + .5 - .02) * SLOT; o.position.set(...spot(R - .02, a, LANE)); o.rotation.z = a; }), false), plateLit = swarm(new THREE.TorusGeometry(.42, .02, 8, 48).rotateX(Math.PI / 2), white, N, (i, o) => { const a = -(i + .5 - .02) * SLOT; o.position.set(...spot(R - .03, a, LANE)); o.rotation.z = a; }); for (let i = 0; i < N; i++) plateLit.setColorAt(i, col("#000")); ring.add(plate, plateLit);
  const leaf = new THREE.SphereGeometry(1, 8, 6), green = new THREE.MeshStandardMaterial({ color: "#fff", roughness: .6 }); const leaves = swarm(leaf, green, N * 40, (i, o) => { const s = Math.floor(i / 40), k = i % 40, a = -(s + .5) * SLOT + lerp(-side + .04, side - .04, Math.floor(k / 2) / 19), h = .05 + rand(i + 3) * .085; o.position.set(...spot(10.5 - h * .8, a + (rand(i) - .5) * .02, -2.2 + (rand(i + 5) - .5) * .16)); o.rotation.set((k % 2 ? 1 : -1) * .7, rand(i + 7) * 3, a + (rand(i + 2) - .5) * 1.2); o.scale.set(.026, h, .012); }); for (let i = 0; i < N * 40; i++) leaves.setColorAt(i, col(rand(i + 1) > .3 ? "#2f6b2a" : "#6a8f38")); ring.add(leaves);

  // ---- The screens, folded flat until he gets there ----
  const W = 3.05, H = W * 9 / 16, black = metal("#101218", .8, .35), steel = metal("#c9ced8", 1, .22), amber = "#ffb163", ice = "#8fd8ff";
  const screens = reel.map((item, i) => {
    const h = new THREE.Group(), arm = new THREE.Group(), face = new THREE.Group(), a = -(i + .5) * SLOT, tint = i % 2 ? amber : ice, strip = new THREE.MeshBasicMaterial({ color: "#000" }), body = new THREE.Group();
    h.position.set(...spot(9.43, a, -WIDE + .06)); h.rotation.z = a; arm.position.set(W / 2, 0, 0); face.position.set(-W / 2, 0, .12); arm.add(face); h.add(arm);
    body.add(block(black, [0, 0, -.06], [W + .14, H + .14, .09]), block(steel, [0, 0, -.12], [W * .5, H * .5, .06]), block(steel, [W / 2 + .03, 0, -.08], [.08, H * .9, .1])); [-1, 1].forEach((k) => body.add(block(steel, [W * .3, k * H * .3, -.12], [W * .4, .05, .05]))); bake(body, .012).forEach(([m, geometry]) => face.add(new THREE.Mesh(geometry, m)));
    face.add(mesh(BOX, strip, [0, -H / 2 - .1, -.02], [0, 0, 0], [W * .98, .022, .05])); const media = pictures(item, W, H, face, 0);
    const pulse = ripple(tint, 1.9, 1.6); pulse.position.set(...spot(R - .06, a + .02 * SLOT, LANE)); pulse.rotation.set(-Math.PI / 2, 0, 0); const flat = new THREE.Group(); flat.rotation.z = a; flat.position.copy(pulse.position); pulse.position.set(0, 0, 0); flat.add(pulse);
    const no = decal(1.1, .62, stencil(String(i + 1).padStart(2, "0"), "#f4efe4"), { px: 256, worn: .7, seed: i, power: 1.1 }), tag = new THREE.Group(); no.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tag.add(no); tag.position.set(...spot(R - .045, a + .12, -1.6)); tag.rotation.z = a + .12;
    const big = decal(1.3, .8, stencil(String(i + 1).padStart(2, "0"), "#23262e"), { px: 256, worn: .6, seed: i + 20 }), out = new THREE.Group(); out.add(big); out.position.set(...spot(10.8, a - .1, 2.93)); out.rotation.z = a - .1;
    ring.add(h, flat, tag, out); return { h, arm, media, strip, pulse, tag, out, tint: col(tint), on: 0 };
  });

  // ---- The switch: a stand by the foot of the lift, and one big button ----
  const DESK = -1.16, KNOB = [0, .5, .1], desk = new THREE.Group(), knob = new THREE.Group(), stand = new THREE.Group(), lip = glow("#ff6a2a", 0), cap = new THREE.MeshPhysicalMaterial({ color: "#c81e12", roughness: .28, clearcoat: 1, clearcoatRoughness: .12, emissive: "#ff3a18", emissiveIntensity: .1 }), tells = swarm(new THREE.CylinderGeometry(.0085, .0085, .012, 14), white, 7, (i, o) => { o.position.set(-.135 + i * .045, .06, -.115); });
  desk.position.set(0, -R, DESK); const top = new THREE.Group(); top.position.set(0, .43, .06); top.rotation.x = .42;
  stand.add(block(dark, [0, .025, 0], [.44, .05, .36]), block(grey, [0, .21, -.02], [.2, .36, .16]), block(rust, [0, .21, .062], [.1, .3, .012]), block(dark, [-.115, .2, -.02], [.03, .34, .1]), block(dark, [.115, .2, -.02], [.03, .34, .1]));
  [-.05, 0, .05].forEach((x, i) => stand.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, .1, -.1], [x * 1.6, .03, -.26], [x * 2.4 + .05, .03, -.6], [x * 2.4 + .05, .16, -.84]].map((p) => new THREE.Vector3(...p))), 30, .014 - i * .002, 10), i === 1 ? rust : rubber)));
  const slab = new THREE.Group(); slab.add(block(pale, [0, 0, 0], [.42, .075, .34]), block(dark, [0, .036, 0], [.38, .012, .3]), block(steel, [0, .042, -.115], [.33, .012, .034]), mesh(new THREE.TorusGeometry(.079, .013, 12, 56), steel, [0, .05, .04], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(.075, .08, .02, 48), dark, [0, .046, .04]), ...[-1, 1].flatMap((k) => [block(steel, [k * .165, .06, .04], [.014, .05, .2]), mesh(new THREE.CylinderGeometry(.012, .012, .02, 12), steel, [k * .18, .045, .13])]));
  [stand].forEach((q) => bake(q, .008).forEach(([m, geometry]) => desk.add(throws(new THREE.Mesh(geometry, m))))); bake(slab, .008).forEach(([m, geometry]) => top.add(throws(new THREE.Mesh(geometry, m)))); const ringDecal = decal(.25, .25, (q, w, h) => { q.translate(w / 2, h / 2); for (let k = 0; k < 20; k++) { q.fillStyle = k % 2 ? "#e8b13a" : "#12151f"; q.beginPath(); q.arc(0, 0, w * .49, k / 20 * TAU, (k + 1) / 20 * TAU); q.arc(0, 0, w * .37, (k + 1) / 20 * TAU, k / 20 * TAU, true); q.fill(); } }, { px: 512, worn: .4 }), word = decal(.2, .032, stencil("RESTART", "#f4efe4"), { px: 512, worn: .35, power: 1.3 }); ringDecal.rotation.x = word.rotation.x = -Math.PI / 2; ringDecal.position.set(0, .0435, .04); word.position.set(0, .0435, -.082);
  knob.position.set(0, .07, .04); knob.add(mesh(new THREE.CylinderGeometry(.056, .06, .034, 48), cap), mesh(new THREE.SphereGeometry(.0565, 48, 16, 0, TAU, 0, Math.PI / 2), cap, [0, .016, 0], [0, 0, 0], [1, .34, 1])); top.add(ringDecal, word, knob, tells, mesh(new THREE.TorusGeometry(.066, .005, 10, 56), lip, [0, .058, .04], [Math.PI / 2, 0, 0])); desk.add(top); ring.add(desk); for (let i = 0; i < 7; i++) tells.setColorAt(i, col("#000"));
  const beat = new THREE.Vector3(), press = ripple(ice, 3.4, 2.2); press.rotation.x = -Math.PI / 2; press.position.set(0, -R + .03, DESK + .2); ring.add(press);

  // ---- The axle: docking port, airlock, three spokes, and the long tail behind ----
  const core = new THREE.Group(), add = (...m) => core.add(...m), tube = (m, r0, r1, len, at, rot = [Math.PI / 2, 0, 0], seg = 40) => add(mesh(new THREE.CylinderGeometry(r0, r1, len, seg), m, at, rot)), hoop = (m, r, w, z) => add(mesh(new THREE.TorusGeometry(r, w, 10, 60), m, [0, 0, z]));
  tube(hull, 1.72, 1.72, 5.4, [0, 0, -.1]); tube(grey, 1.5, 1.72, .5, [0, 0, 2.85]); tube(dark, 1.9, 1.9, .5, [0, 0, 0]); [-2.2, -1.2, 1.2, 2.2].forEach((z) => hoop(grey, 1.74, .07, z)); hoop(rust, 1.75, .045, 1.75);
  tube(pale, .62, .8, .5, [0, 0, 3.2]); hoop(dark, .52, .1, 3.44); hoop(steel, .66, .035, 3.42);
  for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; add(block(k % 3 ? grey : hull, [Math.cos(a) * 1.76, Math.sin(a) * 1.76, -.9 + (k % 4) * .6], [.14, .42, .5], [0, 0, a])); }
  add(mesh(new THREE.TorusGeometry(.4, .07, 10, 40), steel, [0, 1.12, 3.1]), mesh(new THREE.CylinderGeometry(.4, .4, .1, 40), dark, [0, 1.12, 3.05], [Math.PI / 2, 0, 0])); [-.62, .62].forEach((x) => add(mesh(new THREE.CapsuleGeometry(.025, .6, 4, 8), rust, [x, 1.12, 3.22])));
  [0, 1, 2].forEach((k) => {
    const s = new THREE.Group(); s.rotation.z = k * TAU / 3; core.add(s); const y = (r) => [0, -r, 0];
    s.add(mesh(new THREE.CylinderGeometry(.62, .62, 6.1, 32), hull, y(4.7)), mesh(new THREE.CylinderGeometry(.82, .7, .6, 32), grey, y(1.95)), mesh(new THREE.CylinderGeometry(.7, .95, .5, 32), grey, y(7.45))); for (let j = 0; j < 7; j++) s.add(mesh(new THREE.TorusGeometry(.64, .04, 8, 40), j % 3 ? grey : rust, y(2.7 + j * .68), [Math.PI / 2, 0, 0]));
    [-1, 1].forEach((q) => { s.add(block(grey, [0, -4.7, q * .78], [.1, 5.6, .1]), block(dark, [q * .7, -4.7, 0], [.07, 5.7, .16])); for (let j = 0; j < 6; j++) s.add(block(grey, [0, -2.6 - j * .85, q * .7], [.07, .07, .24])); });
  });
  // The tail: a truss with tanks, solar wings, radiators, a dish, and an engine nobody's lit for years.
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => add(block(grey, [x * .55, y * .55, -10], [.1, .1, 15]))); for (let k = 0; k < 11; k++) { const z = -3 - k * 1.42; add(block(grey, [0, .55, z], [1.1, .07, .07]), block(grey, [0, -.55, z], [1.1, .07, .07]), block(grey, [.55, 0, z], [.07, 1.1, .07]), block(grey, [-.55, 0, z], [.07, 1.1, .07]), block(dark, [.55, 0, z - .7], [.05, 1.75, .05], [.87, 0, 0]), block(dark, [-.55, 0, z - .7], [.05, 1.75, .05], [-.87, 0, 0])); }
  [0, 1, 2, 3].forEach((k) => { const a = k * TAU / 4 + TAU / 8; add(mesh(new THREE.CapsuleGeometry(.62, 2.3, 10, 24), foil, [Math.cos(a) * 1.25, Math.sin(a) * 1.25, -5.4], [Math.PI / 2, 0, 0])); }); add(mesh(new THREE.SphereGeometry(1.15, 32, 24), hull, [0, 0, -13.4])); tube(dark, .5, 1.25, 2.2, [0, 0, -17.6], [-Math.PI / 2, 0, 0]); tube(hull, 1, 1, 1.4, [0, 0, -15.8]);
  const cellsMap = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 128; const q = c.getContext("2d"); q.fillStyle = "#0b1430"; q.fillRect(0, 0, 256, 128); for (let x = 0; x < 16; x++) for (let y = 0; y < 8; y++) { q.fillStyle = `hsl(${222 + rand(x * 9 + y) * 12} 62% ${15 + rand(x + y * 17) * 9}%)`; q.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); } q.fillStyle = "#b9893c"; for (let x = 0; x <= 256; x += 64) q.fillRect(x - 1, 0, 2, 128); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })(), cellMat = new THREE.MeshStandardMaterial({ map: cellsMap, metalness: .75, roughness: .24, envMapIntensity: 1.4 }); cellsMap.repeat.set(2, 1);
  [[-8.6, 1], [-8.6, -1], [-11.6, 1], [-11.6, -1]].forEach(([z, s]) => { add(block(grey, [s * 4.6, 0, z], [8.2, .1, .1])); for (let k = 0; k < 3; k++) add(block(grey, [s * (2.6 + k * 2.55), 0, z], [.07, .07, 2.5])); [0, 1, 2].forEach((k) => ring.add(throws(mesh(new THREE.BoxGeometry(2.4, .04, 2.3), cellMat, [s * (2.6 + k * 2.55), .05, z])))); }); [-1, 1].forEach((s) => add(block(pale, [0, s * 2.1, -14.2], [.05, 2.6, 1.8])));
  add(mesh(new THREE.SphereGeometry(1.7, 40, 14, 0, TAU, 0, .82), pale, [0, 1.6, -7.2], [2.5, 0, 0]), block(grey, [0, .95, -7.2], [.09, 1.1, .09])); hoop(steel, 10.2, .05, -3.02); hoop(steel, 9.3, .05, -3.02);
  bake(core).forEach(([m, geometry]) => ring.add(new THREE.Mesh(geometry, m)));
  const sign = decal(1.7, .3, stencil("QUIET RING", "#23262e"), { px: 512, worn: .5 }); sign.position.set(0, -1.1, 3.115); ring.add(sign);
  // Lights that run out from the axle when the power comes back, and the ones that guide you in.
  const runs = swarm(BOX, white, 3 * 12, (i, o) => { const k = i % 12, a = Math.floor(i / 12) * TAU / 3, r = 2.2 + k * .47; o.position.set(...spot(r, a, .645)); o.rotation.z = a; o.scale.set(.07, .26, .03); }), guide = swarm(BOX, white, 24, (i, o) => { const a = Math.floor(i / 6) * TAU / 4 + TAU / 8, r = .92 + (i % 6) * .12; o.position.set(Math.cos(a) * r, Math.sin(a) * r, 3.125); o.rotation.z = a; o.scale.set(.07, .025, .03); }); [runs, guide].forEach((s) => { for (let i = 0; i < s.count; i++) s.setColorAt(i, col("#000")); ring.add(s); });
  const claws = Array.from({ length: 6 }, (_, k) => { const a = k * TAU / 6, o = new THREE.Group(), q = new THREE.Group(); o.rotation.z = a; o.position.set(-Math.sin(a) * .7, Math.cos(a) * .7, 3.36); q.add(block(rust, [0, 0, .2], [.13, .07, .42]), block(dark, [0, -.07, .4], [.1, .12, .08])); o.add(q); ring.add(o); return q; });
  const lock = glow("#ffd9a8", 0); ring.add(mesh(new THREE.CircleGeometry(.36, 40), lock, [0, 1.12, 3.11]));
  // The lift, in the spoke that comes down between the last screen and the first.
  const lift = new THREE.Group(), liftLit = glow(ice, 2); lift.add(mesh(new THREE.CylinderGeometry(.55, .55, .06, 48), grey), mesh(new THREE.TorusGeometry(.55, .022, 8, 60), liftLit, [0, .03, 0], [Math.PI / 2, 0, 0])); lift.position.set(0, -R + .02, LANE);
  const well = new THREE.Group(); well.add(mesh(new THREE.CylinderGeometry(.74, .82, .5, 48, 1, true), new THREE.MeshStandardMaterial({ color: "#c4c8d0", metalness: .5, roughness: .4, side: THREE.DoubleSide }), [0, -TOP - .1, LANE]), mesh(new THREE.TorusGeometry(.8, .035, 10, 60), liftLit, [0, -TOP - .36, LANE], [Math.PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(.74, 40), new THREE.MeshBasicMaterial({ color: "#020203" }), [0, -TOP - .02, LANE], [Math.PI / 2, 0, 0])); [-.5, .5].forEach((x) => well.add(block(steel, [x, -(R + TOP) / 2 - .1, LANE + .62], [.05, R - TOP - .3, .05]))); ring.add(lift, well);

  // The second ring turns the other way, so the whole thing holds its heading.
  const other = new THREE.Group(), o2 = new THREE.Group(); [9.35, 10.15].forEach((r) => o2.add(mesh(new THREE.TorusGeometry(r, .09, 10, 160), hull, [0, 0, -3.35]), mesh(new THREE.TorusGeometry(r, .06, 8, 160), grey, [0, 0, -4.05]))); for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; o2.add(mesh(BOX, k % 2 ? grey : dark, spot(9.75, a, k % 2 ? -3.35 : -4.05), [0, 0, a + (k % 4 < 2 ? .5 : -.5)], [.08, .95, .08]), mesh(BOX, grey, spot(k % 2 ? 9.35 : 10.15, a, -3.7), [0, 0, a], [.06, .06, .7])); if (k % 8 === 0) o2.add(mesh(BOX, foil, spot(9.75, a, -3.8), [0, 0, a], [1.1, .85, .9]), mesh(BOX, hull, spot(9.75, a, -4.35), [0, 0, a], [.7, .6, .3])); }
  bake(o2).forEach(([m, geometry]) => other.add(new THREE.Mesh(geometry, m))); const beads = swarm(new THREE.SphereGeometry(.09, 12, 8), white, 48, (i, o) => { const a = i / 48 * TAU; o.position.set(...spot(10.32, a, -3.35)); }); for (let i = 0; i < 48; i++) beads.setColorAt(i, col("#000")); other.add(beads); ring.add(other);

  // The seal that blew, what's still coming out of it, and the burners that finally stop it.
  const torn = -8.5 * SLOT, spray = leak(R + .4, torn), plume = jet(9, 2.6, "#ffe2c4"), burners = [0, 1, 2, 3].map((k) => { const b = jet(6.4, 1.25, "#8fc4ff"), a = (k + .3) * TAU / 4; b.position.set(...spot(R + .5, a, 2.2)); b.rotation.z = a - Math.PI / 2; const f = flare("#bfe0ff", 5, 0, .6); f.position.copy(b.position); ring.add(b, f); return { b, f }; });
  plume.position.set(...spot(R + .3, torn, 1.6)); plume.rotation.z = torn + Math.PI / 2 + .42; ring.add(spray, plume);
  const shards = new THREE.Group(); for (let k = 0; k < 16; k++) { const a = torn + (rand(k) - .5) * .3, o = block(k % 3 ? hull : dark, spot(R + .45 + rand(k + 4) * .75, a, 1.2 + rand(k + 8) * 1.7), [.5 + rand(k + 1) * .7, .05, .3 + rand(k + 2) * .5]); o.rotation.set(rand(k + 5) * 2 - 1, rand(k + 6) * 2 - 1, a + rand(k + 7) * 1.6 - .8); shards.add(o); } bake(shards).forEach(([m, geometry]) => ring.add(throws(new THREE.Mesh(geometry, m))));
  const crown = flare("#ffc48a", 42, 0, .7); crown.position.set(...off(0, 0, 0)); const waves = [0, 1, 2].map(() => { const w = ripple("#ffbf8a", 60, 1.5); w.position.set(...off(0, 0, 1)); g.add(w); return w; }); g.add(crown);
  // Bits of it, floating along with it.
  const junk = throws(swarm(BOX, hull, 70, (i, o) => { const a = rand(i) * TAU, r = 13.5 + rand(i + 3) * 15; o.position.set(Math.cos(a) * r, Math.sin(a) * r, (rand(i + 6) - .4) * 34); o.rotation.set(i, i * 2, i * 3); o.scale.set(.1 + rand(i + 1) ** 3 * .9, .04 + rand(i + 2) * .1, .1 + rand(i + 4) ** 2 * .6); })); sky.add(junk);
  const door = mouth(9, "#ff9a5c"), OUT = -238; door.position.set(0, 0, OUT); g.add(door);
  // Indoor light: one over him, one for what spills off the screen.
  const lamp = new THREE.PointLight("#fff1de", 0, 9, 1.5), spill = new THREE.PointLight(ice, 0, 7, 1.6); lamp.position.set(...off(1.9, -8.5, -.9)); spill.position.set(...off(-.7, -9.5, -.7)); g.add(lamp, spill);
  const puffs = Array.from({ length: 4 }, (_, i) => { const f = flare("#dff1ff", .9, 0, 0); f.userData.at = new THREE.Vector3(i % 2 ? 2 : -2, i < 2 ? .16 : -.16, .55); g.add(f); return f; });

  // ---- When ----
  const LIT = when(24.4), then = (s) => DOWN + (s - LAND) / SET * (RUN - DOWN), REEL = [...film(AT), { id: 9, from: then(LAND + 2.35), to: then(LAND + 4.15), hard: true, wide: .22, fov: 36, keys: [[then(LAND + 2.35), ...off(-.86, -9.86, -1.62), ...off(.05, -10.42, -.93)], [then(LAND + 4.15), ...off(-.68, -9.94, -1.52), ...off(.04, -10.46, -.96)]] }], still = turner(), whirl = turner(), held = (t) => matched(t) * (1 - smooth(.935, .968, t));
  // How many screens round he is: he slows for each one, and never quite stops.
  const pass = (t) => { const c = clamp((t - FROM) / (TO - FROM)) * (N - 1), k = Math.floor(c), x = c - k; return k + lerp(x, x * x * (3 - 2 * x), .72); };
  const lap = (t) => (t < FROM ? smooth(RUN, FROM, t) * (.5 - AHEAD) : t <= TO ? .5 - AHEAD + pass(t) : lerp(N - .5 - AHEAD, N, smooth(TO, .832, t)));
  const at = (c) => FROM + (c / (N - 1)) * (TO - FROM);
  const inside = (t) => t > .2665 && t < .8545, room = { at: off(.3, -9.5, .3), t: .55, env: .9, dark: 0, inside: (t) => (inside(t) ? 1 : 0) };
  const tone = new THREE.Color(), dim = new THREE.Color(), q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), aim = new THREE.Vector3(); let last = null, turned = 0, base = 0, back = 0, was = null, pace = 0, gait = 0, tread = 0, dir = 1, aimYaw = Math.PI / 2;
  const bump_ = (s) => smooth(PRESS - .1, PRESS + .04, s) * (1 - smooth(PRESS + .1, PRESS + .7, s)); const eased = (a, b, t) => smooth(a, b, t);
  const cues = [{ at: .03, name: "derelict" }, { at: when(.1), name: "tumble" }, { at: when(ROLL[0]), name: "rcs", n: 0 }, { at: when(12.1), name: "rcs", n: 1 }, { at: when(13.3), name: "rcs", n: 2 }, { at: when(TOUCH), name: "clamp" }, { at: when(BURN[0]), name: "burn" }, { at: .1985, name: "wheelOn" }, { at: .204, name: "hatch", back: .222 }, { at: .24, name: "airlock" }, { at: .266, name: "lift", back: .29 }, { at: .291, name: "land" }, { at: then(PRESS), name: "restart" }, ...reel.slice(1).map((_, i) => ({ at: at(i + .5), name: "unfold", n: i + 1 })), { at: .833, name: "lift", back: .85 }, { at: .855, name: "ignite" }, { at: .857, name: "airlock" }, { at: .868, name: "hatchShut", back: .878 }, { at: .879, name: "unclamp" }, { at: .902, name: "onair" }, { at: .919, name: "flyby" }];

  return {
    group: g, outside: sky, door, nebula: { a: "#24120a", b: "#7a3a1c", c: "#ffcf9a", dark: "#010103", seed: 23.4, density: .24, lane: .5 }, grade: { lift: [.012, .006, .004], gain: [1.04, 1, .95], sat: 1.02, con: .2 }, env: .75, catch: .966, parks: [[.19, .8795]], legs: false, room,
    path: [key(0, HOME), key(.05, off(.5, .3, 54)), key(.098, off(0, .1, 34)), ...APPROACH.map(([s, z]) => key(when(s), off(0, .045, z), 0, 1)), key(.879, [0, .045, DOCK], 0, 1), key(.9, off(0, .4, 15), 0, 1), key(.909, off(0, 1.9, 14), 0, .7), key(.93, off(0, 4.5, 1), 0, 0), key(.946, off(0, 4.7, -14)), key(.966, off(0, 2.6, -46)), key(1, [HOME[0], HOME[1], OUT + 9 * 1.06 + HOME[2]])],
    film: REEL, clock: (t) => (t >= DOCKING && t < RUN ? film_(t) : null),
    shots: [[.045, 10, 4, 50, 0, 0, 0], [.1, 1.6, 1.3, 40, 0, 0, 0], [.2, 3.9, 1.6, 8.6, 0, .3, 4], [.222, 3.1, 1.9, 7, 0, .7, 4.1], [.243, 3.3, .1, 5.6, 0, -.9, 3], [.255, 3, -4, 3.1, 0, -7, .4], [.2665, 2.3, -7.4, .55, -.8, -10, .1], [.278, 2.5, -9, .8, -1.2, -10, -.2], [.3, 3.3, -9.86, 1.4, -1.7, -9.42, -1.0], [.832, 3.3, -9.86, 1.4, -1.7, -9.42, -1.0], [.844, 2.5, -9, .8, -.7, -8.9, .1], [.8545, 2.3, -7.4, .55, -.4, -5, .5], [.866, 3.4, -2.4, 6.2, 0, -.1, 4], [.88, 4, 1.7, 9.4, 0, .3, 4.6], [.902, 7, 3.4, 31, 0, 0, 2], [.909, 6.6, 3.8, 29, 0, .6, 2], [.922, 1.8, 5.4, 17, 0, 4, 0], [.946, .3, 5.6, -7, 0, 4.6, -22]].map(([t, a, b, c, d, e, f]) => [t, ...off(a, b, c), ...off(d, e, f)]),
    hold: [[.04, .1, .946, .962]], get back() { return back; }, focus: () => aim, takes: [[DOCKING, RUN, LAND + SET, [[DOCKING, 0], [DOCKED, LONG], [DOWN, LAND], [RUN, LAND + SET]]], [.804, .945, 10]], gentle: [[RUN, .804, 13.5]], cues,
    span: (t) => (inside(t) ? 14 : Math.max(15, 60 * (1 - smooth(0, .15, t)) + 60 * smooth(.93, .96, t))), radius: (t) => (inside(t) ? .55 : t < .06 || t > .95 ? 0 : 1),
    clipAt: (t) => clamp(Math.round(lap(t) - .5 + AHEAD), 0, N - 1), clips: () => screens.map((s) => s.media.some((m) => m.texture)),
    update(t, time, { live }) {
      const dt = last === null || calm ? 0 : clamp(time - last, 0, .05); last = time;
      const k = held(t), speed = t < .3 ? rate(t) : lerp(.17, .3, smooth(.85, .9, t)), P = lap(t), A = P * SLOT, coast = speed * (ROLL[1] - ROLL[0]) / 2, free = still(1 - k, speed * dt, coast), out = whirl(k, -speed * dt, -coast), shot = REEL.find((f) => t >= f.from && t < f.to), away = !!shot?.world, c = P - .5 + AHEAD, home = inside(t);
      turned = A; base = away ? -out : 0; ring.rotation.z = free + A + base; sky.rotation.z = out + A + base; this.blur = home || t > .95 ? null : { axle: AT, sky: away ? 0 : -k * speed * .017, ring: (away ? 1 : 1 - k) * speed * .017 };
      const loose = t < .3 ? 1 - smooth(BURN[0], BURN[0] + 1.4, seconds(t)) : 0, burn = t < .3 ? smooth(BURN[0], BURN[0] + .25, film_(t)) * (1 - smooth(BURN[1] - 2.2, BURN[1], film_(t))) : 0; spray.set(calm ? loose * .6 : loose, speed); plume.set(loose * 2); burners.forEach(({ b, f }, i) => { const p = burn * (calm ? 1 : .86 + Math.sin(time * 53 + i * 2) * .14); b.set(p * 1.7); f.material.uniforms.uP.value = p * .9; }); from.copy(sun).applyAxisAngle(Z, sky.rotation.z); [mars, moon].forEach((p) => { p.uniforms.uSun.value.copy(from); p.update(time); });
      const scene = g.parent; if (scene?.isScene) { scene.backgroundRotation.set(0, 0, sky.rotation.z); if (!home) scene.environmentRotation.set(0, 0, sky.rotation.z); else scene.environmentRotation.set(0, 0, 0); }
      this.stars && (this.stars.rotation.z = sky.rotation.z); other.rotation.z = calm ? .4 : -time * .16; door.position.z = t > .86 ? OUT : 9e3;
      // A phone looks straight at whatever the moment is about, from a little further back.
      const lapping = smooth(.29, .302, t) * (1 - smooth(.832, .84, t)); back = lapping * .5 + (home ? 0 : smooth(.04, .1, t) * 6 * (1 - smooth(.15, .19, t)) + smooth(.88, .9, t) * 12 * (1 - smooth(.91, .93, t))); aim.set(...off(lerp(0, -1.75, lapping), t < .24 || t > .868 ? 0 : lerp(-9.7, -9.55, lapping), home ? lerp(.3, -1.2, lapping) : 3.4));

      // Power: none, then the emergency lights; then he presses it, and round it goes, one module after another.
      const s0 = film_(t), down_ = smooth(PRESS - .14, PRESS, s0) * (1 - .55 * smooth(PRESS + .3, PRESS + .55, s0)), won = smooth(PRESS + .05, PRESS + .3, s0); knob.position.y = .07 - down_ * .02; cap.emissiveIntensity = lerp(calm ? .5 : .25 + .45 * (Math.sin(time * 4.4) * .5 + .5) ** 2, 2.2, bump_(s0)) * (1 - won * .75); lip.color.set(won > .5 ? "#59ffb0" : "#ff6a2a").multiplyScalar(won > .5 ? 3 : (calm ? 1.2 : .5 + 1.6 * (Math.sin(time * 4.4) * .5 + .5) ** 2) * (t > LIT ? 1 : 0)); press.set(clamp((s0 - PRESS) / 1.5) * .999); for (let i = 0; i < 7; i++) tells.setColorAt(i, tone.set(s0 > PRESS + .15 + i * .07 ? "#59ffb0" : "#ff5a1e").multiplyScalar(s0 > PRESS + .15 + i * .07 ? 2.6 : t > LIT && i < 2 ? 1.4 : .05)); tells.instanceColor.needsUpdate = true;
      const power = t < LIT ? 0 : 1, blink = calm ? 1 : .75 + Math.sin(time * 2.2) * .25, all = smooth(.893, .904, t); let lit = 0;
      screens.forEach((s, i) => {
        const x = c - i, on = clamp((s0 - PRESS - .16 - i * .21) / .42), flick = on > 0 && on < 1 && !calm ? (Math.sin(time * 61 + i * 9) > -.1 ? 1 : .25) : 1, wide = smooth(-.62, -.16, x) * (1 - smooth(.22, .62, x)); s.on = on; lit += on; s.arm.rotation.y = wide * .84 * smooth(.5, 1, on);
        roll(s.media, live && t > .2 && t < .93 && x > -2.7 && x < 1.5, on, calm); s.strip.color.copy(s.tint).multiplyScalar(on * 2.4); s.h.visible = !home || Math.abs(x) < 4 || Math.abs(x) > N - 3; s.tag.visible = home && Math.abs(x) < 4; s.out.visible = !home; s.pulse.set(clamp((x + .53) / .55) * .999);
        const wave = power * smooth(LIT + .004, LIT + .02, t);
        tone.set("#ff5a1e").multiplyScalar(wave * (1 - on) * blink * .85).add(dim.copy(s.tint).multiplyScalar(on * 2.2 * flick)); under.setColorAt(i, tone); plateLit.setColorAt(i, tone.multiplyScalar(1.2)); over.setColorAt(i, tone.set("#fff2df").multiplyScalar(on * flick * 3.2 + wave * .05)); halo.setColorAt(i, tone.copy(s.tint).multiplyScalar(on * flick * 2.6));
        lamps.setColorAt(i, tone.set("#ff5a1e").multiplyScalar(wave * (1 - on) * blink * .6).add(dim.set("#ffd9a8").multiplyScalar(on * (2.2 + all * 1.4)))); const e = .34 + .66 * on * flick; tone.setRGB(e, e, e); tinted.forEach((m) => m.setColorAt(i, tone));
      });
      [under, plateLit, over, halo, lamps, ...tinted].forEach((m) => { m.instanceColor.needsUpdate = true; });
      for (let i = 0; i < 36; i++) { const f = smooth(LIT + (i % 12) * .0008, LIT + (i % 12) * .0008 + .003, t); runs.setColorAt(i, tone.set("#ffc890").multiplyScalar(f * 2 + f * all * Math.max(0, Math.sin(time * 6 - (i % 12) * .8)) * 3)); } runs.instanceColor.needsUpdate = true;
      const near = smooth(.05, .12, t), hold = t >= when(TOUCH) && t < .879; for (let i = 0; i < 24; i++) guide.setColorAt(i, tone.set(hold ? "#59ffb0" : "#ff4a2a").multiplyScalar(near * (hold ? 2 : calm || (time * 5 + 6 - (i % 6)) % 6 < 2 ? 3 : .4))); guide.instanceColor.needsUpdate = true;
      for (let i = 0; i < 48; i++) beads.setColorAt(i, tone.set("#ffb878").multiplyScalar(power * (.5 + all * 3 * Math.max(0, Math.sin(time * 5 + i * .52))))); beads.instanceColor.needsUpdate = true;
      const grip = smooth(when(TOUCH - .25), when(TOUCH + .12), t) * (1 - smooth(.8755, .8795, t)); claws.forEach((o) => { o.rotation.x = lerp(-1.05, .3, grip); });
      const open = Math.max(smooth(.226, .234, t) * (1 - smooth(.246, .252, t)), smooth(.852, .857, t) * (1 - smooth(.868, .874, t))); lock.color.set("#ffd9a8").multiplyScalar(.03 + power * .25 + open * 2.6);
      // The lift waits on the deck once it has brought him down.
      const down = t < .28 ? 0 : 1, y = t < .5 ? lerp(-TOP + .25, -R + .02, smooth(.267, .291, t)) : lerp(-R + .02, -TOP + .25, smooth(.834, .852, t)); lift.position.y = y; liftLit.color.set(ice).multiplyScalar(power * (1.2 + down * .6));
      const share = lit / N, near2 = clamp(1 - Math.abs(c - Math.round(c)) * 1.2); room.env = .3 + 1.05 * smooth(0, .2, share); const here = home ? 1 : 0, s = screens[clamp(Math.round(c), 0, N - 1)]; lamp.intensity = here * (3 + 9 * smooth(0, .12, share)); spill.intensity = here * s.on * near2 * 9; spill.color.copy(s.tint).lerp(tone.set("#fff"), .45);
      crown.material.uniforms.uP.value = all * (1 - smooth(.94, .96, t)) * (.4 + Math.sin(time * 4) * .05); waves.forEach((m, i) => m.set(all ? ((time * .3 + i / 3) % 1) * all : 0));
    },
    act(t, time, { ship, pilot, play }) {
      const h = ship.group, sec = seconds(t), s0 = film_(t);
      // Seen from outside, it's the ship that's turning.
      if (base) { q.setFromAxisAngle(Z, base); h.position.sub(ring.position).applyQuaternion(q).add(ring.position); h.quaternion.premultiply(q); }
      // Clamped on, it goes round with everything else.
      if (t > .3 && t < .84 && turned) { v.copy(h.position).sub(ring.position).applyAxisAngle(Z, turned); h.position.copy(ring.position).add(v); h.quaternion.premultiply(q.setFromAxisAngle(Z, turned)); }
      h.updateMatrixWorld(true);
      const jets = Math.max(smooth(ROLL[0] - .6, ROLL[0], sec) * (1 - smooth(ROLL[1] - .5, ROLL[1], sec)) + smooth(18.2, 18.5, sec) * (1 - smooth(TOUCH - .3, TOUCH, sec)) * .6, smooth(.879, .882, t) * (1 - smooth(.897, .901, t))), first = sec < 12.6 || t > .8; puffs.forEach((f, i) => { const mine = t > .8 ? true : first ? i === 0 || i === 3 : i === 1 || i === 2; h.localToWorld(f.position.copy(f.userData.at)); f.material.uniforms.uP.value = mine ? jets * (Math.sin(time * 23 + i) > .1 || calm ? 1.7 : .15) : 0; });
      ship.hatch(Math.max(smooth(.204, .221, t) * (t < .5 ? 1 : 0), t > .5 ? 1 - smooth(.868, .878, t) : 0), time);

      const dt = was === null ? 0 : clamp(time - was.time, .001, .1), P = lap(t), go = was === null || Math.abs(P - was.P) > .6 ? 0 : (P - was.P) * SLOT * R; was = { time, P }; pace += ((dt ? go / dt : 0) - pace) * (dt ? 1 - Math.exp(-dt * 7) : 0);
      // Out of the seat, and with no weight at the axle, a push is enough: up and over to the airlock.
      const floated = (u) => { const up = clamp(u / .3); pilot.board(h, 1 - up * .22, time); if (u <= .3) return; const k = smooth(.3, 1, u), p = pilot.group; w.set(...off(0, .82, 3.2)); v.copy(p.position); p.position.lerpVectors(v, w, k); p.position.y += Math.sin(k * Math.PI) * .42; p.rotation.set(-1.15 * Math.sin(k * Math.PI * .8), Math.sin(k * 3) * .3, Math.sin(k * 2.4) * .22); p.scale.setScalar(SIZE * lerp(1, .8, smooth(.8, 1, k))); pilot.pose({ lean: .1, left: [lerp(.5, 2.5, k), .25, .35], right: [lerp(.5, 2.1, k), .3, .5], crouch: .28, jet: smooth(.02, .2, k) * smooth(.6, .3, k), head: [-.35 * k, 0] }, time); p.visible = u < .985; };
      if (t < .214) return; if (t < .25) return floated((t - .214) / .034); if (t > .875) return; if (t > .8545) return floated(1 - (t - .8545) / .0205);
      // In the ring.
      if (s0 >= LAND && t < RUN) {
        // Over to the switch. A look at what's dead, a hand up, and down on it.
        const p = pilot.group, z0 = DESK + KNOB[2] + .24, k = smooth(LAND, LAND + 1.75, s0), z = lerp(LANE, z0, k), far = (LANE - z0) * k, going = smooth(0, .12, k) * smooth(1, .88, k), up = smooth(LAND + 2.3, LAND + 2.95, s0) * (1 - smooth(PRESS + .75, PRESS + 1.35, s0)), hit = smooth(PRESS - .14, PRESS, s0), look = smooth(LAND + 1.6, LAND + 2, s0) * (1 - smooth(LAND + 2.4, LAND + 2.8, s0)), after = smooth(PRESS + .8, PRESS + 1.3, s0), round = smooth(PRESS + 2.5, PRESS + 3.6, s0);
        pace = 0; dir = 1; aimYaw = Math.PI / 2 * (1 - smooth(LAND, LAND + .5, s0) + round); p.visible = true; p.scale.setScalar(TALL); p.position.set(AT[0], AT[1] - R + .012, AT[2] + z); pilot.face(aimYaw);
        pilot.pose({ walk: pilot.amble(far * SIZE / TALL + round * .24, play, "corridor"), stride: Math.max(going, Math.sin(round * Math.PI) * .45), lean: .13 * up + hit * up * .06, left: [.1, .1, .3], right: [.1, .1, .3], head: [look * .34 - up * .2 + after * .2, after * (Math.sin((s0 - PRESS - 1) * 1.7) * .7) * (1 - round)] }, time);
        p.updateMatrixWorld(true);
        // The palm goes where the button is, wherever that is just now.
        if (up > .001) { knob.getWorldPosition(v); v.y += .066 + (1 - hit) * .075; v.z += .012; w.set(.17, -.02, -.03).applyMatrix4(pilot.chest.matrixWorld).lerp(v, up); w.y += Math.sin(up * Math.PI) * .05; reach(pilot.chest, pilot.arms[1], 1, w); p.updateMatrixWorld(true); }
        return;
      }
      const p = pilot.group, y = AT[1] + Math.max(lift.position.y + .03, -R + .012), riding = t < .2925 || t > .834, run = clamp(Math.abs(pace) / 2.4); p.visible = t > .262; if (Math.abs(pace) > .15) dir = Math.sign(pace); gait += Math.abs(go); const n = Math.floor(gait / 1.02); if (n !== tread) { tread = n; play?.("step", { on: "corridor" }); }
      const land = eased(.291, .2955, t) * (1 - eased(.2965, .3, t)), stride = run * (riding ? 0 : 1), beat = gait / 1.02 * Math.PI, sway = Math.PI / 2 * dir, lookAt = smooth(.31, .33, t) * (1 - smooth(.8, .81, t));
      p.scale.setScalar(TALL); p.position.set(AT[0], (riding ? y : AT[1] - R + .012) + Math.abs(Math.sin(beat)) * .075 * stride, AT[2] + lerp(DESK + KNOB[2] + .24, LANE, t < .5 && t >= RUN ? smooth(RUN, FROM + .003, t) : 1)); aimYaw += (sway - aimYaw) * (dt ? 1 - Math.exp(-dt * 8) : 1); pilot.face(aimYaw);
      pilot.pose({ walk: beat, stride: stride * 1.22, lean: .2 * stride + land * .3, crouch: land * .55, left: [.12 + stride * .2, .1 + land * .3, lerp(.25, 1.5, stride)], right: [.12 + stride * .2, .1 + land * .3, lerp(.25, 1.5, stride)], head: [-.05, -.45 * lookAt * dir * (.4 + .6 * clamp(1 - Math.abs((P - .5 + AHEAD) % 1 - .02)))] }, time); p.updateMatrixWorld(true);
    },
    stop() { screens.forEach((s) => halt(s.media)); },
    dispose() { screens.forEach((s) => drop(s.media)); }
  };
}

