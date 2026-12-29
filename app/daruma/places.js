// Where everything is, what the air is like there, and how each machine moves. The doll and the machines both read this, so they always meet.
import { THREE, back, clamp, inn, lerp, out, ramp, smooth } from "./kit";
import { T } from "./times";

export const O = { hall: [0, 0, 0], jobs: [[0, -118, -468], [0, -178, -540], [0, -240, -610], [0, -300, -690], [38, -318, -700]], night: [0, -385, -780], end: [0, -480, -950] };
// The red path under the gates, then the straight corridor.
export const path = new THREE.CatmullRomCurve3([[0, -32, -44], [3, -34, -62], [13, -38, -88], [6, -43, -118], [-11, -48, -146], [-7, -52, -172], [0, -54, -194], [0, -54, -206]].map((p) => new THREE.Vector3(...p)));
export const LONG = path.getLength(), DOORS = 13, GAP = 13.4, DOOR0 = -218, HALLWAY = [-206, DOOR0 - DOORS * GAP + 4], FLOOR = -54, NIGHT = 128;

// One entry per place: hall, gates, doors, five jobs, night, sky, end. dir is where the sun is.
export const AIR = [
  { sky: "#c22a18", fog: "#b3220f", deep: "#8f1509", up: "#ff9a80", down: "#7c1408", sun: "#fff0dd", hemi: 1.1, key: 3.3, env: .8, bloom: .12, near: 26, far: 90, dir: [7, 13, 11], ink: 0 },
  { sky: "#e8dfae", fog: "#c5cf9f", deep: "#7f9a63", up: "#f4f2d0", down: "#5d7a41", sun: "#ffe6b0", hemi: 1.5, key: 3.8, env: .55, bloom: .16, near: 14, far: 92, dir: [-10, 16, -5], ink: 1 },
  { sky: "#1b0f08", fog: "#170c06", deep: "#0c0603", up: "#ffd9a0", down: "#5a3216", sun: "#ffdca6", hemi: 2.6, key: 2.6, env: 1.2, bloom: .3, near: 22, far: 86, dir: [3, 16, 8], ink: 0 },
  { sky: "#0e6e78", fog: "#0b5963", deep: "#06323b", up: "#a6f0e6", down: "#0a3b3a", sun: "#fff3d2", hemi: 1.4, key: 3.6, env: .65, bloom: .2, near: 30, far: 95, dir: [-9, 15, 10], ink: 0 },
  { sky: "#ffcf33", fog: "#fbb714", deep: "#e08a00", up: "#fff0b8", down: "#c97a00", sun: "#fff6df", hemi: 1.5, key: 3.2, env: .85, bloom: .1, near: 34, far: 120, dir: [9, 15, 12], ink: 1 },
  { sky: "#10186e", fog: "#141a80", deep: "#070a38", up: "#8ea0ff", down: "#3a1060", sun: "#ffd9f0", hemi: 1.1, key: 2.2, env: .7, bloom: .5, near: 30, far: 120, dir: [-6, 17, 12], ink: 0 },
  { sky: "#f4ede0", fog: "#e9dfcd", deep: "#cdbfa6", up: "#ffffff", down: "#c9b491", sun: "#fff1d6", hemi: 1.2, key: 3.6, env: .6, bloom: .05, near: 44, far: 150, dir: [-14, 9, 4], ink: 1 },
  { sky: "#a9dcd0", fog: "#8fcfc2", deep: "#5faea0", up: "#ffffff", down: "#5da596", sun: "#fff4e4", hemi: 1.5, key: 3.3, env: .75, bloom: .06, near: 36, far: 110, dir: [6, 15, 11], ink: 1 },
  { sky: "#14204f", fog: "#26386e", deep: "#0a1130", up: "#8fa6e8", down: "#6b3a26", sun: "#ffc88a", hemi: 1, key: 1.5, env: .5, bloom: .5, near: 16, far: 120, dir: [5, 14, 9], ink: 0 },
  { sky: "#070a1e", fog: "#0a0e28", deep: "#04050f", up: "#7788cc", down: "#442233", sun: "#ffd6b0", hemi: 1.1, key: 2, env: .5, bloom: .62, near: 60, far: 400, dir: [4, 10, 12], ink: 0 },
  { sky: "#c22a18", fog: "#b3220f", deep: "#8f1509", up: "#ff9a80", down: "#7c1408", sun: "#fff0dd", hemi: 1.1, key: 3.3, env: .8, bloom: .12, near: 26, far: 90, dir: [7, 13, 11], ink: 0 }
];
// When the air changes from one to the next.
export const TURN = [[T.off + .35, T.gates[0] - .2], [T.gates[1] - .35, T.gates[1] + .15], ...[1, 2, 3].map((i) => [T.falls[i][0] + .3, T.falls[i][1] - .2]), [T.falls[4][0] + .3, T.falls[4][1] - .2], [T.work[3][1] + .2, T.work[4][0] - .1], [T.falls[5][0] + .3, T.falls[5][1] - .2], [T.fuse, T.bloom - .3], [T.drop + .5, T.land - .2]];

