import * as THREE from "three";
import { G, HALFTONE, NOISE, Shape, crowd, letters, loadPicture, loft, picture, solid, toonSet } from "./toon";
import { buildBlank, buildBurnout, buildCreep, buildDeadline, buildHarsha, buildStatic, gearShape } from "./cast";
import { CUT, clamp, createBlows, smooth } from "./fx";
import { track } from "./rig";
import { photos, projects, reel } from "../content";

/*
  The six arenas and the six fights. A round is a palette, a set, a rival, and
  three tracks (Harsha, the rival, the camera), all read off one number: how
  far through the round the scroll is, 0…1. The last stretch of each round
  overlaps the first stretch of the next, which is where the cut happens.
*/

const R = Math.PI / 2;
const rand = (n) => { const x = Math.sin(n * 78.233 + 4.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, k) => a + (b - a) * k;

// Sky and floor: one big flat colour each, with a printed pattern.
const backdrop = (top, low, pattern, ink) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...G, uTop: { value: new THREE.Color(top) }, uLow: { value: new THREE.Color(low) }, uPat: { value: new THREE.Color(ink || top) } },
    vertexShader: `varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + HALFTONE + `varying vec3 vP; uniform vec3 uTop, uLow, uPat; uniform float uTime, uDpr; void main() { float h = clamp(vP.y * 1.7 + .02, 0., 1.); float a = atan(vP.x, -vP.z); vec3 c = mix(uLow, uTop, halftone(gl_FragCoord.xy / uDpr, h, 9.)); ${pattern || ""} gl_FragColor = vec4(c, 1.); }`
  }));
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
};
const ground = (color, ink, pattern) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShaderMaterial({
    uniforms: { ...G, uCol: { value: new THREE.Color(color) }, uPat: { value: new THREE.Color(ink) }, uP: { value: 0 } },
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: NOISE + HALFTONE + `varying vec3 vW; uniform vec3 uCol, uPat, uFog; uniform vec2 uFogR; uniform float uTime, uDpr, uP;
      float line(float v, float w) { float d = abs(fract(v - .5) - .5); float f = fwidth(v); return 1. - smoothstep(w, w + f * 1.5, d); }
      void main() { vec2 p = vW.xz; vec3 c = uCol; float r = length(p); ${pattern} c = mix(c, uFog, smoothstep(uFogR.x, uFogR.y, distance(cameraPosition, vW))); gl_FragColor = vec4(c, 1.); }`
  }));
  mesh.rotation.x = -R; mesh.renderOrder = -5;
  return mesh;
};
const env = (o) => ({
  tint: new THREE.Color(o.tint), rim: new THREE.Color(o.rim), ink: new THREE.Color(o.ink), cast: new THREE.Color(o.cast), fog: new THREE.Color(o.fog),
  fogR: new THREE.Vector2(...(o.fogR || [16, 60])), key: new THREE.Vector3(...(o.key || [.45, .8, .5])).normalize()
});
// Put something at a spot on the glass: x, y in −1…1, d metres in.
const tmp = new THREE.Vector3();
export const onGlass = (object, camera, x, y, d) => {
  const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
  tmp.set(x * h * camera.aspect, y * h, -d).applyQuaternion(camera.quaternion).add(camera.position);
  object.position.copy(tmp);
  object.quaternion.copy(camera.quaternion);
  return h;
};

// ---- 1 · Hello: the empty page ------------------------------------------------
function blankRound() {
  const g = new THREE.Group();
  const e = env({ tint: "#8f9cf0", rim: "#5d7bff", ink: "#14141c", cast: "#2b3cff", fog: "#f1eee4", fogR: [20, 70] });
  g.add(backdrop("#ffffff", "#f1eee4"));
  g.add(ground("#f1eee4", "#2b3cff", `c = mix(c, uPat, max(line(p.x, .008), line(p.y, .008)) * .35); c = mix(c, uPat, max(line(p.x / 5., .003), line(p.y / 5., .003)) * .8);`));
  const name = letters("SRI\nHARSHA", { size: 620, color: "#14141c", pad: 20, gap: .92 });
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), picture(name.texture, { transparent: true, crop: name.aspect, box: name.aspect, fog: false }));
  g.add(title);
  const set = toonSet({ line: .01 });
  const rival = buildBlank();
  // Screwed-up attempts, all the way to the horizon, and loose sheets in the air.
  const balls = crowd(new Shape().add(rival.crumple(.5), { color: "#fffdf6", flat: true }).build(), set, 46, { cast: true });
  for (let i = 0; i < 46; i++) {
    const a = rand(i) * Math.PI * 2, r = 5.5 + rand(i + 60) * 22, s = .4 + rand(i + 9) * 1.5;
    const z = Math.sin(a) * r;
    balls.set(i, Math.cos(a) * r * 1.2, s * .4, z > 1.5 ? -z : z - 2, a, a * 3, 0, s);
  }
  balls.done(); g.add(balls);
  const leaves = crowd(new Shape().box(.5, .7, .008, { color: "#fffdf6" }).build(), set, 34, { cast: true });
  g.add(leaves);
  return {
    env: e, group: g, rival, cut: CUT.tear, cutFrom: () => rival.at("chest", 0, -.1, .1), edge: "#fffdf6",
    hero: track([
      [0, "lapels", { x: -.62, z: .9, ry: .12 }], [.1, "lapels", {}], [.17, "guard", { x: -1.15, z: 0, ry: R }], [.235, "guard", { x: -.85 }], [.27, "duck", { x: -.75 }], [.3, "dip", { x: -.55 }],
      [.335, "cross", { x: -.18, e: "snap" }], [.38, "guard", { x: -.55 }], [.42, "jab", { x: -.25, e: "snap" }], [.45, "guard", { x: -.5 }], [.485, "block", { x: -.55 }], [.52, "block", { x: -1.7, e: "out" }],
      [.57, "guard", { x: -1.4 }], [.62, "dip", { x: -.45, run: 1 }], [.655, "upper", { x: -.05, y: .35, e: "snap" }], [.7, "guard", { x: -.5, y: 0 }], [.755, "crouch", { x: -1.35 }], [.79, "windup", { x: -.95, y: .7, h: .1 }],
      [.828, "cross", { x: -.12, y: .5, e: "snap" }], [.87, "cross", { x: .1, y: .5 }], [1, "dive", { x: 3.8, y: 1.3, rx: .7, e: "in" }]
    ]),
    foe: track([
      [0, "stand", { x: 2, z: -.9, ry: -.8, s: 1.62 }], [.1, "stand", {}], [.17, "guard", { x: 1.5, z: 0, ry: -R }], [.225, "windup", { x: 1.2 }], [.27, "sweep", { x: .95, e: "snap" }], [.315, "guard", { x: 1.15 }],
      [.335, "guard", { x: 1.15 }], [.36, "guthit", { x: 1.5, e: "out" }], [.42, "guard", { x: 1.2 }], [.44, "headhit", { x: 1.35, e: "out" }], [.475, "raise", { x: 1.05 }], [.5, "slam", { x: .75, e: "snap" }], [.58, "guard", { x: 1.15 }],
      [.655, "guard", { x: 1.1 }], [.685, "fly", { x: 1.4, y: .25, rx: -.25, e: "out" }], [.74, "guthit", { x: 1.5, y: 0, rx: 0 }], [.8, "guard", { x: 1.2 }], [.828, "guard", {}], [.87, "guthit", { x: 1.5, e: "out" }], [1, "fly", { x: 4.2, y: 1, rx: -.9 }]
    ]),
    cam: [
      [0, 0, 1.12, 6.3, 0, 1.42, 0, 36], [.1, -.1, 1.12, 6, 0, 1.4, 0, 36], [.18, .2, 1.3, 6.9, .1, 1.5, 0, 36], [.27, .1, .95, 6.1, .05, 1.6, 0, 38], [.335, .8, 1.2, 5.5, .2, 1.55, 0, 37], [.43, .1, 1.5, 6, .15, 1.6, 0, 37],
      [.5, -.9, .7, 5.7, -.1, 1.5, 0, 39], [.6, -.2, 1.2, 6.2, -.1, 1.5, 0, 36], [.655, .5, .6, 5.3, .2, 1.75, 0, 41], [.76, -1, 1, 6.2, .1, 1.55, 0, 36], [.828, .3, 1.4, 5.2, .35, 1.65, 0, 38], [1, 1.6, 1.8, 4.6, 1.6, 1.85, 0, 38]
    ],
    blows: createBlows([
      { t: .33, at: [.62, 1.45, .1], word: "DRAFT 1!", size: .95 }, { t: .417, at: [.68, 1.62, .1], word: "UNDO!", size: .8 }, { t: .497, at: [-.7, 1.1, .2], word: "BLANK!", tone: "#14141c", size: 1.05, off: [-.2, 1] },
      { t: .652, at: [.62, 2.1, .1], word: "SKETCH!", size: 1.15, off: [-.7, .6] }, { t: .826, at: [.95, 1.95, .1], word: "FIRST LINE!", size: 1.5, off: [-.6, .9] }
    ], { ink: "#14141c", tones: ["#2b3cff", "#ff5a36"], bit: new Shape().box(.2, .26, .006, { color: "#ffffff" }).build() }),
    update(t, time, camera) {
      const narrow = camera.aspect < 1;
      const w = narrow ? 4.4 : 9.4;
      title.scale.set(w, w / name.aspect, 1);
      title.position.set(narrow ? 0 : -.1, narrow ? 3.1 : 2.45, -4.2);
      title.position.y += smooth(.12, .3, t) * .5;
      for (let i = 0; i < 34; i++) {
        const k = rand(i + 5), up = (rand(i + 31) * 5 + time * .12 * (.4 + k) + t * 7) % 6.5;
        leaves.set(i, (rand(i + 77) - .5) * 15, up, -1.4 - k * 7, time * .5 * k + i, i * 2 + time * .3, k * 6, .55 + k * .5);
      }
      leaves.done();
    }
  };
}

// ---- 2 · Intro: inside the clock --------------------------------------------------
function deadlineRound() {
  const g = new THREE.Group();
  const e = env({ tint: "#a2435a", rim: "#fff2c0", ink: "#23121a", cast: "#a3361f", fog: "#f7b528", fogR: [22, 70], key: [.5, .75, .45] });
  g.add(backdrop("#ffcf52", "#f7b528"));
  g.add(ground("#f09a1c", "#23121a", `float a = atan(p.x, p.y) / 6.28318; c = mix(c, uPat, line(r / 2.4, .006)); float tk = abs(fract(a * 60. + .5) - .5) * r * .105; if (tk < .02 && fract(r / 2.4) > .8) c = uPat; float hh = abs(fract(a * 12. + .5) - .5) * r * .52; if (hh < .06 && fract(r / 2.4) > .62) c = uPat; if (fract(r / 4.8) > .5) c *= vec3(1., .93, .8);`));
  const set = toonSet({ line: .012 });
  const gears = [[-5.4, 2.4, -6, 2.3, 16, "#c4231f"], [-1.8, 5.2, -7.4, 1.9, 14, "#e8871a"], [5.6, 1.4, -6.4, 2.7, 18, "#23121a"], [4, 5.7, -8.4, 2.2, 14, "#c4231f"], [-8.6, 5.8, -8.6, 2.6, 18, "#23121a"], [9.6, 5, -9, 2.8, 18, "#e8871a"], [-7.4, .2, -4.4, 1.2, 12, "#ffc640"]].map(([x, y, z, r, n, color], i) => {
    const m = solid(gearShape(r, n, .4, { color }), set, { cast: false });
    m.position.set(x, y, z); g.add(m);
    return { m, k: (i % 2 ? -1 : 1) * (2.2 / r) };
  });
  // The dial behind it all, nearly out of time.
  const dial = new Shape().add(new THREE.CylinderGeometry(3.5, 3.5, .2, 60), { color: "#fff6dc" }, { rot: [R, 0, 0] }).add(new THREE.TorusGeometry(3.5, .2, 10, 60), { color: "#23121a" });
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; dial.box(i % 5 ? .04 : .13, i % 5 ? .16 : .5, .05, { color: "#23121a" }, [Math.sin(a) * 3.06, Math.cos(a) * 3.06, .12], [0, 0, -a]); }
  const face = solid(dial.build(), set, { cast: false });
  face.position.set(.9, 3.7, -9.6); g.add(face);
  const hand = (len, w, color) => { const m = solid(new Shape().box(w, len, .06, { color }, [0, len / 2 - .3, 0]).build(), set, { cast: false }); m.position.set(0, 0, .2); face.add(m); return m; };
  const big = hand(3.1, .16, "#c4231f"), small = hand(2.1, .26, "#23121a");
  const rival = buildDeadline();
  return {
    env: e, group: g, rival, cut: CUT.clock, cutFrom: () => rival.at("head", 0, .27, .1), edge: "#ffc640",
    hero: track([
      [0, "dive", { x: -5, y: 2.6, ry: R, rx: .5 }], [.075, "crouch", { x: -1.8, y: 0, rx: 0, e: "in" }], [.11, "crouch", {}], [.15, "guard", { x: -1.2 }], [.19, "block", { x: -.8 }], [.225, "block", { x: -1, e: "out" }], [.26, "guard", { x: -.85 }],
      [.3, "dip", { x: -.6 }], [.33, "upper", { x: -.25, y: .15, e: "snap" }], [.37, "guard", { x: -.7, y: 0 }], [.42, "duck", { x: -.55 }], [.455, "duck", { x: -.45 }], [.49, "chamber", { x: -.5 }], [.515, "kick", { x: -.35, e: "snap" }], [.55, "guard", { x: -.8 }],
      [.6, "block", { x: -.85 }], [.64, "headhit", { x: -1.4, e: "out" }], [.69, "power", { x: -1.45 }], [.73, "guard", { x: -1.2 }], [.77, "chamber", { x: -.8, y: .8, h: .2 }], [.81, "flykick", { x: -.15, y: .72, e: "snap" }],
      [.87, "crouch", { x: -.5, y: 0 }], [1, "raise", { x: .4, y: 1.6, rx: -2.4, e: "in" }]
    ]),
    foe: track([
      [0, "stand", { x: 1.5, ry: -1, s: 1.22 }], [.09, "power", { ry: -1.2 }], [.15, "guard", { x: 1.3, ry: -R }], [.19, "windup", { x: .95 }], [.215, "cross", { x: .75, e: "snap" }], [.26, "guard", { x: .9 }], [.325, "guard", { x: .72 }], [.355, "headhit", { x: 1.05, e: "out" }],
      [.4, "windup", { x: .85 }], [.44, "sweep", { x: .6, e: "snap" }], [.48, "sweep", { x: .65, ry: -R - .4 }], [.515, "guard", { x: .75, ry: -R }], [.54, "guthit", { x: 1.2, e: "out" }], [.585, "raise", { x: .8 }], [.625, "slam", { x: .45, e: "snap" }],
      [.69, "guard", { x: .9 }], [.76, "raise", { x: .95 }], [.805, "raise", { x: .95 }], [.84, "fly", { x: 1.4, y: .4, rx: -.3, e: "out" }], [.9, "lie", { x: 1.9, y: .15, rx: -.5 }], [1, "fly", { x: 1.6, y: 1.3, rx: -.4 }]
    ]),
    cam: [
      [0, -.6, 1.5, 7.4, -.3, 1.6, 0, 36], [.08, -.9, .75, 5.6, -.4, 1.1, 0, 36], [.16, -.3, 1.25, 5.4, -.15, 1.25, 0, 34], [.22, -.4, 1.4, 3.9, -.1, 1.35, 0, 36], [.33, .3, .8, 4, .1, 1.45, 0, 38], [.44, .2, .7, 4.4, 0, 1.1, 0, 38], [.515, .5, 1.3, 4, .1, 1.2, 0, 36],
      [.625, -.6, 1.6, 4.4, -.3, 1.15, 0, 36], [.7, -1.6, 1.1, 4.4, -.5, 1.2, 0, 34], [.81, .4, 1, 4.2, .2, 1.6, 0, 38], [.9, .7, 1.4, 4.6, .7, 1.5, 0, 36], [1, 1.1, 2, 3.6, 1.2, 2, 0, 36]
    ],
    blows: createBlows([
      { t: .212, at: [-.32, 1.45, .2], word: "TICK!", size: .85 }, { t: .327, at: [.42, 1.95, .1], word: "SNOOZE!", size: 1.05 }, { t: .513, at: [.52, 1.35, .1], word: "PUSHED!", size: 1 }, { t: .622, at: [-.6, 1.3, .2], word: "TOCK!", tone: "#23121a", size: 1 }, { t: .808, at: [.72, 1.85, .1], word: "SHIPPED!", size: 1.45, off: [-.6, .85] }
    ], { ink: "#23121a", tones: ["#c4231f", "#fff6dc", "#ff7a1a"], bit: gearShape(.11, 8, .03, { color: "#ffffff" }) }),
    update(t, time) {
      gears.forEach(({ m, k }) => { m.rotation.z = (time * .12 + t * 9) * k; });
      big.rotation.z = -(t * Math.PI * 10 + time * .05); small.rotation.z = -(t * Math.PI * .9 + 5.3);
    }
  };
}

// ---- 3 · Reel: a wall of screens --------------------------------------------------
function staticRound({ calm }) {
  const g = new THREE.Group();
  const e = env({ tint: "#5a2bb8", rim: "#3df2ff", ink: "#120726", cast: "#120726", fog: "#3b118f", fogR: [14, 40], key: [.35, .75, .6] });
  g.add(backdrop("#2a0a6e", "#5b1fd0"));
  g.add(ground("#3b118f", "#ff2e88", `c = mix(c, uPat, max(line(p.x / 1.2, .012), line(p.y / 1.2 - uTime * .25, .012)) * .9);`));
  const set = toonSet({ line: .014 });
  const N = reel.length, STEP = (Math.PI * 2) / N, RAD = 9.4, W = 4.05, H = 2.3;
  const ring = new THREE.Group();
  g.add(ring);
  const snow = () => picture(null, { glow: 1, fog: false });
  const clips = reel.map((item, i) => {
    const holder = new THREE.Group();
    const a = i * STEP;
    holder.position.set(Math.sin(a) * RAD, 0, -Math.cos(a) * RAD);
    holder.rotation.y = -a;
    holder.add(solid(new Shape().box(W + .3, H + .3, .3, { color: "#120726" }, [0, 0, -.2]).box(W + .42, .08, .34, { color: "#ff2e88" }, [0, -H / 2 - .16, -.2]).box(.07, 2.6, .07, { color: "#120726" }, [-1.2, -2.4, -.2]).box(.07, 2.6, .07, { color: "#120726" }, [1.2, -2.4, -.2]).build(), set, { cast: false }));
    const n = item.src.length;
    const cells = n === 1 ? [[0, 0, W, H]] : n === 2 ? (item.tall ? [[-.62, 0, H * .47, H], [.62, 0, H * .47, H]] : [[-W / 4, 0, W / 2 - .04, H], [W / 4, 0, W / 2 - .04, H]]) : [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * W / 4, y * H / 4, W / 2 - .04, H / 2 - .04]);
    const media = item.src.map((src, k) => {
      const [x, y, w, h] = cells[k];
      const material = snow();
      material.uniforms.uFit.value.set(item.tall ? .466 : 16 / 9, w / h);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      mesh.position.set(x, y, .01); mesh.renderOrder = 1;
      holder.add(mesh);
      return { src, material, video: null };
    });
    ring.add(holder);
    return { item, holder, media };
  });
  const rival = buildStatic((i, box) => { const m = snow(); m.uniforms.uFit.value.set(16 / 9, box); return m; });
  // A clip is only fetched and played while its screen is coming round.
  const run = (clip, on) => clip.media.forEach((m) => {
    if (on && !m.video) {
      const v = m.video = document.createElement("video");
      Object.assign(v, { src: m.src, muted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
      v.addEventListener("loadeddata", () => { const t = m.texture = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace; m.material.uniforms.uMap.value = t; m.material.uniforms.uFit.value.x = v.videoWidth / v.videoHeight; });
    }
    if (!m.video) return;
    if (on && m.video.paused && !calm) m.video.play().catch(() => {});
    if (!on && !m.video.paused) m.video.pause();
    m.material.uniforms.uSnow.value = lerp(m.material.uniforms.uSnow.value, m.texture && on ? 0 : 1, .14);
  });
  const FROM = .1, TO = .84;
  const clipAt = (t) => clamp((t - FROM) / (TO - FROM)) * (N - 1);
  return {
    env: e, group: g, rival, cut: CUT.screen, cutFrom: () => rival.at("chest", 0, 0, .19), edge: "#ff2e88",
    clipAt: (t) => Math.round(clipAt(t)),
    hero: track([
      [0, "fly", { x: -.4, y: 4.4, ry: R, rx: -2.8 }], [.07, "crouch", { x: -1.4, y: 0, rx: 0, e: "in" }], [.1, "crouch", {}], [.14, "guard", { x: -1.1 }], [.19, "jab", { x: -.55, e: "snap" }], [.215, "guard", { x: -.65 }], [.24, "cross", { x: -.4, e: "snap" }], [.28, "guard", { x: -.8 }],
      [.33, "block", { x: -.75 }], [.36, "guthit", { x: -1.5, e: "out" }], [.41, "guard", { x: -1.3 }], [.46, "chamber", { x: -.65, run: 1 }], [.49, "kick", { x: -.35, e: "snap" }], [.53, "guard", { x: -.75 }], [.575, "duck", { x: -.7 }], [.6, "duck", { x: -.55 }], [.635, "upper", { x: -.2, y: .3, e: "snap" }], [.68, "guard", { x: -.8, y: 0 }],
      [.72, "block", { x: -.9 }], [.755, "block", { x: -1.3, e: "out" }], [.8, "windup", { x: -.8 }], [.84, "cross", { x: -.22, e: "snap" }], [.89, "cross", { x: -.1 }], [1, "fly", { x: .55, y: .7, rx: 1.1, s: .3, e: "in" }]
    ]),
    foe: track([
      [0, "stand", { x: 1.6, ry: -.6, s: 1.3 }], [.09, "power", { ry: -.8 }], [.14, "guard", { x: 1.2, ry: -1.02 }], [.187, "guard", { x: .95 }], [.21, "headhit", { x: 1.1, e: "out" }], [.237, "guard", { x: 1 }], [.27, "guthit", { x: 1.35, e: "out" }], [.32, "windup", { x: 1 }], [.35, "cross", { x: .75, e: "snap" }], [.41, "guard", { x: 1 }],
      [.487, "guard", { x: .95 }], [.52, "guthit", { x: 1.4, e: "out" }], [.56, "windup", { x: 1 }], [.595, "sweep", { x: .8, e: "snap" }], [.63, "guard", { x: .9 }], [.66, "fly", { x: 1.2, y: .3, rx: -.3, e: "out" }], [.705, "raise", { x: .95, y: 0, rx: 0 }], [.74, "slam", { x: .65, e: "snap" }], [.79, "guard", { x: 1 }], [.838, "guard", { ry: -.95 }],
      [.875, "headhit", { x: 1.15, ry: -.7, e: "out" }], [1, "power", { x: .9, ry: 0, z: .2 }]
    ]),
    cam: [
      [0, 0, 1.6, 7.6, 0, 2.2, 0, 42], [.1, -.3, 1.15, 6.8, 0, 2.15, 0, 42], [.24, .3, 1.05, 6.6, .1, 2.12, 0, 42], [.36, -.5, .95, 6.6, 0, 2.12, 0, 43], [.49, .4, 1, 6.4, .1, 2.1, 0, 43], [.635, .1, .85, 6.4, .1, 2.12, 0, 43], [.755, -.3, 1.1, 6.6, 0, 2.1, 0, 42], [.84, .4, 1.3, 5.2, .3, 1.85, 0, 40], [1, .9, 1.75, 3.2, .9, 1.7, 0, 40]
    ],
    blows: createBlows([
      { t: .187, at: [.35, 1.75, .1], word: "CUT!", size: .75, off: [-1.7, -.1] }, { t: .237, at: [.45, 1.5, .1], word: "TAKE 2!", size: .8, off: [-.5, -.8] }, { t: .348, at: [-.6, 1.3, .2], word: "BZZT!", tone: "#120726", size: .9, off: [-.6, .3] }, { t: .488, at: [.5, 1.4, .1], word: "SKIP!", size: .95, off: [-.7, -.7] },
      { t: .632, at: [.42, 1.95, .1], word: "PLAY!", size: 1, off: [-1, -.2] }, { t: .738, at: [-.75, 1.1, .2], word: "NO SIGNAL!", tone: "#120726", size: .9, off: [-.4, -.6] }, { t: .838, at: [.62, 1.6, .1], word: "CHANNEL CHANGE!", size: 1.25, off: [-.5, -.95] }
    ], { ink: "#120726", tones: ["#ff2e88", "#3df2ff", "#ffe45c"], bit: new Shape().box(.12, .12, .12, { color: "#ffffff" }).build() }),
    update(t, time, camera, active) {
      const c = clipAt(t), k = Math.round(c);
      // Each clip settles in front of us before the next comes round.
      const f = c - Math.floor(c);
      const eased = Math.floor(c) + smooth(.3, .7, f);
      ring.rotation.y = eased * STEP;
      ring.position.y = 3.75;
      clips.forEach((clip, i) => {
        const near = Math.abs(((i - c + N * 1.5) % N) - N / 2);
        run(clip, active && near < 1.4);
        clip.holder.visible = near < 4.2;
        clip.holder.scale.setScalar(1 + .5 * (1 - smooth(0, .8, near)));
      });
      const live = clips[k].media;
      rival.screens.forEach((s, i) => {
        const from = live[i % live.length];
        const u = s.material.uniforms;
        u.uMap.value = from.texture || null;
        const glitch = (Math.sin(time * 3 + i * 2) > .72 && !calm) ? .6 : .06;
        u.uSnow.value = from.texture ? glitch : 1;
        if (from.texture) u.uFit.value.x = from.video.videoWidth / from.video.videoHeight;
      });
    },
    stop() { clips.forEach((clip) => clip.media.forEach((m) => m.video?.pause())); },
    dispose() { clips.forEach((clip) => clip.media.forEach((m) => { if (m.video) { m.video.pause(); m.video.removeAttribute("src"); m.video.load(); } m.texture?.dispose(); })); }
  };
}

// ---- 4 · Work: the thing that keeps growing ----------------------------------------
function creepRound() {
  const g = new THREE.Group();
  const e = env({ tint: "#2f7f86", rim: "#fff3d6", ink: "#0c2b2e", cast: "#1f7f78", fog: "#a9e5d3", fogR: [22, 60], key: [.55, .8, .4] });
  g.add(backdrop("#d6f6e6", "#a9e5d3"));
  g.add(ground("#86d3c0", "#0c2b2e", `vec2 q = p / 1.6; vec2 id = floor(q); c = mix(c, vec3(.63, .89, .81), step(.5, hash1(id))); c = mix(c, uPat, max(line(q.x, .014), line(q.y, .014)) * .55);`));
  const set = toonSet({ line: .016 });
  const tones = ["#ff6a4d", "#ffe9c9", "#0f6f68", "#ffb27d", "#5fbfae"];
  const M = 120;
  const city = crowd(new Shape().box(1, 1, 1, { color: "#ffffff" }, [0, .5, 0]).build(), set, M);
  for (let i = 0; i < M; i++) city.tint(i, tones[i % 5]);
  g.add(city);
  const rival = buildCreep();
  const slabs = projects.map((p, i) => {
    const holder = new THREE.Group();
    const slabSet = toonSet({ line: .012 });
    holder.add(solid(new Shape().box(1.08, 1.08, .12, { color: tones[i % 5] }, [0, 0, -.07]).build(), slabSet, { cast: false }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.98, .98), picture(loadPicture(p.thumb), { fog: false }));
    m.renderOrder = 2; holder.add(m);
    g.add(holder);
    return holder;
  });
  const HIT = projects.map((_, i) => .17 + i * .13);
  const from = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Euler();
  const size = (i) => 1.05 + i * .38;
  const foe = [[0, "tired", { x: 1.2, ry: -1, s: .62 }], [.05, "stand", { s: .66 }], [.1, "power", { s: 1, ry: -R }], [.14, "guard", { x: 1, s: 1.05 }]];
  const hero = [[0, "fly", { x: -3.6, y: 2.4, ry: R, rx: 1.6 }], [.06, "crouch", { x: -1.4, y: 0, rx: 0, e: "in" }], [.1, "stand", { x: -1.3 }], [.13, "guard", { x: -.9 }]];
  const moves = ["cross", "kick", "upper", "flykick", "cross"];
  const words = ["REVISE!", "NO!", "OUT OF SCOPE!", "V2!", "DONE!"];
  HIT.forEach((t, i) => {
    const s = size(i), high = i > 1 ? .25 + (i - 2) * .55 : 0, reach = .55 + s * .22;
    hero.push([t - .03, ["dip", "chamber", "dip", "chamber", "windup"][i], { x: -.95 + i * .04, y: high * .7, h: high ? .25 : 0 }], [t + .002, moves[i], { x: 1 - reach - .62 + i * .02, y: high, e: "snap" }], [t + .035, "guard", { x: -.95, y: 0 }]);
    foe.push([t, "guard", { x: 1 + i * .1, y: 0, rx: 0 }], [t + .022, i % 2 ? "guthit" : "headhit", { x: 1.25 + i * .13, e: "out" }]);
    if (i < 4) {
      foe.push([t + .05, "power", { x: 1.1 + i * .13, s: size(i + 1) }], [t + .078, i % 2 ? "raise" : "windup", {}], [t + .092, i % 2 ? "slam" : "sweep", { x: .95 + i * .16, e: "snap" }]);
      hero.push([t + .075, "guard", { x: -.95 }], [t + .088, i % 2 ? "block" : "duck", { x: i % 2 ? -1 : -.9 }], [t + .098, i % 2 ? "block" : "duck", { x: i % 2 ? -1.5 : -.95, e: "out" }]);
    }
  });
  foe.push([.75, "power", { x: 1.7, s: 2.9 }], [.8, "raise", { x: 1.75, s: 3.1 }], [.84, "slam", { x: 1.6, e: "snap" }], [.9, "tired", {}], [1, "lie", { x: 2.4, y: -2.4, rx: -.6, e: "in" }]);
  hero.push([.79, "guard", { x: -.9 }], [.82, "raise", { x: -.9, y: 1.1, h: .3 }], [.85, "slam", { x: -.5, y: 0, e: "in" }], [.88, "slam", {}], [1, "dive", { x: -.3, y: -3, rx: 2.4, e: "in" }]);
  return {
    env: e, group: g, rival, cut: CUT.shatter, cutFrom: () => new THREE.Vector3(.3, .1, .6), edge: "#ffffff",
    hero: track(hero), foe: track(foe),
    cam: [
      [0, -.4, 1.5, 6.2, -.1, 1.3, 0, 36], [.08, .1, 1, 5, 0, 1.05, 0, 34], [.17, .4, 1.2, 4.6, -.1, 1.25, 0, 36], [.24, -.3, 1.2, 5.6, -.15, 1.45, 0, 36], [.3, .5, 1.1, 5.2, -.1, 1.5, 0, 36], [.37, -.4, 1.1, 6.4, -.1, 1.75, 0, 37], [.43, .5, 1, 6, 0, 1.85, 0, 38],
      [.5, -.5, 1, 7.2, 0, 2.05, 0, 38], [.56, .5, 1.1, 6.8, .1, 2.15, 0, 39], [.63, -.5, 1, 8, .1, 2.35, 0, 39], [.69, .5, 1.3, 7.4, .2, 2.5, 0, 39], [.78, -.8, .9, 8.6, .2, 2.5, 0, 40], [.85, 0, 1.6, 6.6, .2, 1.4, 0, 38], [1, .1, 3.4, 5.4, .1, .2, 0, 38]
    ],
    blows: createBlows([
      ...HIT.map((t, i) => ({ t, at: [1.02 + i * .1 - size(i) * .22, [1.4, 1.35, 1.95, 1.95, 2.3][i], .15], word: words[i], size: .9 + i * .16, off: [.5, 1 + i * .12] })),
      { t: .846, at: [.3, .35, .6], word: "SCOPED!", size: 1.9, off: [0, 1.5] }
    ], { ink: "#0c2b2e", tones: ["#ff6a4d", "#ffe45c", "#ffe9c9"], bit: new Shape().box(.17, .17, .17, { color: "#ffffff" }).build() }),
    update(t, time, camera) {
      const grow = clamp((t - .08) / .66);
      rival.grow(grow);
      for (let i = 0; i < M; i++) {
        const a = rand(i + 2) * Math.PI * 1.5 - Math.PI * 1.25, r = 11 + rand(i + 40) * 17, w = 1.2 + rand(i + 8) * 2;
        const rise = smooth(rand(i + 21) * .8, rand(i + 21) * .8 + .2, grow * 1.05 + .16);
        city.set(i, Math.cos(a) * r * 1.35, -.05, Math.sin(a) * r, 0, rand(i) * .4, 0, w, .05 + rise * (1.2 + rand(i + 3) * 7), w);
      }
      city.done();
      const narrow = camera.aspect < 1;
      slabs.forEach((slab, i) => {
        const u = (t - HIT[i]) / .13;
        slab.visible = u > 0 && u < 1.12;
        if (!slab.visible) return;
        const s = size(i);
        from.set(1.1 + i * .1, 1.3 * s, .3);
        const inn = 1 - (1 - clamp(u / .24)) ** 3, out = smooth(.9, 1.1, u);
        const h = onGlass(slab, camera, narrow ? 0 : -.56, (narrow ? .5 : .3) - out * 2.4, 4);
        const w = h * (narrow ? .62 : .82);
        slab.position.lerpVectors(from, slab.position.clone(), inn);
        slab.position.y += Math.sin(inn * Math.PI) * .7;
        slab.scale.setScalar(lerp(.2, w, inn));
        q.setFromEuler(spin.set((1 - inn) * 7 + out * .6, (1 - inn) * 9 + (narrow ? 0 : .24) + Math.sin(time * .9) * .04, (1 - inn) * 3 - .05 + out * .8));
        slab.quaternion.multiply(q);
      });
    }
  };
}

// ---- 5 · Off-duty: put the fire out -------------------------------------------------
function burnoutRound() {
  const g = new THREE.Group();
  const e = env({ tint: "#8c1c3a", rim: "#ffd75e", ink: "#2a0b16", cast: "#8f1620", fog: "#f0481e", fogR: [16, 52], key: [.4, .7, .6] });
  const hot = { fog: new THREE.Color("#f0481e"), tint: new THREE.Color("#8c1c3a"), rim: new THREE.Color("#ffd75e"), cast: new THREE.Color("#8f1620"), low: new THREE.Color("#ff8a1f"), top: new THREE.Color("#d92a1c"), floor: new THREE.Color("#d6331d") };
  const cool = { fog: new THREE.Color("#ff9fae"), tint: new THREE.Color("#5a5cc0"), rim: new THREE.Color("#fff0d8"), cast: new THREE.Color("#4a3f9c"), low: new THREE.Color("#ffc2a8"), top: new THREE.Color("#6f7be6"), floor: new THREE.Color("#8a86e8") };
  const sky = backdrop("#d92a1c", "#ff8a1f");
  const floor = ground("#d6331d", "#2a0b16", `float n = fbm(p * .8); float cr = 1. - smoothstep(.0, .035, abs(n - .5)); c = mix(c, uPat, cr * (1. - uP * .8)); c = mix(c, vec3(1., .72, .2), (1. - smoothstep(.0, .012, abs(n - .5))) * (1. - uP));`);
  g.add(sky, floor);
  const set = toonSet({ line: .014 });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color("#ffd23c") } }, depthWrite: false, vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform vec3 uC; void main() { gl_FragColor = vec4(uC, 1.); }` }));
  sun.position.set(1.6, 4, -30); sun.scale.setScalar(1.7); sun.renderOrder = -8; g.add(sun);
  // Everyone else who burned out: a forest of spent matches.
  const stick = new Shape().add(loft([[0, .13, .13, 0, 0, 5], [1.7, .13, .13, 0, 0, 5]], 10), { color: "#f0c58a", flat: true }).add(loft([[1.7, .13, .13, 0, 0, 5], [2.4, .11, .11, .06, 0, 5], [3, .08, .08, .22, 0, 5]], 10), { color: "#2a1518", flat: true }).ball(.17, { color: "#2a1518" }, [.26, 3.05, 0], [1, 1.35, 1]).build();
  const wood = crowd(stick, set, 44, { cast: false });
  for (let i = 0; i < 44; i++) { const a = -rand(i + 3) * Math.PI, r = 6 + rand(i + 44) * 20; wood.set(i, Math.cos(a) * r * 1.3, -.1, Math.sin(a) * r - 1, (rand(i) - .5) * .3, rand(i + 7) * 6, (rand(i + 5) - .5) * .4, .7 + rand(i + 70) * .8); }
  wood.done(); g.add(wood);
  const embers = crowd(new Shape().add(new THREE.OctahedronGeometry(.05), { color: "#ffe06a", glow: 1 }).build(), set, 60, { line: false });
  g.add(embers);
  const rival = buildBurnout();
  const cards = photos.map((url, i) => {
    const holder = new THREE.Group();
    holder.add(solid(new Shape().box(1, 1.18, .03, { color: "#fffaf0" }, [0, -.06, -.02]).build(), toonSet({ line: .01 }), { cast: false }));
    const material = picture(null, { fog: false });
    const texture = loadPicture(url);
    material.uniforms.uMap.value = texture;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), material);
    m.position.y = .02; m.renderOrder = 2; holder.add(m); g.add(holder);
    return { holder, material, texture, i };
  });
  const N = cards.length, T0 = .24, GAP = .066, LIFE = .15;
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Euler();
  const heroKeys = [[0, "fly", { x: -2.6, y: 4.2, ry: R, rx: 1.2 }], [.07, "crouch", { x: -1.5, y: 0, rx: 0, e: "in" }], [.1, "guard", { x: -1.1 }], [.13, "cross", { x: -.35, e: "snap" }], [.16, "headhit", { x: -1.2, e: "out" }], [.2, "tired", { x: -1.4 }], [.235, "tired", {}]];
  const foeKeys = [[0, "power", { x: 1.6, ry: -1, s: 1.45 }], [.08, "power", {}], [.125, "guard", { x: 1.1, ry: -R }], [.15, "power", { x: 1.15, s: 1.75 }], [.2, "raise", { x: 1.3, s: 1.8 }], [.235, "windup", { x: 1.35 }]];
  const blows = [{ t: .128, at: [.5, 1.4, .1], word: "OVERTIME!", size: 1 }];
  const say = ["FRIENDS!", "", "SLEEP!", "", "SUNLIGHT!", "", "A DAY OFF!", ""];
  for (let i = 0; i < N; i++) {
    const t = T0 + i * GAP + LIFE * .82, s = 1.8 - (i + 1) * .1;
    heroKeys.push([t - .036, "windup", { x: -1.15 + i * .02 }], [t - .012, i % 2 ? "cast" : "cross", { x: -.95 + i * .02, e: "snap" }]);
    foeKeys.push([t - .012, i % 2 ? "sweep" : "guard", { x: 1.35 }], [t + .014, i % 2 ? "guthit" : "headhit", { x: 1.45, s, e: "out" }]);
    if (i % 2 === 0) blows.push({ t, at: [.9, 1.5 * s * .8, .1], word: say[i], size: .85, off: [.1, .75] });
  }
  heroKeys.push([.86, "stand", { x: -.8 }], [.9, "offer", { x: -.4 }], [1, "offer", {}]);
  foeKeys.push([.85, "tired", { x: 1.1, s: 1 }], [.92, "slump", { x: .75 }], [1, "slump", {}]);
  return {
    env: e, group: g, rival, cut: CUT.burn, cutFrom: () => rival.at("head", 0, .3, 0), edge: "#ffb000",
    hero: track(heroKeys), foe: track(foeKeys),
    cam: [
      [0, -.2, 1.5, 7, 0, 1.9, 0, 38], [.08, -.8, .8, 5.6, 0, 1.6, 0, 38], [.13, .5, 1.1, 6, .1, 1.75, 0, 38], [.2, -.8, 1.1, 6.6, 0, 1.85, 0, 39], [.4, .2, 1.2, 6.7, .1, 1.75, 0, 38], [.6, -.3, 1.2, 6, .1, 1.45, 0, 37], [.8, .2, 1.2, 5.4, .1, 1.3, 0, 36], [.9, .3, 1, 4, .3, .95, 0, 34], [1, .55, .95, 2.6, .7, .95, 0, 34]
    ],
    blows: createBlows(blows, { ink: "#2a0b16", tones: ["#ffd23c", "#6f7be6", "#ffffff"], bit: new Shape().add(new THREE.OctahedronGeometry(.09), { color: "#ffffff", flat: true }).build() }),
    update(t, time, camera) {
      const calmDown = smooth(.3, .82, t);
      rival.tick(time, t, 1.12 * (1 - smooth(.26, .84, t)) + (t < .2 ? smooth(.125, .16, t) * .35 : .35 * (1 - calmDown)));
      ["fog", "tint", "rim", "cast"].forEach((k) => e[k].lerpColors(hot[k], cool[k], calmDown));
      sky.material.uniforms.uLow.value.lerpColors(hot.low, cool.low, calmDown);
      sky.material.uniforms.uTop.value.lerpColors(hot.top, cool.top, calmDown);
      floor.material.uniforms.uCol.value.lerpColors(hot.floor, cool.floor, calmDown);
      floor.material.uniforms.uP.value = calmDown;
      sun.position.y = lerp(9, 3.4, calmDown);
      for (let i = 0; i < 60; i++) { const up = (rand(i) * 7 + time * (.5 + rand(i + 4)) + t * 9) % 7; embers.set(i, (rand(i + 11) - .5) * 12 + Math.sin(time + i) * .2, up, -3.5 + rand(i + 23) * 4.5, time + i, i, 0, (1 - calmDown) * (.4 + rand(i + 2)) * (1 - up / 7) + .0001); }
      embers.done();
      const narrow = camera.aspect < 1;
      cards.forEach(({ holder, material, texture, i }) => {
        const u = (t - T0 - i * GAP) / LIFE;
        holder.visible = u > 0 && u < 1;
        if (!holder.visible) return;
        if (texture.image?.width) material.uniforms.uFit.value.x = texture.image.width / texture.image.height;
        // Up from below, hold where it can be seen, then thrown.
        const inn = 1 - (1 - clamp(u / .28)) ** 3, go = smooth(.62, .84, u) ** 1.6;
        const slot = i % 2;
        const h = onGlass(holder, camera, narrow ? (slot ? .4 : -.4) : (slot ? -.37 : -.76), (narrow ? .42 : .3 + slot * .14) - (1 - inn) * 1.7, 3.6);
        p.copy(holder.position);
        rival.at("chest", 0, -.05, .1);
        holder.position.lerp(rival.at("chest", 0, -.05, .1), go);
        holder.position.y += Math.sin(go * Math.PI) * .5;
        holder.scale.setScalar(h * (narrow ? .42 : .56) * lerp(1, .22, go) * (1 - smooth(.84, 1, u)) + .0001);
        holder.quaternion.multiply(q.setFromEuler(spin.set((1 - inn) * -.8, go * 9 + (1 - inn) * 1.2, (slot ? -.07 : .08) + go * 4 + Math.sin(time * .8 + i) * .02)));
      });
    }
  };
}

