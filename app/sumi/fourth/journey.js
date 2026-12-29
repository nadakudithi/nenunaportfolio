/*
  The journey. Turns how far you've scrolled into where he is, what he's doing and where the
  camera is, then paints it all. The words are ordinary HTML, held at a spot on the painting.
*/
import { make, painted, REPEAT } from "./art";
import { createCanvas } from "./canvas";
import { createCourier } from "./courier";
import { art, photos, projects } from "./content";
import { FALL, ROW, TALL, WELL, clamp, createRoute, hash, lerp, lift, ramp } from "./road";
import { banners, createWorld, memories } from "./world";
import { createGlyph } from "./writing";

const FILES = { hills: "prop-hills", pines: "prop-pines", bamboo: "prop-bamboo", torii: "prop-torii", lantern: "prop-lantern", parcel: "prop-parcel" };
const LATER = { job: "shadow/before-job", mentor: "shadow/before-mentor", shift: "shadow/before-shift", now: "shadow/before-now", well: "shadow/place-well", coins: "shadow/place-coins", alley: "shadow/place-alley", jam: "shadow/place-jam", kitchen: "shadow/place-kitchen", real: "photo-0" };
const ease = (u) => u * u * (3 - 2 * u), INKY = [.055, .052, .05], PALE = [.9, .885, .855], RED = [.776, .176, .133];

