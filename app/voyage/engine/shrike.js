import * as THREE from "three";
import { bake } from "./bake";
import { clamp, flare, glow, lerp, mesh, rand, swarm } from "./kit";
import { plated, skin, vane } from "./plating";
import { metal } from "./props";
import { BOX, throws } from "./surface";

/*
  What the raiders fly. The fighter's a bird of prey: a long drooped beak, a
  hunched back, and two wings that sweep forward past its shoulders like the
  arms of a mantis. The ship they come from is a hundred and twenty metres of
  something that was once a freighter, with a split jaw built onto the front.
*/

const RED = "#ff2a1c", box = (mat, at, size, rot) => mesh(BOX, mat, at, rot, size), put = (to, t, bevel, cast = true) => bake(t, bevel).forEach(([m, geometry]) => to.add(throws(new THREE.Mesh(geometry, m), cast)));
// Down the throat of an engine: white in the middle, ribs of shadow round it.
const throat = (hot = "#ffd8b0", hex = "#ff5a24") => new THREE.ShaderMaterial({ uniforms: { uA: { value: new THREE.Color(hot) }, uB: { value: new THREE.Color(hex) }, uP: { value: 1 } }, vertexShader: `varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform vec3 uA, uB; uniform float uP; void main() { float r = length(v), a = atan(v.y, v.x); float rib = .6 + .4 * smoothstep(.1, .3, abs(sin(a * 8.))); vec3 c = mix(uA * 5., uB * 2.6 * rib, smoothstep(.1, .55, r)) * smoothstep(1., .82, r); c *= 1. - .55 * smoothstep(.03, .0, abs(r - .62)); gl_FragColor = vec4(c * uP, 1.); }` });

