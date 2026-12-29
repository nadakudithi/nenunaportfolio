import * as THREE from "three";
import { T, clamp, col, lerp, mesh, rand, smooth, swarm } from "./kit";
import { HOME, key, plus } from "./flight";
import { HOLE as SIZE_OF_IT, blackHole } from "./hole";
import { rocks } from "./life";
import { SIZE, footOf } from "./pilot";
import { landingPad, metal } from "./props";
import { craggy, pebble, stone } from "./stone";

/*
  The end of the line: the last rock before the drop. One scroll, and Harsha
  shuts everything off, climbs down, walks out to the end of the ledge, sits,
  and looks at it.

  It's a film of seven shots on their own clock of seconds. Everything's lit by
  the black hole and nothing else, and the last shot looks straight into it, so
  he's only a shape. While that shot backs away its lens closes in, so he stays
  the size he was and what's behind him grows.
*/

const O = [2, -3, -40], S = [1.7, .6, .1], YAW = 2.3;      // the pad, and the ship on it
const X = -.55, BRINK = -10, STAND = BRINK + .075;            // the ledge: its middle, its end, and where his toes stop
const HOLE = [O[0] + X, O[1] + 5, O[2] - 86];
export const LONG = 47, FROM = .355, TO = .93;
export const at = (s) => FROM + s / LONG * (TO - FROM);
export const seconds = (t) => (t - FROM) / (TO - FROM) * LONG;
const CUT = [0, 3.8, 10.2, 14, 19.2, 22.2, 28.2], SIT = [22.7, 27.6], RACK = [35.6, 38.2], CREEP = [33.5, 46];

