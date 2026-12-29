import * as THREE from "three";
import { photos } from "../content";
import { bake } from "./bake";
import { REAR, SEATED, buildBike } from "./bike";
import { HOME, along, key, plus } from "./flight";
import { NOISE, T, clamp, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { comet, meteors, moon, rocks, satellite, traffic } from "./life";
import { SIZE, footOf } from "./pilot";
import { world } from "./planets";
import { block, metal } from "./props";
import { pebble, stone } from "./stone";
import { decal, hazard, stencil, throws } from "./surface";

/*
  Off duty: Harsha rides. Somebody's laid a road along the rings of a planet,
  so he brings the bike. It starts on the night side with one headlamp; his
  photographs are the billboards; scrolling is the throttle. Then the road runs
  out just as the sun comes up, and he doesn't slow down.

  Two parts play themselves, each to its own stretch of the music: getting going
  (seconds 0 to 17.5) and the end of the road (62.5 to 106.5). In between the
  music goes round while he rides.

  Everything on the road is placed by s, how far along it is, q, how far to the
  right, and y, how high above it. One unit is about two and a half metres.
*/

// ---- Where things are, in t and in seconds ----
const T1 = [.135, .2], T2 = [.735, .9], L1 = 17.5, FILM = 62.5, L2 = 44;
const sec1 = (t) => (t - T1[0]) / (T1[1] - T1[0]) * L1, sec2 = (t) => (t - T2[0]) / (T2[1] - T2[0]) * L2;
export const at1 = (s) => T1[0] + s / L1 * (T1[1] - T1[0]), at2 = (s) => T2[0] + s / L2 * (T2[1] - T2[0]);

// ---- The road ----
// It starts off to the right of the way we came in, so the planet's the first thing there is to see.
const R = 380, A0 = -.9, C = new THREE.Vector3(4 - R * Math.cos(A0), -7, -30 + R * Math.sin(A0)), WORLD = 201, SUN = new THREE.Vector3(-1, .14, 0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), A0);
const HALF = 1.55, OUT = 214, IN = 234, STOP = 256, GO = 14, GONE = 180, SPOTS = [26, 46, 82, 102, 134, 154, 174];
const weave = (s) => (Math.sin(s / 17) * 2.6 + Math.sin(s / 9.3 + 1) * .7) * smooth(12, 34, s) * smooth(206, 184, s);
const rolls = (s) => (Math.sin(s / 11.5 + .6) * .62 + Math.sin(s / 5.9) * .16) * smooth(14, 34, s) * smooth(208, 188, s);
// The broken ends of it: thrown up on this side, slumped on the other.
const kick = (s) => 1.25 * smooth(OUT - 9, OUT + 1.5, s) ** 1.6 * (s < (OUT + IN) / 2 ? 1 : 0) + (s > (OUT + IN) / 2 ? .5 * smooth(IN + 7, IN - 1, s) : 0);
const roadY = (s) => rolls(s) + kick(s);
const lumps = (x, y) => { const a = Math.floor(x), b = Math.floor(y), f = (u) => u * u * (3 - 2 * u), h = (i, j) => rand((a + i) * 1.31 + (b + j) * 57.7), u = f(x - a), v = f(y - b); return lerp(lerp(h(0, 0), h(1, 0), u), lerp(h(0, 1), h(1, 1), u), v) - .5; };
const ground = (s, q) => { const d = Math.abs(q), near = Math.exp(-((d / 16) ** 2)), off = smooth(HALF + .1, HALF + 2.4, d); return roadY(s) * near - .02 - off * .06 + off * (lumps(s * .9, q * .9) * .2 + lumps(s * .23, q * .23) * .8 * smooth(4, 14, d) * smooth(16, 24, Math.hypot(s - 2, q - 5) + 8) + lumps(s * 2.7, q * 2.7) * .07); };
const place = (s, q = 0, y = 0, v = new THREE.Vector3()) => { const a = A0 + s / R, r = R + weave(s) + q; return v.set(C.x + r * Math.cos(a), C.y + y, C.z - r * Math.sin(a)); };
const on = (s, q = 0, y = 0) => place(s, q, roadY(s) + y).toArray();
const A = new THREE.Vector3(), B = new THREE.Vector3();
const heading = (s) => { place(s - .3, 0, 0, A); place(s + .3, 0, 0, B); return Math.atan2(A.x - B.x, A.z - B.z); };
const slope = (s) => (roadY(s + .22) - roadY(s - .22)) / .44;
// Is it day here? Only if the planet isn't in the way of the sun.
const DAY = `float dayAt(vec3 w, vec3 c, vec3 d, float r) { vec3 p = w - c; return smoothstep(r * .985, r * 1.035, length(p - d * dot(p, d))); }`;

// ---- How the ride goes: [second, s, q] once he's past the last billboard ----
const RUN = [[0, GONE, -.7], [3.8, 203, -.7], [6.2, OUT, -.6], [13.2, IN, -.6], [16, 248, -.75], [17.6, 254, -.25], [19.2, STOP, .36], [40, STOP, .36]];
// The same speed on the bike, either side of each film: how fast the scroll has to go to match it.
const PACE1 = .69 * 2 * (L1 - 13.5) * (T2[0] - T1[1]) / (GONE - GO), PACE2 = (203 - GONE) / 3.8 * (T2[0] - T1[1]) / (GONE - GO);
const buf = [0, 0], still = { s: 3, q: 2.15 };
const ride = (t) => {
  if (t < T1[1]) { const x = Math.max(0, sec1(t) - 13.5); return { s: still.s + .69 * x * x, q: lerp(still.q, -.7, smooth(.3, 3.2, x)), air: 0 }; }
  if (t < T2[0]) return { s: lerp(GO, GONE, (t - T1[1]) / (T2[0] - T1[1])), q: -.7, air: 0 };
  const u = sec2(t); along(RUN, u, buf); const k = (buf[0] - OUT) / (IN - OUT); return { s: buf[0], q: buf[1], air: k > 0 && k < 1 ? k : 0 };
};
const flightY = (k) => lerp(roadY(OUT - .01), roadY(IN + .01), k) + 4 * 2.5 * k * (1 - k);