// ---- 6 · Contact: the one who knows all his moves --------------------------------------
function impostorRound() {
  const g = new THREE.Group();
  const red = new THREE.Color("#ff2a1f"), blue = new THREE.Color("#58b8ff"), c = new THREE.Color();
  const e = env({ tint: "#5b5470", rim: "#ff2a1f", ink: "#08080d", cast: "#05050a", fog: "#121019", fogR: [12, 44], key: [0, .9, .55] });
  const sky = backdrop("#050509", "#121019");
  const floor = ground("#1b1824", "#ff2a1f", `float sp = 1. - smoothstep(3.1, 3.14, r); c = mix(c, vec3(.93, .92, .95), sp * (1. - uP)); c = mix(c, mix(uCol, uPat, .3), sp * uP); if (abs(r - 3.3) < .035) c = uPat; if (abs(p.x) < .02 && r < 3.1) c = mix(c, uPat, 1. - uP);`);
  g.add(sky, floor);
  const set = toonSet({ line: .012 });
  // Bars of light round the ring, each side in its own man's colour.
  const bars = crowd(new Shape().box(.16, 7, .16, { color: "#ffffff", glow: 1 }, [0, 3.5, 0]).build(), set, 30, { line: false });
  g.add(bars);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.2, .035, 12, 90), new THREE.ShaderMaterial({ uniforms: { uC: { value: blue.clone() } }, vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform vec3 uC; void main() { gl_FragColor = vec4(uC, 1.); }` }));
  g.add(halo);
  const rival = buildHarsha("impostor");
  // He copies every move, exactly, until the hand goes out.
  const shared = [
    [.12, "guard", 1.15], [.17, "guard", .78], [.2, "jab", .56, "snap"], [.235, "guard", .74], [.27, "cross", .54, "snap"], [.31, "guard", .8], [.345, "chamber", .72], [.375, "kick", .56, "snap"], [.42, "guard", .95], [.46, "crouch", 1.5], [.49, "windup", 1], [.525, "cross", .52, "snap"], [.57, "guthit", 1.5, "out"], [.61, "tired", 1.45]
  ];
  const heroKeys = [[0, "crouch", { x: -1.6, ry: R }], [.05, "crouch", {}], ...shared.map(([t, pose, x, ease]) => [t, pose, { x: -x, ...(ease && { e: ease }) }]), [.65, "stand", { x: -1.2 }], [.69, "offer", { x: -.62 }], [.715, "offer", {}], [.75, "stand", { x: -.1, z: .1, ry: .6 }], [.81, "lapels", { x: 0, z: .5, ry: 0 }], [1, "lapels", {}]];
  const foeKeys = [[0, "crouch", { x: 1.6, ry: -R }], [.05, "crouch", {}], ...shared.map(([t, pose, x, ease]) => [t, pose, { x, ...(ease && { e: ease }) }]), [.65, "guard", { x: 1.3 }], [.69, "stand", { x: .72 }], [.715, "offer", { x: .6 }], [.75, "stand", { x: .02, z: .05, ry: -.4 }], [1, "stand", {}]];
  return {
    env: e, group: g, rival, mirror: true, cut: CUT.none, cutFrom: () => new THREE.Vector3(), edge: "#ffffff",
    hero: track(heroKeys), foe: track(foeKeys),
    cam: [
      [0, 0, 1.2, 6.8, 0, 1.35, 0, 36], [.1, 0, .8, 5.6, 0, 1.25, 0, 36], [.2, .3, 1.35, 3.9, 0, 1.35, 0, 36], [.31, -.3, 1.1, 4.6, 0, 1.25, 0, 36], [.375, .3, 1, 4, 0, 1.2, 0, 36], [.46, 0, .7, 6, 0, 1.2, 0, 36], [.525, 0, 1.4, 3.4, 0, 1.4, 0, 36], [.62, -.6, 1.2, 5.6, 0, 1.15, 0, 34], [.7, .1, 1.25, 3.7, 0, 1.2, 0, 34], [.78, 0, 1.25, 4.4, 0, 1.35, 0, 34], [.88, 0, 1.2, 5.4, 0, 1.2, 0, 34], [1, 0, 1.2, 5.2, 0, 1.2, 0, 34]
    ],
    blows: createBlows([
      { t: .198, at: [0, 1.5, 0], word: "SAME.", size: .8, tilt: 0, off: [0, .8] }, { t: .268, at: [0, 1.5, 0], word: "SAME!", size: .95, tilt: 0, off: [0, .85] }, { t: .373, at: [0, 1.25, 0], word: "SAME!!", size: 1.1, tilt: 0, off: [0, 1.05] }, { t: .523, at: [0, 1.45, 0], word: "ENOUGH.", size: 1.6, tilt: 0, off: [0, 1.05] }
    ], { ink: "#08080d", tones: ["#ff2a1f", "#58b8ff"] }),
    update(t, time, camera) {
      const join = smooth(.715, .75, t), after = smooth(.73, .82, t);
      rival.set.own.uFlash.value.copy(blue); rival.set.own.uFlashA.value = join;
      rival.root.visible = t < .755;
      e.rim.lerpColors(c.set("#ffffff"), blue, after);
      e.fog.lerpColors(c.set("#121019"), tmpC.set("#0b1c3f"), after);
      sky.material.uniforms.uLow.value.copy(e.fog);
      floor.material.uniforms.uP.value = after;
      floor.material.uniforms.uPat.value.lerpColors(red, blue, after);
      for (let i = 0; i < 30; i++) {
        const a = (i / 29) * Math.PI * 1.16 - Math.PI * 1.08, r = 9.5;
        const wave = .55 + .45 * Math.sin(time * 1.3 + i * .9);
        bars.set(i, Math.cos(a) * r * 1.2, 0, Math.sin(a) * r + 1, 0, 0, 0, 1, (.25 + .75 * wave) * (i < 17 && camera.aspect > 1 ? 1 - after * .97 : 1 - after * .35), 1);
        bars.tint(i, "#" + c.lerpColors(i < 15 ? blue : red, blue, smooth(i / 40, i / 40 + .3, after)).getHexString());
      }
      bars.done(); bars.children[0].instanceColor.needsUpdate = true;
      halo.visible = after > .01;
      halo.position.set(0, 1.62, -.7);
      halo.scale.setScalar(.2 + .8 * (1 - (1 - after) ** 3) + Math.sin(time * 1.4) * .008);
    }
  };
}
const tmpC = new THREE.Color();

export const buildRounds = (options) => [blankRound(), deadlineRound(), staticRound(options), creepRound(), burnoutRound(), impostorRound()];