let made = null;
export function shrike() {
  // Three of them share one set of parts.
  made ??= (() => {
    const hull = plated("#646a78", { tile: .42, relief: .9, paint: "#8e2417", soot: .75, env: 1.5, wear: 1, bevel: .012 }), back = plated("#3a3e4a", { tile: .6, relief: 1.1, env: 1.4, bevel: .012 }), rust = plated("#93281a", { tile: .5, relief: .8, metalness: .4, roughness: .5, wear: 1, bevel: .012 }), dark = metal("#14161c", .75, .42, { envMapIntensity: 1.3 }, { bevel: .008 }), bright = metal("#a7adba", .95, .28, { envMapIntensity: 1.5 }, { wear: .4, grime: .8, bevel: .006 });
    const t = new THREE.Group(), add = (...m) => t.add(...m), tube = (m, r0, r1, len, at, rot = [Math.PI / 2, 0, 0], seg = 28) => add(mesh(new THREE.CylinderGeometry(r0, r1, len, seg), m, at, rot)), hoop = (m, r, w, at) => add(mesh(new THREE.TorusGeometry(r, w, 8, 36), m, at));
    // Beak, shoulders, waist.
    add(mesh(skin([[-1.95, .012, .012, .02, 0, -.2], [-1.75, .055, .05, .05, 0, -.17, 2.6], [-1.35, .12, .1, .1, 0, -.1, 3], [-.85, .21, .17, .16, 0, -.03, 3], [-.3, .32, .25, .2, 0, .02, 3], [.25, .33, .28, .2, 0, .03, 3], [.75, .24, .2, .16, 0, .02, 2.8], [1.05, .15, .12, .1, 0, .01, 2.4]], 44), hull));
    add(mesh(skin([[-.62, .02, .02, .02, 0, .17], [-.4, .1, .12, .1, 0, .2, 2.6], [.1, .13, .19, .1, 0, .24, 2.8], [.6, .09, .17, .1, 0, .19, 2.6], [1.15, .03, .1, .06, 0, .14]], 28), back), mesh(skin([[-1.5, .02, .02, .03, 0, -.19], [-.95, .09, .04, .07, 0, -.2, 3], [-.2, .15, .05, .1, 0, -.19, 3], [.6, .11, .05, .08, 0, -.15, 3], [.95, .02, .02, .02, 0, -.1]], 24), back));
    // Where whoever flies it looks out: one slot, no glass you can see into.
    add(mesh(skin([[-1.16, .05, .02, .02, 0, -.005, 3], [-.95, .115, .075, .04, 0, .03, 3], [-.7, .15, .1, .05, 0, .085, 3], [-.5, .12, .09, .05, 0, .12, 3]], 24), metal("#0a0b10", .9, .12, { envMapIntensity: 2.2 }, { wear: 0, grime: .2 })));
    [-1, 1].forEach((k) => {
      // The arms: out and down a little, then forward, ending in a point.
      add(mesh(vane(k > 0 ? [[.2, .06, -.42, .72, .17], [.62, .1, -.36, .6, .13], [1.05, .06, -.55, .38, .1], [1.42, -.06, -1.05, .02, .07], [1.6, -.2, -1.72, -.62, .045], [1.52, -.32, -2.28, -1.62, .015]] : [[-1.52, -.32, -2.28, -1.62, .015], [-1.6, -.2, -1.72, -.62, .045], [-1.42, -.06, -1.05, .02, .07], [-1.05, .06, -.55, .38, .1], [-.62, .1, -.36, .6, .13], [-.2, .06, -.42, .72, .17]], 9), hull));
      add(mesh(vane(k > 0 ? [[.24, .15, -.2, .5, .06], [.7, .17, -.18, .4, .05], [1.12, .12, -.34, .18, .03]] : [[-1.12, .12, -.34, .18, .03], [-.7, .17, -.18, .4, .05], [-.24, .15, -.2, .5, .06]], 6), rust));
      add(mesh(vane(k > 0 ? [[.08, .2, .35, 1.02, .05], [.3, .52, .72, 1.22, .035], [.42, .78, 1.05, 1.4, .012]] : [[-.42, .78, 1.05, 1.4, .012], [-.3, .52, .72, 1.22, .035], [-.08, .2, .35, 1.02, .05]], 6), back));
      add(mesh(vane(k > 0 ? [[.1, -.12, .3, .9, .04], [.3, -.36, .62, 1.06, .012]] : [[-.3, -.36, .62, 1.06, .012], [-.1, -.12, .3, .9, .04]], 6), rust));
      // An engine under each shoulder.
      const x = k * .43, y = -.04; add(mesh(skin([[-.38, .1, .1, .1, x, y, 2.6], [-.28, .155, .15, .15, x, y, 2.6], [.2, .175, .17, .17, x, y, 2.4], [.7, .15, .15, .15, x, y, 2], [.86, .13, .13, .13, x, y, 2]], 30), back)); tube(dark, .098, .098, .06, [x, y, -.37]); hoop(bright, .105, .014, [x, y, -.385]); for (let i = 0; i < 6; i++) add(box(dark, [x, y, -.4], [.19, .008, .012], [0, 0, i * Math.PI / 6]));
      [.5, .6, .7, .8].forEach((z, i) => hoop(i % 2 ? bright : dark, .158 - i * .006, .013, [x, y, z])); tube(dark, .15, .125, .22, [x, y, .95]); hoop(bright, .148, .012, [x, y, 1.06]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; add(box(i % 3 ? dark : bright, [x + Math.cos(a) * .15, y + Math.sin(a) * .15, .95], [.022, .012, .2], [0, 0, a + Math.PI / 2])); }
      // A long gun lying along each arm, and a short one under the chin.
      const gx = k * 1.02, gy = -.07; tube(dark, .05, .055, .62, [gx, gy, -.2]); tube(bright, .02, .024, 1.1, [gx, gy, -.98]); tube(dark, .034, .034, .16, [gx, gy, -1.5]); hoop(bright, .034, .007, [gx, gy, -1.56]); [-.62, -.8, -1.12].forEach((z) => tube(dark, .032, .032, .035, [gx, gy, z])); add(box(back, [gx, gy + .06, -.12], [.07, .1, .36])); tube(bright, .013, .013, .4, [k * .07, -.25, -1.18]); tube(dark, .024, .024, .2, [k * .07, -.24, -.95]);
      for (let i = 0; i < 3; i++) add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.17 + i * .02, .24 - i * .03, -.2], [.27 + i * .015, .19 - i * .03, .15], [.24 + i * .02, .16 - i * .02, .6], [.36, .1 - i * .02, .72]].map(([a, b, c]) => new THREE.Vector3(a * k, b, c))), 24, .009, 6), i === 1 ? bright : dark));
    });
    for (let i = 0; i < 46; i++) { const z = lerp(-.35, .95, rand(i)), w = lerp(.24, .1, clamp((z + .2) / 1.2)), x = (rand(i + 7) - .5) * 2 * w; add(box([dark, back, bright, rust][i % 7 > 4 ? i % 4 : i % 2], [x, .27 - Math.abs(x) * .22 - Math.max(0, z - .4) * .12, z], [.02 + rand(i + 1) * .05, .02 + rand(i + 2) * .05, .03 + rand(i + 3) * .12])); }
    tube(bright, .004, .008, .55, [.05, .5, .5], [.5, 0, 0], 6); tube(bright, .003, .006, .38, [-.05, .46, .55], [.6, 0, 0], 6);
    return { parts: bake(t, .012), slit: glow(RED, 5), small: glow(RED, 3.2), throat: throat() };
  })();
  const g = new THREE.Group(); made.parts.forEach(([m, geometry]) => g.add(throws(new THREE.Mesh(geometry, m)))); g.add(mesh(BOX, made.slit, [0, .072, -.86], [.42, 0, 0], [.2, .016, .03]));
  [-1, 1].forEach((k) => g.add(mesh(BOX, made.small, [k * 1.52, -.3, -1.6], [0, k * .06, 0], [.012, .012, .5]), mesh(BOX, made.small, [k * .3, .52, 1.24], [0, 0, 0], [.02, .05, .02]), mesh(new THREE.CircleGeometry(.124, 32), made.throat, [k * .43, -.04, 1.05])));
  const burn = flare("#ff6a3a", .95, 1, .3), other = flare("#ff6a3a", .95, 1, .3); other.material = burn.material; burn.position.set(.43, -.04, 1.16); other.position.set(-.43, -.04, 1.16); g.add(burn, other); g.burn = burn; return g;
}

