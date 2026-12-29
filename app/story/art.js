import * as THREE from "three";

/*
  Pixel art and voxel modelling, all drawn in code.

    paint()     a small canvas texture drawn pixel by pixel
    boxes()     one mesh geometry out of coloured boxes, in pixels
    blocks()    instanced 1×1×1 tiles with a side and a top texture
    letters()   where the pixels of a word sit, for building it out of cubes

  One tile is 1 world unit and 16 art pixels.
*/

export const PX = 1 / 16;

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// draw(p, random): p(x, y, colour, w, h) fills pixels, y down from the top.
export function paint(w, h, draw, seed = 7) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  draw((x, y, colour, pw = 1, ph = 1) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, pw, ph);
  }, seeded(seed), ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// ---- Boxes ---------------------------------------------------------------------
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }
];
const tint = new THREE.Color();

// Each box is [x, y, z, w, h, d, colour], x/y/z its lowest corner, in pixels.
export function boxes(list, unit = PX) {
  const position = [];
  const normal = [];
  const colour = [];
  const index = [];
  list.forEach(([x, y, z, w, h, d, hex]) => {
    tint.set(hex);
    FACES.forEach(({ n, c }) => {
      const at = position.length / 3;
      c.forEach(([i, j, k]) => {
        position.push((x + i * w) * unit, (y + j * h) * unit, (z + k * d) * unit);
        normal.push(...n);
        colour.push(tint.r, tint.g, tint.b);
      });
      index.push(at, at + 1, at + 2, at, at + 2, at + 3);
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  geometry.setIndex(index);
  return geometry;
}

// ---- Tiles ---------------------------------------------------------------------
// A unit box in two groups: its sides and underside (0), and its top (1).
export function tileGeometry(size = 1) {
  const box = new THREE.BoxGeometry(size, size, size);
  const from = box.index.array;
  const face = (i) => Array.from(from.slice(i * 6, i * 6 + 6));
  box.setIndex([0, 1, 3, 4, 5, 2].flatMap(face));
  box.clearGroups();
  box.addGroup(0, 30, 0);
  box.addGroup(30, 6, 1);
  return box;
}

const matrix = new THREE.Matrix4();
// cells: [x, y, z] lowest corners.
export function blocks(cells, side, top, geometry = tileGeometry()) {
  const materials = [side, top].map((map) => map.isMaterial ? map : new THREE.MeshLambertMaterial({ map }));
  const mesh = new THREE.InstancedMesh(geometry, materials, cells.length);
  cells.forEach(([x, y, z], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x + .5, y + .5, z + .5)));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

// ---- Letters -------------------------------------------------------------------
// A chunky 5×7 face, drawn for this site (only the letters it needs).
const GLYPH = {
  A: [".###.", "##.##", "##.##", "#####", "##.##", "##.##", "##.##"],
  D: ["####.", "##.##", "##.##", "##.##", "##.##", "##.##", "####."],
  F: ["#####", "##...", "##...", "####.", "##...", "##...", "##..."],
  H: ["##.##", "##.##", "##.##", "#####", "##.##", "##.##", "##.##"],
  I: ["####", ".##.", ".##.", ".##.", ".##.", ".##.", "####"],
  N: ["##..#", "###.#", "#####", "##.##", "##..#", "##..#", "##..#"],
  R: ["####.", "##.##", "##.##", "####.", "##.##", "##.##", "##.##"],
  S: [".####", "##...", "##...", ".###.", "...##", "...##", "####."],
  T: ["######", "######", "..##..", "..##..", "..##..", "..##..", "..##.."],
  "?": ["####.", "...##", "...##", ".###.", ".##..", ".....", ".##.."],
  " ": ["...", "...", "...", "...", "...", "...", "..."]
};

export function letters(word) {
  const pixels = [];
  let x = 0;
  [...word].forEach((letter, li) => {
    const rows = GLYPH[letter] || GLYPH[" "];
    rows.forEach((row, y) => [...row].forEach((bit, i) => { if (bit === "#") pixels.push({ x: x + i, y: 6 - y, letter: li }); }));
    x += rows[0].length + 1;
  });
  return { pixels, width: x - 1 };
}

// The same letters onto a canvas (for the cabinet's marquee).
export function write(ctx, word, x, y, size, colour) {
  const { pixels, width } = letters(word);
  ctx.fillStyle = colour;
  pixels.forEach((p) => ctx.fillRect(x + p.x * size, y + (6 - p.y) * size, size, size));
  return width * size;
}

// ---- The tiles of the four worlds ------------------------------------------------
export function makeTiles() {
  // 1-1: a bank's floor. Gold trim on teal stone.
  const bankSide = paint(16, 16, (p) => {
    p(0, 0, "#14696f", 16, 16);
    p(0, 0, "#ffd84d", 16, 3);
    p(0, 0, "#fff3b0", 16, 1);
    p(0, 3, "#b8741a", 16, 1);
    p(0, 4, "#0d4a56", 16, 1);
    p(0, 10, "#0d4a56", 16, 1);
    p(7, 5, "#0d4a56", 1, 5);
    p(15, 11, "#0d4a56", 1, 5);
    p(0, 5, "#1f8a8a", 7, 1);
    p(8, 5, "#1f8a8a", 8, 1);
    p(0, 11, "#1f8a8a", 15, 1);
  });
  const bankTop = paint(16, 16, (p) => {
    p(0, 0, "#2fb3a6", 16, 16);
    p(0, 0, "#53d1bd", 8, 8);
    p(8, 8, "#53d1bd", 8, 8);
  });
  const bankUnder = paint(16, 16, (p) => {
    p(0, 0, "#0f5561", 16, 16);
    p(0, 7, "#0a3d4a", 16, 1);
    p(0, 15, "#0a3d4a", 16, 1);
    p(4, 0, "#0a3d4a", 1, 7);
    p(12, 8, "#0a3d4a", 1, 7);
  });
  // 1-2: the mentor's mountain. Moss over plum rock.
  const mossSide = paint(16, 16, (p, r) => {
    p(0, 0, "#6d3f63", 16, 16);
    for (let i = 0; i < 14; i++) p(Math.floor(r() * 14), 5 + Math.floor(r() * 10), i % 2 ? "#53294f" : "#875279", 2, 1);
    p(0, 0, "#a5dd5a", 16, 2);
    p(0, 2, "#5fae45", 16, 2);
    [1, 4, 5, 9, 12, 13].forEach((x, i) => p(x, 4, "#3d8240", 1, 1 + i % 3));
  }, 11);
  const mossTop = paint(16, 16, (p, r) => {
    p(0, 0, "#7cc84c", 16, 16);
    for (let i = 0; i < 22; i++) p(Math.floor(r() * 16), Math.floor(r() * 16), i % 3 ? "#5fae45" : "#a5dd5a");
  }, 5);
  const mossUnder = paint(16, 16, (p, r) => {
    p(0, 0, "#532b50", 16, 16);
    for (let i = 0; i < 16; i++) p(Math.floor(r() * 14), Math.floor(r() * 16), i % 2 ? "#41203f" : "#6d3f63", 2, 1);
  }, 17);
  // 1-3: still a drawing.
  const plan = paint(16, 16, (p) => {
    p(0, 0, "#1d55e8", 16, 16);
    for (let i = 0; i < 16; i += 2) {
      p(i, 0, "#9cc4ff");
      p(0, i, "#9cc4ff");
    }
    p(8, 8, "#4b7dff");
    p(7, 8, "#4b7dff", 3, 1);
    p(8, 7, "#4b7dff", 1, 3);
  });
  // …and once it's built: component-library plastic, tinted per tile.
  const builtSide = paint(16, 16, (p) => {
    p(0, 0, "#e9e4f5", 16, 16);
    p(0, 0, "#ffffff", 16, 2);
    p(0, 14, "#b5aac9", 16, 2);
    p(15, 2, "#cfc7e0", 1, 12);
    p(6, 6, "#d6cee6", 4, 4);
  });
  const builtTop = paint(16, 16, (p) => {
    p(0, 0, "#ffffff", 16, 16);
    p(0, 15, "#d9d2e6", 16, 1);
    p(15, 0, "#d9d2e6", 1, 16);
    p(5, 5, "#ece7f5", 6, 6);
    p(5, 5, "#ffffff", 5, 1);
  });
  // 1-4: the launch yard.
  const yardSide = paint(16, 16, (p) => {
    p(0, 0, "#5c5a86", 16, 16);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) p(i, j, (i + j) % 8 < 4 ? "#ff8a2a" : "#2a2150");
    p(0, 4, "#39366a", 16, 1);
    p(0, 5, "#8583b3", 16, 1);
    p(2, 8, "#39366a", 2, 2);
    p(12, 8, "#39366a", 2, 2);
    p(0, 15, "#39366a", 16, 1);
  });
  const yardTop = paint(16, 16, (p) => {
    p(0, 0, "#7f7dad", 16, 16);
    p(0, 0, "#9d9bc9", 16, 1);
    p(0, 0, "#9d9bc9", 1, 16);
    p(0, 15, "#5c5a86", 16, 1);
    p(15, 0, "#5c5a86", 1, 16);
    p(2, 2, "#5c5a86", 1, 1);
    p(13, 13, "#5c5a86", 1, 1);
  });
  const yardUnder = paint(16, 16, (p) => {
    p(0, 0, "#3b3869", 16, 16);
    p(0, 15, "#2a2150", 16, 1);
    p(8, 0, "#2a2150", 1, 16);
  });
  // Coin stacks (1-1's platforms).
  const stackSide = paint(16, 16, (p) => {
    for (let y = 0; y < 16; y += 4) {
      p(0, y, "#ffd84d", 16, 4);
      p(0, y, "#fff3b0", 16, 1);
      p(0, y + 3, "#b8741a", 16, 1);
      for (let x = y % 8 ? 1 : 3; x < 16; x += 4) p(x, y + 1, "#e8a52b", 1, 2);
    }
  });
  const stackTop = paint(16, 16, (p) => {
    p(0, 0, "#ffd84d", 16, 16);
    p(3, 3, "#e8a52b", 10, 10);
    p(4, 4, "#ffe680", 8, 8);
    p(7, 5, "#b8741a", 2, 6);
  });
  return { bankSide, bankTop, bankUnder, mossSide, mossTop, mossUnder, plan, builtSide, builtTop, yardSide, yardTop, yardUnder, stackSide, stackTop };
}

// The front of a television: a question while it's off, a tape once it's hit.
export function screenTexture(on, colour, mark) {
  return paint(32, 32, (p) => {
    p(0, 0, "#f6ead0", 32, 32);
    p(0, 0, "#fffaf0", 32, 2);
    p(0, 29, "#b69b78", 32, 3);
    p(30, 0, "#d3bd97", 2, 32);
    p(3, 3, "#2a2150", 26, 21);
    p(4, 4, on ? colour : "#1b1440", 24, 19);
    if (on) {
      p(4, 4, "#ffffff", 24, 2);
      for (let y = 8; y < 23; y += 4) p(4, y, "rgba(0,0,0,.14)", 24, 1);
      // A cassette.
      p(8, 9, "#1b1440", 16, 11);
      p(9, 10, "#fff6df", 14, 5);
      p(11, 11, "#1b1440", 3, 3);
      p(18, 11, "#1b1440", 3, 3);
      p(11, 17, "#fff6df", 10, 1);
    } else {
      mark.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === "#") p(11 + x * 2, 7 + y * 2, colour, 2, 2); }));
    }
    p(5, 26, on ? "#ff4f4f" : "#7c6a50", 2, 2);
    p(20, 26, "#7c6a50", 2, 2);
    p(24, 26, "#7c6a50", 2, 2);
  });
}
export const QUESTION = GLYPH["?"];

// A screen nobody can read: static, with a scowl. Two frames.
export function staticTexture(frame) {
  return paint(20, 16, (p, r) => {
    const greys = ["#1b1440", "#6a6390", "#b9b4d6", "#f4f0ff"];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 20; x++) p(x, y, greys[Math.floor(r() * 4)]);
    p(3, 4, "#1b1440", 5, 5);
    p(12, 4, "#1b1440", 5, 5);
    p(4, 6, "#ff4f4f", 3, 2);
    p(13, 6, "#ff4f4f", 3, 2);
    p(3, 3, "#1b1440", 3, 1);
    p(14, 3, "#1b1440", 3, 1);
    p(6, 12, "#1b1440", 8, 2);
  }, 30 + frame);
}
export function clearTexture() {
  return paint(20, 16, (p) => {
    p(0, 0, "#3ddc84", 20, 16);
    p(0, 0, "#9bffc4", 20, 1);
    [[5, 8], [6, 9], [7, 10], [8, 11], [9, 10], [10, 9], [11, 8], [12, 7], [13, 6], [14, 5]].forEach(([x, y]) => p(x, y, "#ffffff", 2, 2));
  });
}