// ---- The rock ----
const h3 = (x, y, z) => rand(x * 1.17 + y * 57.3 + z * 113.9), fade = (u) => u * u * (3 - 2 * u);
const lumps = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = fade(x - a), v = fade(y - b), w = fade(z - c), f = (i, j, k) => h3(a + i, b + j, c + k); return lerp(lerp(lerp(f(0, 0, 0), f(1, 0, 0), u), lerp(f(0, 1, 0), f(1, 1, 0), u), v), lerp(lerp(f(0, 0, 1), f(1, 0, 1), u), lerp(f(0, 1, 1), f(1, 1, 1), u), v), w) - .5; };
const rough = (x, y, z) => lumps(x, y, z) + lumps(x * 2.1 + 9, y * 2.1, z * 2.1) * .5 + lumps(x * 4.3, y * 4.3 + 5, z * 4.3) * .25;
const table = (keys, z) => { let i = 0; while (i < keys.length - 2 && z < keys[i + 1][0]) i++; const [a, p] = keys[i], [b, q] = keys[i + 1]; return lerp(p, q, fade(clamp((z - a) / (b - a)))); };
const WIDE = [[7, .3], [5.5, 3.4], [2, 5.4], [-1.5, 4.7], [-5, 2.7], [-8, 1.75], [-9.6, 1.35]], DEEP = [[7, .4], [4, 5], [0, 7.5], [-4, 4], [-7.5, 1.5], [-10, .55]];
// How high the ground is. Where he walks it's worn flat.
const ground = (x, z) => { const off = smooth(.25, .9, Math.abs(x - X)), pad = smooth(3.4, 2.7, Math.hypot(x, z)); return lerp(-.1 + rough(x * 1.3, 3, z * 1.3) * (.02 + off * .2) + rough(x * 5, 8, z * 5) * .022 + (craggy(x * 1.1, 4, z * 1.1, 5) - .42) * off * .3, -.34, pad); };
const outcrop = () => {
  const N = 300, M = 220, g = new THREE.BufferGeometry(), p = [], ix = [];
  for (let j = 0; j <= N; j++) {
    const k = j / N, z = k < .82 ? lerp(7, BRINK + .55, k / .82) : BRINK + .55 - .55 * Math.sin((k - .82) / .18 * Math.PI / 2), end = clamp((BRINK + .55 - z) / .55), w = table(WIDE, z) * Math.sqrt(Math.max(0, 1 - end * end * .985)), d = table(DEEP, z) * (1 - end * .35);
    for (let i = 0; i <= M; i++) {
      const f = i / M % 1; let x, y;
      if (f < .44) { x = lerp(-w, w, f / .44); y = 0; } else { const a = (f - .44) / .56 * Math.PI; x = Math.cos(a) * w * (1 - .18 * Math.sin(a)); y = -(Math.sin(a) ** .62) * d; }
      const side = f < .44 ? smooth(.8, 1, Math.abs(f / .22 - 1)) : 1, top = f < .44 ? ground(x + X * smooth(-2, -5, z), z) : 0, big = Math.min(.95, .16 + w * .16) * side * (1 - end * .75);
      // Laid down in beds, then broken.
      const bed = Math.round((y + rough(x * .4, 1, z * .4) * .8) * 3.2) / 3.2, broke = craggy(x * .9 + 5, y * 1.1, z * .9, 6) - .42, crag = rough(x * .75, y * 1.4, z * .75) * .7 + broke * .75, chip = craggy(x * 2.6 + 40, y * 3.4, z * 2.6, 4) * 1.5 - .6;
      const out = Math.sign(x) || 1; p.push(x + X * smooth(-2, -5, z) + out * (crag * big * 1.7 + chip * big * .42) * Math.min(1, Math.abs(x) * 2), top * (1 - side * .5) + (f < .44 ? 0 : lerp(y, bed, .55 * smooth(0, -.4, y)) + crag * big * .5) - side * (f < .44 ? .06 + Math.abs(chip) * .1 : .02), z + chip * big * .3 * side);
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + 1, c = a + M + 1; ix.push(a, b, c, b, c + 1, c); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};

// ---- Where he is, by seconds: out of the ship, along the ledge, and down onto it ----
const LEGS = [[CUT[2] + .3, 13.95, [-.35, -1.7], [-.62, -3.55]], [CUT[3], 18.3, [X, -7.45], [X, STAND]]];
const walk = (s) => { const [a, b, p, q] = LEGS[s < CUT[3] ? 0 : 1], last = s >= CUT[3], u = clamp((s - a) / (b - a)), k = last ? 1 - (1 - u) ** 1.35 : u * u / (u + .06) * 1.06, long = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: lerp(p[0], q[0], k), z: lerp(p[1], q[1], k), gone: k * long + (last ? 9 : 0), yaw: Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])), stride: smooth(0, .1, u) * (last ? smooth(1, .88, u) : 1) }; };
const floor = (x, z) => lerp(0, ground(x, z), smooth(2.72, 3.02, Math.hypot(x, z)));
/*
  Sitting down on the end of it: [how far, hips up, hips back, left foot up and
  out, right foot up and out, lean, arms back, out, bend, chin]. He gets low, finds the
  rock behind him, then swings one leg over, then the other.
*/
const DOWN = [
  [0, .44, 0, .02, 0, .02, 0, 0, .06, .1, .2, .08], [.1, .43, .01, .02, 0, .02, 0, .16, .05, .1, .25, -.2], [.34, .17, .17, .02, 0, .02, 0, .62, -.35, .2, .2, -.3], [.46, .08, .15, .02, -.01, .02, -.01, .18, -.62, .26, .1, -.1],
  [.57, .078, .12, .02, -.02, .15, -.17, -.12, -.5, .28, .04, -.05], [.67, .078, .08, .02, -.03, -.1, -.22, -.08, -.42, .26, .05, 0], [.78, .078, .06, .14, -.17, -.13, -.2, -.12, -.4, .26, .04, 0], [.88, .078, .035, -.1, -.215, -.14, -.19, -.04, -.26, .24, .04, .04], [1, .078, .03, -.14, -.19, -.14, -.19, -.1, -.14, .2, .02, .1]
];
const lower = (k) => { let i = 0; while (i < DOWN.length - 2 && k >= DOWN[i + 1][0]) i++; const a = DOWN[i], b = DOWN[i + 1], u = fade(clamp((k - a[0]) / (b[0] - a[0]))); return a.map((v, n) => lerp(v, b[n], u)); };

