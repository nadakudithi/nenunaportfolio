/*
  The director. Every frame it reads where each scene is on the screen, and tells
  the drawings (ink.js, life.js), the air (weather.js) and the sound (sound.js) what
  to do. Nothing here is a still: scrolling is how far down the road he's got, and
  the road goes on moving by itself in between. Anything that ought to land with a
  hit (a sword, a parcel, a fan snapping open) runs on its own clock.
*/
import { createInk, enliven, live } from "./life";
import { createWeather } from "./weather";
import { art, beats, shots } from "./content";
import { createFight } from "./fight";
import { createGlyph } from "./writing";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const out = (t) => 1 - (1 - clamp(t)) ** 4, back = (t) => { const u = clamp(t) - 1; return 1 + u * u * (2.4 * u + 1.4); };
const PALE = [.86, .855, .84], BLACK = [.055, .055, .055], MIST = [.835, .83, .815];
const RUN = art("run"), STAND = art("stand"), BRIDGE = art("bridge"), prop = (name) => art("prop-" + name);
const TEETH = Array.from({ length: 34 }, (_, i) => [-10 + i * 120 / 33, (i % 2 ? 2.6 : -1.6) * (.4 + Math.abs(Math.sin(i * 7.3)))]);
const GATE = 2.5;   // paces between the torii