// The tower: four slabs under him, knocked out one by one.
export const SLAB = 1.5, BASE = .3;
export const fell = (v, i) => { const u = (v - T.hits[i]) / .13; return u <= 0 ? 0 : u < 1 ? u * u : 1 - .07 * Math.abs(Math.sin((u - 1) * 2.6)) * Math.exp(-(u - 1) * 1.1); };
export const height = (v) => BASE + SLAB * (4 - T.hits.reduce((s, _, i) => s + fell(v, i), 0));
export const strikes = [...T.hits, T.off];

const w = (v, i) => v - T.work[i][0];
// 1. A bamboo that fills until it can't hold him.
export const TUBE = { pivot: [0, 4, 2.5], reach: 4.6 };
export const tube = (v) => { const t = w(v, 0); return .36 + .1 * Math.sin(t * 9) * Math.exp(-Math.max(0, t) * 3.2) * (t > 0) - .1 * smooth(t, .3, 1.8) - .95 * inn(ramp(t, 1.88, 2.16)) + .95 * back(ramp(t, 2.42, 2.75)); };
export const slide = (v) => TUBE.reach + 5.5 * inn(ramp(w(v, 0), 2.04, 2.3));
// 2. A lucky cat with a good arm.
export const SHOULDER = [4.3, 9.4, -1.6], ARM = 5.4;
export const paw = (v, now = 0) => { const t = w(v, 1); return .12 * Math.sin(now * 2.6) * (1 - smooth(t, 1.7, 1.95)) - .35 * smooth(t, 1.8, 2.06) + 2.2 * inn(ramp(t, 2.1, 2.32)) - 1.8 * smooth(t, 2.45, 3); };
export const PILE = [5.6, 3.35, 3.1];
// 3. A claw machine.
export const claw = (v) => { const t = w(v, 2), x = lerp(-2.4, 9.8, smooth(t, 1.75, 2.35)), y = lerp(16.4, 9.5, smooth(t, .8, 1.25)) + (13.8 - 9.5) * smooth(t, 1.42, 1.85); return { x, y, z: 1, shut: smooth(t, 1.22, 1.38) * (1 - smooth(t, 2.5, 2.58)), sway: Math.sin(t * 13) * .1 * smooth(t, 1.4, 1.6) }; };
// 4. A garden that gets itself in order.
export const stroll = (v, to) => { const t = ramp(w(v, 3), 0, 2.3); return to.set(lerp(-11, 22.6, t), 1, 7 - 2.6 * Math.sin(t * Math.PI) + .9 * Math.sin(t * 7)); };
// 5. A conveyor belt, and somebody hungry.
export const belt = (v) => 5.4 * w(v, 4), BELT = { y: 1.5, z: 3 };
export const sticks = (v) => { const t = w(v, 4), x = lerp(-6.4, 6.4, ramp(t, 0, 1.78)); return { x: 6.4, dollX: x, y: lerp(17, 3.05, smooth(t, 1.3, 1.68)) + 8 * smooth(t, 1.88, 2.3), grip: smooth(t, 1.68, 1.8) * (1 - smooth(t, 2.32, 2.4)) }; };
// The bridge home.
export const deck = (z) => 1.1 * Math.sin((z / NIGHT) * Math.PI * 3) ** 2;
export const MORTAR = [O.night[0], O.night[1], O.night[2] - NIGHT - 8];