export function createJourney(root, { canvas, sound, onHere, onParcels, onTone, onEnd }) {
  const paper = createCanvas(canvas, { soft: window.matchMedia("(pointer: coarse)").matches }), him = createCourier(window.devicePixelRatio > 1.4 ? 1100 : 860), view = paper.view;
  let route, world, size = { W: 16, H: 9, wide: true, px: 90 }, W = 1, H = 1, off = false;
  let s = 0, was = null, speed = 0, odo = 0, best = 0, pullNow = 0, mapped = 0, mapWant = 0, kick = 0, intro = 1, born = null, then = 0, rush = 0, chapter = -1, left = -1, tone = "", mouse = [0, 0], mice = [0, 0], step = 0, front = -30, stamped = 0, ended = false, ground = 1, wet = 0;
  const items = [...root.querySelectorAll("[data-x]")].map((el) => ({ el, d: el.dataset, on: null, vids: [...el.querySelectorAll("video")] })), kakes = [...root.querySelectorAll("[data-kake]")], pins = [...root.querySelectorAll("[data-pin]")];
  const full = root.querySelector("[data-end]"), trace = root.querySelector("[data-trace]");

  /* Characters the brush writes as he gets to them */
  let marks = [];
  const mark = (ch, x, y, wide, at, color = "#121111", extra) => marks.push({ ch, x, y, size: wide, at, color, name: "mark" + marks.length, t: 0, ...extra });
  const letters = () => {
    marks = []; const { wide, W: w, H: h } = size, up = h * .6, m = route.mark;
    mark("雨", wide ? 33.4 : 34, wide ? 5.4 : up * .66, wide ? 4.6 : Math.min(6, w * .66), route.row(0, 24), "#121111", { rain: 1 });
    ["机", "師", "作", "今"].forEach((ch, i) => mark(ch, memories[i] + (wide ? 8.8 : 0), wide ? 4.7 : up * .56 + (up * .44) / 2, wide ? 3.1 : Math.min(3.6, up * .36), route.row(0, memories[i] + (wide ? .5 : -3.5))));
    mark("見", wide ? 167.3 : 164, wide ? -10.6 : -11.2, wide ? 3.8 : 2.6, route.mark.fall, "#e6e2da", { ink: 1 }); mark("五", wide ? 141 : 143.4, -88.4 + (wide ? .6 : 0), wide ? 3.6 : 2.6, route.mark.swim + 8, "#e6e2da", { ink: 1 });
    [["水", 138.1], ["金", 110.4], ["若", 84.8], ["急", 60], ["食", 30.4]].forEach(([ch, x], i) => mark(ch, x, ROW[1] + (wide ? 7.6 : up * .78), wide ? 2.9 : up * .36, i ? route.row(1, x + 5) : route.mark.land - 1, i === 1 || i === 2 ? "#e6e2da" : "#121111"));
    mark("休", wide ? 1.4 : .4, ROW[2] + (wide ? 5.6 : up * .72), wide ? 3.6 : up * .42, m.down - 6);
  };

  /* Small loose things: spray, petals, bubbles, dust, steam */
  const bits = [], pack = new Float32Array(paper.MAX * 12), R = Math.random;
  const toss = (n, fn) => { for (let i = 0; i < n && bits.length < paper.MAX; i++) bits.push({ age: 0, life: 1, vx: 0, vy: 0, g: 0, size: .1, stretch: 1, turn: 0, spin: 0, kind: 0, color: INKY, a: 1, ...fn(i) }); };
  const petals = (x, y, n = 26) => toss(n, () => { const a = R() * 6.28, v = 1.5 + R() * 6; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2, g: -2.2, drag: 1.6, life: 2 + R() * 2, size: .13 + R() * .13, stretch: 1.4, turn: R() * 6, spin: (R() - .5) * 7, kind: R() < .7 ? 0 : 2, color: R() < .7 ? RED : PALE, flutter: 1 }; });
  const splash = (x, y, n, power, color = INKY) => toss(n, () => { const a = Math.PI * (.12 + R() * .76), v = power * (.35 + R()); return { x: x + (R() - .5) * power * .1, y, vx: Math.cos(a) * v * .7, vy: Math.sin(a) * v, g: -17, life: .8 + R() * .8, size: .05 + R() ** 3 * .34, kind: 4, color }; });

  /* The way he's looking at each stretch, for the camera: how far along, zoom, him left or right of centre, how high it sits, a tilt */
  let keys = [];
  const direct = () => {
    const m = route.mark, r = route.row, w = size.wide ? 1 : .45, up = size.wide ? .3 : .1, a = size.wide ? .16 : .1; keys = [];
    const key = (at, zoom, ahead, high = up, roll = 0) => keys.push([at, 1 + (zoom - 1) * w, ahead, high, roll * w]);
    key(0, 1.06, size.wide ? -.3 : -.02); key(9, 1.06, a); key(r(0, 34), 1.06, a); memories.forEach((x) => { key(r(0, x - 6), 1.02, a); key(r(0, x + 2), 1, a * .7); }); key(r(0, 112), 1.04, a); key(r(0, 124), 1.35, a, up + .02); key(r(0, 138), 2.05, a * .9, up + .06, .01); key(m.sink - 1, 1.95, a * .6, up + .02, .03); key(m.sink + 8, 1.4, .02, .04, .05); key(m.fall + 4, 1.02, 0, -.1, 0);
    key(m.swim - 6, 1.02, 0, -.1); key(m.swim + 14, 1.08, -a * .5, size.wide ? .1 : .04, 0); key(m.up - 4, 1.1, -a, .2, .02); key(m.up + 5, 1.2, -a * .4, up - .02); key(m.land, 1.2, -a * .3);
    [[138.1, 124.2], [110.4, 97.2], [84.8, 72.2], [60, 43], [30.4, 17.6]].forEach(([p, b], i) => { if (i) key(r(1, p + 2), 1.26, -a * .5); key(r(1, b + 4), size.wide ? 1.17 : 1.1, -a * (size.wide ? 1 : .6)); key(r(1, b), size.wide ? 1.17 : 1.08, -a * .1); });
    key(m.edge - 3, 1.2, -a * .8); key(m.edge + 6, 1.7, size.wide ? -.14 : 0, .02, -.03); key(m.float + 14, 1.35, size.wide ? -.2 : -.12, -.04, -.02); key(m.down - 22, 1.4, size.wide ? -.22 : -.12, -.02, .015); key(m.down - 2, 1.15, .06, up - .02); key(m.bike, 1.06, a); key(m.bike + 14, 1.3, a, up); key(r(2, 34), 1.12, a * .8); key(r(2, 88), 1.12, a * .8); key(r(2, 104), 1.2, a); key(r(2, 114), 1.06, a * .1); key(r(2, 121), 1.08, a * .3); key(r(2, 136), 1.4, a, up); key(m.ramp + 6, 1.7, a * 1.1, .14, .03); key(m.jump, 2.05, .06, .02, .07); key(m.end, 1.75, .02, 0, 0);
    keys.sort((x, y) => x[0] - y[0]);
  };
  const lens = (at) => { let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= at) i++; const p = keys[i], q = keys[i + 1], u = ease(clamp((at - p[0]) / (q[0] - p[0] || 1))); return p.map((n, k) => lerp(n, q[k], u)); };
  // The whole sheet, with room beside it (or under it) for what's said at the end.
  const whole = () => { const a = W / H, top = 12, low = -177; if (size.wide) { const h = Math.max(212, 236 / (a * .62)); return { h, w: h * a, x: 92 - h * a * (.5 - .345) - (a > 1.9 ? 10 : 0), y: (top + low) / 2 + 1 }; } const w = 236; return { h: w / a, w, x: 92, y: (top + low) / 2 - w / a * .2 }; };

  const alongInk = (x, y) => s < route.mark.sink + 6 ? x - 7 : s < route.mark.swim ? 168 - Math.min(0, y) : s < route.mark.float ? 418 - x : s < route.mark.down ? 418 - 78 - y : 498 + x + Math.max(0, x - 150) * .8 + Math.max(0, y - ROW[2]);
  // Where the tip of the big brush is, at the end of the line it's drawn.
  const tip = (a) => { if (a < 158) return [a + 7, -9, -.34]; if (a < 252) return [161, 160 - a, -.1]; if (a < 412) return [418 - a, ROW[1] - 9, .34]; if (a < 494) return [11, 340 - a, .1]; if (a < 648) return [a - 498, ROW[2] - 9, -.34]; const u = clamp((a - 648) / 48); return [150 + u * 31, ROW[2] - 6 + u * 34, -.34 + u * .3]; };

  const play = (name, o, gap) => sound.play(name, o, gap);
  const crossed = (a, b, at) => (a < at && b >= at) || (a >= at && b < at);

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; const a = W / H, wide = a >= 1.05; size = wide ? { wide, H: Math.max(9, 15.4 / a), W: 0 } : { wide, W: clamp(9 + (a - .5) * 9, 9, 13.5) }; if (wide) size.W = size.H * a; else size.H = size.W / a; size.px = H / size.H;
    paper.resize(W, H, Math.min(window.devicePixelRatio || 1, 1.5, 2200 / Math.max(W, H))); root.classList.toggle("is-tall", !wide); root.style.setProperty("--u", size.px + "px"); route = createRoute(wide); world = createWorld(route, size); letters(); direct();
    items.forEach((q) => { const t = !wide && q.d.tx !== undefined; q.x = +(t ? q.d.tx : q.d.x); q.y = +(t ? q.d.ty : q.d.y); const w = +(wide ? q.d.w : q.d.tw || Math.min(8.2, size.W * .9)); q.w = w; q.el.style.width = w * size.px + "px"; q.mid = q.d.mid !== undefined; q.shown = null; if (!wide && q.d.high !== undefined) q.y = +q.d.row + size.H * .6 * +q.d.high; }); return route.screens;
  }

  /* Each frame */
  function frame(clock, dt, v) {
    if (off || paper.gl.isContextLost()) return; if (born === null) born = then = clock; const real = Math.min(.25, clock - then); then = clock;
    const at = route.where(v), m = route.mark, last = s; s = at.s; if (was === null) was = s; const ds = s - was; was = s; best = Math.max(best, s);
    const now = Math.abs(ds) / dt; speed += (now - speed) * (1 - Math.exp(-dt * (now > speed ? 14 : 7))); if (Math.abs(ds) < 60) odo += Math.abs(ds); if (Math.abs(ds) > .004) step = Math.sign(ds);
    const P = route.at(s), Q = route.at(s + .15), O = route.at(s - .15), dir = [Q[0] - O[0], Q[1] - O[1]], len = Math.hypot(...dir) || 1; dir[0] /= len; dir[1] /= len;
    const row = s < m.sink ? 0 : s >= m.land && s < m.edge ? 1 : s >= m.down ? 2 : -1, hop = row >= 0 ? lift(row, P[0]) : { y: 0, air: 0 }, still = Math.max(0, intro - real / 3.6); if (intro === 1 && clock - born < .15) ; else intro = still;
    if (s > 3 || v > .35) intro = Math.max(0, intro - dt * 1.6);

    /* What he's doing */
    let way = s < m.swim ? 1 : s < m.down ? -1 : 1; const back = row >= 0 && step < 0 && speed > .8 && s < m.bike; if (back) way = -way;
    let move = speed > .3 ? "run" : "stand", dark = 0, feet = 0, tilt = 0;
    if (hop.air) move = "leap"; if (row === -1) move = "swim"; if (s >= m.sink - 1.5 && s < m.sink + 9) move = "sink"; else if (s >= m.up + 1.2 && s < m.land) move = "leap"; else if (s >= m.edge && s < m.float - 4) move = "leap"; else if (s >= m.float - 4 && s < m.down - .4) move = "float"; else if (s >= m.bike) move = "ride";
    if (s >= m.bike && P[0] > 109 && P[0] < 122) move = "cheer"; dark = ramp(s, m.sink + 3, m.sink + 10) * (1 - ramp(s, m.up - .5, m.up + 1.5)); if (row === 2) dark = ramp(P[0], 4.2, 5.4) * (1 - ramp(P[0], 17, 18.4)); const inInk = s > m.sink + 6 && s < m.up;
    if (s >= m.ramp) tilt = Math.atan2(dir[1], dir[0]) * ramp(s, m.ramp + 2, m.ramp + 10) * (1 - .75 * ramp(s, m.jump + 1, m.end)); if (row === 0) feet = -.3 * ramp(P[0], 122, 146) + Math.sin(P[0] * .8 - clock * 1.5) * .26 * ramp(P[0], 118, 146);
    const px = P[0], py = P[1] + hop.y + feet, air = hop.air || (s >= m.up && s < m.land ? 1 - 2 * (s - m.up) / (m.land - m.up) : s >= m.edge && s < m.float ? .6 : 0);
    // Deliveries: he throws, it opens, it's painted.
    let gone = 0, throwing = 0; const flying = []; banners.forEach((x, i) => { const go = route.row(1, x + (size.wide ? 8.6 : 5.2)), hit = go + 3.2, u = (s - go) / 3.2; if (u >= 0) gone++; if (u > -.35 && u < .75) throwing = clamp((u + .35) / 1.1); if (u > 0 && u < 1) flying.push([i, u, x]); if (crossed(last, s, hit) && ds > 0 && ds < 40) { petals(x, ROW[1] + (size.wide ? 5 : size.H * .42), 46); play("paper"); play("throw"); kick = Math.max(kick, .25); } });
    const parcels = 5 - gone; if (parcels !== left) { left = parcels; onParcels(parcels); }

    /* The camera */
    const [, zoom, ahead, high, roll] = lens(s); rush += (clamp((now - 34) / 80, 0, 3.2) - rush) * (1 - Math.exp(-dt * (now > 34 ? 3 : 1.8)));
    const open = ease(1 - intro), z = zoom * (1 + rush) * lerp(size.wide ? 4.2 : 3, 1, ease(clamp(open * 1.25 - .25))); let vw = size.W * z, vh = size.H * z;
    const fallen = ramp(s, m.sink + 12, m.fall + 8) * (1 - ramp(s, m.swim - 6, m.swim + 6)), floats = ramp(s, m.float, m.float + 8) * (1 - ramp(s, m.down - 10, m.down)); mice[0] += (mouse[0] - mice[0]) * dt * 3; mice[1] += (mouse[1] - mice[1]) * dt * 3;
    let cx = lerp(lerp(P[0], FALL, fallen * (size.wide ? .8 : 1)), -2.9, floats * .7) + ahead * vw + mice[0] * .22, cy = P[1] + hop.y * .3 + high * vh + mice[1] * .12 + Math.sin(clock * .7) * .03; if (intro > 0) { cx = lerp(cx, 0, 1 - open); cy = lerp(cy, 8, 1 - open); }
    kick *= Math.exp(-dt * 6); cx += Math.sin(clock * 71) * kick * .3; cy += Math.cos(clock * 83) * kick * .3; let tilted = roll;
    mapped += (mapWant - mapped) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(mapped - mapWant) < .002) mapped = mapWant; pullNow = at.pull; const pull = Math.max(ease(clamp(pullNow / .8)), ease(clamp(mapped)));
    if (pull > 0) { const f = whole(), h = Math.exp(lerp(Math.log(vh), Math.log(f.h), pull)), t = clamp((h - vh) / (f.h - vh)); cx = lerp(cx, f.x, t); cy = lerp(cy, f.y, t); vh = h; vw = h * W / H; tilted *= 1 - pull; }
    Object.assign(view, { x: cx, y: cy, w: vw, h: vh, roll: tilted, time: clock, far: vh * 1.4 });
    front = Math.max(front, lerp(-26, alongInk(P[0], P[1]) + 7 + (pull > 0 ? vw * .3 : s > m.sink - 14 && s < m.up - 6 ? Math.max(vh, s > m.swim - 8 ? vw : 0) * .5 + 11 : (size.wide ? vw * .34 : vw * .5 + 8) + 34 * ramp(s, m.ramp - 4, m.ramp + 14)), open)); if (s > m.jump) front = Math.max(front, 760); const inked = pullNow > 0 ? 900 : Math.min(front, alongInk(P[0], P[1]) > 0 ? front : front);
    const seen = Math.max(best, s) + (vw < size.W * 3 ? vw * .32 : size.W * .32);

    /* Weather */
    const rain = row === 0 || s < m.fall ? ramp(P[0], 31, 40) * lerp(.55, 1, ramp(P[0], 90, 130)) : s < m.up ? 0 : s < m.edge ? lerp(.85, .3, (s - m.land) / (m.edge - m.land)) : .3 * (1 - ramp(P[1], -84, -112) * 0 - ramp(-P[1], 84, 108)); wet = clamp(rain); const veil = wet * (1 - fallen) * (1 - pull) * (1 - ramp(z, 2.2, 4));
    const gy = s < m.sink + 4 ? ROW[0] : s >= m.up - 2 && s < m.edge + 2 ? ROW[1] : -1e4; ground = gy;

    /* Paint */
    paper.begin(inked); let done = false, over = false;
    const onto = (name, o) => paper.draw({ tex: name, ...o });
    const writing = () => { marks.forEach((q) => { if (seen < q.at || best < q.at - 12) return; q.t = Math.min(1, q.t + dt / 1.25); if (q.t < 1 || !q.done) { if (Math.abs(q.x - cx) < vw && Math.abs(q.y - cy) < vh || q.t >= 1) { q.brush ||= createGlyph(q.ch, { size: 512, weight: 12, dry: 1.25, color: q.color }); const n = q.brush.write(q.t); if (n >= 0) play("brush", { v: 1.1, pan: clamp((q.x - cx) / vw * 1.6, -.8, .8) }, 45); if (q.brush.version !== q.v) { q.v = q.brush.version; paper.make(q.name, q.brush.canvas); } if (q.t >= 1) q.done = true; } } if (!paper.store.has(q.name) || Math.abs(q.x - cx) > vw || Math.abs(q.y - cy) > vh * .8) return; const big = q.size * 1.24, soak = q.rain ? 1 - .55 * ramp(P[0], q.x - 3, q.x + 6) : 1; onto(q.name, { x: q.x, y: q.y, w: big, h: big, py: .5, alpha: soak }); if (q.rain && q.t > .55 && ds > 0 && R() < .5) toss(1, () => ({ x: q.x + (R() - .5) * q.size * .8, y: q.y - R() * q.size * .4, g: -13, life: 1, size: .12 + R() * .14, stretch: .55, kind: 1, color: INKY })); }); };
    const hero = () => {
      if (pull > .92 && s < m.end - 1 || front < 9) return; const heading = Math.atan2(dir[0] * way, dir[1]), res = him.draw({ x: px, y: py, move, way, step: odo, spin: odo, speed: Math.min(speed, 40), clock, dark, parcels, scale: canvas.height / vh, toss: throwing, tilt, heading, air, wind: -way * (move === "ride" || move === "cheer" ? speed * 1.8 : 5 + speed * .5) * (inInk ? .15 : 1) + (floats ? 6 : 0), trail: [-way, 0], pack: true }, dt);
      const w = him.span; paper.make("him", him.canvas, { mips: false }); const k = res.k, real = him.canvas.width / k; onto("him", { x: px + real / 2 - w / 2, y: py + (him.canvas.height - (w - w * .62) * k) / k - real / 2, w: real, h: real, py: .5, ground: undefined });
      if (floats > 0 && R() < dt * 2) toss(1, () => ({ x: px - 9 + R() * 18, y: py + 7, vx: 1.2, g: -.5, drag: .5, life: 6, size: .16, stretch: 1.4, spin: 2, turn: R() * 6, kind: 0, color: RED, flutter: 1 }));
      flying.forEach(([, u, x]) => { const from = res.back, to = [x, ROW[1] + (size.wide ? 5 : size.H * .42)], e = u; onto("parcel", { x: lerp(from[0], to[0], e), y: lerp(from[1], to[1], e) + Math.sin(Math.PI * e) * 2.2, w: lerp(.55, 1.5, e), h: lerp(.43, 1.17, e), py: .5, rot: -way * e * 7 }); }); return res;
    };
    const show = ramp(front, 2, 22);
    for (const d of world) {
      if (!over && d.z >= 0) { over = true; writing(); paper.line(); } if (!done && d.z > .1) { done = true; hero(); }
      let p = d.at === undefined ? 1 : clamp((seen - d.at) / (d.slow ? 6 : 4)); if (d.at !== undefined && p <= 0) continue; if (d.ink !== undefined && inked < d.ink + 4) continue; if (d.inkOnly && (pull > .3 || fallen < .02)) continue; if (d.z > 1 && (pull > .25 || rush > 1.2)) continue;
      const k = paper.deep(d.z), gx = (d.x - cx) * k, half = Math.max(d.w, d.h) * k * .75; if (Math.abs(gx) > vw / 2 + half) continue; const g0 = d.ground ?? cy, gy0 = g0 - cy + (d.y - g0) * k; if (gy0 > vh * .6 + half || gy0 + (d.py ? half : d.h * k * 1.2) < -vh * .6) continue;
      let x = d.x, y = d.y, o = d;
      if (d.wash) { o = { ...d, x: d.x + (d.drift ? Math.sin(clock * .05 * d.drift + d.seed) * 4 + clock * d.drift * .12 % 6 : 0), alpha: d.alpha * p, colour: 1 }; paper.draw(o); continue; }
      if (d.koi !== undefined) { const q = d.koi, t = clock * (.32 + q * .03) + q * 2, r = 1.5 + q % 3 * .6; x = d.x + Math.cos(t) * r * 1.5; y = d.y + Math.sin(t) * r + Math.sin(clock * .5 + q) * .4; o = { ...d, x, y, rot: Math.atan2(Math.cos(t), -Math.sin(t) * 1.5), alpha: d.alpha * p * fallen }; paper.draw(o); continue; }
      if (d.crane !== undefined) { const n = d.crane, f = [0, 1, 3, 2, 3, 1][Math.floor(clock * 7 + n * 1.7) % 6], t = (clock * (.09 + hash(n) * .03) + hash(n * 3.3)) % 1, reach = d.pass ? 34 : 40, wx = d.x + (t - .5) * reach * (1 + -d.z * .05); o = { ...d, x: wx, y: d.y + Math.sin(clock * .8 + n) * .5 + t * 3, w: d.w * 1.07, crop: [f / 4, 0, (f + 1) / 4, 1], alpha: (d.alpha ?? 1) * Math.min(1, t * 6, (1 - t) * 6) * p }; paper.draw(o); continue; }
      if (d.name === "wave") { const u = ramp(s, route.row(0, 116), m.sink - 3), curl = ramp(s, m.sink - 9, m.sink + 9), end = pull > 0 ? ramp(pull, .2, .7) : 0; o = { ...d, x: d.x + lerp(9, 0, u) - curl * 1.5, h: d.h * lerp(.16, 1, u) * (1 - curl * .1) * (1 - end * .35) + Math.sin(clock * 1.3) * .3, rot: curl * .16 * (1 - end), at: 0 }; if (s > m.fall + 14 && pull < .02) continue; paper.draw(o); continue; }
      if (d.name === "sun") o = { ...d, y: d.y - ramp(s, m.float + 10, m.down - 10) * 4 + 6 };
      if (d.thumb !== undefined || d.photo !== undefined) { if (d.thumb !== undefined) p = ramp(s, route.row(1, banners[d.thumb] + (size.wide ? 5.6 : 2.2)), route.row(1, banners[d.thumb] + (size.wide ? 3.2 : -.4))); const lit = d.thumb !== undefined ? p : ramp(best, d.at - 5.5, d.at + .5); if (d.thumb !== undefined && best > route.row(1, banners[d.thumb] - 6)) p = 1; o = { ...d, colour: Math.max(lit, d.thumb !== undefined && p === 1 ? 1 : 0) }; }
      if (d.hop !== undefined) { const on = Math.abs(P[0] - d.x) < .9 && hop.y > 1.5 && !hop.air && row === 1; d.squash = lerp(d.squash || 0, on ? 1 : 0, 1 - Math.exp(-dt * 16)); o = { ...d, h: d.h * (1 - d.squash * .09), rot: Math.sin(clock * 2 + d.x) * .012 }; }
      if (d.grass) o = { ...d, bend: [1, .09 + (Math.abs(d.x - P[0]) < 9 ? Math.min(.12, speed * .005) : 0), 1, 1.9] };
      if (d.tex === "bike" && s >= m.bike) continue; if (d.tex === "hills" && show < 1) o = { ...o, alpha: d.alpha * show }; paper.draw(p < 1 ? { ...o, paint: p } : o);
    }
    if (!done) hero();
    if (s < m.bike) onto("bike", { x: 9.1, y: ROW[2] - .02, w: 3.6, h: 2, ground: ROW[2], paint: clamp((seen - route.row(2, 5)) / 3) });
    // The big brush, at the end of the line.
    if (paper.store.has("brush") && (front < 740 || pullNow > 0)) { const lifted = ramp(pullNow, .62, .8), [bx, by, a] = tip(pullNow > 0 ? 700 : front - 9); if (pullNow === 0 ? vw > size.W * 1.7 && (rush > .35 || mapped > .1) || intro > 0 : lifted < 1 && pullNow > .2) onto("brush", { x: bx + lifted * 26, y: by - 4 + lifted * 60 + Math.sin(clock * 9) * .15 * (intro > 0), w: 23, h: 82, rot: a, alpha: 1 - lifted }); }
    if (pullNow > .84) { const u = clamp((pullNow - .84) / .05); if (!stamped) { stamped = 1; kick = 1.6; play("seal"); } onto("seal", { x: size.wide ? 199 : 197, y: -160, w: 21 * lerp(1.7, 1, u), h: 21 * lerp(1.7, 1, u), py: .5, rot: -.1, alpha: u }); } else if (pullNow < .8) stamped = 0;
    paper.rain(veil, .16 + .22 * ramp(P[0], 100, 140) * (row === 0), way * Math.min(speed, 20) * .55 * (row >= 0), gy, s < m.sink + 6 && s > route.row(0, 128) || s > m.land && P[0] < 122 && P[0] > 62 && row === 1 ? [.8, .79, .76] : [.2, .195, .19]);

    /* What flies about */
    if (crossed(last, s, m.sink + 4) && Math.abs(ds) < 40) { splash(P[0], 1, 90, 12, INKY); toss(60, () => ({ x: P[0] + (R() - .5) * 5, y: -2 - R() * 4, vx: (R() - .5) * 2, vy: 1 + R() * 3, life: 1.5 + R(), size: .1 + R() * .3, kind: 3, color: PALE })); kick = 1; play("wave"); }
    if (crossed(last, s, m.up + .6) && Math.abs(ds) < 40) { splash(WELL, ROW[1] + 1.6, 130, 15, INKY); splash(WELL, ROW[1] + 1.6, 60, 12, PALE); kick = .8; play("gush"); }
    if (s > m.up && s < m.land + 9 && R() < dt * 60) splash(WELL + (R() - .5) * 1.4, ROW[1] + 2.1, 3, 6.5, R() < .5 ? INKY : PALE);
    if (inInk && R() < dt * (4 + speed)) toss(1, () => ({ x: px + (R() - .5) * 1.2, y: py + (R() - .5) * 1.2, vx: (R() - .5) * .8, vy: 1.2 + R() * 1.6, life: 1.4 + R(), size: .07 + R() ** 2 * .22, kind: 3, color: PALE, a: .8 }));
    if (inInk && speed > 5 && R() < dt * 26) toss(1, () => ({ x: cx + (R() - .5) * vw, y: cy - vh * .5, vx: 0, vy: speed * .35, life: 1.2, size: .8 + R() * 1.6, stretch: .02, kind: 1, color: PALE, a: .22 }));
    if (move === "ride" || move === "cheer") { if (speed > 3 && s < m.jump && R() < dt * 50) toss(1, () => ({ x: px - 1.1 * Math.cos(tilt), y: py - 1.1 * Math.sin(tilt) + .1, vx: -2 - R() * 5, vy: 1 + R() * 4, g: -9, life: .7, size: .06 + R() ** 2 * .22, kind: 4, color: R() < .7 ? INKY : [.5, .48, .46] })); if (speed > 9 && s < m.ramp + 14 && R() < dt * 30) toss(1, () => ({ x: cx + vw * .6, y: P[1] + .5 + R() * vh * .7, vx: -speed * 1.2, life: .8, size: .035 + R() * .05, stretch: 40 + R() * 50, kind: 5, color: INKY, a: .3 })); }
    if (row === 0 && P[0] > 112 && speed > 1 && R() < dt * 30) splash(px, py + .1, 2, 4, R() < .5 ? INKY : PALE); if (row === 1 && P[0] < 40 && P[0] > 22 && R() < dt * 3) toss(1, () => ({ x: 30 + (R() - .5), y: ROW[1] + 3.4, vy: 1.2, life: 2, size: .5, kind: 4, color: PALE, a: .25 }));
    if (intro > 0 && intro < .97 && !him.drawn) { him.drawn = true; play("stroke"); } if (intro > .25 && intro < .85 && R() < dt * 40) splash(tip(front - 9)[0], -1, 2, 14, INKY);
    let n = 0; for (let i = bits.length; i--;) { const b = bits[i]; b.age += dt; if (b.age > b.life) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } const drag = Math.exp(-(b.drag || 0) * dt); b.vx *= drag; b.vy = (b.vy + b.g * dt) * drag; if (b.flutter) { b.vx += Math.sin(clock * 3 + b.turn) * dt * 3; } b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt; if (b.y < gy && b.g < -8) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } const a = b.a * clamp((b.life - b.age) / (b.life * .35)), j = n++ * 12; pack.set([b.x, b.y, b.size, b.stretch, b.turn, b.kind, 0, 0, b.color[0], b.color[1], b.color[2], a * (1 - pull)], j); } if (pull < .95) paper.bits(pack, n);

    /* The words */
    const unit = H / vh, k = unit / size.px, sin = Math.sin(tilted), cos = Math.cos(tilted), near = clamp((k - .5) / .25) * (1 - clamp(mapped * 3)) * (pullNow > 0 ? 1 - clamp(pullNow * 6) : 1);
    items.forEach((q) => {
      const dx = (q.x - cx) * unit, dy = (q.y - cy) * unit, X = W / 2 + dx * cos - dy * sin, Y = H / 2 - (dx * sin + dy * cos), w = q.w * unit, L = q.mid ? X - w / 2 : X, on = near > .01 && L < W * 1.04 && L + w > -W * .04 && Y < H * 1.1 && Y > -H * 1.1;
      if (on !== q.on) { q.on = on; q.el.style.visibility = "visible"; if (!on) q.el.style.transform = "translate(-300vw,0)"; } if (on) { q.el.style.transform = `translate(${L.toFixed(1)}px,${Y.toFixed(1)}px) rotate(${(-tilted).toFixed(4)}rad) scale(${k.toFixed(4)})`; q.el.style.opacity = near < 1 ? near.toFixed(2) : ""; }
      const lit = on && k > .55 && (q.d.from ? s >= route.mark[q.d.from] + +(q.d.plus || 0) : L < W * .93 && L + w > W * .04 && Y < H * .94 && Y > -H * .4) && intro < .35; if (lit !== q.lit && (lit || !on)) { q.lit = lit; q.el.dataset.on = lit; q.el.querySelectorAll("[data-on]").forEach((e) => { e.dataset.on = lit; }); }
      if (q.vids.length) { const go = on && Y < H * 1.2 && !document.hidden; if (go !== q.go) { q.go = go; q.vids.forEach((x) => { if (go) { x.preload = "auto"; x.play().catch(() => {}); } else x.pause(); }); } }
    });
    kakes.forEach((el, i) => { const u = ramp(s, route.row(1, banners[i] + (size.wide ? 5.6 : 3)), route.row(1, banners[i] + (size.wide ? 3 : .2))), on = u > .98; if (el.u !== u) { el.u = u; el.style.setProperty("--open", u.toFixed(3)); } const stamp = el.querySelector(".su-seal"); if (stamp && (stamp.dataset.on === "true") !== on) { stamp.dataset.on = on; if (on && Math.abs(ds) < 5 && ds > 0) play("seal"); } });
    if (mapped > .02 || pullNow > .7) pins.forEach((el) => { const [x, y] = [+el.dataset.px, +el.dataset.py], X = W / 2 + (x - cx) * unit, Y = H / 2 - (y - cy) * unit; el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; });
    if (trace) { const f = whole(); void f; trace.style.strokeDashoffset = (1 - clamp((pullNow > 0 ? 1 : clamp(alongInk(P[0], P[1]) / 700)))).toFixed(4); }
    const finished = pullNow > .8 && mapWant === 0; if (finished !== ended) { ended = finished; full.dataset.on = finished; full.querySelectorAll("[data-on]").forEach((e) => { e.dataset.on = finished; }); onEnd(finished); }

    /* What the page needs to know */
    const inNight = row === 1 ? ramp(P[0], 126, 118) * ramp(P[0], 56, 62) : s > route.row(2, 144) || row === 2 && P[0] > -2.6 && P[0] < 13 ? 1 : 0, black = pull > .5 ? 0 : inInk || inNight > .5 || (s > m.sink - 2 && s < m.up) ? 1 : 0, low = pull > .5 ? 0 : row >= 0 || inInk || s > m.down ? 1 : 0, t = "" + black + low; if (t !== tone) { tone = t; onTone(t); }
    const here = pullNow > .5 ? 5 : s < route.row(0, 38) ? 0 : s < m.sink ? 1 : s < m.swim ? 2 : s < m.edge ? 3 : s < m.ramp ? 4 : 5; if (here !== chapter) { chapter = here; onHere(here); }

    /* Sound */
    if (row >= 0 && !hop.air && s < m.bike && speed > .5) { const run = speed > 5 ? TALL * 1.62 / 2 : TALL * .36, n2 = Math.floor(odo / run); if (n2 !== him.beat) { him.beat = n2; if (speed < 45) play("step", { pan: clamp((px - cx) / vw, -.6, .6) }, 90); } } if (hop.air && !him.up) play("leap", { v: .5 }); if (!hop.air && him.up) { play("ground", { v: .4 }); if (row === 0) toss(10, () => ({ x: px, y: py + .4, vx: (R() - .5) * 6, vy: 2 + R() * 4, g: -7, drag: 1, life: 1.4, size: .28, stretch: 1.3, spin: R() * 8, kind: 2, color: PALE, flutter: 1 })); } him.up = !!hop.air;
    if (crossed(last, s, m.float - 3) && ds > 0) play("cloth"); if (crossed(last, s, m.jump) && ds > 0) { play("leap", { v: 1 }); toss(30, () => ({ x: px, y: py, vx: -R() * 9, vy: (R() - .3) * 6, g: -9, life: 1, size: .1 + R() * .3, kind: 4, color: INKY })); } [20.5].forEach((x) => { if (crossed(last, s, route.row(0, x))) play("gate"); });
    if (pullNow > 0 && at.pull > .05 && !him.away) { him.away = true; play("whoosh"); } if (pullNow <= 0) him.away = false;
    sound.set({ rain: veil * .95, music: s < m.edge + 6 ? "long-rain" : "after-rain", bike: s >= m.bike && s < m.end - .5 ? 1 - ramp(pullNow, 0, .3) : 0, load: clamp(speed / 22), under: inInk ? 1 : 0, sea: s < m.fall ? ramp(P[0], 114, 146) : 0 });
  }

  return {
    resize, frame, get route() { return route; }, get s() { return s; }, get world() { return world; }, get state() { return { s, speed, front, intro, pullNow, bits: bits.length, view: { ...view } }; },
    // Everything the first screen needs, then the rest, nearest first.
    async load() { painted.filter((n) => n !== "seal").forEach((n) => paper.make(n, make(n), { repeat: REPEAT.includes(n) })); paper.make("bike", him.parked()); await Promise.all(Object.entries(FILES).map(([n, f]) => paper.load(n, art(f)))); (async () => { try { await document.fonts.load("60px 'Yuji Syuku'", "ハルシャ"); } catch {} if (!off) paper.make("seal", make("seal")); for (const [n, f] of Object.entries(LATER)) { if (off) return; await paper.load(n, art(f)); } for (let i = 0; i < 5; i++) { if (off) return; await paper.load("thumb" + i, projects[i].thumb); } for (let i = 0; i < photos.length; i++) { if (off) return; await paper.load("photo" + i, art(photos[i].src)); } })(); },
    skip() { intro = 0; }, map(on) { mapWant = on ? 1 : 0; }, point(x, y) { mouse = [x, y]; },
    // Scroll position, in screens, of a spot along the road.
    spot(name) { const m = route.mark; return { hello: 0, intro: route.scroll(route.row(0, 43)), reel: route.scroll(m.fall + 9), work: route.scroll(route.row(1, 130.5)), "off-duty": route.scroll(m.down + 3), contact: route.screens, ...Object.fromEntries(projects.map((p, i) => [p.slug, route.scroll(route.row(1, banners[i] + (size.wide ? 0 : .4)))])) }[name]; },
    near(el) { const q = items.find((n) => n.el.contains(el)); if (!q) return null; const x = q.x + (q.mid ? 0 : q.w / 2), fall = q.y < 0 && x > 145 && q.y > -76; return route.scroll(fall ? route.deep(0, q.y - 1) : q.y < -100 ? route.row(2, x) : q.y < -60 ? route.row(1, x) : route.row(0, x)); },
    dispose() { off = true; paper.dispose(); }
  };
}