const bandArt = () => {
  // The rings from the inside edge out, one line to each lane of ice.
  const c = document.createElement("canvas"); c.width = 2048; c.height = 4; const g = c.getContext("2d"), a = new THREE.Color("#8d8576"), b = new THREE.Color("#e6d9c0"), d = new THREE.Color("#5d6474"), m = new THREE.Color();
  for (let i = 0; i < 2048; i++) { const n = lumps(i / 90, 3) + .5, k = lumps(i / 17, 8) + .5, f = lumps(i / 4, 1) + .5; m.copy(a).lerp(b, n * .8 + f * .25).lerp(d, k * .5); g.fillStyle = "#" + m.getHexString(); g.fillRect(i, 0, 1, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const RING = [232, 474];
const tar = () => {
  const c = document.createElement("canvas"); c.width = 512; c.height = 1024; const g = c.getContext("2d"); g.fillStyle = "#4a4b52"; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 26000; i++) { const v = 40 + rand(i) * 95; g.fillStyle = "rgba(" + [v, v, v * 1.06].map(Math.round) + ",.5)"; g.fillRect(rand(i + .2) * 512, rand(i + .4) * 1024, 1 + rand(i + .6) * 2, 1 + rand(i + .7) * 2); }
  // Two tracks worn into each lane, a crack or two, somebody's repairs.
  [.16, .34, .66, .84].forEach((x) => { const w = g.createLinearGradient((x - .06) * 512, 0, (x + .06) * 512, 0); w.addColorStop(0, "rgba(20,20,26,0)"); w.addColorStop(.5, "rgba(20,20,26,.34)"); w.addColorStop(1, "rgba(20,20,26,0)"); g.fillStyle = w; g.fillRect((x - .06) * 512, 0, 62, 1024); });
  g.strokeStyle = "rgba(10,10,14,.7)"; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); let x = rand(k + 9) * 512, y = rand(k + 4) * 1024; g.moveTo(x, y); for (let j = 0; j < 12; j++) { x += (rand(k * 20 + j) - .5) * 50; y += 12 + rand(k * 9 + j) * 20; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = "rgba(24,24,30,.5)"; g.fillRect(300, 620, 120, 150);
  const line = (x, y, w, h) => { g.fillStyle = "#efeadc"; g.fillRect(x, y, w, h); g.globalCompositeOperation = "source-atop"; for (let i = 0; i < 260; i++) { g.fillStyle = "rgba(70,70,78,.6)"; g.fillRect(x + rand(i + x) * w, y + rand(i + 3 + x) * h, 1 + rand(i) * 4, 1 + rand(i + 1) * 3); } g.globalCompositeOperation = "source-over"; };
  line(249, 0, 14, 480); line(26, 0, 9, 1024); line(477, 0, 9, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
};

export function longRoad(lights, exit, { calm } = {}) {
  const g = new THREE.Group(); lights(g, [.5, .75, .5], "#a9c6ff", 1.7, "#7f9cff", "#241a2c", .55); const sun = g.userData.sun;
  const day = { uFar: { value: 1 }, uC0: { value: C }, uD0: { value: SUN }, uSunC: { value: col("#ffcf94").multiplyScalar(1.15) } };
  // Anything that lies about on the rings catches the sun where the sun has got to, however far off that is.
  const daylit = (m) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, day); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWay;").replace("#include <project_vertex>", "#include <project_vertex>\nvec4 wayP = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwayP = instanceMatrix * wayP;\n#endif\nvWay = (modelMatrix * wayP).xyz;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWay; uniform vec3 uC0, uD0, uSunC; uniform float uFar;\n" + DAY).replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * uSunC * dayAt(vWay, uC0, uD0, " + WORLD.toFixed(1) + ") * uFar * (.35 + .65 * clamp(dot(inverseTransformDirection(normal, viewMatrix), uD0) * 2.4, 0., 1.6));\n#include <opaque_fragment>"); }; return m; };

  // ---- The planet, and the rings right round it ----
  const planet = world({ r: WORLD, sun: SUN.toArray(), a: "#c9a27c", b: "#6f5a6c", c: "#f0d9b8", d: "#3c4a6a", air: "#6fb4ff", airPower: 1.5, bump: .05, spin: .004, tilt: .12, detail: 128, ambient: .05, land: `float w1 = fbm3(p * vec3(2., 7., 2.) + 3.); float y = p.y * 11. + (w1 - .5) * 1.7; float s = sin(y) * .5 + .5, f = noise(vec3(p.x * 3., p.y * 46. + w1 * 5., p.z * 3.)); vec3 q = p; q.xz += (noise(vec3(p.y * 14., 2., 5.)) - .5) * 1.4; float curl = ridge(vec3(q.x * 4., p.y * 19. + w1 * 5., q.z * 4.)); c = mix(mix(uA, uB, s), mix(uC, uD, f), .42); c = mix(c, uC, pow(curl, 3.) * .7); c *= .8 + .34 * f; vec3 cell = floor(p * 7.); float spark = step(.985, h31(cell + floor(uT * 5.))) * pow(max(0., 1. - length(fract(p * 7.) - .5) * 2.), 2.); e = vec3(.5, .65, 1.) * spark * pow(noise(p * 26.), 2.) * 2.6;` });
  planet.position.copy(C); g.add(planet);
  const bands = bandArt(), all = new THREE.RingGeometry(RING[0], RING[1], 360, 6); all.rotateX(-Math.PI / 2);
  const rings = new THREE.Mesh(all, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { ...day, uB: { value: bands }, uT: T },
    vertexShader: `varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: NOISE + DAY + `varying vec3 vP, vW; uniform sampler2D uB; uniform vec3 uC0, uD0, uSunC; void main() {
      float r = length(vP.xz), k = (r - ${RING[0]}.) / ${RING[1] - RING[0]}., a = atan(-vP.z, vP.x) * ${R}.;
      if (a > -34. && a < 330. && r > ${R - 88}. && r < ${R + 76}.) discard;
      vec3 c = texture2D(uB, vec2(k, .5)).rgb; float n = noise(vec3(k * 90., 1., 2.)), fine = noise(vec3(k * 620., 4., 1.)), near = smoothstep(260., 20., distance(vW, cameraPosition)), grit = mix(.5, noise(vP * .8) * .4 + noise(vP * 3.1) * .6, near); c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.93, 1., 1.1), .7) * (.82 + fine * .36); c = mix(vec3(.36, .37, .41), c, .5); vec2 cell = vP.xz * 1.6; float glint = step(.992, h21(floor(cell))) * smoothstep(.45, .1, length(fract(cell) - .5)) * near; c += glint * 1.6;
      float thick = smoothstep(0., .05, k) * smoothstep(1., .94, k) * (.62 + .38 * smoothstep(.3, .6, n)); float d = dayAt(vW, uC0, uD0, ${WORLD.toFixed(1)});
      gl_FragColor = vec4(c * (.75 + grit * .5) * (uSunC * d * .85 + vec3(.05, .07, .12)), thick); }` }));
  rings.position.set(C.x, C.y - .1, C.z); rings.rotation.y = A0; rings.renderOrder = -3; g.add(rings);
  const star = flare("#ffd9a0", 210, 1.7, .5), core = flare("#fff3dc", 60, 5); [star, core].forEach((f) => { f.renderOrder = -4; g.add(f); });
  // Everything in a dark sky has company.
  const pose = (o, at, rot, size = 1) => { o.position.set(...at); if (rot) o.rotation.set(...rot); o.scale.setScalar(size); return o; }, others = [pose(moon(9, [-1, .1, -.2], "#b7a48e", "#54483f", 3), [70, 62, -330]), pose(moon(4.5, [-1, .1, -.2], "#8ea3b8", "#3a4654", 6), [120, 30, -420]), pose(comet(60, "#a8d8ff"), [150, 120, -430], [.3, 0, -.9]), pose(satellite(3), on(70, 24, 13), null, .9), pose(satellite(1), on(196, 20, 9), null, .8), meteors([60, 70, -360], [240, 70], { every: 2.6 })]; others.forEach((o) => g.add(o)); g.add(traffic([[on(-40, 60, 34), on(300, 70, 60), "#ffd6a0", 6], [on(300, 40, 44), on(-30, 90, 50), "#a9d4ff", 5]], 50));

  // ---- The ice he's riding over ----
  const lanes = []; for (let i = 0; i <= 120; i++) { const x = i / 120 * 2 - 1; lanes.push(Math.sign(x) * (Math.abs(x) * 12 + 78 * Math.abs(x) ** 4.6) - (x < 0 ? 0 : Math.abs(x) ** 5 * 13)); }
  const near = -36, NS = 610, span = 368, edge = (q, side) => (side ? IN + .4 : OUT - .2) + (side ? 1 : -1) * smooth(HALF, HALF + 6, Math.abs(q)) * (1.2 + (lumps(q * .19, side * 9 + 2) + .5) * 5 + Math.abs(q) * .1) + lumps(q * 2.3, side * 5) * .9 * smooth(7, 3, Math.abs(q)) + lumps(q * .6, side * 3 + 1) * 1.1;
  const sheet = (qs, dy, uv, cut = true) => {
    const p = [], t = [], ix = [], far = [], W = qs.length, S = Array.from({ length: NS + 1 }, (_, j) => near + j / NS * span);
    // Pull the rows either side of the break right up to it, so it's a torn edge and not a staircase.
    S.forEach((s) => qs.forEach((q) => { let u = s; if (cut) { const a = edge(q, 0), b = edge(q, 1); if (u > a && u < (a + b) / 2) u = a; else if (u < b && u >= (a + b) / 2) u = b; } far.push(cut && s >= (edge(q, 0) + edge(q, 1)) / 2); place(u, q, ground(u, q) + dy, A); p.push(A.x, A.y, A.z); t.push(...uv(u, q)); }));
    for (let j = 0; j < NS; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W; if (far[a] !== far[b] || far[a] !== far[c] || far[a] !== far[c + 1]) continue; ix.push(a, b, c, b, c + 1, c); }
    const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2)); o.setIndex(ix); o.computeVertexNormals(); return o;
  };
  const ice = daylit(metal("#ffffff", .04, .82, { map: bands }, { wear: 0, grime: 1, scale: .5, bump: .05 })), flat = mesh(sheet(lanes, 0, (s, q) => [(R + q - RING[0]) / (RING[1] - RING[0]), .5]), ice); g.add(flat);
  const asphalt = daylit(metal("#ffffff", .05, .74, { map: tar() }, { wear: 0, grime: .7, scale: .8, bump: .012 })), way = mesh(sheet([-1, -.8, -.5, -.2, 0, .2, .5, .8, 1].map((x) => x * HALF), .035, (s, q) => [q / HALF / 2 + .5, s / 6]), asphalt); g.add(way);
  // The broken ends: how thick it all is, seen from the side.
  const rubble = daylit(stone("#8e8272", { side: THREE.DoubleSide, tile: .6, rough: 1.15 })), cliff = (side) => { const p = [], ix = [], n = lanes.length, D = 6; lanes.forEach((q) => { for (let k = 0; k <= D; k++) { const u = edge(q, side) + (side ? 1 : -1) * (k ? (k / D) ** 1.4 * 1.5 + lumps(q * 1.7, k * 1.3 + side * 20) * .7 : 0); place(u, q, ground(edge(q, side), q) - (k / D) * (1.5 + lumps(q * .8, 4) * .8) + (k ? lumps(q * 3, k * 2) * .16 : .03), A); p.push(A.x, A.y, A.z); } }); for (let i = 0; i < n - 1; i++) for (let k = 0; k < D; k++) { const a = i * (D + 1) + k, b = a + 1, c = a + D + 1; ix.push(a, b, c, b, c + 1, c); } const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); o.setIndex(ix); o.computeVertexNormals(); return mesh(o, rubble); }; g.add(cliff(0), cliff(1));
  // Ice of every size: lumps of it, gravel, and what's come loose over the gap.
  const off = (i, p, s, q, size, y = 0) => { place(s, q, ground(s, q) + y + size * .25, p); return size; };
  const big = rocks(330, "#b9ac98", (i, p) => { const s = -20 + rand(i) * 330, side = rand(i + 2) > .45 ? 1 : -1, q = side * (3 + rand(i + 4) ** 2 * 60), size = .08 + rand(i + 6) ** 7 * 2.4 * Math.min(1, Math.abs(q) / 9); if ((s > OUT - 8 && s < IN + 8) || Math.hypot(s - 4, q - 6) < 8.5 || SPOTS.some((b) => Math.abs(s - b) < 3 && Math.abs(q) < 9)) return .0001; return off(i, p, s, q, size); }, { spin: 0 }); g.add(big); daylit(big.children[0].material);
  const grit = swarm(pebble(1), daylit(stone("#c9bda8")), 1500, (i, o) => { const s = -12 + rand(i + .3) * 280, side = rand(i + .9) > .5 ? 1 : -1, q = side * (HALF + .12 + rand(i + .6) ** 2.4 * 7), z = .012 + rand(i + .8) ** 6 * .09; if (s > OUT - 3 && s < IN + 3) { o.scale.setScalar(.0001); return; } place(s, q, ground(s, q) + z * .4, o.position); o.rotation.set(i, i * 2, i * 3); o.scale.setScalar(z); }); g.add(grit);
  const loose = rocks(150, "#a89a86", (i, p) => { const s = lerp(OUT - 1, IN + 1, rand(i + 1)), q = (rand(i + 2) - .5) * 46, y = -3.4 + rand(i + 3) * 4.4, size = .05 + rand(i + 4) ** 5 * 1.3; place(s, q, y - (Math.abs(q) < 3 ? 1.4 : 0), p); return size; }, { spin: .5 }); daylit(loose.children[0].material); g.add(loose);
  const drift = rocks(110, "#9c8f7e", (i, p) => { const s = rand(i + 1) * 290, q = (rand(i + 5) > .5 ? 1 : -1) * (5 + rand(i + 2) * 34), size = .04 + rand(i + 4) ** 6 * .8; place(s, q, 1.6 + rand(i + 3) * 9, p); return size; }, { spin: .3 }); daylit(drift.children[0].material); g.add(drift);
  const lost = pose(moon(2.6, SUN.toArray(), "#c4b49c", "#6a5c4e", 12), place(224, -15, -5.2).toArray()); g.add(lost);

  // ---- What's beside the road ----
  const solid = new THREE.Group(), steel = metal("#3d424e", .8, .4), pale = metal("#c8ccd4", .5, .45), dark = metal("#1c2029", .6, .5), set = (parts, s, q, turn = 0, y) => { const o = new THREE.Group(); o.add(...parts); o.position.copy(place(s, q, y ?? ground(s, q))); o.rotation.y = heading(s) + Math.PI + turn; return o; };
  const wall = swarm(new THREE.BoxGeometry(1, 1, 1), daylit(metal("#ffffff", 0, .85, {}, { wear: .2, grime: 1, scale: 1.2 })), 210, null), wc = new THREE.Color(); wall.arrange((i, o) => { const run = Math.floor(i / 21), s0 = [30, 30, 54, 69, 86, 108, 118, 138, 158, 190][run], q = [-2.05, 2.05, -2.05, 2.05, 2.05, -2.05, 2.05, -2.05, 2.05, 2.05][run], s = s0 + (i % 21) * .62; place(s, q, ground(s, q) + .1, o.position); o.rotation.y = heading(s) + (rand(i) - .5) * .05; o.scale.set(.15, .27 + rand(i + 3) * .02, .56); }); for (let i = 0; i < 210; i++) wall.setColorAt(i, wc.set(i % 2 ? "#e9e4d6" : "#23242a")); g.add(throws(wall));
  // Eyes in the road that wake up in the headlamp.
  const eyes = swarm(new THREE.SphereGeometry(.018, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff" }), 180, (i, o) => { const s = 4 + Math.floor(i / 2) * 2.35, q = i % 2 ? HALF - .1 : -HALF + .1; place(s, q, ground(s, q) + .06, o.position); if (s > OUT - 2 && s < IN + 2) o.scale.setScalar(.001); }), ec = new THREE.Color(); for (let i = 0; i < 180; i++) eyes.setColorAt(i, ec.set("#000")); g.add(eyes);

  // ---- Billboards ----
  const lampGlow = glow("#ffe6bc", 5), boards = [...SPOTS, STOP + 11].map((s, i) => {
    const last = i === 7, over = i === 3, side = [1, -1, 1, 0, -1, 1, -1, 1][i], face = new THREE.MeshBasicMaterial({ color: "#1a1c22" }), one = { s, i, last, face, k: last ? 0 : 1, item: new THREE.Group() };
    const raise = (w, h) => {
      const y0 = over ? 2.5 : last ? .5 : .95, m = [], d = .1; m.push(block(steel, [0, y0 + h / 2, d / 2 + .02], [w + .14, h + .14, d]), block(pale, [0, y0 - .1, .22], [w + .3, .04, .34])); [-1, 1].forEach((k) => { m.push(block(steel, [k * (w / 2 + .05), y0 + h / 2, .03], [.05, h + .16, .16])); if (!over) m.push(block(steel, [k * w * .32, (y0 + h * .7) / 2, .24], [.12, y0 + h * .7, .12]), block(dark, [k * w * .32, .02, .24], [.34, .1, .34])); }); for (let k = 0; k < 4; k++) m.push(block(dark, [(k / 3 - .5) * w * .9, y0 + h / 2, .15], [.05, h, .06])); for (let k = 0; k < 2; k++) m.push(block(dark, [0, y0 + h * (.25 + k * .5), .16], [w, .05, .05]));
      // Lamps on arms, leaning out over the top.
      const n = Math.max(2, Math.round(w / 1.3)); for (let k = 0; k < n; k++) { const x = ((k + .5) / n - .5) * w; m.push(block(dark, [x, y0 + h + .16, -.16], [.03, .03, .5], [-.35, 0, 0]), block(dark, [x, y0 + h + .22, -.42], [.24, .05, .13], [.5, 0, 0]), block(lampGlow, [x, y0 + h + .192, -.41], [.2, .012, .09], [.5, 0, 0])); }
      if (over) [-1, 1].forEach((k) => { const x = k * 3.1; m.push(block(steel, [x, 1.95 + h / 2, .2], [.18, 3.9 + h, .18]), block(dark, [x, .05, .2], [.6, .2, .6])); for (let j = 0; j < 7; j++) m.push(block(dark, [x, .5 + j * .62, .2], [.24, .03, .24])); }), [0, 1].forEach((j) => m.push(block(steel, [0, y0 + (j ? h - .1 : .1), .24], [6.2, .08, .08]))), Array.from({ length: 14 }, (_, j) => m.push(block(dark, [(j / 13 - .5) * 6, y0 + h / 2, .24], [.03, h * 1.02, .03], [0, 0, j % 2 ? .3 : -.3])));
      const root = set(m, s, over ? 0 : last ? 2.9 : side * (HALF + 1.15 + w / 2), over ? 0 : last ? -.2 : -side * .42, over ? roadY(s) : undefined); one.item.removeFromParent(); one.item = new THREE.Group(); one.item.position.copy(root.position); one.item.rotation.copy(root.rotation); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); bake(root, .012).forEach(([mat, geo]) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = mat !== lampGlow; one.item.add(o); });
      // It looks back down the road, at whoever's coming.
      one.item.add(mesh(new THREE.PlaneGeometry(w, h), face, [0, y0 + h / 2, -.0], [0, Math.PI, 0])); one.item.children.at(-1).position.z = .015; one.w = w; one.h = h; one.y = y0 + h / 2; g.add(one.item);
      one.item.updateMatrixWorld(true); one.light = new THREE.Vector3(0, y0 + h + .1, -.9).applyMatrix4(one.item.matrixWorld);
    };
    // Shapes are known, so the frame's right before the picture's in.
    const tall = [1, 0, 0, 0, 1, 1, 0, 0][i], wide = [0, 1, 0, 1, 0, 0, 0, 0][i], ratio = tall ? .75 : wide ? 16 / 9 : 4 / 3, w = last ? 5 : tall ? 2.9 : wide ? 5 : 4.4; raise(w, w / ratio);
    new THREE.ImageLoader().load(photos[i], (im) => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; face.map = t; face.color.set("#fff"); face.needsUpdate = true; one.map = t; const r = c.width / c.height; if (r > ratio) { t.repeat.set(ratio / r, 1); t.offset.set((1 - ratio / r) / 2, 0); } else { t.repeat.set(1, r / ratio); t.offset.set(0, (1 - r / ratio) / 2); } });
    return one;
  });
  const bulb = new THREE.PointLight("#ffe0b0", 0, 11, 1.5); g.add(bulb);
  // Milestones, the way they're painted at home: yellow over white.
  const mile = (s, q, top, low) => { const o = set([mesh(new THREE.CylinderGeometry(.17, .17, .1, 28, 1, false, 0, Math.PI).rotateX(Math.PI / 2), metal("#e8b51f", 0, .7), [0, .36, 0], [0, 0, 0]), block(metal("#efe9da", 0, .75), [0, .17, 0], [.34, .38, .1])], s, q, -Math.sign(q) * .3); const a = decal(.3, .12, stencil(top, "#17181c", 800), { px: 256, worn: .3 }), b = decal(.3, .17, stencil(low, "#17181c", 800), { px: 256, worn: .3, seed: 4 }); [a, b].forEach((d, i) => { d.position.set(0, i ? .2 : .405, -.052); d.rotation.y = Math.PI; o.add(d); }); g.add(o); };
  mile(20, -2.35, "HOME", ["4.2", "LY"]); mile(74, 2.35, "CHAI", ["12", "KM"]); mile(126, -2.35, "MOON", ["NEXT", "LEFT"]); mile(186, 2.35, "EDGE", ["1", "JUMP"]);
  // And a fair warning.
  const tri = new THREE.Shape(); tri.moveTo(-.42, 0); tri.lineTo(.42, 0); tri.lineTo(0, .74); const warn = (s, q) => { const o = set([block(steel, [0, .55, .03], [.05, 1.1, .05]), mesh(new THREE.ShapeGeometry(tri), glow("#d8271c", .8), [0, .95, .001], [0, Math.PI, 0]), mesh(new THREE.ShapeGeometry(tri), glow("#f4efe2", .8), [0, 1.025, -.004], [0, Math.PI, 0], .72)], s, q); const d = decal(.2, .36, stencil("!", "#111", 800), { worn: 0 }); d.position.set(0, 1.2, -.008); d.rotation.y = Math.PI; o.add(d); g.add(o); }; warn(189, -2.3); warn(197, 2.3);
  const end = set([block(steel, [-1, .5, .1], [.08, 1, .08]), block(steel, [1, .5, .1], [.08, 1, .08])], 204, -3.4, .12), sign = decal(2.6, .62, (c, w, h) => { c.fillStyle = "#f0b21c"; c.fillRect(0, 0, w, h); c.strokeStyle = "#15161a"; c.lineWidth = h * .05; c.strokeRect(h * .08, h * .08, w - h * .16, h * .84); stencil("ROAD ENDS", "#15161a")(c, w * 1, h); }, { px: 512, worn: .3 }), bars = decal(2.6, .2, hazard(), { px: 512 }); [[sign, 1.12], [bars, .66]].forEach(([d, y]) => { d.position.set(0, y, -.012); d.rotation.y = Math.PI; end.add(d, mesh(new THREE.PlaneGeometry(2.6, y > 1 ? .62 : .2), steel, [0, y, .02])); }); g.add(end);
  // The one thing out here that's working: a speed camera.
  const eye = glow("#ff2a1a", 1), trap = set([block(steel, [0, .34, 0], [.05, .68, .05]), block(dark, [0, .02, 0], [.22, .05, .22]), block(metal("#f0b21c", .1, .5), [0, .78, 0], [.2, .22, .26]), mesh(new THREE.CylinderGeometry(.052, .058, .06, 28), dark, [-.03, .765, .15], [Math.PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(.042, 28), metal("#27304a", 1, .08, {}, { wear: 0, grime: 0 }), [-.03, .765, .1805]), mesh(new THREE.SphereGeometry(.013, 12, 10), eye, [.062, .84, .135]), block(glow("#fff6e0", .5), [.05, .72, .132], [.06, .07, .01])], 251.6, -1.9, -.29); g.add(trap);

  // ---- Bike, dust, ship ----
  const bike = buildBike(); bike.group.scale.setScalar(SIZE); g.add(bike.group);
  const sling = swarm(new THREE.CylinderGeometry(.006, .006, 1, 6), dark, 4); g.add(sling);
  const N = 420, seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = rand(i * 1.37 + .2); const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: T, uAt: { value: new THREE.Vector3() }, uBack: { value: new THREE.Vector3(0, 0, 1) }, uK: { value: 0 }, uC: { value: col("#cfd8ee") } },
    vertexShader: `uniform float uT, uK; uniform vec3 uAt, uBack; varying float vA; void main() { float u = fract(position.x + uT * (.5 + position.y * .5)), w = (position.y - .5) * 2.; vec3 side = normalize(cross(uBack, vec3(0., 1., 0.))); vec3 p = uAt + uBack * u * (1.2 + uK * 3.4) + side * w * (.05 + u * .75) + vec3(0., .02 + position.z * u * (1. - u * .45) * 1.5, 0.); vec4 e = modelViewMatrix * vec4(p, 1.); vA = uK * smoothstep(0., .06, u) * pow(1. - u, 1.6) * smoothstep(.1, .8, -e.z); gl_PointSize = clamp((60. + position.z * 190.) * (.3 + u) / -e.z, 1., 170.); gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(uC, vA * pow(1. - r, 1.7) * .3); }` })); dust.frustumCulled = false; dust.renderOrder = 3; g.add(dust);
  const PAD = [2, 5.1], SHIP = place(PAD[0], PAD[1], ground(...PAD) + .64).toArray(), YAW = A0 + .25, HANG = 1.02, PICK = [STOP + .2, .36];
  const P = (s, q, y) => place(s, q, y).toArray(), hd = (s) => heading(s);
  const DOOR = [163, 10, -394], door = exit(DOOR[2], "#ff9a5c"); door.position.set(...DOOR); g.add(door);

  // ---- Camera ----
  // Beside the bike by s: [s, across, up, back, then what it looks at: across, up, ahead].
  const RIG = [[GO, 1.1, .62, 2.6, .3, .5, 3], [24, -.9, .85, 2.65, 1.3, .95, 6], [33, .4, .8, 2.65, -.6, .85, 6], [44, 1.1, .85, 2.65, -1.3, .95, 6], [53, 2.6, .42, 1.1, -.6, .5, .6], [60, 2.9, .3, -.5, -.9, .62, .2], [67, 1.6, .5, 1.8, .2, .6, 3], [79, -1, .85, 2.65, 1.3, .95, 6], [90, -.2, .7, 2.65, .2, 1, 6], [101, 0, .6, 2.65, 0, 1.25, 6], [111, .9, 3.2, 5.2, -.2, .1, 4], [120, .7, 2.2, 4.4, -.8, .5, 5], [132, 1.1, .85, 2.65, -1.2, .95, 6], [142, -.2, .8, 2.65, .6, .9, 6], [152, -1, .85, 2.65, 1.2, .95, 6], [163, .3, .6, 2.9, -.5, .85, 6], [172, 1, .8, 2.65, -1.2, .95, 6], [GONE, .5, .4, 2.5, 0, .5, 5]];
  const rb = [0, 0, 0, 0, 0, 0], beside = (s, q, y, [x, up, back, lx, ly, ahead]) => { const h = heading(s), c = Math.cos(h), n = Math.sin(h), p = place(s, q, y), o = (a, b, d) => [p.x + a * c + b * n, p.y + d, p.z - a * n + b * c]; return [...o(x, back, up), ...o(lx, -ahead, ly)]; };
  // Beside where the bike is, evened out so the hills don't shake it.
  const soft = (s) => (roadY(s - 1.6) + roadY(s) * 2 + roadY(s + 1.6)) / 4, tour = Array.from({ length: 221 }, (_, i) => { const s = lerp(GO, GONE, i / 220); along(RIG, s, rb); return [lerp(T1[1], T2[0], i / 220), ...beside(s, -.7, soft(s), [...rb])]; });
  const shot = (n, cuts, at, off, f, rest = {}) => { const a = cuts[n], b = cuts[n + 1], steps = rest.steps || 1, keys = Array.from({ length: steps + 1 }, (_, i) => { const u = lerp(a, b, i / steps); return [at(u), ...f(i / steps, u)]; }); return { id: off + n + 1, from: at(a), to: at(b), keys, ...rest }; }, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const C1 = [0, 3.4, 9.9, 12.3, 14.3, L1], C2 = [0, 3.8, 6, 13.1, 15.9, 19.3, 21.6, 28.6, 32, 38, L2], bs = (u) => ride(at2(u)), s0 = (u) => ride(at1(u));
  const film = [
    shot(0, C1, at1, 10, (k) => mix([...on(6.2, 8.6, .8), ...on(1.5, 4.7, 1.15)], [...on(5.6, 8.1, 1), ...on(1.5, 4.8, 1.2)], k), { fov: 40, wide: .8 }),
    shot(1, C1, at1, 10, (k) => mix([...on(.6, 1.1, .95), ...on(3.1, 4.6, .75)], [...on(.2, 1.5, .6), ...on(3.2, 4.4, .35)], k), { fov: 38, wide: .3 }),
    shot(2, C1, at1, 10, (k) => mix([...on(4.9, 1.2, .2), ...on(3, 2.6, .38)], [...on(4.7, 1.1, .24), ...on(3, 2.4, .36)], k), { fov: 40, wide: .7 }),
    shot(3, C1, at1, 10, (k) => mix([...on(4.75, 2.5, .33), ...on(3, 2.12, .42)], [...on(4.35, 2.4, .34), ...on(3, 2.14, .44)], k), { fov: 34, wide: .4 }),
    shot(4, C1, at1, 10, (k, u) => { const { s, q } = s0(u), e = smooth(.25, 1, k), end = beside(GO, -.7, soft(GO), RIG[0].slice(1)); return mix(beside(s, q, 0, [-1.7, .3, 1.5, 0, .42, .4]), k === 1 ? end : beside(s, q, soft(s), RIG[0].slice(1)), e); }, { fov: (t) => lerp(40, 55, smooth(15, L1, sec1(t))), steps: 14, wide: .4 }),
    shot(0, C2, at2, 20, (k, u) => { const { s, q } = bs(u); return beside(s, q, soft(s), [lerp(.5, -.35, k), .28, lerp(2.5, 1.7, k), 0, lerp(.5, .42, k), 5]); }, { fov: (t) => lerp(55, 64, smooth(0, 3.6, sec2(t))), steps: 14, wide: .2 }),
    shot(1, C2, at2, 20, (k, u) => { const { s, q } = bs(u); return beside(s, q, roadY(s), [lerp(.75, .5, k), lerp(.36, .3, k), lerp(-1.9, -1.55, k), 0, .47, -.1]); }, { fov: 34, steps: 12, wide: .3 }),
    // From straight out of the sun's way, so the sun comes up behind him.
    shot(2, C2, at2, 20, (k, u) => { const { s, air } = bs(u), p = place(s, -.6, lerp(roadY(OUT - .01) + .3, flightY(clamp(air || (s > OUT ? 1 : 0))) + .28, smooth(0, .1, k))), d = lerp(5.6, 3.7, smooth(0, .9, k)), a = lerp(1.1, -.4, k); return [p.x + d * Math.cos(A0) + a * Math.sin(A0), lerp(C.y + 1.5, p.y - d * .1, smooth(0, .5, k)), p.z - d * Math.sin(A0) + a * Math.cos(A0), p.x, p.y + lerp(-.2, 0, k), p.z]; }, { fov: 40, steps: 26, wide: .1 }),
    shot(3, C2, at2, 20, (k, u) => { const { s, q } = bs(u); return [...on(238.8, .8, .2), ...on(s, q, .42)]; }, { fov: 42, steps: 24, wide: .3 }),
    shot(4, C2, at2, 20, (k, u) => { const { s, q } = bs(u); return mix([...on(257.9, -1, .26), ...on(s, q, .34)], [...on(258.1, -.5, .34), ...on(s, q, .36)], k); }, { fov: 40, steps: 14, wide: .35 }),
    shot(5, C2, at2, 20, (k) => mix([...on(253.5, -1.15, .62), ...on(251.6, -1.75, .74)], [...on(253.2, -1.25, .64), ...on(251.6, -1.75, .75)], k), { fov: 34, wide: .3 }),
    // The photograph.
    shot(6, C2, at2, 20, (k) => mix([...on(254.3, -.34, .44), ...on(256.4, .02, .43)], [...on(254.6, -.3, .44), ...on(256.4, .0, .43)], k), { fov: 44, wide: .5, sway: .25 }),
    shot(7, C2, at2, 20, (k) => mix([...on(254.4, -1.5, .5), ...on(266, 2.1, 1.75)], [...on(254, -1.7, .48), ...on(266, 2.1, 1.75)], k), { fov: 42, wide: .05 }),
    shot(8, C2, at2, 20, (k) => mix([...on(254, 4.4, .42), ...on(257.2, -1.4, .9)], [...on(252.4, 6, .9), ...on(257.6, -2, 1.75)], smooth(0, 1, k)), { fov: 46, steps: 8, wide: .3 }),
    shot(9, C2, at2, 20, (k) => mix([...on(259.6, -2.9, .85), ...on(256.4, -.75, 1.12)], [...on(259, -3.2, 1.25), ...on(256.4, -.6, 1.3)], smooth(0, 1, k)), { fov: 38, steps: 6, wide: .35 })
  ];
  const last = film.at(-1).keys.at(-1).slice(1);
  let was = null, pace = 0, roll = 0, facing = 0, back = 0, tip = 0, stoodT = 0; const now = { s: 0, q: 0, air: 0 }, pos = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, "YXZ"), v = new THREE.Vector3(), w = new THREE.Vector3(), heart = new THREE.Vector3(...SHIP), rq = new THREE.Quaternion(), e2 = new THREE.Euler();
  const slung = (t) => t < .1 || t >= at2(C2[9]);
  return {
    group: g, own: true, door, nebula: { a: "#0a1c44", b: "#1c3a74", c: "#6f6ab8", dark: "#02040b", seed: 63.5, density: .3, lane: .5 }, grade: { lift: [.006, .01, .022], gain: [1.02, 1, .98], sat: 1.06, con: .22 }, env: 1, catch: .965, parks: [[.133, at1(14.9)]],
    film, takes: [[...T1, L1, [[T1[0], 0], [at1(L1 - .7), L1 - .7], [T1[1], L1]], .5, [undefined, PACE1]], [...T2, L2, [[T2[0], 0], [at2(L2 - .8), L2 - .8], [T2[1], L2]], .3, [PACE2]]],
    // Seconds into the music. Round and round while he's riding.
    clock: (t) => (t >= T1[0] - 1e-6 && t < T1[1] ? sec1(t) : t >= T2[0] ? FILM + sec2(Math.min(t, T2[1])) : null), groove: (t) => t >= T1[1] - 1e-6 && t <= T2[0] + 1e-6,
    flash: (t) => { const u = sec2(t) - 26.6; return u > 0 && u < .7 ? (1 - u / .7) ** 2 * .9 : 0; },
    path: [key(0, HOME), key(.045, [1, .2, -15], 0, .1), key(.08, P(3, 2.15, 2.5), YAW, 1), key(.1, P(3, 2.15, HANG + .02), YAW, 1), key(.115, P(2.6, 3.8, 1.9), YAW, 1), key(.133, SHIP, YAW, 1), key(at1(15.2), SHIP, YAW, 1), key(T1[1], P(9, 8, 5), A0 + .1, 1),
      ...[30, 55, 80, 105, 130, 155, 180].map((s, i) => key(lerp(T1[1], T2[0], (s - GO) / (GONE - GO)), P(s + 9, 12 + Math.sin(i * 2) * 3, 7 + Math.cos(i * 1.7) * 1.4), 0, 0)), key(at2(12), P(232, 24, 10), hd(236), .5), key(at2(29), P(259, 12, 9), hd(256), 1), key(at2(34.6), P(...PICK, 3.4), hd(256), 1), key(at2(37.4), P(...PICK, HANG), hd(256), 1), key(T2[1], P(...PICK, HANG), hd(256), 1), key(.925, P(264, 0, 5.5), hd(258), .5), key(.96, [159, 9, -328], 0, 0), key(1, [DOOR[0], DOOR[1] + HOME[1], DOOR[2] + 9 * 1.06 + HOME[2]])],
    shots: [[.07, ...on(9.4, 8.8, 1.1), ...on(1, 4, 2)], [.134, ...on(7.4, 8.4, .62), ...on(1, 4.1, 1.1)], ...tour, [T2[1], ...last], [.93, ...on(251.5, -7.5, 2.4), ...on(268, 1.5, 5)]],
    hold: [[.05, .085, .915, .945]], back: 1.2, heart: () => heart, span: () => 6.5, radius: () => .5, brisk: (t) => (t > T1[1] - .01 && t < T2[0] + .01 ? 60 : 0),
    // On a tall screen, look between him and the next billboard.
    focus: (t) => { if (t < T1[0]) return place(3, 2.15, 1, v).lerp(w.set(...SHIP), smooth(.1, .13, t)); if (t < T1[1] || t > T2[0]) return undefined; const n = boards.find((b) => b.s > now.s + .5) || boards[6]; const k = smooth(16, 7, n.s - now.s) * .55; return v.copy(pos).addScaledVector(w.copy(n.item.position).sub(pos), k).setY(pos.y + .5 + k * 1.2); },
    gloom: (t) => (t < T2[0] ? .5 : sec2(t) < 6 ? .4 : sec2(t) < 13.1 ? .22 : .8), cold: (t) => (t > .133 && t < at1(14.9) ? smooth(.133, .145, t) : 0),
    motor: () => motorNow,
    // On the bike the road ought to blur, and he and it ought not to.
    movers: () => [[bike.group, 1.7]], rush: (t) => (t > T1[1] - .02 && t < T2[1] ? 1.7 : null),
    cues: [[.08, "clank"], [.098, "place"], [.112, "clank"], [.12, "retro"], [.132, "touchdown"], [at1(.6), "hatch", at1(3)], [at1(1.6), "ladder", at1(2.8)], [at1(11.9), "bikeOn"], [at1(14.7), "hatchShut"], [at1(15), "ignite"], [at2(5.95), "leap"], [at2(13.25), "slam"], [at2(16.1), "skid"], [at2(19.7), "stand"], [at2(26.55), "shutter"], [at2(33.2), "retro"], [at2(37.3), "clank"], [at2(35), "hatch", at2(37)], [at2(35.6), "ladder", at2(36.8)], [at2(42.9), "ladderUp"], [at2(43), "hatchShut"], [.93, "whoosh"]].map(([a, name, b]) => ({ at: a, name, back: b })).concat(SPOTS.map((s, n) => ({ at: lerp(T1[1], T2[0], (s + 1 - GO) / (GONE - GO)), name: "swish", n }))),
    update(t, time, { live, camera }) {
      star.position.copy(camera.position).addScaledVector(SUN, 780); core.position.copy(star.position); planet.update(time); others.forEach((o) => o.update?.(calm ? 20 : time)); lost.update?.(time); big.update(time); loose.update(calm ? 20 : time); drift.update(calm ? 20 : time);
      const r = ride(t), u2 = sec2(t), jump = r.air > 0; Object.assign(now, r);
      // How fast, and which way: told from where he was a moment ago.
      const dt = was ? clamp(time - was.time, 0, .1) : 0, v0 = was && dt > 0 && Math.abs(r.s - was.s) < 3 ? (r.s - was.s) / dt : pace; if (live || !was) { pace += (clamp(v0, -9, 9) - pace) * (1 - Math.exp(-dt * 7)); roll += was && Math.abs(r.s - was.s) < 3 ? Math.abs(r.s - was.s) / SIZE : 0; was = { s: r.s, time }; }
      const taken = t < T1[1] || t >= T2[0]; if (pace < -.35 && !taken) back = 1; else if (pace > .2 || taken) back = 0; facing += clamp(back - facing, -dt * .85, dt * .85); if (calm || taken) facing = 0;
      const about = facing * facing * (3 - 2 * facing), h = heading(r.s), h2 = heading(r.s + 1.4), skid = smooth(16, 18.4, u2) * (Math.PI - .52), y = jump ? flightY(r.air) : lerp(roadY(r.s) + .035, ground(r.s, r.q), smooth(HALF, HALF + .2, Math.abs(r.q))), quick = Math.abs(pace);
      place(r.s, r.q + Math.sin(about * Math.PI) * 1.1, y, pos); let yaw = h + about * Math.PI + (t >= T2[0] ? skid : 0), pitch = Math.atan(slope(r.s)) * Math.cos(about * Math.PI) * Math.cos(skid); if (jump) pitch = lerp(.36, -.24, smooth(.05, .95, r.air)); if (t < T1[1]) yaw = lerp(h + .16, h + Math.atan2(2.85, 11) * Math.sin(smooth(13.6, 17, sec1(t)) * Math.PI), smooth(13.5, 14.3, sec1(t)));
      const stop = smooth(1.1, .12, quick), off = t < T1[1] && sec1(t) < 12.3 || t > at2(C2[5]), lean = clamp((h2 - h) * 9 * clamp(quick / 6), -.5, .5) * (1 - 2 * about) - Math.sin(about * Math.PI) * .3 + (jump ? Math.sin(r.air * Math.PI) * .1 : 0) + smooth(16, 16.7, u2) * smooth(19, 18, u2) * .5; tip += ((off ? .12 : lean + stop * .075 * (jump ? 0 : 1)) - tip) * (calm || !dt ? 1 : 1 - Math.exp(-dt * 8)); stoodT = stop;
      const landed = smooth(13.2, 13.35, u2) * smooth(14.2, 13.4, u2), light = smooth(12.45, 12.7, sec1(t)) * (t > T2[1] ? 0 : 1) * (t > at2(C2[5]) ? .35 : 1);
      if (!slung(t)) { bike.group.position.copy(pos); bike.group.quaternion.setFromEuler(eu.set(pitch, yaw, 0)); }
      bike.set({ from: camera.position, rolled: roll, turn: clamp((h2 - h) * 2, -.3, .3) * (1 - 2 * about) + Math.sin(about * Math.PI) * .45 + (off ? .35 : 0) - smooth(16, 16.6, u2) * smooth(19, 17.6, u2) * .5, tip: slung(t) ? 0 : tip, sink: landed * .05 + (jump ? -.018 : Math.sin(r.s * 3.1) * .003 * clamp(quick / 5)), light, stop: (t >= T2[0] && u2 > 15.6 && u2 < 19.4 ? 1 : 0) + (stop > .8 && light > .5 ? .5 : 0), stood: off ? 1 : 0, time });
      const D = dust.material.uniforms, wheel = v.set(0, 0, REAR * SIZE).applyQuaternion(bike.group.quaternion).add(pos); D.uAt.value.copy(wheel); D.uBack.value.set(Math.sin(yaw), 0, Math.cos(yaw)); if (skid > 0 && u2 < 20) D.uBack.value.set(-Math.sin(h), 0, -Math.cos(h)); D.uK.value = jump || slung(t) ? 0 : clamp(quick / 6.5) * (1 + smooth(16, 16.4, u2) * smooth(19.6, 18, u2) * 1.6 + landed * 1.5);
      // Night till the road runs out. Then the sun, round the edge of the planet, and nothing's the same colour.
      const dawn = t >= at2(C2[2]) ? 1 : 0, up = smooth(6, 24, u2); day.uFar.value = dawn ? 0 : 1; sun.userData.from.copy(dawn ? SUN : NIGHT); sun.userData.power = dawn ? lerp(4.2, 5.6, up) : 1.7; day.uSunC.value.copy(FAR); if (dawn) day.uSunC.value.lerp(GOLD, up); sun.color.copy(dawn ? RED : COOL); if (dawn) sun.color.lerp(GOLD, up); D.uC.value.set(dawn ? "#ffd6a4" : "#9fb0d4").multiplyScalar(dawn ? 1.1 : .5);
      // The eyes, as far as the lamp reaches.
      for (let i = 0; i < 180; i++) { const d = (4 + Math.floor(i / 2) * 2.35 - r.s) * (1 - 2 * about); eyes.setColorAt(i, ec.set(i % 2 ? "#ffb04a" : "#d8f0ff").multiplyScalar(.12 + (d > 0 ? light * 5 * smooth(26, 5, d) : 0))); } eyes.instanceColor.needsUpdate = true;
      const n = t >= at2(C2[4]) ? boards[7] : boards.reduce((a, b) => (Math.abs(b.s - r.s - 3) < Math.abs(a.s - r.s - 3) ? b : a)); bulb.position.copy(n.light); bulb.intensity = 26 * smooth(17, 7, Math.abs(n.s - r.s)) * (n.last ? .5 : 1);
      const shown = u2 > 26.6 ? 1 : 0, own = boards[7]; if (own.map) { if (own.face.map !== (shown ? own.map : null)) { own.face.map = shown ? own.map : null; own.face.needsUpdate = true; } own.face.color.set(shown ? "#ffffff" : "#c9ccd2").multiplyScalar(shown ? 1.05 : .5 + (Math.sin(time * 31) > .6 ? .12 : 0)); } boards.forEach((b) => { if (!b.last && b.map) b.face.color.setScalar(dawn ? 1 : .92); });
      eye.color.set("#ff2a1a").multiplyScalar(u2 > C2[5] && u2 < 26.5 ? ((u2 * (u2 > 24.6 ? 4 : 1.6)) % 1 < .5 ? 5 : .2) : .8);
      heart.copy(t < T1[1] && sec1(t) < 13.6 ? v.set(...on(3, 3.6, .3)) : pos);
      const away = v.copy(pos).sub(camera.position), far = away.length(); motorNow = { on: light > 0 && !off ? 1 : 0, load: clamp(quick / 7), air: jump ? 1 : 0, far, pan: far > .1 ? clamp(away.dot(w.setFromMatrixColumn(camera.matrixWorld, 0)) / far * 1.1, -.75, .75) : 0 };
    },
    act(t, time, { ship, pilot, play }) {
      const u = sec1(t), u2 = sec2(t), G = ship.group; pilot.sees(v.copy(SUN).multiplyScalar(500), 0);
      if (slung(t)) { bike.group.position.set(0, -HANG, .3).applyMatrix4(G.matrixWorld); G.updateMatrixWorld(true); bike.group.position.set(0, -HANG, .3).applyMatrix4(G.matrixWorld); bike.group.quaternion.copy(G.quaternion).multiply(rq.setFromEuler(e2.set(Math.sin(time * 1.1) * .05, 0, Math.sin(time * .8) * .06))); }
      sling.visible = slung(t) || t < .108; if (sling.visible) { G.updateMatrixWorld(true); bike.group.updateMatrixWorld(true); sling.arrange((i, o) => { v.set((i % 2 ? 1 : -1) * .12, -.12, i < 2 ? -.12 : .6).applyMatrix4(G.matrixWorld); w.set((i % 2 ? 1 : -1) * .05, i < 2 ? .66 : .53, i < 2 ? -.2 : .36).applyMatrix4(bike.group.matrixWorld); const k = slung(t) ? 1 : smooth(.108, .1, t); w.lerpVectors(v, w, k); o.position.copy(v).add(w).multiplyScalar(.5); o.scale.set(1, Math.max(.001, v.distanceTo(w)), 1); o.quaternion.setFromUnitVectors(UP, w.sub(v).normalize()); }); }
      if (t < T1[0] || t > T2[1]) return;
      ship.hatch(Math.max(smooth(.6, 3, u) * smooth(15.6, 14.4, u), smooth(34.8, 37, u2) * smooth(44, 42.8, u2)), time); ship.steps(Math.max(smooth(1.6, 2.7, u) * smooth(14.6, 13.8, u), smooth(35.4, 36.6, u2) * smooth(43.6, 42.8, u2)));
      const p = pilot.group;
      if (u < C1[1]) return pilot.board(G, 1 - smooth(2.6, 3.4, u) * .05, time, play);
      if (u < C1[2]) return pilot.board(G, .95 * (1 - (u - C1[1]) / (C1[2] - C1[1] - .3)) < 0 ? 0 : .95 * (1 - (u - C1[1]) / (C1[2] - C1[1] - .3)), time, play);
      if (u2 >= C2[9]) return pilot.board(G, .1 + .9 * smooth(C2[9] - .8, 42.9, u2), time, play);
      p.visible = true; p.scale.setScalar(SIZE);
      if (u < C1[3]) { const f = footOf(SHIP, YAW), k = (u - C1[2]) / (C1[3] - C1[2]), to = place(3.2, 2.7, 0, v), d = f.distanceTo(to); p.position.lerpVectors(f, to, k); p.position.y = C.y + lerp(f.y - C.y, ground(3.2, 2.7) + .02, smooth(0, .3, k)); pilot.face(Math.atan2(f.x - to.x, f.z - to.z)); pilot.pose({ walk: pilot.amble(d * k, play, "ice"), stride: smooth(0, .1, k), head: [.08, 0] }, time); return p.updateMatrixWorld(true); }
      if (u2 < C2[5]) {
        // In the saddle: he goes where it goes.
        bike.group.updateMatrixWorld(true); p.position.copy(bike.group.position); p.quaternion.copy(bike.group.quaternion).multiply(rq.setFromEuler(e2.set(0, 0, tip)));
        const jump = now.air > 0, stop = jump ? 0 : stoodT, tuck = t >= T2[0] ? smooth(0, 3, u2) * smooth(6.6, 6, u2) : 0, stand = jump ? Math.sin(clamp(now.air * 1.1) * Math.PI) : 0, land = smooth(13.2, 13.35, u2) * smooth(14.4, 13.4, u2), look = u < C1[4] ? smooth(13.2, 12.6, u) * .3 : 0, free = u2 > 7.6 && u2 < 11.6 ? smooth(7.6, 8.5, u2) * smooth(11.6, 10.9, u2) : 0;
        const [h, z] = SEATED.hips, peg = SEATED.feet[0], bar = SEATED.hands[0];
        pilot.pose({ hips: [h + stand * .1 - land * .04 - tuck * .012, z - stand * .03], feet: [[lerp(peg[0], .02, stop), lerp(peg[1], .1, stop)], peg], spread: [lerp(.2, .5, stop), .2], lean: .3 + tuck * .32 - stand * .1 + land * .2, hands: [bar, bar].map((b, i) => [...b, .32]), head: [.05 - tuck * .28 + look, Math.sin(time * .31) * .1 * (1 - tuck)], tilt: -tip * .35, free }, time);   // for a moment up there, no hands
        return p.updateMatrixWorld(true);
      }
      // Off it, and arms up, just like the last time.
      const turned = u2 >= C2[7], h = heading(256.6); place(256.55, -.42, 0, p.position); p.position.y = C.y + roadY(256.55) + .036; pilot.face(turned ? h - .16 : h + Math.PI + .06); const up = smooth(23.4, 24.3, u2) * smooth(30.4, 29.4, u2), a = [lerp(.05, 1.45, up), lerp(.12, 1.5, up), lerp(.25, 1.35, up)];
      pilot.pose({ left: a, right: a, spread: [.13, .13], head: [turned ? .16 : 0, (turned ? 0 : 1 - up) * -.5 * smooth(23.6, 22.6, u2)], peace: up }, time); p.updateMatrixWorld(true);
    }
  };
}
const UP = new THREE.Vector3(0, 1, 0), NIGHT = new THREE.Vector3(.5, .75, .5).normalize(), COOL = col("#a9c6ff"), RED = col("#ff9a56"), GOLD = col("#ffe3bd"), FAR = col("#ffcf94").multiplyScalar(1.15);
let motorNow = { on: 0, load: 0, air: 0 };
