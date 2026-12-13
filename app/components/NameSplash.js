// Water on the hero: every wave that runs in splashes over the lens
// (createLensSplash), and now and then a giant crashes over the name too.
//
// The hero's name getting drenched: when a giant wave slams into it (the
// wave and what it throws off the letters are 3D, in Shore.js), the name
// takes the blow, water pours down over it, and what's left on it runs down the letters
// in beads with wet trails behind them, hangs from their lower edges, and
// drips off.
//
// A 2D canvas inside the name (so it moves with it), reaching out past it on
// every side. It only draws while there's water about. The letters' shapes
// come from the name's own image, read once into a small alpha mask.

import { dropBlobs } from "./Drops";

const MASK_W = 360;

// drops: the three.js layer the water drops are drawn on (Drops.js); without
// it they're drawn here, flat.
// A drop running down glass doesn't go straight: it catches on the surface
// and veers off at a new angle every so often, each drop its own way. Moves
// it sideways in step with how fast it's going down (so a stalled drop
// doesn't drift), along a heading that changes now and then.
const meander = (d, dt, amount = 1) => {
  if (d.slope === undefined) {
    d.slope = (Math.random() - .5) * .5 * amount;
    d.heading = d.slope;
    d.turn = Math.random() * .3;
  }
  d.turn -= dt;
  if (d.turn <= 0) {
    d.turn = .15 + Math.random() * .55;
    // Mostly a gentle slant, now and then a sharp jink.
    d.heading = (Math.random() - .5) * 2 * (Math.random() < .25 ? 1 : .4) * amount;
  }
  d.slope += (d.heading - d.slope) * Math.min(1, dt * 7);
  d.x += d.slope * d.vy * dt;
};

