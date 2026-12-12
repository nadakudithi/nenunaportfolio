import * as THREE from "three";
import { play } from "./sfx";

// Birds crossing the sunset sky (by day; at night Santa has the sky). A flock
// at a time, each kind flying its own way, all lit warm by the low sun with a
// bright rim (drawn like the sleigh, Sleigh.js, from a sprite sheet):
//   gulls     a loose handful, flapping a while then gliding, bobbing
//   geese     a V, steady wingbeats rippling back from the leader
//   swallows  small and quick, swooping up and down, gliding down the dips
//   pelicans  single file, low over the water, flapping together then gliding
//   starlings a murmuration: a swirling, breathing cloud of tiny birds
// Each kind calls as it crosses (sfx.js): gulls' cries and laughs, geese
// honking, swallows twittering, the whump of the pelicans' wingbeats, and the
// rush and chatter of the murmuration; panned to where they are.
// Lives in the shore scene, in its units (× H, sea level at y = 0).

const KINDS = ["gull", "goose", "swallow", "pelican", "starling"];
const FRAMES = 8;            // wingbeat frames per kind (frame 2: wings level)
const CW = 128, CH = 128;     // one frame's cell in the sprite sheet
const GLIDE = 2;

// One bird, side on, facing right; a: the wings, 1 up … −1 down.
const drawBird = (g, kind, a) => {
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  const ellipse = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  const poly = (...pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  // A wing from the shoulder (sx, sy): out to the wrist, then the hand to the
  // tip; drawn as a tapering shape (chord at the root, a point at the tip).
  // bend: how much the hand droops against the arm (the gull's M).
  const wing = (sx, sy, span, chord, sweep, bend, k) => {
    // (Long, broad wings, barely swept: what makes a bird read at a distance.
    // The far one sits a touch forward, so the pair opens into a V.)
    span *= 1.5; chord *= 1.25; sweep *= .55;
    if (k < 1) { sx += 13; sy -= 2; }
    const wx = sx - sweep * .35, wy = sy - a * span * .55 * k;
    const tx = sx - sweep, ty = wy - (a * .5 - bend) * span * .45 * k;
    g.beginPath();
    g.moveTo(sx + chord * .45, sy);
    g.quadraticCurveTo(wx + chord * .3, wy - chord * .15, tx, ty);
    g.quadraticCurveTo(wx - chord * .25, wy + chord * .45, sx - chord * .55, sy + 1);
    g.closePath();
    g.fill();
  };
  if (kind === "gull") {
    wing(66, 47, 44, 13, 20, .35, .65);           // far wing
    ellipse(62, 50, 22, 6.5, -.04);
    ellipse(84, 46, 6.5, 6);
    poly(89, 45, 98, 47, 89, 49);                 // beak
    poly(42, 49, 30, 46, 31, 54, 44, 53);         // tail
    wing(64, 48, 50, 15, 22, .35, 1);
  } else if (kind === "goose") {
    wing(58, 50, 40, 16, 16, .1, .65);
    ellipse(54, 52, 24, 8, -.05);
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(72, 49); g.quadraticCurveTo(88, 44, 98, 42); g.stroke();   // the long neck
    ellipse(100, 41, 6, 5);
    poly(104, 40, 113, 42, 104, 44);
    poly(32, 51, 24, 48, 24, 56, 34, 55);
    wing(56, 50, 46, 18, 18, .1, 1);
  } else if (kind === "swallow") {
    wing(66, 48, 40, 9, 34, .05, .6);
    ellipse(64, 49, 15, 4.5, -.05);
    ellipse(79, 47, 5, 4.5);
    poly(83, 46, 88, 47.5, 83, 49);
    poly(50, 48, 26, 42, 44, 50, 25, 56, 50, 51);  // the forked tail
    wing(64, 48, 44, 10, 36, .05, 1);
  } else if (kind === "pelican") {
    wing(56, 46, 44, 19, 14, .05, .62);
    ellipse(52, 50, 27, 10.5, -.05);
    ellipse(76, 41, 7, 7);                        // head, neck tucked back
    poly(81, 39, 114, 45, 112, 48, 80, 46);       // the long bill
    g.beginPath(); g.moveTo(84, 46); g.quadraticCurveTo(98, 55, 111, 48); g.fill();     // and its pouch
    poly(28, 49, 18, 46, 19, 54, 30, 54);
    wing(54, 47, 50, 21, 16, .05, 1);
  } else {
    wing(64, 48, 36, 10, 20, 0, .6);
    ellipse(62, 49, 13, 4.5);
    ellipse(74, 47, 4.5, 4);
    poly(77, 46, 83, 47.5, 77, 49);
    poly(51, 48, 42, 45, 43, 53);
    wing(62, 48, 40, 11, 20, 0, 1);
  }
};

const MAX = 90;

export function createBirds({ uA, uDay }) {
  const canvas = document.createElement("canvas");
  canvas.width = CW * FRAMES;
  canvas.height = CH * KINDS.length;
  const g = canvas.getContext("2d");
  KINDS.forEach((kind, row) => {
    for (let f = 0; f < FRAMES; f++) {
      g.save();
      g.translate(f * CW, row * CH + (CH - 96) / 2);
      drawBird(g, kind, Math.cos(f / FRAMES * Math.PI * 2));
      g.restore();
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;

  const plane = new THREE.PlaneGeometry(1, CH / CW);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.attributes.position);
  geometry.setAttribute("uv", plane.attributes.uv);
  const offsets = new Float32Array(MAX * 3);
  const shapes = new Float32Array(MAX * 4);   // size (− to face left), tilt, cell, opacity
  const aOffset = new THREE.InstancedBufferAttribute(offsets, 3);
  const aShape = new THREE.InstancedBufferAttribute(shapes, 4);
  aOffset.setUsage(THREE.DynamicDrawUsage);
  aShape.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("aOffset", aOffset);
  geometry.setAttribute("aShape", aShape);
  geometry.instanceCount = 0;

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // (The sky's backdrop writes depth in front of them: they're far off in
    // the sky, drawn early, under anything drawn after.)
    depthTest: false,
    uniforms: { uA, uDay, uMap: { value: map } },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aShape;
      varying vec2 vUv;
      varying float vO;
      void main(){
        float c = aShape.z;
        vec2 cell = vec2(mod(c, ${FRAMES}.), floor(c / ${FRAMES}.));
        vUv = vec2((cell.x + clamp(uv.x, .004, .996)) / ${FRAMES}., 1. - (cell.y + 1. - clamp(uv.y, .006, .994)) / ${KINDS.length}.);
        vO = aShape.w;
        vec2 q = position.xy * vec2(aShape.x, abs(aShape.x));
        float s = sin(aShape.y), co = cos(aShape.y);
        q = vec2(q.x * co - q.y * s, q.x * s + q.y * co);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aOffset + vec3(q, 0.), 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uA, uDay;
      varying vec2 vUv;
      varying float vO;
      void main(){
        float a = texture2D(uMap, vUv).a;
        if (a < .02) discard;
        // Lit by the low sun: a warm body, a bright rim all round (brightest
        // underneath, facing the sun), so they read on the dark sky up top
        // and on the glow along the horizon.
        vec2 d = vec2(5. / ${CW * FRAMES}., 5. / ${CH * KINDS.length}.);
        float below = texture2D(uMap, vUv - vec2(0., d.y)).a;
        float around = min(min(texture2D(uMap, vUv + vec2(d.x, 0.)).a, texture2D(uMap, vUv - vec2(d.x, 0.)).a), min(below, texture2D(uMap, vUv + vec2(0., d.y)).a));
        vec3 col = vec3(1., .55, .4) * .26 + vec3(1., .78, .56) * a * ((1. - around) * .7 + (1. - below) * .5);
        gl_FragColor = vec4(col, a * uA * uDay * vO);
      }
    `
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -4.9;
  mesh.frustumCulled = false;
  mesh.visible = false;

  const rand = (a, b) => a + Math.random() * (b - a);
  let flock = null;
  let wait = rand(2, 5);
  let lastKind = "";

  // A flock of one kind, setting off from one side of the view.
  const start = (aspect) => {
    let kind;
    do kind = KINDS[Math.floor(Math.random() * KINDS.length)]; while (kind === lastKind);
    lastKind = kind;
    const dir = Math.random() < .5 ? 1 : -1;
    const z = rand(-29, -24);
    const s = -z / 27;                            // their size and spacing, by distance
    const half = -z * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect;
    const n = { gull: [3, 6], goose: [7, 13], swallow: [5, 8], pelican: [4, 6], starling: [55, 85] }[kind];
    const count = Math.floor(rand(n[0], n[1] + 1));
    const size = { gull: .95, goose: .9, swallow: .55, pelican: 1.25, starling: .26 }[kind] * s * rand(.9, 1.15);
    const time = { gull: 15, goose: 17, swallow: 7, pelican: 19, starling: 22 }[kind] * rand(.85, 1.15);
    // How high: pelicans skim the water, the rest up in the open sky above
    // the name (which covers the middle band).
    const y = kind === "pelican" ? s * rand(.5, 1) : s * rand(kind === "starling" ? 6.4 : 5.8, kind === "starling" ? 7.2 : 8);
    const extent = 2.1 * (kind === "starling" ? 3.2 : kind === "goose" ? 5 : kind === "pelican" ? 4.6 : 2.6) * s;
    const sp = 2.1 * s;                         // their spacing (to their size)
    const birds = [];
    for (let i = 0; i < count; i++) {
      const b = { phase: Math.random() * 10, seed: Math.random(), glide: 0, flap: rand(1, 2.5), ox: 0, oy: 0, frame: 0 };
      if (kind === "gull") { b.ox = rand(-1.4, 1.4) * sp; b.oy = rand(-.5, .5) * sp; }
      else if (kind === "goose") {
        const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
        b.ox = -rank * .62 * sp; b.oy = side * rank * .2 * sp; b.lag = rank * .28;
      } else if (kind === "swallow") { b.ox = rand(-1.6, 1.6) * sp; b.oy = rand(-.4, .4) * sp; }
      else if (kind === "pelican") { b.ox = -i * .95 * sp; b.oy = Math.sin(i * 1.3) * .05 * sp; b.lag = i * .22; }
      else { b.th = Math.random() * Math.PI * 2; b.r = Math.sqrt(Math.random()); b.w = rand(.6, 1.4) * (Math.random() < .5 ? 1 : -1); }
      birds.push(b);
    }
    flock = { kind, dir, z, s: sp, size, y, half, extent, birds, t: 0, x: -dir * (half + extent), speed: 2 * (half + extent) / time };
    mesh.visible = true;
  };

  const tmp = { x: 0, y: 0 };
  // Where bird b is (relative to the flock's lead point), its wing frame and tilt.
  const fly = (f, b, dt, i) => {
    const t = f.t;
    const s = f.s;
    let frame;
    let tilt = 0;
    if (f.kind === "gull") {
      // Flap a while, then glide with the wings held a little up.
      b.flap -= dt;
      if (b.flap <= 0) { b.glide = !b.glide; b.flap = b.glide ? rand(1.4, 3) : rand(1, 2.2); }
      frame = b.glide ? 1 : Math.floor((t * 2.6 + b.phase) * FRAMES) % FRAMES;
      tmp.x = b.ox + Math.sin(t * .4 + b.phase) * .3 * s;
      tmp.y = b.oy + Math.sin(t * .9 + b.phase) * .14 * s;
      tilt = Math.cos(t * .9 + b.phase) * .1;
    } else if (f.kind === "goose") {
      frame = Math.floor((t * 2.1 - b.lag) * FRAMES) % FRAMES;
      tmp.x = b.ox;
      tmp.y = b.oy + Math.sin(t * 1.1 + b.lag) * .03 * s;
    } else if (f.kind === "swallow") {
      // Swooping: gliding down each dip, beating hard up the rise.
      const w = 2.2 + b.seed;
      const ph = t * w + b.phase;
      tmp.x = b.ox + Math.sin(t * .8 + b.phase) * .8 * s;
      tmp.y = b.oy + Math.sin(ph) * .55 * s;
      const climb = Math.cos(ph);
      frame = climb < -.2 ? GLIDE : Math.floor((t * 6.5 + b.phase) * FRAMES) % FRAMES;
      tilt = Math.atan(climb * .55 * s * w / (f.speed + .01)) * .8;
    } else if (f.kind === "pelican") {
      // Three or four beats together, rippling back down the line, then a long glide.
      const cycle = (t - b.lag) % 3.4;
      frame = cycle < 1.6 ? Math.floor(cycle * 2 * FRAMES) % FRAMES : GLIDE;
      tmp.x = b.ox;
      tmp.y = b.oy + Math.sin(t * .7 - b.lag) * .06 * s;
    } else {
      // The murmuration: every bird circling its own way round a cloud that
      // stretches, folds and breathes.
      const th = b.th + t * b.w * .7;
      const rx = (1.6 + .7 * Math.sin(t * .45)) * s, ry = (.8 + .45 * Math.sin(t * .6 + 1.2)) * s;
      const fold = Math.sin(t * .35 + b.r * 2);
      tmp.x = Math.cos(th) * rx * b.r + fold * .5 * s * Math.sin(th * 2);
      tmp.y = Math.sin(th * (1 + .3 * Math.sin(t * .3))) * ry * b.r + Math.sin(tmp.x / s * 1.3 + t) * .25 * s;
      frame = Math.floor((t * 7 + b.phase) * FRAMES) % FRAMES;
    }
    b.frame = (frame + FRAMES) % FRAMES;
    return tilt;
  };

  // Their calls: how often each kind calls (a second), and what.
  const CALLS = {
    gull: [[.55, "gull"]],
    goose: [[1.3, "honk"]],
    swallow: [[.9, "twitter"]],
    pelican: [[.07, "grunt"]],
    starling: [[.7, "murmur"], [1.4, "chatter"]]
  };
  let wasFlap = false;
  const sing = (f, dt, level) => {
    // Loudest in the middle of the view, fading at the edges.
    const seen = Math.max(0, 1 - Math.abs(f.x) / (f.half + f.extent * .3));
    const loud = level * Math.min(1, seen * 2);
    if (loud < .02) return;
    const pan = (bird) => THREE.MathUtils.clamp(offsets[bird * 3] / f.half, -1, 1) * .85;
    CALLS[f.kind].forEach(([rate, name]) => {
      if (Math.random() < dt * rate) play(name, { pan: pan(Math.floor(Math.random() * f.birds.length)), level: loud * (.6 + Math.random() * .4) });
    });
    // The pelicans: a whump of air on each wingbeat of the lead bird (none
    // while they glide).
    if (f.kind === "pelican") {
      const flap = f.birds[0].frame !== GLIDE;
      if (flap && !wasFlap) play("whump", { pan: pan(0), level: loud });
      wasFlap = flap;
    }
  };

  // dt in seconds; aspect = W / H; day: 0 night … 1 day (birds set off by
  // day only); level 0…1 for their calls (how much of the shore is showing).
  const update = (dt, aspect, day = 1, level = 1) => {
    if (!flock) {
      if (day > .5) {
        wait -= dt;
        if (wait <= 0) start(aspect);
      }
      if (!flock) return;
    }
    const f = flock;
    f.t += dt;
    f.x += f.dir * f.speed * dt;
    const row = KINDS.indexOf(f.kind);
    f.birds.forEach((b, i) => {
      const tilt = fly(f, b, dt, i);
      offsets[i * 3] = f.x + f.dir * tmp.x;
      offsets[i * 3 + 1] = f.y + tmp.y;
      offsets[i * 3 + 2] = f.z + i * .002;
      shapes[i * 4] = f.size * f.dir;
      shapes[i * 4 + 1] = f.dir * tilt;
      shapes[i * 4 + 2] = row * FRAMES + b.frame;
      shapes[i * 4 + 3] = 1;
    });
    geometry.instanceCount = f.birds.length;
    sing(f, dt, level * day);
    aOffset.needsUpdate = true;
    aShape.needsUpdate = true;
    // Gone off the far side (the whole flock, stragglers and all).
    if (f.dir * f.x > f.half + f.extent * 1.6) {
      flock = null;
      geometry.instanceCount = 0;
      mesh.visible = false;
      wait = rand(5, 14);
    }
  };

  const dispose = () => {
    map.dispose();
    material.dispose();
    geometry.dispose();
    plane.dispose();
  };

  return { objects: [mesh], update, dispose };
}
