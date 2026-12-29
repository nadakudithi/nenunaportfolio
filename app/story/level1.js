import * as THREE from "three";
import { blocks, boxes, clearTexture, makeTiles, PX, QUESTION, screenTexture, seeded, staticTexture, tileGeometry, write } from "./art";

/*
  Stage 1, the intro, as a run through four worlds:

    1-1  a bank         a year designing treasury and settlement products
    1-2  a mountain     the mentor: question every screen
    1-3  a drawing      …until he stomps the Shift key and it's built, in 3D
    1-4  a launch yard  his own products; some of them even ship

  200 tiles long and 15 high, which is also exactly the strip of the big
  portrait that has the eyes on it (see portrait.js).
*/

export const LENGTH = 200;
const Z0 = -9;
const Z1 = 4;

// ---- The run -------------------------------------------------------------------
// The height he walks at, per column (0 is a hole he only ever jumps over).
const walk = new Array(LENGTH + 20).fill(2);
const ground = walk.slice();
const level = (from, to, y, list = [walk, ground]) => { for (let x = from; x <= to; x++) list.forEach((l) => { l[x] = y; }); };
level(38, 40, 0);
level(54, 56, 3);
level(57, 60, 4);
level(61, 63, 3);
level(91, 94, 0);
level(107, 109, 0);
level(148, 150, 0);
level(30, 32, 4, [walk]);
level(35, 37, 6, [walk]);
level(118, 121, 3, [walk]);
level(133, 135, 4, [walk]);

const FOE = 1.1;
// Jumps: from, to, height over the straight line, and the two end heights.
const arcs = [
  [12.6, 15.2, 1.7, 2, 2 + FOE], [15.2, 17.8, 1.3, 2 + FOE, 2],
  [28.2, 30.7, 1.5, 2, 4], [32.4, 35.6, 1.5, 4, 6], [37.5, 41.8, 1.5, 6, 2],
  [42.8, 45.2, 1.7, 2, 2 + FOE], [45.2, 47.8, 1.2, 2 + FOE, 2],
  [53, 54.6, .9, 2, 3], [56, 57.6, .9, 3, 4], [60.3, 61.9, .6, 4, 3], [63.3, 64.9, .6, 3, 2],
  [83.4, 86, 1.7, 2, 2 + FOE], [86, 88.6, 1.2, 2 + FOE, 2],
  [90.2, 95.8, 2.7, 2, 2],
  [99.6, 102, 1.7, 2, 2 + FOE], [102, 104.6, 1.2, 2 + FOE, 2],
  [106.2, 110.8, 2.2, 2, 2],
  [115.2, 118.7, 3, 2, 3], [121.4, 123.8, 1, 3, 2],
  [125.6, 128, 1.8, 2, 2 + FOE], [128, 130.4, 1.3, 2 + FOE, 2],
  [131.4, 133.6, 1.4, 2, 4], [135.6, 138, 1, 4, 2],
  [147, 152, 2.6, 2, 2],
  [177.6, 180, 1.8, 2, 2 + FOE], [180, 182.6, 1.3, 2 + FOE, 2]
].map(([x0, x1, h, y0, y1]) => ({ x0, x1, h, y0, y1 }));
const foesAt = [15.2, 45.2, 86, 102, 128, 180];

export const arcAt = (x) => arcs.find((a) => x > a.x0 && x < a.x1) || null;
export const heightAt = (x) => {
  const a = arcAt(x);
  if (a) {
    const u = (x - a.x0) / (a.x1 - a.x0);
    return a.y0 + (a.y1 - a.y0) * u + 4 * a.h * u * (1 - u);
  }
  return walk[Math.max(0, Math.min(walk.length - 1, Math.floor(x)))] || 2;
};

// Where each tape plays: from/to in tiles, and the televisions he knocks.
export const SHIFT_X = 118.4;
export const STOPS = [
  { from: 24.2, to: 28.6, tvs: [24.5] },
  { from: 70.2, to: 81.5, tvs: [70.5, 74.5, 78.5] },
  { from: SHIFT_X, to: 124.5, tvs: [] },
  { from: 167.2, to: 176, tvs: [167.5] }
];
export const PIECE_X = 191;
export const worldAt = (x) => (x < 48 ? 0 : x < 96 ? 1 : x < 142 ? 2 : 3);

