import * as THREE from "three";
import { play } from "./sfx";

// Santa's sleigh: a shadow crossing the night sky now and then (by day the
// birds have it: Birds.js), the sleigh and its
// team of reindeer as one dark silhouette (with a thin rim of moonlight, or of
// the sunset by day, on the edges facing it), the team galloping on air, and a short trail of
// glitter behind the runners. Lives in the shore scene, in its units (× H,
// sea level at y = 0).

const FW = 1024;          // one frame of the sprite sheet: 1024 × 256
const FH = 256;
const FRAMES = 4;

// Gallop: per phase, [upper, lower] leg angles (radians from straight down,
// + forward) for the front and the hind legs.
const FRONT = [[1.1, -.2], [.5, -1.6], [-.3, -.6], [.2, -1.3]];
const HIND = [[-1.1, .25], [-.4, .9], [.4, .3], [-.2, 1.1]];

const drawFrame = (g, frame) => {
  g.fillStyle = "#f00";
  g.strokeStyle = "#f00";
  g.lineCap = "round";
  g.lineJoin = "round";
  const ellipse = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
  const line = (w, ...pts) => { g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };

  // The sleigh: runner with a curl at the front, struts, a body with a high
  // back and a scrolled front.
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(30, 200);
  g.quadraticCurveTo(40, 210, 60, 208);
  g.lineTo(240, 206);
  g.bezierCurveTo(285, 204, 290, 170, 266, 168);
  g.bezierCurveTo(252, 168, 254, 184, 266, 182);
  g.stroke();
  line(5, 80, 208, 85, 180);
  line(5, 200, 206, 196, 180);
  g.beginPath();
  g.moveTo(50, 184);
  g.lineTo(230, 184);
  g.bezierCurveTo(250, 184, 256, 150, 240, 132);
  g.bezierCurveTo(232, 124, 222, 130, 226, 140);
  g.bezierCurveTo(230, 152, 222, 160, 205, 158);
  g.lineTo(95, 158);
  g.bezierCurveTo(85, 150, 82, 110, 66, 96);
  g.bezierCurveTo(56, 90, 44, 98, 52, 108);
  g.bezierCurveTo(58, 118, 52, 150, 50, 184);
  g.fill();
  // The sack of presents, tied at the top.
  ellipse(92, 128, 30, 32);
  ellipse(84, 94, 9, 6, -.4);
  line(4, 84, 94, 74, 84);
  // Santa: round body, head, beard, a hat flopping back with a bobble, and an
  // arm out front holding the reins.
  ellipse(150, 126, 34, 36);
  ellipse(168, 82, 17, 17);
  ellipse(176, 97, 13, 14);
  g.beginPath();
  g.moveTo(150, 76);
  g.lineTo(186, 72);
  g.quadraticCurveTo(172, 44, 138, 48);
  g.closePath();
  g.fill();
  ellipse(137, 50, 7, 7);
  line(9, 150, 75, 186, 71);
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(162, 114);
  g.quadraticCurveTo(190, 120, 212, 104);
  g.stroke();
  ellipse(214, 103, 7, 7);

  // The team: four reindeer in a line, climbing a little, each a beat apart
  // in its gallop.
  const deer = [0, 1, 2, 3].map((i) => {
    const phase = (frame + i * 3) % FRAMES;
    return { cx: 370 + i * 165, cy: 140 - i * 8 + Math.sin(phase / FRAMES * Math.PI * 2) * 4, phase };
  });
  // Reins from Santa's hand to the first pair, and traces down the line.
  g.lineWidth = 2.5;
  deer.forEach(({ cx, cy }, i) => {
    g.beginPath();
    g.moveTo(214, 103);
    g.quadraticCurveTo((214 + cx) / 2, Math.max(103, cy) + 24 - i * 4, cx + 30, cy - 8);
    g.stroke();
  });
  deer.forEach(({ cx, cy }, i) => {
    const from = i ? [deer[i - 1].cx + 40, deer[i - 1].cy - 2] : [246, 140];
    line(3, from[0], from[1], cx - 40, cy - 2);
  });
  const leg = (x, y, [a1, a2], w) => {
    const kx = x + Math.sin(a1) * 26, ky = y + Math.cos(a1) * 26;
    const fx = kx + Math.sin(a1 + a2) * 27, fy = ky + Math.cos(a1 + a2) * 27;
    line(w, x, y, kx, ky, fx, fy);
  };
  deer.forEach(({ cx, cy, phase }) => {
    // Far legs first, thinner and half a beat off.
    leg(cx + 30, cy + 6, FRONT[(phase + 1) % FRAMES], 5);
    leg(cx - 34, cy + 6, HIND[(phase + 1) % FRAMES], 5);
    ellipse(cx, cy, 50, 19, -.08);
    ellipse(cx + 34, cy - 4, 20, 18);
    ellipse(cx - 36, cy - 2, 18, 17);
    leg(cx + 32, cy + 8, FRONT[phase], 6.5);
    leg(cx - 36, cy + 8, HIND[phase], 6.5);
    // Tail, neck, head, snout, ear.
    g.beginPath(); g.moveTo(cx - 50, cy - 12); g.lineTo(cx - 64, cy - 20); g.lineTo(cx - 52, cy - 2); g.fill();
    g.beginPath(); g.moveTo(cx + 26, cy - 16); g.lineTo(cx + 58, cy - 48); g.lineTo(cx + 74, cy - 40); g.lineTo(cx + 48, cy + 2); g.fill();
    ellipse(cx + 70, cy - 46, 15, 9, .35);
    ellipse(cx + 84, cy - 40, 9, 6, .35);
    g.beginPath(); g.moveTo(cx + 60, cy - 52); g.lineTo(cx + 52, cy - 64); g.lineTo(cx + 66, cy - 55); g.fill();
    // Antlers: a beam sweeping back with tines, the far one just behind.
    for (const [ox, oy, w] of [[8, -2, 3], [0, 0, 4]]) {
      const x = cx + ox, y = cy + oy;
      g.lineWidth = w;
      g.beginPath(); g.moveTo(x + 64, y - 54); g.quadraticCurveTo(x + 52, y - 80, x + 34, y - 86); g.stroke();
      line(w, x + 56, y - 70, x + 64, y - 88);
      line(w, x + 46, y - 80, x + 50, y - 98);
      line(w, x + 38, y - 84, x + 28, y - 96);
    }
  });
  // The lead reindeer's glowing nose (drawn in the green channel).
  const lead = deer[deer.length - 1];
  g.fillStyle = "#0f0";
  ellipse(lead.cx + 93, lead.cy - 37, 5.5, 5.5);
};