export function createNameSplash(name, { coarse = false, drops = null } = {}) {
  if (!name) return null;
  const image = name.querySelector(".st-name-ink img");
  const ink = name.querySelector(".st-name-ink");
  const canvas = document.createElement("canvas");
  canvas.className = "st-name-splash";
  canvas.setAttribute("aria-hidden", "true");
  name.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  // The canvas reaches this far past the name (in name widths/heights), so
  // the spray can fly up over it and the drips fall below it.
  const PAD = { l: .12, r: .12, t: .75, b: .7 };
  let nameW = 0, nameH = 0, ox = 0, oy = 0, cw = 0, ch = 0, k = 1, dpr = 1;
  const size = () => {
    nameW = name.offsetWidth;
    nameH = name.offsetHeight;
    if (!nameW || !nameH) return false;
    ox = nameW * PAD.l;
    oy = nameH * PAD.t;
    cw = nameW * (1 + PAD.l + PAD.r);
    ch = nameH * (1 + PAD.t + PAD.b);
    canvas.style.left = `${-ox}px`;
    canvas.style.top = `${-oy}px`;
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    // (The canvas is big; it doesn't need more than 1.5×.)
    dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    const w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // Sizes and speeds scale with the name.
    // (Not too small on a phone, though.)
    k = Math.max(.5, nameH / 600);
    return true;
  };

  // ---- Where the letters are ----------------------------------------------------
  let mask = null, maskH = 0;
  let edges = [];   // { u, v (0…1 across and down the name), nx, ny (the way it faces) }
  const readMask = () => {
    if (mask || !image?.complete || !image.naturalWidth) return;
    maskH = Math.round(MASK_W * image.naturalHeight / image.naturalWidth);
    const off = document.createElement("canvas");
    off.width = MASK_W;
    off.height = maskH;
    const o = off.getContext("2d", { willReadFrequently: true });
    try {
      o.drawImage(image, 0, 0, MASK_W, maskH);
      const data = o.getImageData(0, 0, MASK_W, maskH).data;
      mask = new Uint8Array(MASK_W * maskH);
      for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3];
      // The letters' outline, each point with the way it faces (outwards).
      const at = (x, y) => (x < 0 || y < 0 || x >= MASK_W || y >= maskH ? 0 : mask[y * MASK_W + x]);
      for (let y = 0; y < maskH; y++) {
        for (let x = 0; x < MASK_W; x++) {
          if (at(x, y) < 128) continue;
          if (at(x - 1, y) >= 128 && at(x + 1, y) >= 128 && at(x, y - 1) >= 128 && at(x, y + 1) >= 128) continue;
          const gx = at(x + 2, y) - at(x - 2, y), gy = at(x, y + 2) - at(x, y - 2);
          const l = Math.hypot(gx, gy);
          if (!l) continue;
          edges.push({ u: x / MASK_W, v: y / maskH, nx: -gx / l, ny: -gy / l });
        }
      }
    } catch {
      mask = null;
    }
  };
  // How solid the letters are at a point on the canvas (0…1).
  const onName = (x, y) => {
    if (!mask) return 0;
    const u = (x - ox) / nameW, v = (y - oy) / nameH;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return 0;
    return mask[Math.floor(v * maskH) * MASK_W + Math.floor(u * MASK_W)] / 255;
  };
  // A random point on the letters, between heights v0 and v1 (0 top … 1 bottom).
  const pointOnName = (v0, v1, u0 = 0, u1 = 1) => {
    for (let i = 0; i < 40; i++) {
      const x = ox + nameW * (u0 + Math.random() * (u1 - u0));
      const y = oy + nameH * (v0 + Math.random() * (v1 - v0));
      if (onName(x, y) > .6) return [x, y];
    }
    return null;
  };

  // ---- Water ------------------------------------------------------------------
  let spray = [];   // flying drops: { x, y, vx, vy, life, max, r, sticks }
  let mist = [];    // soft clouds of spray: { x, y, r, grow, life, max }
  let drips = [];   // water on the letters: { x, y, r, state, t, vy, target, stall, trail, stretch, a }
  const MAX_DRIPS = coarse ? 28 : 60;

  const addDrip = (x, y, r, wait) => {
    if (drips.length >= MAX_DRIPS) return;
    drips.push({ x, y, r, r0: r, state: "bead", t: wait, vy: 0, target: 0, stall: 0, trail: [], stretch: 1, a: 1, age: 0 });
  };

  // ---- The giant slamming into the name -----------------------------------------
  // The wave itself, and the water it throws off the letters, are 3D
  // (Shore.js, drawn over the name by StageGL.js's wash layer). Here: the
  // name takes the blow (shoved at us, and it shudders), water pours down
  // over the front of the letters, and plenty stays on them.
  const crash = ({ x = 0 } = {}) => {
    if (!size()) return;
    readMask();
    const cx = ox + nameW * (.5 + Math.max(-1, Math.min(1, x)) * .15);
    if (ink) {
      ink.classList.remove("is-hit", "is-crash", "is-wet");
      void ink.offsetWidth;
      ink.classList.add("is-crash", "is-wet");
      window.clearTimeout(dryTimer);
      dryTimer = window.setTimeout(() => ink.classList.remove("is-crash", "is-wet"), 7000);
    }
    // The rest once the wave has rolled on past it and the name is clear
    // again (about a second).
    window.clearTimeout(afterTimer);
    afterTimer = window.setTimeout(() => after(cx), 1000);
  };
  let afterTimer = 0;
  const after = (cx) => {
    if (!size()) return;
    for (let i = 0; i < (coarse ? 4 : 7); i++) {
      mist.push({
        x: cx + (Math.random() - .5) * nameW * .8,
        y: oy + nameH * (.05 + Math.random() * .5),
        r: nameH * (.12 + Math.random() * .12),
        grow: nameH * (.25 + Math.random() * .25),
        life: 0, max: .9 + Math.random() * .7,
        white: true
      });
    }
    // Pouring down over the front of the letters, once the wave's gone over.
    for (let i = 0; i < (coarse ? 110 : 240); i++) {
      const p = pointOnName(0, .7);
      if (!p) continue;
      spray.push({
        x: p[0], y: p[1],
        vx: (Math.random() - .5) * nameH * .06,
        vy: nameH * (.15 + Math.random() * .4),
        life: 0, max: .5 + Math.random() * .9,
        r: (.7 + Math.random() * 1.4) * k * 1.6,
        sticks: false,
        delay: Math.random() * .5
      });
    }
    for (let i = 0; i < (coarse ? 20 : 44); i++) {
      const p = pointOnName(0, 1);
      if (p) addDrip(p[0], p[1], (3 + Math.random() * 4.5) * k * 1.6, .3 + Math.random() * 1.6);
    }
    start();
  };
  // The letters' outline, for the 3D water to burst off: where the name is
  // on the screen (fractions of it), and its edges.
  const outline = () => {
    readMask();
    if (!edges.length) return null;
    const r = name.getBoundingClientRect();
    if (!r.width) return null;
    return { x: r.left / window.innerWidth, y: r.top / window.innerHeight, w: r.width / window.innerWidth, h: r.height / window.innerHeight, edges };
  };

  const hit = ({ x = 0, crash: big = false } = {}) => {
    if (big) { crash({ x }); return; }
    if (!size()) return;
    readMask();
    // Where it lands: low on the name, towards the wave's peak.
    const cx = ox + nameW * (.5 + Math.max(-1, Math.min(1, x)) * .3);
    const n = coarse ? 200 : 420;
    for (let i = 0; i < n; i++) {
      // Up from behind the lower part of the name, fanning out across it.
      const spread = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      const px = cx + spread * nameW * .62;
      const py = oy + nameH * (.62 + Math.random() * .3);
      const up = (.95 + Math.pow(Math.random(), 1.6) * 1.25) * nameH * (1 - Math.abs(spread) * .35);
      const big = Math.random() < .12;
      spray.push({
        x: px, y: py,
        vx: spread * nameW * (.25 + Math.random() * .35) + (Math.random() - .5) * nameH * .3,
        vy: -up,
        life: 0, max: 1.1 + Math.random() * 1.1,
        r: (big ? 2.4 + Math.random() * 2.2 : .8 + Math.random() * 1.5) * k * 1.6,
        // Some of what comes down lands on the letters and runs.
        sticks: Math.random() < (big ? .5 : .12),
        delay: Math.random() * .12
      });
    }
    for (let i = 0; i < 7; i++) {
      mist.push({
        x: cx + (Math.random() - .5) * nameW * .8,
        y: oy + nameH * (.6 + Math.random() * .25),
        r: nameH * (.18 + Math.random() * .15),
        grow: nameH * (.35 + Math.random() * .3),
        life: 0, max: 1 + Math.random() * .7
      });
    }
    // Water left on the name straight away, mostly on its lower half.
    for (let i = 0; i < (coarse ? 10 : 22); i++) {
      const p = pointOnName(.25, .95);
      if (p) addDrip(p[0], p[1], (3.2 + Math.random() * 3.8) * k * 1.6, .15 + Math.random() * 1.4);
    }
    // The name takes the hit: a jolt, and a wet shine that dries off.
    if (ink) {
      ink.classList.remove("is-hit", "is-wet");
      void ink.offsetWidth;
      ink.classList.add("is-hit", "is-wet");
      window.clearTimeout(dryTimer);
      dryTimer = window.setTimeout(() => ink.classList.remove("is-hit", "is-wet"), 7000);
    }
    start();
  };
  let dryTimer = 0;
  // Rain: a few drops landing on the letters.
  const drizzle = (n = 1) => {
    if (!size()) return;
    readMask();
    for (let i = 0; i < n; i++) {
      const p = pointOnName(0, 1);
      if (p) addDrip(p[0], p[1], (1.8 + Math.random() * 2.6) * k * 1.6, .1 + Math.random() * 1.2);
    }
    start();
  };

  // ---- Running ----------------------------------------------------------------
  let raf = 0, last = 0;
  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    if (drops) {
      // The drops go to the layer in screen pixels, wherever the name is now.
      const rect = canvas.getBoundingClientRect();
      const s = rect.width / cw;
      drops.set("name", dropBlobs(drips, (x, y) => [rect.left + x * s, rect.top + y * s], s, 3.2));
    }
    if (spray.length || mist.length || drips.length) raf = requestAnimationFrame(frame);
    else { raf = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); drops?.set("name", null); }
  };

  const step = (dt) => {
    const g = nameH * 2.4;
    spray = spray.filter((s) => {
      if (s.delay > 0) { s.delay -= dt; return true; }
      s.life += dt;
      s.vy += g * dt;
      s.vx *= 1 - .6 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      // Coming down onto a letter: it lands and runs.
      if (s.sticks && s.vy > 0 && onName(s.x, s.y) > .7) {
        addDrip(s.x, s.y, Math.max(2.6 * k * 1.6, s.r * 1.6), .1 + Math.random() * 1.2);
        return false;
      }
      return s.life < s.max && s.y < ch + 20;
    });
    mist = mist.filter((m) => { m.life += dt; return m.life < m.max; });
    drips = drips.filter((d) => {
      d.age += dt;
      // Anything still on the name dries off in the end.
      if (d.age > 9) d.a -= dt * .6;
      if (d.a <= 0) return false;
      if (d.state === "bead") {
        d.t -= dt;
        if (d.t <= 0) {
          d.state = "slide";
          d.target = (18 + Math.random() * 46) * k * 1.6;
        }
      } else if (d.state === "slide") {
        // Down the letter in fits and starts, eased, wobbling a little,
        // leaving a wet trail and getting smaller as it goes.
        if (d.stall > 0) d.stall -= dt;
        else if (Math.random() < dt * .7) d.stall = .15 + Math.random() * .5;
        const want = d.stall > 0 ? d.target * .08 : d.target;
        d.vy += (want - d.vy) * Math.min(1, dt * 4);
        d.y += d.vy * dt;
        meander(d, dt, .7);
        d.r = Math.max(d.r0 * .55, d.r - dt * .25 * k);
        const lastP = d.trail[d.trail.length - 1];
        if (!lastP || Math.hypot(d.x - lastP.x, d.y - lastP.y) > 3) d.trail.push({ x: d.x, y: d.y, t: 0 });
        // Off the bottom of the letter: it hangs there, swelling, then drops.
        if (onName(d.x, d.y + d.r * .8) < .35) {
          d.state = "hang";
          d.t = .2 + Math.random() * .6;
        }
      } else if (d.state === "hang") {
        d.t -= dt;
        d.stretch = Math.min(1.6, d.stretch + dt * 1.2);
        if (d.t <= 0) { d.state = "fall"; d.vy = 30 * k; }
      } else {
        d.vy += g * 1.3 * dt;
        d.y += d.vy * dt;
        d.stretch = Math.min(3, 1.4 + d.vy / (nameH * 1.2));
        d.a -= dt * .5;
        if (d.y > ch + 10) return false;
      }
      d.trail.forEach((p) => { p.t += dt; });
      d.trail = d.trail.filter((p) => p.t < 3.2);
      return true;
    });
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!drops) drawDrops(ctx, drips);
    // Spray and mist glow.
    ctx.globalCompositeOperation = "lighter";
    for (const m of mist) {
      const f = m.life / m.max;
      const r = m.r + m.grow * f;
      const a = (m.white ? .36 : .3) * Math.sin(Math.min(1, f * (m.white ? 6 : 2.2)) * Math.PI * .5) * (1 - f) * (m.white ? 1 - f * .5 : 1);
      const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r);
      grad.addColorStop(0, m.white ? `rgba(235,252,255,${a})` : `rgba(200,250,255,${a})`);
      grad.addColorStop(.5, m.white ? `rgba(170,235,255,${a * .55})` : `rgba(120,220,255,${a * .45})`);
      grad.addColorStop(1, "rgba(120,220,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of spray) {
      if (s.delay > 0) continue;
      const f = 1 - s.life / s.max;
      const a = Math.min(1, f * 1.6) * .9;
      // A streak along its path.
      const len = .018;
      ctx.strokeStyle = `rgba(215,252,255,${a})`;
      ctx.lineWidth = s.r;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * len, s.y - s.vy * len);
      ctx.stroke();
    }
    // Feather the canvas edges, so nothing (the white-out above all) stops
    // in a hard straight line at them.
    ctx.globalCompositeOperation = "destination-out";
    const edge = ctx.createLinearGradient(0, 0, cw, 0);
    edge.addColorStop(0, "rgba(0,0,0,1)");
    edge.addColorStop(.1, "rgba(0,0,0,0)");
    edge.addColorStop(.9, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, cw, ch);
    const edgeY = ctx.createLinearGradient(0, 0, 0, ch);
    edgeY.addColorStop(0, "rgba(0,0,0,1)");
    edgeY.addColorStop(.08, "rgba(0,0,0,0)");
    edgeY.addColorStop(.92, "rgba(0,0,0,0)");
    edgeY.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = edgeY;
    ctx.fillRect(0, 0, cw, ch);
    ctx.globalCompositeOperation = "source-over";
  };

  const dispose = () => {
    cancelAnimationFrame(raf);
    drops?.set("name", null);
    window.clearTimeout(dryTimer);
    window.clearTimeout(afterTimer);
    ink?.classList.remove("is-hit", "is-crash", "is-wet");
    canvas.remove();
  };
  return { hit, drizzle, outline, dispose };
}