// ---- Scenery, in pixels ------------------------------------------------------------
const tower = (w, h, d, wall, light, dark, glass) => {
  const list = [[0, 0, 0, w, h, d, wall], [-3, h, -3, w + 6, 5, d + 6, light], [0, 0, d, w, 6, 3, dark]];
  for (let y = 14; y < h - 12; y += 18) for (let x = 7; x < w - 9; x += 16) list.push([x, y, d, 8, 10, 1, glass], [x, y, d + 1, 8, 2, 1, light]);
  return list;
};
const bank = () => {
  const list = [
    [0, 0, 0, 148, 8, 56, "#cfe9ea"], [6, 8, 4, 136, 6, 46, "#e8f7f5"], [14, 14, 6, 120, 58, 30, "#79b9c4"],
    [6, 72, 2, 136, 9, 48, "#e8f7f5"], [16, 81, 4, 116, 8, 44, "#cfe9ea"], [36, 89, 6, 76, 8, 40, "#e8f7f5"], [56, 97, 8, 36, 7, 36, "#cfe9ea"],
    [58, 14, 36, 32, 40, 1, "#2a5f78"], [62, 18, 37, 11, 34, 1, "#ffd84d"], [75, 18, 37, 11, 34, 1, "#ffd84d"]
  ];
  [16, 38, 98, 120].forEach((x) => list.push([x, 14, 36, 12, 58, 10, "#ffffff"], [x - 2, 14, 35, 16, 4, 13, "#cfe9ea"], [x - 2, 68, 35, 16, 4, 13, "#cfe9ea"]));
  list.push([67, 84, 46, 14, 11, 2, "#ffd84d"], [71, 86, 48, 6, 7, 1, "#b8741a"]);
  return list;
};
const mountain = (steps, tall, body, side, snow) => {
  const list = [];
  for (let i = 0; i < steps; i++) {
    const w = (steps - i) * 26;
    list.push([-w / 2, i * tall, -w * .22, w, tall, w * .44, i > steps - 3 ? snow : i % 2 ? side : body]);
  }
  return list;
};
const pagoda = () => {
  const list = [[-50, 0, -34, 100, 8, 68, "#b9a5b8"]];
  [[38, 8], [30, 50], [22, 88]].forEach(([half, y], i) => {
    const h = 28 - i * 2;
    list.push([-half + 6, y, -half * .6, half * 2 - 12, h, half * 1.2, "#fff1d6"]);
    for (let x = -half + 6; x < half - 6; x += 14) list.push([x, y, half * .6, 4, h, 2, "#c5304a"]);
    list.push([-9 + i, y, half * .6 + 1, 18 - i * 2, h - 8, 2, "#ffb53d"]);
    list.push([-half - 10, y + h, -half * .6 - 9, half * 2 + 20, 5, half * 1.2 + 18, "#8e2347"]);
    list.push([-half - 2, y + h + 5, -half * .6 - 3, half * 2 + 4, 6, half * 1.2 + 6, "#c5304a"]);
    list.push([-half - 14, y + h + 3, -half * .6 - 11, 7, 6, half * 1.2 + 22, "#ffd84d"], [half + 7, y + h + 3, -half * .6 - 11, 7, 6, half * 1.2 + 22, "#ffd84d"]);
  });
  list.push([-3, 124, -3, 6, 20, 6, "#ffd84d"], [-6, 130, -6, 12, 3, 12, "#ffd84d"]);
  return list;
};
const blossom = (r) => {
  const list = [[-3, 0, -3, 6, 30, 6, "#6b3a4a"], [-12, 22, -2, 10, 4, 4, "#6b3a4a"], [2, 26, -2, 12, 4, 4, "#6b3a4a"]];
  const pinks = ["#ff9ec4", "#ffc2da", "#f2719f"];
  for (let i = 0; i < 15; i++) {
    const s = 10 + Math.floor(r() * 9);
    list.push([-22 + Math.floor(r() * 34), 26 + Math.floor(r() * 24), -14 + Math.floor(r() * 18), s, s - 3, s, pinks[i % 3]]);
  }
  return list;
};
const lantern = () => [[-6, 0, -6, 12, 4, 12, "#8d7d95"], [-3, 4, -3, 6, 12, 6, "#a899ae"], [-6, 16, -6, 12, 10, 12, "#a899ae"], [-4, 18, 5, 8, 6, 2, "#ffd84d"], [-9, 26, -9, 18, 3, 18, "#8d7d95"], [-5, 29, -5, 10, 4, 10, "#a899ae"]];
const mentor = () => [
  // A rock, and someone sitting on it who has all day.
  [-18, 0, -14, 36, 14, 28, "#875279"], [-14, 14, -12, 28, 10, 24, "#6d3f63"], [-15, 24, -13, 30, 3, 26, "#a5dd5a"],
  [-11, 27, -7, 22, 5, 14, "#23a6a0"], [-7, 32, -5, 14, 12, 10, "#2fc4b8"], [-8, 42, -6, 16, 2, 12, "#ffd84d"],
  [-10, 32, -4, 4, 9, 8, "#1c8a88"], [6, 32, -4, 4, 9, 8, "#1c8a88"], [-6, 30, 5, 12, 3, 4, "#d99a6c"],
  [-5, 44, -5, 10, 10, 10, "#d99a6c"], [-6, 52, -6, 12, 4, 12, "#2a2150"], [-6, 47, -6, 2, 6, 12, "#2a2150"], [5, 47, -6, 1, 6, 12, "#2a2150"],
  [-4, 48, 5, 3, 2, 1, "#2a2150"], [1, 48, 5, 3, 2, 1, "#2a2150"], [-4, 43, 4, 8, 3, 2, "#fffaf0"],
  [14, 27, 0, 2, 34, 2, "#6b3a4a"], [11, 61, -2, 8, 7, 6, "#ffd84d"]
];
const cloud = (tone, shade) => [[0, 0, 0, 64, 10, 20, shade], [6, 4, 1, 52, 12, 18, tone], [14, 14, 2, 24, 10, 16, tone], [30, 14, 2, 18, 6, 16, tone]];

