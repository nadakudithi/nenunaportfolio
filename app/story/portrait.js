import * as THREE from "three";
import { letters, seeded } from "./art";

/*
  The canvas everything happens on: the portrait, 200 × 112 tiles.

  Each stage is played on its own part of it. When a stage ends the camera pulls
  back and its tiles turn over to show what they were a picture of. The rest
  stays face down until its own stage is done.

  Stage 1 is y 0…15, right across: the eyes.
*/

const COLS = 200;
const ROWS = 112;
export const BOTTOM = -77;
export const CANVAS = { width: COLS, height: ROWS, bottom: BOTTOM, midY: BOTTOM + ROWS / 2 };
// The eyes, for the last look: centre and size, in tiles.
export const EYES = { x: 100.5, y: 7.4, width: 58 };
// Which part of the 1600 × 900 photo the canvas covers.
const CROP = { x: 350, y: 42, w: 900, h: 504 };
const Z = 5.2;

export function createPortrait(src) {
  const uniforms = { uWave: { value: 0 }, uLit: { value: 0 }, uTime: { value: 0 }, uFrom: { value: new THREE.Vector2(192, 4) } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 aCell;   // x, y, 1 if it's part of a finished stage
      attribute vec3 aFace;   // its colour in the portrait
      attribute vec3 aBack;   // its colour face down
      attribute vec2 aSeed;
      uniform float uWave, uLit, uTime;
      uniform vec2 uFrom;
      varying vec3 vColour;
      varying float vShade;
      void main() {
        float far = distance(aCell.xy, uFrom);
        // It lands face down, out from where he's standing…
        float land = clamp(uWave * 2.05 - far * .0045 - aSeed.x * .12, 0., 1.);
        land = land * land * (3. - 2. * land);
        // …and, in the finished stage, turns over, left to right.
        float turn = aCell.z * clamp(uLit * 1.45 - aCell.x * .0052 - aSeed.y * .12, 0., 1.);
        // (Until then the stage itself is on show there, so its tiles keep out of it.)
        if (aCell.z > .5) land = min(land, smoothstep(0., .25, turn));
        float angle = (1. - turn) * 3.14159265;
        float light = dot(aFace, vec3(.3, .6, .1));
        float hop = sin(turn * 3.14159265) * 3.4 + (aCell.z > .5 ? 0. : (1. - land) * 26.);
        vec3 p = position;
        p.z *= 1. + turn * light * 4.;
        p *= land * 1.004;
        float c = cos(angle), s = sin(angle);
        vec3 q = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
        vec3 n = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
        vec3 world = vec3(aCell.xy + .5, ${Z.toFixed(1)} + hop) + q;
        float bright = smoothstep(.45, .9, light);
        float twinkle = 1. + bright * turn * .35 * sin(uTime * 3. + aSeed.x * 40.);
        vColour = mix(aBack, aFace * twinkle, step(.5, turn));
        vShade = .55 + .45 * max(0., dot(n, normalize(vec3(-.25, .45, 1.))));
        vShade += sin(turn * 3.14159265) * .5;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      varying vec3 vColour;
      varying float vShade;
      void main() { gl_FragColor = vec4(vColour * vShade, 1.); }`
  });

  const box = new THREE.BoxGeometry(1, 1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = box.index;
  geometry.setAttribute("position", box.attributes.position);
  geometry.setAttribute("normal", box.attributes.normal);
  const total = COLS * ROWS;
  geometry.instanceCount = total;
  const cell = new Float32Array(total * 3);
  const face = new Float32Array(total * 3);
  const back = new Float32Array(total * 3);
  const seeds = new Float32Array(total * 2);
  const random = seeded(9);
  const colour = new THREE.Color();

  // A question mark on each part still to find.
  const marks = new Set();
  const mark = (cx, bottom, scale) => letters("?").pixels.forEach((p) => {
    for (let i = 0; i < scale; i++) for (let j = 0; j < scale; j++) marks.add(Math.round(cx - 2.5 * scale + p.x * scale + i) + "," + (bottom + p.y * scale + j));
  });
  mark(100, 18, 2);
  mark(34, -56, 5);
  mark(100, -56, 5);
  mark(166, -56, 5);

  for (let row = 0; row < ROWS; row++) for (let x = 0; x < COLS; x++) {
    const i = row * COLS + x;
    const y = BOTTOM + row;
    cell.set([x, y, y >= 0 && y < 15 ? 1 : 0], i * 3);
    colour.set(marks.has(x + "," + y) ? "#4a3f86" : (x + y) % 2 ? "#1c1740" : "#211b4a");
    back.set([colour.r, colour.g, colour.b], i * 3);
    face.set([.02, .02, .06], i * 3);
    seeds.set([random(), random()], i * 2);
  }
  const add = (name, array, n) => {
    const attribute = new THREE.InstancedBufferAttribute(array, n);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  add("aCell", cell, 3);
  const faces = add("aFace", face, 3);
  add("aBack", back, 3);
  add("aSeed", seeds, 2);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;

  // The photo, one pixel a tile, lifted out of the dark and cut to few colours.
  let gone = false;
  const image = new Image();
  image.onload = () => {
    if (gone) return;
    const canvas = document.createElement("canvas");
    canvas.width = COLS;
    canvas.height = ROWS;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    const k = image.naturalWidth / 1600;
    ctx.drawImage(image, CROP.x * k, CROP.y * k, CROP.w * k, CROP.h * k, 0, 0, COLS, ROWS);
    const { data } = ctx.getImageData(0, 0, COLS, ROWS);
    // At this size every edge counts: sharpen before cutting the colours.
    const soft = data.slice();
    const pick = (x, r, c) => soft[(Math.min(ROWS - 1, Math.max(0, r)) * COLS + Math.min(COLS - 1, Math.max(0, x))) * 4 + c];
    for (let r = 0; r < ROWS; r++) for (let x = 0; x < COLS; x++) for (let c = 0; c < 3; c++) {
      const round = (pick(x - 1, r, c) + pick(x + 1, r, c) + pick(x, r - 1, c) + pick(x, r + 1, c)) / 4;
      data[(r * COLS + x) * 4 + c] = pick(x, r, c) + (pick(x, r, c) - round) * 1.5;
    }
    const levels = 12;
    for (let r = 0; r < ROWS; r++) for (let x = 0; x < COLS; x++) {
      const from = (r * COLS + x) * 4;
      let rgb = [data[from], data[from + 1], data[from + 2]].map((v) => Math.pow(v / 255, .86));
      const grey = rgb[0] * .3 + rgb[1] * .6 + rgb[2] * .1;
      rgb = rgb.map((v) => Math.max(0, Math.min(1, grey + (v - grey) * 1.35)));
      rgb = rgb.map((v, c) => Math.max([.05, .04, .13][c], Math.round(v * levels) / levels));
      colour.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
      face.set([colour.r, colour.g, colour.b], ((ROWS - 1 - r) * COLS + x) * 3);
    }
    faces.needsUpdate = true;
  };
  image.src = src;

  return {
    mesh,
    update(time, wave, lit) {
      mesh.visible = wave > .001;
      uniforms.uWave.value = wave;
      uniforms.uLit.value = lit;
      uniforms.uTime.value = time;
    },
    dispose() {
      gone = true;
      box.dispose();
      geometry.dispose();
      material.dispose();
    }
  };
}