// ---- The shots ----
const near = (d) => 2 * THREE.MathUtils.radToDeg(Math.atan(.86 / d));
const creep = (s) => lerp(2.05, 3.75, smooth(CREEP[0], CREEP[1], s));
const filmed = () => {
  const shot = (n, at_, rest = {}) => { const a = CUT[n], b = CUT[n + 1] ?? LONG, steps = rest.steps || 1, keys = []; for (let i = 0; i <= steps; i++) { const s = lerp(a, b, i / steps), [c, l] = at_(i / steps, s); keys.push([at(s), ...plus(O, c), ...plus(O, l)]); } return { id: n + 1, from: at(a), to: n === CUT.length - 1 ? 99 : at(b), keys, ...rest }; };
  const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  return [
    shot(0, (k) => [mix([-3, 1.5, 12.6], [-2.7, 1.35, 11.4], k), mix([-.3, 2, -12], [-.4, 2.05, -12], k)], { fov: 38 }),
    shot(1, (k) => [mix([-1, 1.05, 4.3], [-1.2, .6, 4.1], k), mix([.95, .8, .9], [.9, .5, 1], k)], { fov: 40, wide: .35 }),
    shot(2, (k, s) => { const w = walk(s); return [mix([-1.35, .16, -5.4], [-1.25, .2, -5.25], k), [w.x * .6 - .1, .42, w.z]]; }, { fov: 38, steps: 8, wide: 0 }),
    shot(3, (k, s) => { const w = walk(s); return [[w.x + .16, floor(w.x, w.z) + lerp(.34, .44, k), w.z + lerp(1.25, 1.75, k)], [w.x + .02, floor(w.x, w.z) + lerp(.62, .5, k), w.z - 1]]; }, { fov: 44, steps: 12, wide: .4 }),
    shot(4, (k) => [mix([X - .2, .45, STAND - .7], [X - .15, .455, STAND - .56], k), [X + .012, .42, STAND]], { fov: 32, wide: .2 }),
    shot(5, (k) => [mix([X - 2.9, .3, BRINK - .75], [X - 2.65, .22, BRINK - .55], k), mix([X, .16, BRINK + .02], [X, .08, BRINK], k)], { fov: 26, wide: .3 }),
    shot(6, (k, s) => { const d = creep(s), r = smooth(CREEP[0], CREEP[1], s); return [[X + lerp(.1, 0, r), lerp(.2, .29, r), STAND + d], [X, lerp(.24, .3, r), STAND]]; }, { fov: (t) => near(creep(seconds(t))), steps: 24, wide: 0, sway: 1 })
  ];
};