// Water drops (on the letters or on the glass): clear beads with a dark lower
// rim and a glint, and the wet trails they leave as they run.
function drawDrops(ctx, drips, { trail = .42, life = 3.2, width = 1.05 } = {}) {
  // Wet trails behind them.
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const d of drips) {
    const tr = d.trail;
    for (let i = 1; i < tr.length; i++) {
      const f = Math.max(0, 1 - tr[i].t / life) * d.a;
      ctx.strokeStyle = `rgba(205,250,255,${trail * f})`;
      ctx.lineWidth = d.r * width;
      ctx.beginPath();
      ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
      ctx.lineTo(tr[i].x, tr[i].y);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${trail * 1.4 * f})`;
      ctx.lineWidth = Math.max(.6, d.r * .22);
      ctx.beginPath();
      ctx.moveTo(tr[i - 1].x - d.r * .25, tr[i - 1].y);
      ctx.lineTo(tr[i].x - d.r * .25, tr[i].y);
      ctx.stroke();
    }
  }
  // The drops themselves: clear beads with a dark lower rim and a glint.
  for (const d of drips) {
    if (d.gone) continue;
    const r = d.r, ry = r * d.stretch;
    ctx.globalAlpha = Math.max(0, d.a);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.beginPath();
    ctx.ellipse(0, (ry - r) * .5, r, ry, 0, 0, Math.PI * 2);
    // (Lighter at the bottom, where light comes through it.)
    const body = ctx.createLinearGradient(0, -ry, 0, ry);
    body.addColorStop(0, "rgba(120,200,240,.3)");
    body.addColorStop(1, "rgba(215,252,255,.6)");
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = Math.max(.7, r * .22);
    ctx.strokeStyle = "rgba(235,255,255,.8)";
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, (ry - r) * .5 + ry * .2, r * .78, ry * .7, 0, .18 * Math.PI, .82 * Math.PI);
    ctx.strokeStyle = "rgba(8,26,58,.5)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-r * .34, -r * .3, Math.max(.6, r * .26), 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---- The lens --------------------------------------------------------------------
// Each wave that runs in hits the camera: spray flies up from the bottom of
// the screen, a wash of water fogs the lower part for a moment, and drops are
// left on the glass. Small ones sit and dry off; bigger ones run down and off
// the bottom. power 0…1: how high it splashes (a giant reaches most of the way
// up). A fixed canvas over the hero (under the menu); it only draws while
// there's water on it.
export function createLensSplash({ coarse = false, drops = null } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "st-lens";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, k = 1, dpr = 1;
  const size = () => {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    k = Math.max(.55, Math.min(W, H * 1.6) / 1400);
  };

  let spray = [], drips = [], wash = null, fade = 1;
  const MAX_DRIPS = coarse ? 40 : 90;
  const addDrip = (x, y, r, wait) => {
    if (drips.length >= MAX_DRIPS) return;
    // Small drops just sit there; bigger ones run.
    const runs = r > 8 * k || Math.random() < .12;
    drips.push({ x, y, r, r0: r, state: "bead", t: wait, runs, vy: 0, target: 0, stall: 0, trail: [], stretch: 1, a: 1, age: 0, dry: 2.5 + Math.random() * 3 });
  };

  const hit = ({ power = .5, x = 0 } = {}) => {
    if (window.scrollY > window.innerHeight * .3) return;
    size();
    fade = 1;
    const cx = W * (.5 + Math.max(-1, Math.min(1, x)) * .3);
    const g = H * 2.6;
    const n = Math.round((coarse ? 70 : 150) * (.4 + power * .6));
    for (let i = 0; i < n; i++) {
      const spread = (Math.random() + Math.random() - 1);
      // How high it goes (a share of the screen), most of them low.
      const h = Math.pow(Math.random(), 1.4) * (.12 + .7 * power) + .03;
      const big = Math.random() < .14;
      spray.push({
        x: cx + spread * W * .7,
        y: H + 10,
        vx: spread * W * (.15 + Math.random() * .3),
        vy: -Math.sqrt(2 * g * h * H),
        life: 0, max: .7 + Math.random() * .8,
        r: (big ? 3 + Math.random() * 3 : 1 + Math.random() * 2) * k * 1.4,
        // Some of it smacks into the glass on the way up and stays there.
        stickAt: Math.random() < (big ? .55 : .14) ? .12 + Math.random() * .4 : -1
      });
    }
    // Drops straight onto the glass, mostly low down.
    const beads = Math.round((coarse ? 14 : 30) * (.35 + power * .65));
    for (let i = 0; i < beads; i++) {
      const y = H * (1 - Math.pow(Math.random(), 1.8) * (.18 + .55 * power)) - 4;
      const big = Math.random() < .2;
      addDrip(Math.random() * W, y, (big ? 7 + Math.random() * 7 : 2.5 + Math.random() * 4) * k * 1.4, .1 + Math.random() * 1.2);
    }
    // The sheet of water across the bottom of the lens.
    wash = { life: 0, max: .55 + power * .45, h: H * (.16 + .45 * power), a: .22 + .3 * power };
    start();
  };

  // Rain: drops landing anywhere on the glass, small ones mostly.
  const drizzle = (n = 1) => {
    if (window.scrollY > window.innerHeight * .3) return;
    size();
    fade = 1;
    for (let i = 0; i < n; i++) {
      addDrip(Math.random() * W, Math.random() * H, (1.6 + Math.pow(Math.random(), 2) * 6) * k * 1.4, .05 + Math.random() * .6);
    }
    start();
  };

  let raf = 0, last = 0;
  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    // Scrolled on: it clears quickly.
    if (window.scrollY > window.innerHeight * .3) fade -= dt * 2.5;
    if (fade <= 0) { spray = []; drips = []; wash = null; }
    step(dt);
    draw();
    drops?.set("lens", dropBlobs(drips, (x, y) => [x, y], 1, 1.1));
    if (spray.length || drips.length || wash) raf = requestAnimationFrame(frame);
    else { raf = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); drops?.set("lens", null); }
  };

  const step = (dt) => {
    const g = H * 2.6;
    spray = spray.filter((s) => {
      s.life += dt;
      s.vy += g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.stickAt > 0 && s.life >= s.stickAt) {
        addDrip(s.x, s.y, Math.max(2.5 * k * 1.4, s.r * 1.7), .2 + Math.random() * 1.2);
        return false;
      }
      return s.life < s.max && s.y < H + 30;
    });
    if (wash && (wash.life += dt) > wash.max) wash = null;
    drips = drips.filter((d) => {
      d.age += dt;
      if (d.state === "bead") {
        d.t -= dt;
        if (d.t <= 0) {
          if (d.runs) { d.state = "slide"; d.target = (30 + Math.random() * 60) * k * 1.4; }
          else d.state = "sit";
        }
      } else if (d.state === "sit") {
        // Drying off.
        if (d.age > d.dry) d.a -= dt * .7;
      } else {
        // Down the glass in fits and starts, picking up speed, leaving a trail.
        if (d.stall > 0) d.stall -= dt;
        else if (Math.random() < dt * .5) d.stall = .1 + Math.random() * .35;
        d.target += dt * 35 * k;
        const want = d.stall > 0 ? d.target * .1 : d.target;
        d.vy += (want - d.vy) * Math.min(1, dt * 3);
        d.y += d.vy * dt;
        meander(d, dt);
        d.r = Math.max(d.r0 * .6, d.r - dt * .4 * k);
        d.stretch = Math.min(1.35, 1 + d.vy / (400 * k));
        const lastP = d.trail[d.trail.length - 1];
        if (!lastP || Math.hypot(d.x - lastP.x, d.y - lastP.y) > 3) d.trail.push({ x: d.x, y: d.y, t: 0 });
        // Off the bottom: gone, though its trail is still drying.
        if (d.y - d.r > H) d.gone = true;
        if (d.age > 12) d.a -= dt;
      }
      if (fade < 1) d.a = Math.min(d.a, fade);
      d.trail.forEach((p) => { p.t += dt; });
      // (Short trails on the glass: it sheds water fast.)
      d.trail = d.trail.filter((p) => p.t < 1.1);
      return d.a > 0 && !(d.gone && !d.trail.length);
    });
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, fade);
    if (wash) {
      const f = wash.life / wash.max;
      const a = wash.a * Math.min(1, f * 8) * (1 - f) * (1 - f);
      const top = H - wash.h * (.6 + .4 * Math.min(1, f * 4));
      const grad = ctx.createLinearGradient(0, H, 0, top);
      grad.addColorStop(0, `rgba(215,250,255,${a})`);
      grad.addColorStop(.55, `rgba(140,225,255,${a * .45})`);
      grad.addColorStop(1, "rgba(140,225,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, top, W, H - top);
    }
    if (!drops) drawDrops(ctx, drips, { trail: .2, life: 1.1, width: .6 });
    ctx.globalAlpha = Math.max(0, fade);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const s of spray) {
      const f = 1 - s.life / s.max;
      ctx.strokeStyle = `rgba(215,252,255,${Math.min(1, f * 1.6) * .85})`;
      ctx.lineWidth = s.r;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * .02, s.y - s.vy * .02);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  };

  const dispose = () => {
    cancelAnimationFrame(raf);
    drops?.set("lens", null);
    canvas.remove();
  };
  return { hit, drizzle, dispose };
}