// ---- Where they come from: belly at y 0, nose at z 0, running back along +z. mouth is where the way in is ----
export function hulk(MOUTH, shaft) {
  // Lamps that wash over the plating, so there's something to see it by.
  const lamps = [["#ffb48a", 0, -4, 12, 90, 34], ["#ff5a3a", -8, -3.4, 60, 70, 30], ["#a8c4ff", 9, -4.4, 88, 90, 36], ["#a8c4ff", 17, 3, 6, 60, 26], ["#ffb48a", -18, 6, 40, 90, 36], ["#ffb48a", 18, 9, 70, 80, 36]];
  const g = new THREE.Group(), t = new THREE.Group(), hull = plated("#6d7280", { lamps, tile: .062, relief: 1, paint: "#7a2418", soot: .72, env: 1.2, wear: 1, bevel: .07 }), low = plated("#565b68", { lamps, tile: .1, relief: 1.15, soot: .7, env: 1.2, bevel: .05 }), dark = plated("#2b2e38", { lamps, tile: .16, relief: 1.2, env: 1.2, bevel: .05 }), rust = plated("#7c2418", { lamps, tile: .09, relief: 1, metalness: .42, roughness: .5, wear: 1, bevel: .07 }), pipe = metal("#8a8f9b", .85, .36, { envMapIntensity: 1.2 }, { grime: 1, scale: .2, bevel: .02 });
  const slot = (x, z, p = 0) => Math.abs(x) < 5.4 + p && Math.abs(z - MOUTH) < 8.5 + p, tube = (m, r0, r1, len, at, rot = [Math.PI / 2, 0, 0], seg = 24) => t.add(mesh(new THREE.CylinderGeometry(r0, r1, len, seg), m, at, rot));
  // The long body, with a higher one along its back, and the bridge standing on that.
  t.add(mesh(skin([[13, 9.5, 5, 4, 0, 5, 5], [22, 11.2, 6, 4.4, 0, 5, 6], [60, 11.6, 6.6, 4.5, 0, 5, 7], [104, 11, 6.6, 4.4, 0, 5, 7], [120, 8.4, 5.4, 4, 0, 5, 5]], 56, 5), low), mesh(skin([[16, 1, .6, 1, 0, 10, 3], [26, 6, 3, 1.5, 0, 10.4, 4], [66, 7.4, 4.4, 1.5, 0, 10.6, 5], [108, 6.4, 4.6, 1.5, 0, 10.6, 5], [117, 3, 2, 1, 0, 10.4, 4]], 40, 5), hull), mesh(skin([[74, 1, 1, 1, 0, 15, 3], [80, 4.4, 3.4, 1, 0, 15.4, 4], [94, 4.8, 5.4, 1, 0, 15.4, 5], [104, 3, 4, 1, 0, 15.4, 4]], 32, 4), hull));
  t.add(box(dark, [0, 20.4, 84], [8.4, .9, .9]), box(hull, [0, 21.4, 90], [7.6, 1.3, 9]), box(rust, [0, 22.4, 92], [5, .8, 5]));
  // The jaw: two halves with a gap between them, and teeth.
  [-1, 1].forEach((k) => {
    t.add(mesh(skin([[-9, .3, .3, .4, k * 6.4, 3.2, 3], [-5, 1.6, 1, 1.2, k * 7.4, 3.4, 4], [2, 4.2, 2.4, 2.3, k * 8.6, 3.6, 5], [12, 5.8, 3.6, 3, k * 9.6, 4, 6], [21, 4.6, 3.4, 2.8, k * 9.4, 4.2, 5]], 40, 6), hull), mesh(skin([[-4, .3, .3, .2, k * 7.6, 4.5, 3], [3, 2.6, .8, .6, k * 9, 6.2, 4], [14, 3.6, 1.1, .8, k * 10, 7.6, 4], [20, 2, .7, .6, k * 10, 7.6, 4]], 28, 6), rust));
    for (let i = 0; i < 7; i++) t.add(box(i % 2 ? dark : low, [k * (4.4 - i * .1), 3.1, -3 + i * 2.7], [1.5, 1.4, 1], [0, k * -.4, 0]));
    // Armour down its sides, hung clear of the hull, with whatever runs behind it.
    for (let i = 0; i < 9; i++) { const z = 28 + i * 9.6, w = 9 - (i % 3) * .9; t.add(box(i % 4 === 2 ? rust : hull, [k * 12.9, 4.1 + (i % 2) * .4, z], [1.1, 5.6 - (i % 3) * .8, w], [0, 0, k * .22]), box(dark, [k * 12.1, 1.3, z + 4.8], [2.2, 1.5, 1.1], [0, 0, k * .22])); } [[2.1, .34], [7.6, .28], [8.3, .16]].forEach(([y, r]) => tube(pipe, r, r, 86, [k * 12, y, 67]));
    // Engines, three a side, and radiators over them.
    [[8.6, 5, 2.7], [3.4, 8.4, 2], [3.4, 1.9, 1.7]].forEach(([x, y, r]) => { tube(low, r * .92, r, 5, [k * x, y, 118.5], undefined, 36); [116.6, 118.4, 120.2].forEach((z) => t.add(mesh(new THREE.TorusGeometry(r * .99, r * .06, 8, 40), pipe, [k * x, y, z]))); tube(dark, r * 1.08, r * .84, 2.6, [k * x, y, 122], undefined, 36); }); for (let i = 0; i < 6; i++) t.add(box(dark, [k * (9.6 + i * .55), 12.4 + i * .1, 106], [.12, 4.4 - i * .3, 11], [0, 0, k * -.5]));
    // Guns in the belly, and on the shoulders.
    [[8.7, -.55, 24], [8.7, -.55, 49], [8.7, -.55, 76]].forEach(([x, y, z], i) => { t.add(mesh(new THREE.CylinderGeometry(1.5, 1.7, .7, 28), low, [k * x, y, z]), mesh(new THREE.SphereGeometry(1.15, 28, 16), hull, [k * x, y - .4, z], [0, 0, 0], [1, .8, 1.15])); [-.34, .34].forEach((q) => { tube(pipe, .11, .13, 3.6, [k * x + q, y - .75, z - 2.3], [Math.PI / 2 - .1, 0, 0], 14); tube(dark, .19, .19, .5, [k * x + q, y - .93, z - 3.9], [Math.PI / 2 - .1, 0, 0], 14); }); });
  });
  // Ribs across the belly, a trench each side of the way in, and pipework in the trenches.
  for (let i = 0; i < 12; i++) { const z = 19 + i * 8.4; if (slot(0, z, 1.4)) { [-1, 1].forEach((k) => t.add(box(dark, [k * 8.6, .15, z], [5.2, 1.5, .8]))); continue; } t.add(box(dark, [0, .15, z], [21.6, 1.5, .8])); }
  [-1, 1].forEach((k) => { [[6.6, .3, .26], [7.2, .15, .15], [6.05, .2, .12]].forEach(([x, y, r]) => tube(pipe, r, r, 98, [k * x, y - .5, 68])); });
  for (let i = 0; i < 14; i++) { const a = rand(i) * 12 - 6; tube(pipe, .04, .09, 3 + rand(i + 3) * 5, [a, 17 + rand(i + 1) * 5, 78 + rand(i + 2) * 26], [rand(i + 4) * .3 - .15, 0, rand(i + 5) * .3 - .15], 8); }
  put(g, t, .08, false);
  // The belly itself: plates at all heights, then everything that's been bolted on since.
  g.add(swarm(BOX, low, 230, (i, o) => { const c = i % 9, r = Math.floor(i / 9), x = (c - 4) * 2.5, z = 17 + r * 4.05; o.position.set(x, .35 - rand(i) * .5, z); o.scale.set(2.42 * (rand(i + 2) > .8 ? .7 : 1), .8 + rand(i + 3) * .7, 3.95 * (rand(i + 6) > .8 ? .6 : 1)); if (slot(x, z)) o.scale.setScalar(.0001); }));
  g.add(swarm(BOX, dark, 900, (i, o) => { const x = (rand(i) - .5) * 23, z = 17 + rand(i + .3) * 102, s = .14 + rand(i + 5) ** 3 * 1.1; o.position.set(x, -.3 - rand(i + 8) * .3, z); o.scale.set(s * (.5 + rand(i + 1) * 1.6), .25 + rand(i + 2) * .7, s * (.5 + rand(i + 4) * 2.6)); if (slot(x, z)) o.scale.setScalar(.0001); }));
  g.add(swarm(new THREE.CylinderGeometry(1, 1, 1, 14), pipe, 150, (i, o) => { const x = (rand(i + 11) - .5) * 22, z = 17 + rand(i + 12.3) * 100, flat = i % 3 === 0, s = .08 + rand(i + 14) ** 2 * .3; o.position.set(x, -.45 - rand(i + 13) * .2, z); if (flat) o.scale.set(s * 2.2, .35, s * 2.2); else { o.rotation.set(Math.PI / 2, 0, i % 2 ? 0 : Math.PI / 2); o.scale.set(s, 1 + rand(i + 15) * 3.4, s); } if (slot(x, z, .8)) o.scale.setScalar(.0001); }));
  // Windows in rows, the odd one dark; red along the keel; work lights on the plates.
  g.add(swarm(BOX, glow("#ffd2a0", 2.6), 640, (i, o) => { const row = Math.floor(i / 16), side = i % 2 ? 1 : -1, high = row % 5 > 2; o.position.set(side * (high ? 7.35 : 11.62), high ? 11 + (row % 2) * .8 : 4.2 + (row % 3) * 1.1, 28 + rand(row + 2) * 76 + (i % 16) * .5); o.scale.set(.14, .15, .28); if (rand(i + 6) < .34) o.scale.setScalar(.0001); }));
  g.add(swarm(BOX, glow("#ffe2bd", 3.2), 15, (i, o) => { o.position.set((i - 7) * .5, 20.4, 83.52); o.scale.set(.4, .4, .06); }));
  g.add(swarm(BOX, glow(RED, 3), 40, (i, o) => { const side = i % 2 ? 1 : -1; o.position.set(side * 7.9, -.62, 18 + i * 2.5); o.scale.set(.12, .1, 1.5); if (i < 4) { o.position.set(side * (5.2 + (i >> 1) * 1.2), 2.6, -4 + (i >> 1) * 5); o.scale.set(.12, .3, 2.6); } }));
  g.add(swarm(BOX, glow("#ff6a4a", 2.6), 4, (i, o) => { o.position.set(i < 2 ? (i ? 5.5 : -5.5) : 0, -.75, i < 2 ? MOUTH : MOUTH + (i === 2 ? -8.6 : 8.6)); o.scale.set(i < 2 ? .3 : 11.3, .3, i < 2 ? 17.4 : .3); }), box(glow("#8a2018", 1.1), [0, 2.4, MOUTH], [10.6, .1, 16.8]), box(glow("#ffb08a", 2.2), [0, 2.2, MOUTH], [.4, .1, 14]));
  const hot = throat(); [-1, 1].forEach((k) => [[8.6, 5, 2.7], [3.4, 8.4, 2], [3.4, 1.9, 1.7]].forEach(([x, y, r]) => g.add(mesh(new THREE.CircleGeometry(r * .86, 40), hot, [k * x, y, 123.1]))));
  [-8.6, 0, 8.6].forEach((x) => { const f = flare("#ff5a30", 24, 1.1, .2); f.position.set(x, 5, 127); g.add(f); });
  const beam = shaft("#ff7a5a", 1.7, 2.9, 9.4, 1); beam.position.set(0, 0, MOUTH); g.add(beam); g.beam = beam.material.uniforms.uP; return g;
}