export function createSleigh({ uA, uTime, uPx, uNight = { value: 1 } }) {
  const canvas = document.createElement("canvas");
  canvas.width = FW;
  canvas.height = FH * FRAMES;
  const g = canvas.getContext("2d");
  for (let f = 0; f < FRAMES; f++) {
    g.save();
    g.translate(0, f * FH);
    drawFrame(g, f);
    g.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uA, uNight, uMap: { value: map }, uFrame: { value: 0 }, uFlip: { value: 0 }, uO: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uA, uFrame, uFlip, uO, uNight;
      varying vec2 vUv;
      vec2 at(vec2 q){ return vec2(uFlip > .5 ? 1. - q.x : q.x, (q.y + ${FRAMES - 1}. - uFrame) / ${FRAMES}.); }
      void main(){
        vec2 q = clamp(vUv, vec2(.001, .004), vec2(.999, .996));
        vec4 t = texture2D(uMap, at(q));
        float a = t.a;
        if (a < .01) discard;
        // Moonlight (or the sunset, by day) catching the edges that face it
        // (below), and a fainter rim all round, so the shadow reads against the sky.
        float below = texture2D(uMap, at(q - vec2(0., 3. / ${FH}.))).a;
        float side = texture2D(uMap, at(q + vec2(2.5 / ${FW}., 0.))).a * texture2D(uMap, at(q - vec2(2.5 / ${FW}., 0.))).a;
        vec3 col = vec3(.003, .004, .01);
        col += mix(vec3(.9, .42, .3), vec3(.3, .4, .8), uNight) * a * ((1. - below) * .55 + (1. - side) * .18);
        // The nose.
        float nose = t.g / max(t.r + t.g, .001);
        col = mix(col, vec3(1., .06, .04) * 2.4, nose);
        gl_FragColor = vec4(col, a * uA * uO);
      }
    `
  });
  const SPRITE_W = 1;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPRITE_W, SPRITE_W * FH / FW), material);
  mesh.renderOrder = -4.9;
  mesh.frustumCulled = false;
  mesh.visible = false;

  // Glitter behind the runners.
  const DUST = 90;
  const dustPos = new Float32Array(DUST * 3);
  const dustLife = new Float32Array(DUST);
  const dustSeed = new Float32Array(DUST).map(() => Math.random());
  const dustVel = new Float32Array(DUST * 2);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeometry.setAttribute("aLife", new THREE.BufferAttribute(dustLife, 1));
  dustGeometry.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1));
  const dustMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uA, uTime, uPx },
    vertexShader: /* glsl */ `
      attribute float aLife, aSeed;
      uniform float uTime, uPx;
      varying float vA;
      void main(){
        vA = aLife * (.45 + .55 * step(.5, fract(uTime * (3. + aSeed * 4.) + aSeed * 9.)));
        gl_PointSize = aLife > 0. ? (1. + 1.6 * aLife) * uPx : 0.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vA;
      void main(){
        vec2 c = gl_PointCoord - .5;
        if (max(abs(c.x), abs(c.y)) > .5) discard;
        gl_FragColor = vec4(vec3(1., .82, .5) * vA * .5 * uA, 1.);
      }
    `
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  dust.renderOrder = -4.8;

  const flight = { on: false, wait: 7 + Math.random() * 9, t: 0, dir: 1, x: 0, y0: 0, z: -27, w: 4, speed: 1, climb: 0, half: 10, emit: 0 };
  let nextDust = 0;

  const start = (aspect) => {
    const f = flight;
    f.on = true;
    f.t = 0;
    f.dir = Math.random() < .5 ? 1 : -1;
    f.z = -25 - Math.random() * 4;
    f.half = -f.z * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect;
    f.w = (-f.z / 27) * (3.4 + Math.random() * 1.3) * Math.min(1, .55 + aspect * .3);
    f.x = -f.dir * (f.half + f.w);
    // High in the sky: often across the face of the moon (a black shadow on
    // it), sometimes above it.
    f.y0 = (-f.z / 27) * (3.5 + Math.random() * 3.6);
    f.speed = 2 * (f.half + f.w) / (9 + Math.random() * 5);
    f.climb = (Math.random() - .35) * .09;
    mesh.scale.setScalar(f.w);
    material.uniforms.uFlip.value = f.dir > 0 ? 0 : 1;
    mesh.visible = true;
  };

  // dt in seconds; aspect = W / H; level 0…1 for the sound (how much of the
  // shore is showing); night 0 day … 1 night: he only sets off at night, and
  // fades if the sun comes up on him. Call only while the shore shows.
  let lastFrame = -1;
  const update = (dt, aspect, level = 1, night = 1) => {
    const f = flight;
    material.uniforms.uO.value = night;
    level *= night;
    if (!f.on && night > .5) {
      f.wait -= dt;
      if (f.wait <= 0) start(aspect);
    }
    if (f.on) {
      f.t += dt;
      f.x += f.dir * f.speed * dt;
      const travel = f.dir * f.x + f.half + f.w;   // 0 … across
      const y = f.y0 + f.climb * travel + Math.sin(f.t * 1.7) * .1;
      mesh.position.set(f.x, y, f.z);
      mesh.rotation.z = f.dir * (Math.atan(f.climb) + Math.cos(f.t * 1.7) * .02);
      const frame = Math.floor(f.t * 10) % FRAMES;
      material.uniforms.uFrame.value = frame;
      // His bells: a shake of the harness on each stride, panned to where he
      // is, fading in and out at the edges; and now and then a twinkle of the
      // magic dust.
      const seen = Math.max(0, 1 - Math.abs(f.x) / (f.half + f.w * .6));
      const loud = level * Math.min(1, seen * 2.2);
      const pan = f.x / f.half * .85;
      if (frame !== lastFrame && frame % 2 === 0 && loud > .02) play("jingle", { pan, level: loud * (.75 + Math.random() * .25) });
      lastFrame = frame;
      if (loud > .05 && Math.random() < dt * 1.6) play("twinkle", { pan, level: loud });
      // Glitter off the back of the runners.
      f.emit += dt * 34;
      while (f.emit >= 1) {
        f.emit -= 1;
        const i = nextDust;
        nextDust = (nextDust + 1) % DUST;
        const back = -f.dir * f.w * .45;
        dustPos[i * 3] = f.x + back * Math.cos(mesh.rotation.z) + (Math.random() - .5) * .08 * f.w;
        dustPos[i * 3 + 1] = y + back * Math.sin(mesh.rotation.z) - f.w * .07 + (Math.random() - .5) * .05 * f.w;
        dustPos[i * 3 + 2] = f.z;
        dustVel[i * 2] = -f.dir * f.speed * (.04 + Math.random() * .06);
        dustVel[i * 2 + 1] = -(.08 + Math.random() * .2) * f.w * .3;
        dustLife[i] = 1;
      }
      if (f.dir * f.x > f.half + f.w * 1.1) {
        f.on = false;
        mesh.visible = false;
        f.wait = 14 + Math.random() * 28;
      }
    }
    let live = false;
    for (let i = 0; i < DUST; i++) {
      if (dustLife[i] <= 0) continue;
      dustLife[i] = Math.max(0, dustLife[i] - dt / 1.5);
      dustPos[i * 3] += dustVel[i * 2] * dt;
      dustPos[i * 3 + 1] += dustVel[i * 2 + 1] * dt;
      live = true;
    }
    dust.visible = live;
    if (live || f.on) {
      dustGeometry.attributes.position.needsUpdate = true;
      dustGeometry.attributes.aLife.needsUpdate = true;
    }
  };

  const dispose = () => {
    map.dispose();
    material.dispose();
    mesh.geometry.dispose();
    dustGeometry.dispose();
    dustMaterial.dispose();
  };

  return { objects: [mesh, dust], update, dispose };
}