const windowFrame = (accent) => [
  [0, 0, 0, 130, 92, 6, "#f7f3ff"], [0, 92, 0, 130, 14, 6, accent], [6, 96, 6, 6, 6, 2, "#fff"], [16, 96, 6, 6, 6, 2, "#fff"], [26, 96, 6, 6, 6, 2, "#fff"],
  [8, 50, 6, 52, 34, 3, accent], [68, 74, 6, 52, 8, 2, "#cfc7e0"], [68, 62, 6, 40, 6, 2, "#cfc7e0"], [68, 50, 6, 46, 6, 2, "#cfc7e0"],
  [8, 10, 6, 34, 30, 3, "#37e0ee"], [48, 10, 6, 34, 30, 3, "#ffd84d"], [88, 10, 6, 34, 30, 3, "#ff4f8f"]
];
const cursor = () => {
  const rows = ["#..........", "##.........", "###........", "####.......", "#####......", "######.....", "#######....", "########...", "#########..", "##########.", "######.....", "##.###.....", "#...###....", ".....##...."];
  const list = [];
  rows.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === "#") list.push([x * 6, (13 - y) * 6, 0, 6, 6, 12, x === 0 || row[x + 1] !== "#" ? "#1b1440" : "#ffffff"]); }));
  return list;
};
const toggle = (on) => [[0, 0, 0, 72, 34, 20, on ? "#3ddc84" : "#b5aac9"], [-4, 5, 0, 80, 24, 20, on ? "#3ddc84" : "#b5aac9"], [on ? 40 : 4, 4, 4, 28, 26, 26, "#ffffff"]];
const swatches = () => ["#ff4f8f", "#ff8a2a", "#ffd84d", "#3ddc84", "#37e0ee", "#7a5cff"].map((c, i) => [i * 14, 0, 0, 13, 28 + ((i * 37) % 50), 24, c]);

const rocket = (body, accent, dark) => {
  const list = [
    [-14, 10, -14, 28, 84, 28, body], [-16, 18, -10, 32, 66, 20, body], [-10, 18, -16, 20, 66, 32, body],
    [-11, 94, -11, 22, 14, 22, accent], [-7, 108, -7, 14, 11, 14, accent], [-3, 119, -3, 6, 9, 6, accent],
    [-16.5, 34, -10.5, 33, 7, 21, accent], [-10.5, 34, -16.5, 21, 7, 33, accent], [-14.5, 34, -14.5, 29, 7, 29, accent],
    [-8, 60, 16, 16, 16, 2, dark], [-5, 63, 18, 10, 10, 1, "#9bf0ff"], [-5, 70, 19, 4, 3, 1, "#ffffff"],
    [-10, 2, -10, 20, 8, 20, dark]
  ];
  [[-30, -3, 16, 6], [14, -3, 16, 6]].forEach(([x, z, w, d]) => list.push([x, 4, z, w, 26, d, accent], [x + (x < 0 ? 6 : 0), 30, z, 10, 12, d, accent]));
  list.push([-3, 4, 14, 6, 26, 16, accent]);
  return list;
};
const gantry = () => {
  const list = [];
  for (let y = 0; y < 130; y += 26) list.push([0, y, 0, 4, 26, 4, "#ff8a2a"], [24, y, 0, 4, 26, 4, "#ff8a2a"], [0, y, 24, 4, 26, 4, "#ff8a2a"], [24, y, 24, 4, 26, 4, "#ff8a2a"], [0, y + 22, 0, 28, 4, 28, "#c65a12"]);
  list.push([28, 96, 8, 26, 5, 12, "#ff8a2a"], [28, 48, 8, 26, 5, 12, "#ff8a2a"], [8, 130, 8, 12, 16, 12, "#fff3dc"], [11, 146, 11, 6, 6, 6, "#ff4f4f"]);
  return list;
};
const crate = () => [[0, 0, 0, 26, 24, 26, "#d9883c"], [-1, 0, -1, 28, 4, 28, "#8e4f1c"], [-1, 20, -1, 28, 4, 28, "#8e4f1c"], [9, 4, 25, 8, 16, 2, "#fff3dc"]];