export function edge(lights) {
  const g = new THREE.Group(), film = filmed(), first = film[0].keys[0].slice(1); let hole = null;
  // One light, from where the light is.
  const from = [HOLE[0] - O[0], HOLE[1] - O[1] + 1.5, HOLE[2] - O[2]]; lights(g, from, "#ffb473", 5.2, "#ff9a5c", "#2a1a3a", .16);
  const TILT = new THREE.Euler(.3, 0, -.07), wreck = swarm(pebble(0), stone("#8a6a5c"), 220); g.add(wreck);
  const rock = mesh(outcrop(), stone("#4a372e", { tile: 1.35, rough: 1.15, pale: "#6e5444", shine: .92 }), O); g.add(rock);
  const pad = landingPad(2.9, "#ffb36b", [-1.9, 0, 1.4]); pad.position.set(...O); g.add(pad);
  // What's come loose, lying about on it.
  const loose = rocks(110, "#46352d", (i, p) => { const z = lerp(2, BRINK + .5, rand(i + 3) ** .8), w = table(WIDE, z) * .86, side = rand(i + 9) > .5 ? 1 : -1, x = X * smooth(-2, -5, z) + side * lerp(.42, w, rand(i + 14)), size = .018 + rand(i + 21) ** 5 * .24; if (Math.hypot(x, z) < 3.2) return .0001; p.set(O[0] + x, O[1] + ground(x, z) + size * .3, O[2] + z); return size; }, { spin: 0, pale: "#6e5444", shine: .92 }); g.add(loose);
  // Dust, on its way in like everything else.
  const N = 520, at0 = new Float32Array(N * 3), seed = new Float32Array(N * 2); for (let i = 0; i < N; i++) { at0.set([(rand(i) - .5) * 9, rand(i + .3) ** 1.6 * 3.4 - .5, -rand(i + .6) * 12], i * 3); seed.set([rand(i + .8), rand(i + .9)], i * 2); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(at0, 3)); dg.setAttribute("aS", new THREE.BufferAttribute(seed, 2));
  const motes = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: T, uC: { value: col("#ffb878") }, uOn: { value: 0 } },
    vertexShader: `attribute vec2 aS; uniform float uT, uOn; varying float vA; void main() { vec3 p = position; float u = fract(aS.x + uT * (.006 + aS.y * .008)); p.z = 1.5 - u * 14.; p += vec3(sin(uT * .21 + aS.x * 40.), sin(uT * .17 + aS.y * 50.), 0.) * .14; vec4 e = modelViewMatrix * vec4(p, 1.); vA = uOn * smoothstep(0., .1, u) * smoothstep(1., .85, u) * (.25 + aS.y * .75) * smoothstep(.25, .9, -e.z); gl_PointSize = clamp((3. + aS.y * 9.) / -e.z, 1., 9.); gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(uC * vA * (1. - r * r) * .8, 1.); }` })); motes.position.set(...O); motes.frustumCulled = false; g.add(motes);

  const foot = footOf(plus(O, S), YAW), sharp = { point: new THREE.Vector3(), soft: 0 }, far = new THREE.Vector3(...HOLE), here = new THREE.Vector3(), heart = new THREE.Vector3(...plus(O, [0, 0, -4.6])), part = (s, a, b) => clamp((s - a) / (b - a));
  return {
    group: g, nebula: { a: "#1a1030", b: "#7a2c1a", c: "#e09a58", seed: 42.5, density: .3, lane: .55 }, grade: { lift: [.004, .005, .012], gain: [1.05, .99, .92], sat: 1.04, con: .24 }, env: 1, catch: 9, parks: [[.34, 9]],
    film, clock: (t) => (t >= FROM - 1e-6 ? seconds(t) : null), takes: [[FROM, TO, LONG, [[FROM, 0], [TO, LONG]], .26]],
    ready(cube) { hole = blackHole(SIZE_OF_IT, cube); hole.position.set(...HOLE); hole.rotation.copy(TILT); g.add(hole); },
    path: [key(0, HOME), key(.12, [1.4, 1.2, -16], 0, 0), key(.2, plus(O, [1.9, 4, 7]), .5, .6), key(.285, plus(O, [S[0], 2.3, S[2]]), 1.6, 1), key(.34, plus(O, S), YAW, 1), key(1, plus(O, S), YAW, 1)],
    shots: [[.12, ...plus(O, [-3.4, 3, 25]), ...plus(O, [-1.5, 4, -40])], [.24, ...plus(O, [-3.2, 2.2, 17]), ...plus(O, [-1.1, 2.6, -20])], [.335, ...first], [1, ...first]],
    hold: [[.09, .24, 98, 99]], heart: () => heart, span: (t) => (t < .3 ? 7 : 8.5), radius: () => .5,
    // The engine's off, and it stays off.
    cold: (t) => smooth(.342, .36, t),
    // As he walks away from the ship everything but the hole gives up its light.
    gloom: (t) => { const s = seconds(t); return s < 0 ? lerp(1, .55, smooth(.12, .33, t)) : s < CUT[2] ? .5 : s < CUT[3] ? .42 : s < CUT[4] ? .22 : s < CUT[6] ? .34 : .012; },
    // What's in focus, and how out of focus everything else is.
    sharp(t) {
      const s = seconds(t); if (s < CUT[3]) return null; const [n, d] = s < CUT[4] ? [0, .02] : s < CUT[5] ? [0, .035] : s < CUT[6] ? [0, .02] : [smooth(...RACK, s), 0]; here.set(X, .3, s < CUT[4] ? walk(s).z : STAND); if (s >= CUT[4] && s < CUT[5]) here.set(X, .42, STAND - .1); here.x += O[0]; here.y += O[1]; here.z += O[2];
      sharp.point.copy(here); sharp.rack = n; sharp.far = far; sharp.soft = d || lerp(.085, .012, n); return sharp;
    },
    cues: [[.2, "retro"], [.338, "touchdown"], [at(.7), "hatch", at(3.2)], [at(1.9), "ladder", at(3)], [at(14.1), "bend"], [at(18.9), "breathe"], [at(23), "settle"], [at(25.2), "settle"], [at(28.4), "breathe"], [at(35.4), "bend"]].map(([a, name, back]) => ({ at: a, name, back })),
    update(t, time, { camera }) {
      const s = seconds(t); pad.update(time, smooth(.16, .28, t) * smooth(6, 1, s), 0); hole?.look(camera, lerp(1, 1.12, smooth(RACK[0], CREEP[1], s))); motes.material.uniforms.uOn.value = smooth(CUT[1], CUT[2], s) * lerp(1, .25, smooth(...RACK, s));
      wreck.arrange((i, o) => { const r = 40 + rand(i) * 34, a = rand(i + 2) * 6.283 + time * 1.6 / r; o.position.set(Math.cos(a) * r, (rand(i + 5) - .5) * 4, Math.sin(a) * r).applyEuler(TILT); o.position.x += HOLE[0]; o.position.y += HOLE[1]; o.position.z += HOLE[2]; o.rotation.set(time * .2 + i, i, time * .14); o.scale.setScalar(.05 + rand(i + 7) ** 5 * .7); });
    },
    act(t, time, { ship, pilot, play }) {
      const s = seconds(t), out = part(s, 3.9, 10.1); ship.hatch(smooth(.7, 3.3, s), time); ship.steps(smooth(1.9, 3.1, s)); pilot.sees(hole, 1.3 * smooth(CUT[2], CUT[3], s), lerp(1, .1, smooth(CUT[2], CUT[4] - 1, s)));
      if (s < CUT[2]) return pilot.board(ship.group, 1 - out, time, play);
      const on = pilot.group, w = walk(s); on.visible = true; on.scale.setScalar(SIZE);
      on.position.set(O[0] + w.x, O[1] + floor(w.x, w.z), O[2] + w.z); pilot.face(w.yaw * smooth(CUT[4], CUT[4] - 1, s));
      if (s < SIT[0]) {
        // On foot; and at the end, a while just standing there.
        const still = smooth(18, 18.8, s), up = smooth(19.6, 21, s); pilot.pose({ walk: pilot.amble(w.gone, play, Math.hypot(w.x, w.z) < 2.9 ? "pad" : "rock"), stride: w.stride, left: [lerp(0, .06, still), .1, .25], right: [lerp(0, .06, still), .1, .25], head: [lerp(.05, .2, up) * smooth(14, 15, s) + (s < 14 ? .04 : 0), 0] }, time);
      } else {
        const k = part(s, ...SIT), [, hy, hz, ly, lz, ry, rz, lean, f, wide, bend, chin] = lower(k), idle = smooth(.95, 1, k), a = Math.sin(time * .9) * idle, b = Math.sin(time * .9 + 1.9) * idle, rest = smooth(RACK[0], RACK[1] + 3, s);
        pilot.pose({ hips: [hy, hz], feet: [[ly + Math.abs(a) * .006, lz - a * .022], [ry + Math.abs(b) * .006, rz - b * .022]], lean: lean - rest * .06, left: [f, wide, bend], right: [f, wide, bend], head: [chin + rest * .07, Math.sin(time * .23) * .05 * idle] }, time);
      }
      on.updateMatrixWorld(true);
    }
  };
}