export function createDirector(root, { ink: canvas, air: airCanvas, sound, onHere, onParcels, onClip, onTone }) {
  const $ = (q, from = root) => from.querySelector(q), $$ = (q, from = root) => [...from.querySelectorAll(q)];
  const ink = createInk(canvas), air = createWeather(airCanvas);
  let W = 1, H = 1, beat = 0, clock = 0, parcels = -1, here = -1, clip = -1, tones = "", speed = 0;
  const plate = {}, eye = [0, 0], point = [0, 0];
  const put = (el, options = {}) => { const q = ink.add(el, el.dataset.art || null, options); if (el.dataset.name) plate[el.dataset.name] = q; q.auto = !el.dataset.name; const drawn = el.dataset.art?.match(/sumi\/(?:shadow\/)?([a-z-]+)\.webp$/); if (drawn) enliven(q, drawn[1]); return q; };
  const on = (el, yes) => { const v = String(!!yes); if (el && el.dataset.on !== v) el.dataset.on = v; };

  // Plates are painted in the order they're added.
  $$("[data-plate]").forEach((el) => {
    const kind = el.dataset.plate, dark = el.closest("[data-tone]")?.dataset.tone === "0", line = dark ? PALE : BLACK, focus = el.dataset.focus?.split(",").map(Number) || [.5, .5];
    if (kind === "stroke") put(el, { kind: 1, line, ink: 0, rough: 14 });
    else if (kind === "full") put(el, { focus, rough: 12, line });
    else if (kind === "place") put(el, { focus, rough: 12, line: BLACK, on: false, zoom: 1.12 });
    else if (kind === "shot") put(el, { focus, rough: 9, border: 0, line: BLACK, on: false });
    else { const c = el.dataset.cut?.split(",").map(Number) || [0, 0, 0, 0]; put(el, { focus, cut: c, rough: 7, border: 5, line, ink: 0, zoom: 1.14, origin: [.25 + Math.random() * .5, .3 + Math.random() * .4], bloom: kind === "photo" ? 0 : 1 }); }
  });
  // His own work and his own photos stay clean of paper grain.
  ink.plates.forEach((q) => { if (["photo", "thumb"].includes(q.el.dataset.plate)) q.clean = 1; });
  const by = (el) => ink.plates.find((q) => q.el === el);
  const { pass, stage, ride, arms, real, moon } = plate;
  Object.assign(pass, { flow: 1, boil: .4 }); stage.boil = .45; Object.assign(moon, { water: .575, boil: .3 }); Object.assign(real, { ink: 0, origin: [.5, .62], boil: 0 });

  const bands = $$("[data-tone]").map((el) => ({ el, tone: Number(el.dataset.tone) })), places = $$("[data-chapter]");
  const heads = $$(".sut-chapter").map((el) => ({ el, stroke: by($("[data-plate='stroke']", el)), x: 0, dist: 0, live: false, dark: el.closest("[data-tone]").dataset.tone === "0" }));
  const words = $$("[data-words]"), pins = Object.fromEntries($$("[data-pin]").map((el) => [el.dataset.pin, el])), holds = Object.fromEntries(Object.entries(pins).map(([n, el]) => [n, $(".sut-hold", el)]));
  const hello = { name: $(".sut-name"), lede: $(".sut-lede"), say: $(".sut-hello-say"), road: 0, run: 0, gate: 0 };
  const roll = { track: $(".sut-emaki"), right: $(".sut-table.is-right"), left: $(".sut-table.is-left"), rods: $$(".sut-rod"), hems: $$(".sut-hem"), panels: $$(".sut-emaki [data-plate='panel']").map(by), x: 0, was: 0, dist: 0 };
  const reel = { stage: $(".sut-stage"), hole: $(".sut-hole"), cards: $$(".sut-card"), cap: $(".sut-caption"), through: false };
  const duel = { subs: $$("[data-sub]"), kana: $$("[data-kana]"), shot: -1, t: 0, cut: false, stage: $(".sut-fight"), forever: $("[data-forever]"), T: 0, seen: -1 }; let fight = null;
  const stops = $$(".sut-stop").map((el, i) => ({ el, i, place: by($("[data-plate='place']", el)), thumb: by($("[data-plate='thumb']", el)), front: $(".sut-stop-front", el), link: $(".sut-thumb", el), kake: $(".sut-kake", el), glyph: $("[data-glyph]", el), w: -1, name: "town" + i, brush: null, seal: $(".sut-seal", el), kind: Number(el.dataset.open), u: 0, t: -1, swing: 0, push: 0, edge: 0 }));
  const photos = $$("[data-plate='photo']").map((el, i) => ({ q: by(el), t: 0, a: 0, v: 0, i }));
  const track = $(".sut-track"), end = $(".sut-end"), realSay = $(".sut-real");

  // Lettering for the shop curtain, in the page's own brush, and a red sun.
  const sheet = (w, h, paint) => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"), w, h); return c; };
  const curtain = [..."紙芝居屋"], dye = () => curtain.forEach((ch, i) => ink.make("noren" + i, sheet(300, 520, (g, w, h) => { g.fillStyle = "#141313"; g.fillRect(6, 0, w - 12, h - 8); g.fillStyle = "#1d1c1b"; for (let k = 0; k < 9; k++) g.fillRect(14 + k * 32, 0, 9, h - 8); g.fillStyle = "#e9e6df"; g.font = "210px 'Yuji Syuku', serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, w / 2, h * .56); g.fillRect(6, h - 44, w - 12, 5); })));
  dye(); document.fonts?.load("210px 'Yuji Syuku'", "紙芝居屋").then(dye).catch(() => {});
  ink.make("sun", sheet(512, 512, (g) => { g.fillStyle = "#c22a1f"; g.beginPath(); for (let i = 0; i <= 180; i++) { const a = i / 180 * 6.2832, r = 244 + Math.random() * 5; g.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } g.fill(); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 260; i++) { const y = 30 + Math.random() * 452, x = Math.random() * 512; g.globalAlpha = .12 + Math.random() * .25; g.fillRect(x, y, 20 + Math.random() * 150, 1 + Math.random() * 1.6); } }));
  ink.make("blank", sheet(4, 4, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 4, 4); }));

  // Every character on the page is written by hand, once it's in front of you. The ones in the towns and the sky are painted into the scene instead.
  const slots = $$("[data-glyph]").map((el) => ({ el, ch: el.dataset.glyph, town: stops.some((d) => d.glyph === el), moon: el.classList.contains("is-moon"), t: 0, g: null }));
  const brushFor = (d) => { if (!d.g) { d.g = createGlyph(d.ch, { size: 560, color: d.el.dataset.ink, weight: Number(d.el.dataset.weight) || 10.5 }); d.el.querySelector("i").replaceWith(d.g.canvas); } return d.g; };
  const bigBrush = (d) => { if (!d.brush) { d.brush = createGlyph(d.glyph.dataset.glyph, { size: 640, color: "#ecebe6", weight: 12.5, dry: 1.2 }); ink.make(d.name, d.brush.canvas); } };
  const rainy = { frame: null, dots: null, t: 0, fall: 0, made: -1 }, DOTS = [[31, 49], [30, 67], [68, 48], [68, 66]];
  const skyward = () => { if (!rainy.frame) { rainy.frame = createGlyph("雨", { size: 720, color: "#141313", weight: 11 }); rainy.dots = createGlyph("雨", { size: 720, color: "#141313", weight: 11 }); rainy.dots.paint([0, 0, 0, 0, 1, 1, 1, 1]); ink.make("rain", rainy.frame.canvas); ink.make("drops", rainy.dots.canvas); } return rainy; };
  const scratch = (g, i, x = W / 2, v = 1) => { if (i >= 0) sound.play("brush", { v, pan: clamp(x / W * 1.4 - .7, -.8, .8) }, 45); };

  const look = (e) => { point[0] = e.clientX / Math.max(1, window.innerWidth) - .5; point[1] = e.clientY / Math.max(1, window.innerHeight) - .5; };
  window.addEventListener("pointermove", look, { passive: true });

  const through = (name) => { const r = pins[name]?.getBoundingClientRect(); if (!r) return { p: 0, live: false, near: false, y: 0, rise: 0 }; return { p: clamp(-r.top / Math.max(1, r.height - H)), live: r.top <= H * .5 && r.bottom >= H * .5, near: r.top < H && r.bottom > 0, y: holds[name].getBoundingClientRect().top, rise: clamp(1 - r.top / H) }; };
  const resize = () => { ink.resize(); air.resize(); fight?.resize(); W = canvas.clientWidth; H = canvas.clientHeight; };
  // Him, running. dist is how far he's gone in pixels, so his feet keep up with the ground.
  const runner = (x, ground, tall, dist, o = {}) => { const f = ((Math.floor(dist / (tall * 1.7) * 8) % 8) + 8) % 8; ink.piece(RUN, x, ground, tall * 400 / 422, tall, { anchor: [.5, .965], cell: [f / 8, 0, 1 / 8, 1], shade: true, wisp: .3, ...o }); return f; };
  const steps = (mem, f, x, quiet) => { if (f !== mem.f) { mem.f = f; if (!quiet && f % 4 === 0 && x > 0 && x < W) sound.play("step", { pan: x / W * 1.6 - .8 }, 90); } };
  // Where a spot in a drawing is on the screen right now.
  const spot = (q, u, v) => { const [x, y, w, h] = q.rect, t = ink.size(q.src); if (!t) return null; const s = Math.max(w / t[0], h / t[1]) * q.zoom, hx = w / 2 / (t[0] * s), hy = h / 2 / (t[1] * s), mx = clamp(q.focus[0], hx, 1 - hx), my = clamp(q.focus[1], hy, 1 - hy); return [x + w / 2 + (u - mx) * t[0] * s, y + h / 2 + (v - my) * t[1] * s, t[0] * s]; };
  // Things on the near side of the road, going by faster than everything else.
  const passing = (src, shift, gap, y, tall, wide, o = {}) => { const n = Math.ceil(W / gap) + 2, first = Math.floor(shift / gap); for (let i = first - 1; i < first + n; i++) { const r = Math.abs(Math.sin(i * 91.7)); if (r < (o.skip || 0) || i < (o.from ?? -1e9)) continue; ink.piece(src, i * gap - shift + r * gap * .5, y, wide, tall, { anchor: [.5, 0], seed: i * 1.3, flip: r > .55, ...o }); } };

  const stagehand = () => { if (!fight) { fight = createFight(duel.stage); fight.resize(); } };
  const scenes = {
    // The bridge, then a thousand gates.
    hello({ p, near, y }, dt) {
      const narrow = W < H; pass.on = near && p < .56; if (!near) { on(hello.say, false); return; }
      const go = clamp((p - .055) / .43), off = p > .055, tunnel = ramp(p, .5, .55), whip = ramp(p, .44, .52) * (1 - ramp(p, .52, .58));
      if (off && p < .53) hello.road += dt * W * .2; if (!off) hello.road *= Math.exp(-dt * 5);
      const X = (go < .16 ? go * go / .32 : go - .08) * W * 4 + hello.road;
      pass.zoom = 1.24 + go * .1; pass.focus = [lerp(narrow ? .3 : .4, .66, clamp(X / (W * 4.6))), lerp(.44, .5, go)]; pass.dolly = .05 + go * .08; pass.blur = whip * 700; pass.gust = 1.5 + go;
      hello.name.style.transform = `translate3d(${-X * .72}px,0,0)`; hello.lede.style.transform = `translate3d(${-X * .95}px,0,0)`; hello.lede.style.visibility = X > W * 1.1 ? "hidden" : ""; hello.name.style.visibility = X > W * 1.6 ? "hidden" : "";
      on(hello.say, p > .2 && p < .43);
      if (p < .56) {
        // 雨, rain. The brush writes it across the sky, and then its four drops do what rain does.
        const sky = clamp((p - .1) / .13), size0 = H * (narrow ? .4 : .5), rx = W * (narrow ? .8 : .86) - X * .19, ry = y + H * (narrow ? .4 : .47);
        if (sky > 0 && rx > -size0) { const q = skyward(); q.t = Math.min(1, Math.max(q.t, 0) + dt / 1.5); const v = q.frame.version, us = q.frame.strokes.map((s, i) => { const from = i < 4 ? i * .13 : .52 + (i - 4) * .12, u = clamp((q.t - from) / .12); if (u > 0 && !s.u) scratch(q.frame, i, rx, 1.2); return q.t >= 1 && i > 3 ? 0 : u; }); if (q.t >= 1) { q.fall += dt; } q.frame.paint(us); if (q.frame.version !== v) ink.make("rain", q.frame.canvas);
          ink.piece("rain", rx, ry, size0, size0, { after: pass, alpha: .93 }); if (q.t >= 1) DOTS.forEach(([a, b], i) => { const w = Math.max(0, q.fall - .35 - i * .16), drop = w * w * H * 1.5, c = [(a - 11 + 12) / 124, (b - 11 + 12) / 124, 22 / 124, 22 / 124]; if (drop < H) ink.piece("drops", rx + ((a + 12) / 124 - .5) * size0, ry + ((b + 12) / 124 - .5) * size0 + drop, size0 * 22 / 124, size0 * 22 / 124 * (1 + Math.min(1.2, w * 2)), { after: pass, cell: c, alpha: .93 }); }); }
        else if (!sky) { rainy.t = rainy.fall = 0; }
        const tall = H * .215, bw = tall * 2048 / 222, first = Math.floor(X / bw), smear = whip * .16;
        for (let i = first; i <= first + Math.ceil(W / bw) + 1; i++) ink.piece(BRIDGE, i * bw - X, y + H + 6, bw + 2, tall, { anchor: [0, 1], after: pass, flip: i % 2 !== 0, smear: smear * .3 });
        const size = H * (narrow ? .4 : .5), set = ramp(p, .055, .17), x = lerp(W * (narrow ? .74 : .8), W * (narrow ? .42 : .38), set) + whip * W * .3;
        if (!off) ink.piece(STAND, W * (narrow ? .76 : .815), y + H * .95, H * (narrow ? .47 : .66) * 420 / 980, H * (narrow ? .47 : .66), { anchor: [.5, .985], after: pass, mode: 1, shade: true });
        else { steps(hello, runner(x, y + H * .955, size, X, { after: pass, smear: (1 - ramp(p, .06, .1)) * .25 + smear }), x); }
        if (!off && hello.set) hello.set = false; if (off && !hello.set) { hello.set = true; sound.play("cloth", {}, 300); air.puff(W * .8, H * .93, 9); }
        passing(prop("bamboo"), X * 1.75 - W * (narrow ? 1.7 : 1.15), W * (narrow ? 1.9 : 1.15), y - H * .06, H * 1.14, H * .57, { mode: 3, phase: 1.2, from: 0, smear: .012 + smear });
      }
      if (tunnel > 0 && p < 1) {
        hello.run += dt * 1.5; const run = (p - .5) * 128 + hello.run, haze = lerp(13, 2.2, ramp(p, .88, .985)), alpha = tunnel * (1 - ramp(p, .955, .995)), F = H * .86, cx = W * .5 + Math.sin(run * .17) * W * .035 - eye[0] * W * 1.5, horizon = .47 + Math.sin(run * 1.05) * .005, lean = Math.sin(run * .17) * .01;
        ink.path({ run, sway: cx - W * .5, horizon, fog: haze, top: y, alpha });
        const walker = 3.4, k = Math.floor(run / GATE); let drawn = false;
        const him = () => { const s = F / walker, tall = 1.86 * s; ink.piece(STAND, cx + Math.sin(run * 1.05) * 5 + (cx - W * .5) * -.6, y + horizon * H + 1.55 * s - Math.abs(Math.sin(run * 1.05)) * tall * .02, tall * 420 / 980, tall, { anchor: [.5, .985], mode: 1, shade: true, phase: run * 1.05, alpha, fog: [...MIST, clamp(1 - Math.exp(-walker / haze)) * .9] }); drawn = true; };
        for (let i = 13; i >= 0; i--) { const z = i * GATE + GATE - (run % GATE); if (!drawn && z < walker) him(); if (z < .3) continue; const s = F / z, w = 5.7 * s; ink.piece(prop("torii"), cx, y + horizon * H + 1.6 * s, w, w * .94, { anchor: [.5, 1], turn: lean, alpha: alpha * clamp((z - .3) * 3), fog: [...MIST, 1 - Math.exp(-z / haze)], seed: (k + i) * .7 }); } if (!drawn) him();
        if (k !== hello.gate) { hello.gate = k; sound.play("gate", { v: clamp(.35 + Math.abs(speed) / 2500) }, 130); }
      }
      return { live: true, p };
    },
    // The picture scroll. It unrolls, he runs its length, and it's rolled up again behind him.
    scroll({ p, near, y, rise }, dt) {
      if (!near) return; const narrow = W < H, wide = roll.track.scrollWidth, go = clamp((p - .035) / .87), x = go * (wide - W), moved = x - roll.was; roll.was = x;
      roll.track.style.transform = `translate3d(${-x}px,0,0)`;
      const open = p > 0 ? lerp(.62, narrow ? 1.34 : 1.1, ramp(p, 0, .07)) : lerp(.06, .62, rise * rise * (3 - 2 * rise)), shut = lerp(narrow ? -.34 : -.12, narrow ? 1.34 : 1.1, ramp(p, .915, 1)), rx = open * W, lx = shut * W;
      roll.right.style.transform = `translate3d(${rx}px,0,0)`; roll.left.style.transform = `translate3d(${lx - W * 1.3}px,0,0)`;
      if (p >= 1) return true;
      const band = [y + H * .055, H * .89]; roll.hems.forEach((el) => { el.style.backgroundPositionX = -x + "px"; });
      // Far hills, then mist, then the road, then the bamboo by his elbow.
      const size = H * (narrow ? .16 : .21), tall = H * .4, hw = tall * 1761 / 374, slow = x * .24 + clock * 9; for (let i = Math.floor(slow / hw); i * hw - slow < W; i++) ink.piece(prop("hills"), i * hw - slow, y + H * (narrow ? .5 : .43), hw + 1, tall, { anchor: [0, .5], first: true, alpha: .62 });
      passing(prop("pines"), x * .5 + W * .1, W * (narrow ? 2.4 : 1.7), y + H * .5, H * .43, H * .39, { first: true, alpha: .5, mode: 3, phase: .2 });
      passing(prop("mist"), x * .66 - clock * 14, W * (narrow ? 1.7 : .98), y + H * .66, H * .17, H * .68, { first: true, alpha: .96 });
      passing(prop("mist"), x * .5 - clock * 8 + W * .4, W * 1.3, y + H * .09, H * .1, H * .42, { first: true, alpha: .9, skip: .3 });
      roll.panels.forEach((q) => { if (!q.rect) return; const at = q.rect[0] + q.rect[2] * .3; q.ink = Math.min(ramp(at, W * 1.02, W * .62), 1); q.lean = [clamp((q.rect[0] + q.rect[2] / 2) / W - .5, -1, 1) * -.05, 0]; q.dolly = .1 * ramp(at, W, 0); });
      roll.dist += Math.abs(moved) + dt * W * .17; roll.x += dt * W * .17 - moved * .18; if (Math.abs(moved) > 1.5) roll.x += (W * .34 - roll.x) * Math.min(1, dt * 1.1); if (roll.x > W + size) roll.x = -size; if (roll.x < -size) roll.x = -size;
      const hop = 0, him = Math.min(roll.x, rx - size * .35); steps(roll, runner(him, band[0] + band[1] - H * .012 - hop, size, roll.dist, { smear: clamp(Math.abs(speed) / 9000) * .12 }), him);
      passing(prop("bamboo"), x * 1.7 + W * .5, W * (narrow ? 3.4 : 2.7), y - H * .04, H * 1.12, H * .56, { mode: 3, phase: 1.4, smear: clamp(Math.abs(speed) / 6000) * .03, skip: .2 });
      if (p > 0 && Math.abs(open - (roll.o || 0)) > .012) { roll.o = open; sound.play("paper", {}, 260); } if (p > .915 && p < 1 && Math.abs(moved) + Math.abs(speed) > 20) sound.play("paper", {}, 260);
      return true;
    },
    reel({ p, near, y }) {
      if (!near) return; const inn = ramp(p, .045, .13) * (1 - ramp(p, .955, 1)), narrow = W < H, base = narrow ? Math.max(W * 2.2, H * 1.35) : Math.max(W, H * 1.778), close = narrow ? W * .9 / .2993 : Math.min(W * .5, H * .92) / .2993;
      const width = lerp(base, Math.max(base, close), inn); reel.stage.style.width = width + "px"; reel.stage.style.transform = `translate(-50%,${lerp(-50, -39.5, inn)}%)`; reel.stage.style.top = lerp(50, narrow ? 42 : 43, inn) + "%";
      const n = reel.cards.length, at = clamp((p - .13) / .81) * n, now = p < .11 ? -1 : Math.min(n - 1, Math.floor(at)), part = ramp(p, .0, .1);
      reel.hole.style.visibility = p < .1 ? "hidden" : "";
      // Shoulder through the curtain over the door.
      if (part < 1) { const m = curtain.length, w = W * 1.08 / m * (narrow ? 1.5 : 1), tall = H * (narrow ? .62 : .8); for (let i = 0; i < m; i++) { const side = i - (m - 1) / 2, a = part * part; ink.piece("noren" + i, W / 2 + side * w * (1 + a * 1.9), y - H * .03 - a * H * .34, w * (1 + a * .9), tall * (1 + a * .7), { anchor: [.5, 0], mode: 2, seed: i * 1.7, phase: -side * a * .34, turn: -side * a * .3 }); } }
      if (part > .25 !== reel.through) { reel.through = part > .25; if (part > .02 && part < .98) sound.play("cloth", {}, 400); }
      reel.cards.forEach((card, i) => { const u = i < now ? 1 : i === now && now < n - 1 ? ramp(at - now, .8, 1) : 0; card.style.transform = `translate3d(${-u * 104}%,0,0) rotate(${-u * 1.4}deg)`; card.style.visibility = i < now - 0 || i > now + 1 ? "hidden" : ""; });
      if (now !== clip) { if (clip >= 0 && now >= 0) sound.play("card", {}, 200); clip = now; onClip(now); reel.cards.forEach((card, i) => $$("video", card).forEach((v) => { if (i === now || i === now + 1) { if (v.preload !== "auto") v.preload = "auto"; } if (i === now) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); })); }
      on(reel.cap, now >= 0 && p < .97);
    },
    duel({ p, live: seen, near, y }, dt) {
      let k = -1; if (near) { k = 0; while (k < shots.length - 1 && p >= shots[k + 1][0]) k++; if (!seen) k = p > .5 ? shots.length - 1 : 0; }
      // However fast you come through, the fight gets to finish.
      if (seen && shots[k][1] === "mask" && fight && duel.shot === 2 && duel.T < fight.length - .5 && p < .97) k = 2;
      if (k !== duel.shot) { duel.forward = k > duel.shot; duel.shot = k; duel.t = 0; duel.cut = false; duel.half = false; if (shots[k]?.[1] === "fight" && fight) duel.T = duel.forward ? 0 : fight.length; }
      duel.t += dt; const e = duel.t, name = shots[k]?.[1], jolt = (a) => [(Math.random() - .5) * a, (Math.random() - .5) * a], { demon, eyes, thumb, mask } = plate, fresh = seen && duel.forward;
      [demon, eyes, thumb, mask].forEach((q) => { q.on = false; }); if (near) { stagehand(); }
      const once = (fn) => { if (!duel.cut && seen) { duel.cut = true; if (duel.forward) fn(); } };
      let focus = 0, freeze = 0, night = false, over = false;
      if (name === "demon") { demon.on = true; demon.zoom = 1.42 - .34 * ramp(p, -.02, .125) + Math.min(.1, e * .01); demon.dolly = .1 + .3 * ramp(p, 0, .125); demon.focus = [.5, .42]; demon.ink = p > 0 ? 1 : clamp(ramp(1 - pins.duel.getBoundingClientRect().top / H, .1, .8), .02); if (p > .028) once(() => sound.say("raider")); if (p > .028) focus = .18 * ramp(p, .028, .05); }
      if (name === "eyes") {
        eyes.on = true; eyes.focus = [W < H ? .24 : .5, .62]; eyes.zoom = 1.08 + .5 * (1 - out(e / .4)) + Math.min(.16, e * .02); eyes.dolly = .12 + Math.min(.2, e * .03); eyes.shake = e < .3 ? jolt(14 * (1 - e / .3)) : [0, 0]; focus = .75 * (1 - out((e - .25) / .7)) + .12;
        once(() => { sound.play("whoosh"); });
        const show = p > .185; if (show && !duel.half) { duel.half = true; duel.at = e; if (fresh) { sound.play("draw"); setTimeout(() => { if (duel.shot === 1) sound.say("harsha"); }, 260); } } if (!show) duel.half = false;
        if (show) { const a = e - duel.at, u = out(a / .45); thumb.on = true; thumb.shake = [(1 - u) * W * .7, 0]; thumb.blur = (1 - u) * 260; thumb.zoom = 1.14 + a * .012; thumb.alpha = clamp(u * 3); thumb.lean = [.04 - out((a - .35) / .3) * .08, 0]; }
      }
      // The fight keeps its own time. Scrolling says which beat it may run to; scrolling back runs it backwards.
      const act = name === "fight" && fight; duel.stage.style.visibility = act ? "visible" : "hidden";
      if (act) {
        const u = clamp((p - shots[2][0]) / (shots[3][0] - shots[2][0])); let n = 0; while (n < beats.length - 1 && u >= beats[n + 1]) n++; const goal = fight.rests[n], was = duel.T, late = goal - was;
        if (seen) duel.T = late >= 0 ? Math.min(goal, was + dt * clamp(late / 2.6, 1, 2.3)) : Math.max(goal, was + dt * Math.min(-1, late * 2.4));
        const T = duel.T, now = fight.draw(T, clock); night = now.night; over = now.s > 8.9 || (now.hit?.s === 8.1 && now.age > .1); freeze = now.s >= 7.2 && now.s < 8.02 || (now.hit?.s === 8.1 && now.age < .72) ? 1 : 0;
        if (T > was && T - was < .3) { const met = (list, fn) => list.forEach((m) => { if (m.t > was && m.t <= T) fn(m); }); met(fight.hits, (m) => { if (m.s === 8.1) { sound.hush(); sound.play("slash"); } else sound.play("clash", { v: .35 + m.power * .75, pan: (m.x - 50) / 90 }, 60); }); met(fight.lands, (l) => sound.play("ground", { v: Math.min(1, l.power) }, 80)); fight.cuts.forEach((c, i) => { if (c > was && c <= T) sound.play(i < 7 ? "leap" : "draw", {}, 60); }); if (was < fight.when(1.22) && T >= fight.when(1.22)) sound.play("whoosh"); }
        on(duel.forever, now.s > 9);
      } else on(duel.forever, false);
      if (name === "mask") { mask.on = true; const u = out((e - .35) / 1.1); mask.split = e > .35 ? 1.5 + u * Math.min(W, H) * .055 + Math.min(14, e * 1.5) : 0; mask.zoom = 1.12 + Math.min(.1, e * .016); mask.shake = e > .3 && e < .6 ? jolt(12) : [0, 0]; if (e > .33) once(() => sound.play("crack")); }
      duel.subs.forEach((el) => { const [a, b] = el.dataset.sub.split(",").map(Number); on(el, seen && !act && p >= a && p < b); }); duel.kana.forEach((el) => on(el, seen && (el.dataset.kana === "slash" ? act && duel.T > fight.when(8.1) + .1 && duel.T < fight.when(8.1) + .72 : name === "mask" && e > .35)));
      return { live: seen, freeze, focus, name, over, flat: act, night };
    },
    // Five towns. He drags each one in behind him, throws the parcel, and it opens.
    five({ p, near, live: seen, y }, dt) {
      const n = stops.length, at = p * n, narrow = W < H; let given = 0, dash = 0;
      const edges = stops.map((_, i) => { const s = at - i; return s <= 0 ? 0 : lerp(-.12, 1.35, clamp(s / .24)) * W; });
      stops.forEach((d, i) => {
        const s = at - i, edge = edges[i], next = i < n - 1 ? edges[i + 1] : 0, thrown = s > .29; if (thrown) given++;
        const shown = near && s > 0 && (i === n - 1 || at - i - 1 < .24); d.place.on = shown; d.el.style.visibility = shown ? "" : "hidden";
        if (thrown && d.t < 0) { d.t = seen && s < .6 ? 0 : 1.4; if (!d.t) sound.play("throw", {}, 200); } if (!thrown && d.t >= 0) d.t = -1;
        if (d.t >= 0) d.t += dt; const landed = d.t > .52; if (landed && !d.landed && seen && d.t < 1) { const r = d.thumb.rect; air.petals(r[0] + r[2] / 2, r[1] + r[3] / 2, 34); sound.play(["cloth", "slide", "fan", "fold", "cloth"][i], {}, 200); d.push = 1; } d.landed = landed;
        d.u = clamp(d.u + (landed ? dt / 1.15 : -dt / .4)); d.thumb.on = shown && d.u > 0; if (!shown) { on(d.seal, false); return; }
        const dir = i % 2 ? -1 : 1; d.place.wipe = edge < W * 1.3 ? [1, edge, 1, W * .22] : [0, 0, 0, 0]; d.place.zoom = narrow ? 1.06 : 1.12; d.place.focus = [narrow ? clamp(d.place.home + dir * (s - .5) * .22) : .5 + dir * (s - .5) * .46, .5]; d.place.dolly = .03 + s * .13; d.place.lean = [0, 0];
        d.place.lit = lerp(.7, 1, ramp(d.u, .1, .9)); d.place.hustle = 1 + ramp(d.u, 0, 1) * .5;
        const u = d.kind === 3 ? ramp(d.u, 0, .95) : 1 - (1 - d.u) ** (d.kind === 2 ? 2 : 3); d.thumb.reveal = [d.kind === 1 ? 0 : [0, 0, 1, 2, 3, 4][d.kind], d.kind === 1 ? 1 : Math.min(1, u)]; d.thumb.ink = 1; d.thumb.bloom = 1; d.thumb.zoom = 1.12 - .1 * u;
        // Something set down swings, and settles.
        d.push *= Math.exp(-dt * 1.6); d.swing = Math.sin(clock * 5.2) * d.push * .035 + Math.sin(clock * 1.3 + i) * .0045; d.thumb.turn = d.kind === 1 || d.kind === 5 ? d.swing : d.swing * .4;
        const haul = d.kind === 1 ? (1 - back(d.u ** 1.7)) * H * .95 : 0; d.link.style.transform = `translate3d(0,${haul}px,0)`;
        d.kake.style.setProperty("--u", ramp(d.u, .25, 1)); d.kake.style.transform = `rotate(${(d.swing * -.8).toFixed(5)}rad)`; on(d.seal, d.u >= 1 && d.t > 2); if (d.t > 2 && !d.stamped && d.t < 2.4) { d.stamped = true; sound.play("seal", {}, 200); } if (d.t < 0) d.stamped = false;
        // The next man through takes the words with him, torn along the same dry edge.
        const cut = next > -W * .1 && next !== 0 ? (next + H * (narrow ? .06 : .14)) / W * 100 : 0; d.front.style.clipPath = cut > 0 ? `polygon(${TEETH.map(([yy, dx]) => `${(cut + dx).toFixed(2)}% ${yy.toFixed(1)}%`).join(",")},130% 110%,130% -10%)` : ""; d.front.style.pointerEvents = d.u > .6 && cut < 5 ? "auto" : "none"; d.front.style.opacity = ramp(d.u, 0, .15);
        // The town's one word, written over it as he leaves, then hung up with the rest.
        if (s > .16 && d.w < 0) d.w = s > .5 ? 9 : 0; if (s < .1) d.w = -1;
        if (d.w >= 0) {
          const slot = slots.find((g) => g.el === d.glyph), own = brushFor(slot), a = d.w; d.w += dt; bigBrush(d); const v = d.brush.version, begun = d.brush.write(a / (.5 + own.count * .075)); if (d.brush.version !== v) ink.make(d.name, d.brush.canvas); if (a < 2) scratch(d.brush, begun, W / 2, 1.3);
          const fly = ramp(d.t, .42, 1.05), r = own.canvas.getBoundingClientRect(), big = Math.min(H * .78, W * .92); own.write(1); own.canvas.style.opacity = fly >= 1 ? 1 : 0;
          if (fly < 1) { const size = lerp(big, r.width, fly); ink.piece(d.name, lerp(W / 2, r.left + r.width / 2, fly), lerp(y + H * .47, r.top + r.height / 2, fly) - Math.sin(fly * Math.PI) * H * .06, size, size, { tint: [.07, .07, .07, fly * fly * fly], turn: Math.sin(fly * Math.PI) * -.18 }); }
        }
        // The parcel, end over end.
        if (d.t >= 0 && d.t < .6) { const r = d.thumb.rect, a = clamp(d.t / .52), size = H * .2, tx = r[0] + r[2] / 2, ty = y + H * .5; ink.piece(prop("parcel"), lerp(-size, tx, a), lerp(y + H * .8, ty, a) - Math.sin(a * Math.PI) * H * .3, size * (1 + a * .5), size * .78 * (1 + a * .5), { turn: a * 9, smear: .1 * (1 - a), alpha: 1 - ramp(d.t, .5, .6) }); }
        if (d.kind === 1 && d.u > 0) { const r = d.thumb.rect; ink.piece("blank", r[0] + r[2] / 2, y - 10, Math.max(4, H * .008), Math.max(0, r[1] - y + 14), { anchor: [.5, 0], tint: [.07, .07, .07, 1] }); }
        if (edge > 0 && edge < W * 1.34 && s < .24) { const size = H * (narrow ? .42 : .66), x = edge - size * .16; dash = Math.max(dash, Math.sin(clamp(s / .24) * Math.PI)); steps(duel, runner(x, y + H * .985, size, edge * 1.35 + i * 500 + (clock % 100) * W * .1, { smear: .02 + clamp(Math.abs(speed) / 6000) * .12 }), x); }
      });
      return { live: seen, given, dash };
    },
    ride({ p, live: seen, near, y }, dt) {
      if (!near) return; const fast = clamp(Math.abs(speed) / 2600), narrow = W < H;
      ride.focus = [narrow ? .6 : .56 + Math.sin(clock * .23) * .03, .46]; ride.zoom = 1.12 + fast * .06 + Math.sin(clock * .31) * .025; ride.shake = [Math.sin(clock * 3.7) * 5 + fast * 26, Math.sin(clock * 41) * (.9 + fast * 2.6)]; ride.hustle = 1 + fast * 1.4; ride.spin = 1; ride.gust = 3.2 + fast * 1.5;
      const wide = track.scrollWidth, was = photos.x ?? 0, x = lerp(W * .92, -wide + W * .3, clamp(p / .97)); photos.x = x; track.style.transform = `translate3d(${x}px,0,0)`;
      // The prints are pegged to a line, and the bike's draught catches them.
      photos.forEach((ph) => { const pull = clamp((x - was) / Math.max(dt, .008) * -.00011, -.3, .3) + Math.sin(clock * 1.9 + ph.i * 1.3) * .022; ph.v += ((pull - ph.a) * 60 - ph.v * 5) * dt; ph.a += ph.v * dt; ph.q.turn = clamp(ph.a, -.35, .35); });
      return seen;
    },
    arms({ p, near }) { if (!near) return; const fast = clamp(Math.abs(speed) / 2600); arms.zoom = 1.04 + p * .34; arms.focus = [.495, .56]; arms.hustle = .8 + fast * 1.6; arms.shake = [Math.sin(clock * .9) * 6, Math.sin(clock * 37) * .7]; real.ink = ramp(p, .4, .84); real.on = p > .39; real.zoom = 1.24 - .16 * ramp(p, .4, 1); real.focus = [.46, .5]; on(realSay, p > .76); },
    moon({ p, near, live: seen }) {
      if (!near) return; const narrow = W < H; moon.zoom = lerp(1.95, narrow ? 1.12 : 1.36, ramp(p, 0, .7)) + Math.sin(clock * .2) * .012; moon.dolly = lerp(.3, .04, ramp(p, 0, .7)); moon.focus = [narrow ? .5 : lerp(.5, .3, ramp(p, .1, .75)), lerp(.55, .47, ramp(p, 0, .7))]; on(end, p > .42);
      // Lanterns set on the water, going out with the tide. One for each parcel, and a few for the road.
      if (moon.rect && ink.size(moon.src)) for (let i = 0; i < 9; i++) { const life = ((clock * .011 + i / 9) % 1), far = 1 - (1 - life) ** 1.6, side = i % 2 ? 1 : -1, u = .5 + side * lerp(.34 + (i % 3) * .07, .07 + (i % 4) * .05, far) + Math.sin(clock * .5 + i * 2) * .004, v = lerp(.93, .583, far), at = spot(moon, u, v); if (!at) continue; const size = at[2] * lerp(.052, .008, far), fade = clamp(life * 8) * clamp((1 - life) * 7), bob = Math.sin(clock * 1.7 + i * 1.9); [[0, .95], [1, .2]].forEach(([flip, a]) => ink.piece(prop("lantern"), at[0], at[1] + (flip ? size * .2 : 0) + bob * size * .03, size * .62, size * (flip ? 1.5 : 1.24), { after: moon, anchor: [.5, flip ? 0 : .98], cell: flip ? [0, .92, 1, -.8] : [0, .1, 1, .82], turn: bob * .06, alpha: fade * a, mode: flip ? 2 : 0, seed: i })); }
      if (seen && clock > (this.next || 0)) { this.next = clock + 14; air.flock(5, W, H * .12, H * .3, -1); }
    }
  };
  stops.forEach((d) => { d.place.home = d.place.focus[0]; });

  return {
    ink, air, resize, scenes, duel, stops,
    ready: () => ink.ready([art("pass")]) === 1 && !!ink.load(STAND, true).tex && !!ink.load(BRIDGE, true).tex && !!ink.load(RUN, true).tex,
    warm() { ["torii", "bamboo", "hills", "pines", "mist", "parcel", "lantern"].forEach((n) => ink.load(prop(n), true));
      // Load the brushes a few at a time, so none of it lands in one frame.
      const jobs = [skyward, ...slots.map((d) => () => brushFor(d)), stagehand, ...stops.map((d) => () => bigBrush(d))], next = () => { const job = jobs.shift(); if (!job || !canvas.isConnected) return; job(); setTimeout(next, 70); }; setTimeout(next, 200);
      // The five towns all come up at once, so fetch them while he's still on the bridge. Phones fetch them on the way.
      if (W > 900) stops.forEach((d) => { ink.load(d.place.src); ink.load(d.thumb.src); }); },
    frame(time, dt, velocity) {
      speed += (velocity - speed) * (1 - Math.exp(-dt * 9)); beat = Math.floor(time * 12); clock += dt; eye[0] += (point[0] * .034 - eye[0]) * (1 - Math.exp(-dt * 3)); eye[1] += (point[1] * .022 - eye[1]) * (1 - Math.exp(-dt * 3));
      ink.pace(dt); ink.measure(); const at = {}; for (const n in pins) at[n] = through(n);
      scenes.hello(at.hello, dt); const rolling = scenes.scroll(at.scroll, dt); scenes.reel(at.reel); const bout = scenes.duel(at.duel, dt), five = scenes.five(at.five, dt), riding = scenes.ride(at.ride, dt); scenes.arms(at.arms); scenes.moon(at.moon);
      ink.measure();

      ink.plates.forEach((q) => { if (!q.auto || q.kind || !q.rect || roll.panels.includes(q)) return; if (q.el.dataset.plate === "panel") { const mid = (q.rect[1] + q.rect[3] / 2) / H - .5; q.ink = ramp(q.rect[1], H * .96, H * .42); q.lean = [0, clamp(mid, -1, 1) * .05]; q.dolly = .16 * ramp(q.rect[1], H, -H * .2); } });
      words.forEach((el) => { const r = el.getBoundingClientRect(); if (r.height) on(el, r.top < H * .88 && r.bottom > -80 && r.left < W * .86); });

      heads.forEach((h) => {
        const r = h.stroke.rect, up = r[1] < H * .82 && r[1] + r[3] > 0; if (!up) h.stroke.ink = r[1] < 0 ? 1 : 0;
        const size = Math.min(280, Math.max(130, W * .17)), first = h.x < W && h.stroke.ink < 1, pace = dt * (first ? Math.max(W * 1.05, size * 4) : size * 2.15); if (!up) { h.live = false; return; } if (!h.live) { h.live = true; h.x = h.stroke.ink < 1 ? -size * .4 : -size; h.dist = 0; if (h.stroke.ink < 1) sound.play("brush", { v: 1.6 }, 300); air.flock(4, -40, r[1] - H * .05, H * .22, 1); }
        h.x += pace; h.dist += pace; if (first) h.stroke.ink = h.x >= W ? 1 : Math.max(h.stroke.ink, clamp((h.x - r[0]) / r[2] * 1.02 + .02)); if (h.x > W + size * 3) h.x = -size; if (h.x < W + size) steps(h, runner(h.x, r[1] + r[3] * .13, size, h.dist, { smear: first ? .12 : 0, shade: h.dark ? 2 : 1 }), h.x);
      });
      slots.forEach((d) => {
        if (d.town) return; if (d.moon) { const at = moon.rect && spot(moon, .497, .375); if (!at) return; const size = at[2] * .15, base = holds.moon.getBoundingClientRect(); d.el.style.cssText = `width:${size}px;height:${size}px;transform:translate3d(${at[0] - size * .47 - base.left}px,${at[1] - size / 2 - base.top}px,0)`; }
        const r = d.el.getBoundingClientRect(), near = r.bottom > -40 && r.top < H + 40 && r.right > -40 && r.left < W + 40, go = d.moon ? at.moon.p > .5 : r.top < H * .74 && r.left < W * .84; if (!near) { if (d.t) { d.t = 0; d.g.write(0); on(d.el, false); } return; }
        if (go || d.t > 0) { const g = brushFor(d), len = .45 + g.count * .11; d.t += dt; if (d.t < len + .5) scratch(g, g.write(d.t / len), r.left + r.width / 2); on(d.el, d.t > len); }
      });
      const left = stops.length - five.given; if (left !== parcels) { parcels = left; onParcels(left); }
      photos.forEach((ph) => { const x = ph.q.rect[0] + ph.q.rect[2] / 2; ph.q.ink = 1; if (ph.q.seen && x < W * .8) ph.t += dt; else if (x > W * 1.05) ph.t = 0; ph.q.bloom = ramp(ph.t, 0, 1.3); });

      // Which chapter's in front of us, and what colour the words over it should be.
      let i = 0; places.forEach((el, n) => { if (el.getBoundingClientRect().top < H * .5) i = n; });
      if (i !== here) { here = i; onHere(i); }
      const lines = bands.map(({ el, tone }) => [el.getBoundingClientRect().top, el.dataset.pin === "scroll" && at.scroll.p >= 1 ? 0 : tone]); let top = 0, mid = 0; lines.forEach(([y, t]) => { if (y < 40) top = t; if (y < H * .5) mid = t; });
      const forced = at.hello.live ? (at.hello.p > .53 ? "11" : "00") : at.scroll.live ? (at.scroll.p > .97 || at.scroll.p < .05 ? "00" : "01") : at.arms.live || at.five.live ? "00" : at.ride.live ? "11" : bout.live && bout.flat ? (bout.night ? "00" : "11") : null, key = (forced || top + "" + mid) + (at.hello.live || at.five.live ? "0" : lines.filter(([y]) => y < H - 30).at(-1)?.[1] ?? 0); if (key !== tones) { tones = key; onTone(key); }

      // The rain thins out with every delivery, and stops with the last.
      const inReel = at.reel.live, tunnel = at.hello.live && at.hello.p > .53, rain = bout.live ? (bout.flat ? (bout.freeze ? .25 : 1) : 1.5) : i === 0 ? (tunnel ? .4 : 1.1) : i === 1 ? .3 : i === 2 ? (inReel ? 0 : .35) : i === 3 ? .75 * left / stops.length : 0, hurry = clamp(Math.abs(speed) / 3400);
      air.set({ rain, wind: bout.live ? .34 : .22, ink: bout.live && bout.flat ? (bout.night ? 0 : 1) : !bout.live && !five.live && mid && (i > 0 || tunnel) ? 1 : 0, sparks: inReel ? 1 : 0, speed: riding ? .3 + clamp(Math.abs(speed) / 3000) * .7 : bout.live && bout.flat ? 0 : (five.live ? five.dash * .75 : tunnel ? hurry * .5 : 0), focus: bout.live ? bout.focus : 0, freeze: 0, cx: .5, cy: bout.name === "eyes" ? .25 : .45, petals: i > 3 ? .5 : tunnel ? 1 : 0 });
      air.frame(time, dt, velocity);
      sound.set({ music: bout.live ? "duel" : (i === 3 && !left) || i > 3 ? "rest" : "walk", rain: rain * (inReel ? .3 : 1), freeze: bout.freeze, bike: riding ? 1 : at.arms.live ? (1 - at.arms.p) * .5 : 0, load: riding ? .35 + clamp(Math.abs(speed) / 2600) * .65 : 0 });
      ink.plates.forEach((q) => { if (q.live && q.seen && q.on) live(q, time, dt, eye); });
      return ink.draw(time, window.scrollY, lines.filter(([, t], n) => !n || t !== lines[n - 1][1]).slice(0, 9));
    },
    dispose() { window.removeEventListener("pointermove", look); ink.dispose(); }
  };
}