const ease = (t) => t * t * (3 - 2 * t);
const clamp = THREE.MathUtils.clamp;
const smoothstep = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const backOut = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

export function createLevel1({ burst, emit }) {
  const group = new THREE.Group();
  const disposables = [];
  const keep = (thing) => { disposables.push(thing); return thing; };
  const random = seeded(42);
  const tiles = makeTiles();
  Object.values(tiles).forEach(keep);

  const solid = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const model = (list, x, y, z, parent = group) => {
    const mesh = new THREE.Mesh(keep(boxes(list)), solid);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // ---- Ground --------------------------------------------------------------------
  const built = { value: 0 };
  // Tiles of the third world pop up in a wave out from the Shift key.
  const growing = (map) => {
    const material = new THREE.MeshLambertMaterial({ map });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uBuilt = built;
      shader.vertexShader = "uniform float uBuilt;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 cell = instanceMatrix[3].xyz;
        float gone = clamp(uBuilt - distance(cell.xz, vec2(119.8, 0.)) * .075, 0., 1.);
        float rise = gone - 1.;
        transformed *= gone <= 0. ? 0. : 1. + 2.7 * rise * rise * rise + 1.7 * rise * rise;`);
    };
    return material;
  };
  const cells = { bank: [], moss: [], plan: [], yard: [] };
  const under = { bank: [], moss: [], yard: [] };
  for (let x = 0; x < LENGTH; x++) {
    const name = ["bank", "moss", "plan", "yard"][worldAt(x)];
    const top = ground[x];
    if (!top) continue;
    for (let z = Z0; z < Z1; z++) {
      cells[name].push([x, top - 1, z]);
      // Below the surface only the faces you can ever see are worth having.
      const edge = z === Z1 - 1 || z === Z0 || !ground[x - 1] || !ground[x + 1] || x === 0 || x === LENGTH - 1 || top > 2;
      if (edge) for (let y = -4; y < top - 1; y++) (under[name] || cells.plan).push([x, y, z]);
    }
  }
  const lay = (list, side, top) => { const mesh = blocks(list, side, top); group.add(mesh); disposables.push(mesh); return mesh; };
  lay(cells.bank, tiles.bankSide, tiles.bankTop);
  lay(under.bank, tiles.bankUnder, tiles.bankUnder);
  lay(cells.moss, tiles.mossSide, tiles.mossTop);
  lay(under.moss, tiles.mossUnder, tiles.mossUnder);
  const drawing = blocks(cells.plan, tiles.plan, tiles.plan, keep(tileGeometry(.98)));
  group.add(drawing);
  const real = blocks(cells.plan, growing(tiles.builtSide), growing(tiles.builtTop), keep(tileGeometry(1.002)));
  const plastic = ["#ff4f8f", "#ff8a2a", "#ffd84d", "#37e0ee", "#7a5cff", "#3ddc84"].map((c) => new THREE.Color(c));
  const pale = new THREE.Color("#efeaff");
  cells.plan.forEach(([x, y, z], i) => real.setColorAt(i, y === 1 && random() < .3 ? plastic[Math.floor(random() * 6)] : pale));
  real.castShadow = false;
  group.add(real);
  lay(cells.yard, tiles.yardSide, tiles.yardTop);
  lay(under.yard, tiles.yardUnder, tiles.yardUnder);

  // Platforms: two stacks of coins, and two blocks he never got to in the drawing.
  const stack = [];
  [[30, 32, 4], [35, 37, 6]].forEach(([a, b, h]) => { for (let x = a; x <= b; x++) for (let y = 2; y < h; y++) for (let z = -1; z <= 1; z++) stack.push([x, y, z]); });
  lay(stack, tiles.stackSide, tiles.stackTop);
  const ledge = [];
  for (let x = 133; x <= 135; x++) for (let y = 2; y < 4; y++) for (let z = -1; z <= 1; z++) ledge.push([x, y, z]);
  const ledgeMesh = blocks(ledge, growing(tiles.builtSide), growing(tiles.builtTop), keep(tileGeometry(1)));
  ledge.forEach((_, i) => ledgeMesh.setColorAt(i, plastic[4]));
  ledgeMesh.castShadow = false;
  group.add(ledgeMesh);

  // ---- Behind the run ---------------------------------------------------------------
  // In 8-bit there's no perspective, so the backdrops slide by hand; past the
  // Shift key they stop where they are and real depth takes over.
  // Each world's set rises as he comes to it and sinks as he leaves. x is where
  // a piece belongs: mid-screen when the camera is there.
  const DEPTHS = [.2, .42, .7];
  const sets = [];
  const back = (layer, world, list, x, y, z) => {
    const mesh = model(list, x, y, z);
    sets.push({ mesh, x, y, k: DEPTHS[layer], world });
    return mesh;
  };

  // 1-1
  back(0, 0, bank(), 27, 2, -12);
  back(0, 0, tower(58, 120, 30, "#8ed0d8", "#e8f7f5", "#4f98a8", "#fff3b0"), 9, 2, -15);
  back(0, 0, tower(46, 92, 30, "#a3dbe0", "#ffffff", "#5fa8b6", "#fff3b0"), 46, 2, -13);
  [[-5, 150], [5, 118], [14, 168], [23, 128], [32, 176], [41, 140], [50, 120]].forEach(([x, h], i) => back(1, 0, tower(74, h, 24, i % 2 ? "#b4e3ee" : "#a6dbea", "#cdeef4", "#9ad3e4", "#d9f6fb"), x, 1, -26));
  // 1-2
  back(0, 1, pagoda(), 83, 2, -14);
  [53, 63, 72.5, 92].forEach((x) => back(0, 1, blossom(random), x, 2, -9.5));
  [[52, 7, 26], [66, 9, 24], [81, 6, 28], [94, 8, 26]].forEach(([x, steps, tall]) => back(1, 1, mountain(steps, tall, "#b58ac0", "#a377b3", "#fff1f6"), x, 1, -28));
  [50, 68, 81, 89].forEach((x) => model(lantern(), x + .5, 2, -2.2));
  const guru = model(mentor(), 65.6, 2, -2.6);
  // Clouds, over everything until the yard.
  for (let i = 0; i < 13; i++) {
    const warm = i > 6;
    back(2, 2, cloud(warm ? "#fff0dc" : "#ffffff", warm ? "#ffc9b0" : "#c4ecf8"), i * 9.4, 8.6 + random() * 5.4, -34);
  }

  // 1-3: each thing twice, as a drawing and as itself.
  const line = keep(new THREE.LineBasicMaterial({ color: "#d6e6ff", transparent: true }));
  const things = [];
  const thing = (list, x, y, z) => {
    const mesh = model(list, x, y, z);
    const edges = new THREE.LineSegments(keep(new THREE.EdgesGeometry(mesh.geometry, 20)), line);
    edges.position.copy(mesh.position);
    group.add(edges);
    mesh.scale.setScalar(.001);
    things.push({ mesh, edges, delay: Math.hypot(x - 119.8, z) * .075 });
  };
  thing(windowFrame("#7a5cff"), 97.5, 2.5, -6);
  thing(toggle(true), 107, 5.6, -5);
  thing(cursor(), 111.4, 2.6, -5);
  thing(windowFrame("#ff8a2a"), 122, 2.5, -8);
  thing(swatches(), 131.5, 2, -6);
  thing(toggle(false), 137.6, 2, -5);
  thing(cursor(), 128.6, 6, -8.5);
  thing(windowFrame("#ff4f8f"), 137, 2.5, -9);

  // The Shift key.
  const keyArt = document.createElement("canvas");
  keyArt.width = 64;
  keyArt.height = 48;
  const keyCtx = keyArt.getContext("2d");
  keyCtx.fillStyle = "#fff6df";
  keyCtx.fillRect(0, 0, 64, 48);
  keyCtx.fillStyle = "#1b1440";
  [[30, 8, 4], [26, 12, 12], [22, 16, 20], [18, 20, 28]].forEach(([x, y, w]) => keyCtx.fillRect(x, y, w, 4));
  keyCtx.fillRect(26, 24, 12, 14);
  const keyTop = keep(new THREE.CanvasTexture(keyArt));
  keyTop.colorSpace = THREE.SRGBColorSpace;
  keyTop.magFilter = THREE.NearestFilter;
  const frontArt = document.createElement("canvas");
  frontArt.width = 64;
  frontArt.height = 16;
  const frontCtx = frontArt.getContext("2d");
  frontCtx.fillStyle = "#ffb53d";
  frontCtx.fillRect(0, 0, 64, 16);
  frontCtx.fillStyle = "#fff6df";
  frontCtx.fillRect(0, 0, 64, 3);
  write(frontCtx, "SHIFT", 18, 6, 1, "#1b1440");
  const keyFront = keep(new THREE.CanvasTexture(frontArt));
  keyFront.colorSpace = THREE.SRGBColorSpace;
  keyFront.magFilter = THREE.NearestFilter;
  const key = new THREE.Group();
  const keySide = keep(new THREE.MeshLambertMaterial({ color: "#ffb53d" }));
  const keyFace = keep(new THREE.MeshLambertMaterial({ map: keyTop }));
  const keyCap = new THREE.Mesh(keep(new THREE.BoxGeometry(4, 1, 3)), [keySide, keySide, keyFace, keySide, keep(new THREE.MeshLambertMaterial({ map: keyFront })), keySide]);
  keyCap.castShadow = true;
  key.add(keyCap);
  key.position.set(120, 2.5, 0);
  group.add(key);

  // 1-4
  const yard = [
    { mesh: model(rocket("#fff6e6", "#ff8a2a", "#3b3869"), 175.4, 2, -4.6), kind: "ships" },
    { mesh: model(rocket("#e4f8fb", "#23b3c4", "#3b3869"), 181.6, 2, -5.6), kind: "flops" },
    { mesh: model(rocket("#ffe9f1", "#ff4f8f", "#3b3869"), 188.4, 2, -6.6), kind: "waits" }
  ];
  model(gantry(), 184.8, 2, -7.8);
  model(gantry(), 157, 2, -8.4);
  [[153.4, -4], [155.2, -4.4], [154.2, -4.2, 1.5], [162.6, -6], [195.4, -5.6]].forEach(([x, z, up = 0]) => model(crate(), x, 2 + up, z));
  const planet = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(9, 1)), keep(new THREE.MeshLambertMaterial({ color: "#ff9ec4", flatShading: true, fog: false })));
  planet.position.set(236, 25, -52);
  group.add(planet);

  // ---- Televisions ------------------------------------------------------------------
  const tones = ["#ffb53d", "#2fd6c4", "#ff4f8f", "#ff8a2a"];
  const shell = keep(new THREE.MeshLambertMaterial({ color: "#f0dfbd" }));
  const tvBox = keep(new THREE.BoxGeometry(2, 2, 1.5));
  const tvs = STOPS.flatMap((stop, s) => stop.tvs.map((x) => {
    const off = keep(screenTexture(false, tones[s], QUESTION));
    const on = keep(screenTexture(true, tones[s]));
    const face = new THREE.MeshBasicMaterial({ map: off });
    disposables.push(face);
    const mesh = new THREE.Mesh(tvBox, [shell, shell, shell, shell, face, shell]);
    mesh.position.set(x, 6.5, 0);
    mesh.castShadow = true;
    const legs = model([[-3, 16, -2, 2, 9, 2, "#8a7a60"], [4, 16, -2, 2, 7, 2, "#8a7a60"], [-4, 24, -3, 4, 4, 4, "#ff4f4f"]], 0, 0, 0, mesh);
    legs.castShadow = false;
    group.add(mesh);
    return { x, stop: s, mesh, face, on, off, lit: false, bump: 0, glow: 0 };
  }));

  // ---- Screens nobody can read ---------------------------------------------------------
  const noise = [keep(staticTexture(0)), keep(staticTexture(1))];
  const clear = keep(clearTexture());
  const foeBox = keep(new THREE.BoxGeometry(20 * PX, 1, 10 * PX));
  const foeShell = keep(new THREE.MeshLambertMaterial({ color: "#3a3170" }));
  const foes = foesAt.map((x) => {
    const face = keep(new THREE.MeshBasicMaterial({ map: noise[0] }));
    const mesh = new THREE.Group();
    const set = new THREE.Mesh(foeBox, [foeShell, foeShell, foeShell, foeShell, face, foeShell]);
    set.position.y = .62;
    set.castShadow = true;
    const feet = model([[-8, 0, -4, 6, 3, 8, "#ff4f4f"], [2, 0, -4, 6, 3, 8, "#ff4f4f"]], 0, 0, 0, mesh);
    mesh.add(set);
    mesh.position.set(x, 2, 0);
    group.add(mesh);
    return { x, mesh, set, feet, face, flat: false, k: 0 };
  });

  // ---- Coins ---------------------------------------------------------------------------
  const coins = [];
  arcs.forEach((a) => { if (a.x1 - a.x0 > 2.3) [.3, .5, .7].forEach((u) => { const x = a.x0 + (a.x1 - a.x0) * u; coins.push({ x, y: heightAt(x) + 1.1 }); }); });
  [[19, 3], [49, 3], [97, 2], [111.6, 3], [139, 3], [144, 2], [155, 4], [160, 3], [184, 4]].forEach(([x, n]) => { for (let i = 0; i < n; i++) coins.push({ x: x + i * 1.2, y: 3 }); });
  // Out of reach, unless whoever's scrolling finds the jump key.
  [[20.2, 6.4], [21.4, 6.4], [50.2, 6.4], [97.6, 6.4], [98.8, 6.4], [113, 6.2], [140, 6.2], [157, 6.4], [158.2, 6.4], [185, 6.4]].forEach(([x, y]) => coins.push({ x, y, high: true }));
  coins.forEach((coin) => { coin.got = false; coin.k = 0; });
  const coinMesh = new THREE.InstancedMesh(keep(boxes([[-4, -6, -1.5, 8, 12, 3, "#ffd84d"], [-6, -4, -1.5, 12, 8, 3, "#ffd84d"], [-5, -5, -1.5, 10, 10, 3, "#ffd84d"], [-1, -3, -2, 2, 6, 4, "#b8741a"], [-4, 4, -2, 6, 1, 4, "#fff3b0"]])), solid, coins.length);
  coinMesh.frustumCulled = false;
  coinMesh.castShadow = true;
  disposables.push(coinMesh);
  group.add(coinMesh);

  // ---- The piece ------------------------------------------------------------------------
  const pieceMaterial = keep(new THREE.MeshBasicMaterial({ color: "#6fd0ff" }));
  const pieceCore = keep(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const piece = new THREE.Group();
  piece.add(new THREE.Mesh(keep(new THREE.BoxGeometry(1, 1, 1)), pieceMaterial));
  [[1.35, .22, .22], [.22, 1.35, .22], [.22, .22, 1.35]].forEach((s) => piece.add(new THREE.Mesh(keep(new THREE.BoxGeometry(...s)), pieceCore)));
  group.add(piece);

  // ---- Per frame ----------------------------------------------------------------------
  const at = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const where = new THREE.Vector3();
  const size = new THREE.Vector3();
  let builtOn = 0;
  let launch = 0;
  let pressed = 0;
  let puff = 0;
  let seen = false;

  /*
    px, py    the player; camX the camera; flat 1 in 2D … 0 in 3D
    shifted   the Shift key has been stomped; taken: he has the piece
  */
  const update = (dt, time, { px, py, camX, bits, shifted, taken, hop, quiet }) => {
    seen = taken;
    const step = bits < 2 ? Math.floor(time * 8) / 8 : time;
    // Once it's all seen from far off, every set is back up and where it belongs.
    const gone = taken ? [0, 0, 0] : [
      smoothstep(54, 64, camX),
      Math.max(1 - smoothstep(38, 48, camX), smoothstep(97, 107, camX)),
      smoothstep(97, 109, camX)
    ];
    sets.forEach(({ mesh, x, y, k, world }, i) => {
      const away = gone[world];
      mesh.visible = away < 1;
      mesh.position.x = taken ? x : x + (Math.min(camX, SHIFT_X) - x) * k;
      const drop = world === 2 ? away * 14 + Math.sin(step * .5 + i * 2) * .25 : -away * 24;
      mesh.position.y = y + (bits < 2 ? Math.round(drop * 16) / 16 : drop);
    });
    guru.scale.y = 1 + (Math.sin(step * 2) > 0 ? .012 : 0);

    // The build.
    builtOn = clamp(builtOn + (shifted ? dt / 2.6 : -dt / .7), 0, 1);
    built.value = builtOn * 6.2;
    line.opacity = 1 - ease(clamp(builtOn * 1.5, 0, 1));
    line.visible = line.opacity > .01;
    things.forEach(({ mesh, delay }) => {
      const k = clamp(built.value - delay, 0, 1);
      mesh.visible = k > 0;
      mesh.scale.setScalar(Math.max(.001, backOut(k)));
    });
    pressed += ((shifted ? 1 : 0) - pressed) * (1 - Math.exp(-dt * 22));
    keyCap.position.y = -.3 * pressed;

    // Televisions: he jumps, it's knocked, the tape plays.
    tvs.forEach((tv) => {
      if (!tv.lit && px > tv.x - .35) {
        tv.lit = true;
        tv.bump = -.2;
        if (!quiet) hop();
      } else if (tv.lit && px < tv.x - 1.8) {
        tv.lit = false;
        tv.face.map = tv.off;
      }
      if (tv.lit && tv.bump < 1) {
        const before = tv.bump;
        tv.bump = Math.min(1, tv.bump + dt * 1.15);
        if (before < 0 && tv.bump >= 0) {
          tv.face.map = tv.on;
          if (!quiet) {
            emit("tape", tv.stop);
            burst(tv.x, 7.6, 0, 14, ["#ffd84d", "#fff3b0", "#ff8a2a"], { up: 9, spread: 5 });
          }
        }
      }
      const knock = tv.lit && tv.bump > 0 ? Math.sin(Math.min(1, tv.bump * 2.6) * Math.PI) * .55 : 0;
      tv.mesh.position.y = 6.5 + (bits < 2 ? Math.round(knock * 8) / 8 : knock);
      tv.mesh.rotation.z = bits < 2 ? 0 : knock * .12;
    });

    // Screens: stomped, they come clear.
    foes.forEach((foe) => {
      const hit = px > foe.x - .05;
      if (hit !== foe.flat) {
        foe.flat = hit;
        if (hit && !quiet) {
          emit("stomp");
          burst(foe.x, 2.6, 0, 12, ["#f4f0ff", "#b9b4d6", "#3ddc84"], { up: 6, spread: 6 });
        }
      }
      foe.k += ((foe.flat ? 1 : 0) - foe.k) * (1 - Math.exp(-dt * 18));
      foe.face.map = foe.flat ? clear : noise[Math.floor(time * 9) % 2];
      foe.set.scale.y = 1 - foe.k * .62;
      foe.set.position.y = .62 - foe.k * .34;
      foe.set.rotation.z = foe.flat ? 0 : (Math.floor(time * 3) % 2 ? .07 : -.07);
      foe.feet.visible = foe.k < .5;
    });

    // Coins.
    let got = 0;
    coins.forEach((coin, i) => {
      if (!coin.got) {
        const reach = coin.high ? Math.abs(coin.x - px) < .9 && Math.abs(coin.y - (py + 1)) < 1.3 : px > coin.x - .4;
        if (reach) {
          coin.got = true;
          if (!quiet && Math.abs(coin.x - px) < 4) {
            emit("coin");
            burst(coin.x, coin.y, 0, 5, ["#ffd84d", "#fff3b0"], { up: 3, spread: 4, life: .4 });
          }
        }
      } else if (px < coin.x - 6) coin.got = false;
      if (coin.got) got += coin.high ? 5 : 1;
      coin.k += ((coin.got ? 0 : 1) - coin.k) * (1 - Math.exp(-dt * 20));
      quaternion.setFromAxisAngle(up, step * 3.4 + coin.x * .35);
      at.compose(where.set(coin.x, coin.y + coin.k * 0 + (1 - coin.k) * 1.2, 0), quaternion, size.setScalar(Math.max(.001, coin.k)));
      coinMesh.setMatrixAt(i, at);
    });
    coinMesh.instanceMatrix.needsUpdate = true;

    // Some of them even ship.
    const lit = tvs[tvs.length - 1].lit;
    const was = launch;
    launch = lit ? launch + dt : 0;
    if (lit && was < .5 && launch >= .5 && !quiet) emit("launch");
    yard.forEach(({ mesh, kind }, i) => {
      const t = Math.max(0, launch - .5);
      if (kind === "ships") {
        const rise = t < .8 ? 0 : Math.pow(t - .8, 2.2) * 3.2;
        mesh.position.y = 2 + Math.min(rise, 90);
        mesh.position.x = 175.4 + (t > 0 && t < 1.4 ? Math.sin(time * 70) * .05 : 0);
        mesh.visible = rise < 60;
      } else if (kind === "flops") {
        // Sputters, thinks about it, and lies down.
        const tip = clamp((t - 2) / 1.1, 0, 1);
        const fall = tip * tip;
        mesh.rotation.z = fall * 1.42 + (tip >= 1 ? Math.sin(Math.min(1, (t - 3.1) * 2) * Math.PI) * .07 : 0) + (t > .6 && t < 2 ? Math.sin(time * 40) * .02 : 0);
        mesh.position.y = 2 + fall * .9;
      } else mesh.position.y = 2 + (bits > 1 ? Math.sin(time * 1.5 + i) * 0 : 0);
    });
    puff += dt;
    if (launch > .5 && puff > .035 && !quiet) {
      puff = 0;
      const t = launch - .5;
      const y = yard[0].mesh.position.y;
      if (t < 5 && y < 40) burst(175.4 + (random() - .5) * 1.4, y + .1, -4.6 + (random() - .5) * 1.4, 3, ["#fff3b0", "#ffb53d", "#ff6a2a", "#f4f0ff", "#c9c5e6"], { up: -5, spread: 5, life: 1.1, size: .34, gravity: 0 });
      if (t > .5 && t < 2.1) burst(181.6, 2.3, -5.6, 1, ["#6a6390", "#b9b4d6"], { up: 2, spread: 2, life: .9, size: .3, gravity: -2 });
    }

    // The piece hangs there until he gets to it, then goes up and stays up.
    piece.rotation.y = step * 1.7;
    piece.rotation.x = Math.sin(step) * .3;
    const lift = taken ? 6 : 0;
    piece.position.set(PIECE_X + 1.6, THREE.MathUtils.damp(piece.position.y || 4.4, 4.4 + lift + Math.sin(step * 2.4) * .14, taken ? 3 : 8, dt), 0);
    const beat = .85 + Math.sin(time * 5) * .06;
    piece.scale.setScalar(THREE.MathUtils.damp(piece.scale.x, taken ? .001 : beat, 4, dt));
    return got;
  };

  const dispose = () => {
    group.traverse((node) => {
      if (node.isInstancedMesh) [].concat(node.material).forEach((m) => m.dispose());
    });
    disposables.forEach((d) => d.dispose?.());
  };

  return { group, update, dispose, rise: () => (seen || !yard[0].mesh.visible ? 0 : yard[0].mesh.position.y - 2), coins: coins.reduce((n, c) => n + (c.high ? 5 : 1), 0) };
}
