/*
  The director. Every frame it reads where each scene is on the screen, and tells
  the paper (ink.js), the air (weather.js) and the sound (sound.js) what to do.
  Pinned scenes run on how far you've scrolled through them; anything that ought to
  land with a hit (a sword, a seal, a parcel opening) runs on its own clock.
*/
import { createInk } from "./ink";
import { createWeather } from "./weather";
import { art, shots } from "./content";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const out = (t) => 1 - (1 - clamp(t)) ** 4;
const PALE = [.86, .855, .84], BLACK = [.055, .055, .055];

export function createDirector(root, { ink: canvas, air: airCanvas, sound, onHere, onParcels, onClip, onTone }) {
  const $ = (q, from = root) => from.querySelector(q), $$ = (q, from = root) => [...from.querySelectorAll(q)];
  const ink = createInk(canvas), air = createWeather(airCanvas);
  let W = 1, H = 1, beat = 0, parcels = -1, here = -1, clip = -1, tones = "", speed = 0;
  const plate = {};
  const put = (el, options = {}) => { const q = ink.add(el, el.dataset.art || null, options); if (el.dataset.name) plate[el.dataset.name] = q; q.auto = !el.dataset.name; return q; };
  const on = (el, yes) => { const v = String(!!yes); if (el && el.dataset.on !== v) el.dataset.on = v; };

  // Plates are painted in the order they're added.
  $$("[data-plate]").forEach((el) => {
    const kind = el.dataset.plate, dark = el.closest("[data-tone]")?.dataset.tone === "0", line = dark ? PALE : BLACK, focus = el.dataset.focus?.split(",").map(Number) || [.5, .5];
    if (kind === "stroke") put(el, { kind: 1, line, ink: 0, rough: 14 });
    else if (kind === "full") put(el, { focus, rough: 12, line });
    else if (kind === "shot") put(el, { focus, rough: 9, border: 0, line: BLACK, on: false });
    else { const c = el.dataset.cut?.split(",").map(Number) || [0, 0, 0, 0]; put(el, { focus, cut: c, rough: 7, border: 5, line, ink: 0, zoom: 1.12, origin: [.25 + Math.random() * .5, .3 + Math.random() * .4], bloom: kind === "photo" ? 0 : 1 }); }
  });
  const pass = plate.pass, stage = plate.stage, ride = plate.ride, arms = plate.arms, real = plate.real, moon = plate.moon;
  if (pass) Object.assign(pass, { flow: 1, zoom: 1.05, boil: .4 });
  if (stage) stage.boil = .45;
  if (moon) Object.assign(moon, { water: .575, boil: .3 });
  if (real) Object.assign(real, { ink: 0, origin: [.5, .62], boil: 0 });

  const bands = $$("[data-tone]").map((el) => ({ el, tone: Number(el.dataset.tone) }));
  const places = $$("[data-chapter]"), heads = $$(".suf-chapter").map((el) => ({ el, stroke: ink.plates.find((q) => q.el === $("[data-plate='stroke']", el)), run: $(".suf-run", el), x: -1, frame: -1, live: false, was: 0 }));
  const drops = $$(".suf-drop").map((el, i) => ({ el, i, place: ink.plates.find((q) => q.el === $(".suf-place", el)), thumb: ink.plates.find((q) => q.el === $(".suf-thumb-plate", el)), seal: $(".suf-seal", el), done: false, t: 0 }));
  const photos = $$("[data-plate='photo']").map((el) => ({ q: ink.plates.find((q) => q.el === el), t: 0 }));
  const words = $$("[data-words]"), pins = Object.fromEntries($$("[data-pin]").map((el) => [el.dataset.pin, el]));
  const hello = { name: $(".suf-name"), lede: $(".suf-lede"), bridge: $(".suf-bridge"), man: $(".suf-man"), say: $(".suf-hello-say"), front: $(".suf-front") };
  const reel = { stage: $(".suf-stage"), cards: $$(".suf-card"), cap: $(".suf-caption") };
  const duel = { white: $(".suf-white"), subs: $$("[data-sub]"), kana: $$("[data-kana]"), man: $(".suf-white img"), shot: -1, t: 0, cut: false };
  const track = $(".suf-track"), end = $(".suf-end"), realSay = $(".suf-real");

  // The near bridge ends in the same torn paper as the rest.
  if (hello.front) { const n = 70, pts = ["0% 0%", "100% 0%"]; for (let i = n; i >= 0; i--) pts.push(`${(i / n * 100).toFixed(2)}% calc(100% - ${(3 + Math.random() * 11).toFixed(1)}px)`); hello.front.style.clipPath = `polygon(${pts.join(",")})`; }

  const through = (name) => { const r = pins[name]?.getBoundingClientRect(); if (!r) return { p: 0, live: false, near: false }; const p = clamp(-r.top / Math.max(1, r.height - H)); return { p, live: r.top <= H * .5 && r.bottom >= H * .5, near: r.top < H && r.bottom > 0 }; };
  const resize = () => { ink.resize(); air.resize(); W = canvas.clientWidth; H = canvas.clientHeight; };

  const scenes = {
    hello({ p, near }) {
      if (!near) return; const go = ramp(p, 0, 1);
      pass.zoom = 1.05 + go * .24; pass.focus = [W < H ? .3 : .5, .42 + go * .12]; pass.shake = [0, 0];
      hello.name.style.transform = `translate3d(0,${-p * H * .34}px,0) scale(${1 - p * .12})`; hello.name.style.opacity = hello.lede.style.opacity = 1 - ramp(p, .16, .42);
      hello.lede.style.transform = `translate3d(0,${-p * H * .5}px,0)`; hello.lede.style.visibility = p > .42 ? "hidden" : "";
      const breathe = Math.floor(beat / 3) % 2 ? .35 : 0;
      hello.bridge.style.transform = `scale(${1 + go * .55}) translate3d(0,${go * 5}%,0)`;
      hello.man.style.transform = `translate3d(${-go * W * (W < H ? .06 : .16)}px,${go * H * .1 + breathe}px,0) scale(${1 + go * .5})`;
      on(hello.say, p > .4 && p < .93);
    },
    reel({ p, near }) {
      if (!near) return; const inn = ramp(p, .0, .1) * (1 - ramp(p, .955, 1)), narrow = W < H, base = narrow ? Math.max(W * 2.2, H * 1.35) : Math.max(W, H * 1.778), close = narrow ? W * .9 / .2993 : Math.min(W * .5, H * .92) / .2993;
      const width = lerp(base, Math.max(base, close), inn); reel.stage.style.width = width + "px"; reel.stage.style.transform = `translate(-50%,${lerp(-50, -39.5, inn)}%)`; reel.stage.style.top = lerp(50, narrow ? 42 : 43, inn) + "%";
      stage.lit = .93 + .07 * (.5 + .5 * Math.sin(beat * .9)) * (beat % 5 ? 1 : .6);
      const n = reel.cards.length, at = clamp((p - .1) / .84) * n, now = p < .07 ? -1 : Math.min(n - 1, Math.floor(at));
      reel.cards.forEach((card, i) => { const u = i < now ? 1 : i === now && now < n - 1 ? ramp(at - now, .8, 1) : 0; card.style.transform = `translate3d(${-u * 104}%,0,0) rotate(${-u * 1.4}deg)`; card.style.visibility = i < now - 0 || i > now + 1 ? "hidden" : ""; });
      if (now !== clip) { if (clip >= 0 && now >= 0) sound.play("card", {}, 200); clip = now; onClip(now); reel.cards.forEach((card, i) => $$("video", card).forEach((v) => { if (i === now || i === now + 1) { if (v.preload !== "auto") v.preload = "auto"; } if (i === now) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); })); }
      on(reel.cap, now >= 0 && p < .97);
    },
    duel({ p, live, near }, dt) {
      let k = -1; if (near) { k = 0; while (k < shots.length - 1 && p >= shots[k + 1][0]) k++; if (!live) k = p > .5 ? shots.length - 1 : 0; }
      if (k !== duel.shot) { duel.forward = k > duel.shot; duel.shot = k; duel.t = 0; duel.cut = false; duel.half = false; }
      duel.t += dt; const e = duel.t, name = shots[k]?.[1], jolt = (a) => [(Math.random() - .5) * a, (Math.random() - .5) * a], { demon, eyes, thumb, slash, still, mask } = plate, fresh = live && duel.forward;
      [demon, eyes, thumb, slash, still, mask].forEach((q) => { q.on = false; });
      const once = (fn) => { if (!duel.cut && live) { duel.cut = true; if (duel.forward) fn(); } };
      let focus = 0, freeze = 0;
      if (name === "demon") { demon.on = true; demon.zoom = 1.34 - .3 * ramp(p, -.02, .17); demon.focus = [.5, .42]; demon.ink = p > 0 ? 1 : clamp(ramp(1 - pins.duel.getBoundingClientRect().top / H, .1, .8), .02); if (p > .035) once(() => sound.say("raider")); if (p > .035) focus = .18 * ramp(p, .035, .06); }
      if (name === "eyes") {
        eyes.on = true; eyes.focus = [W < H ? .24 : .5, .62]; eyes.zoom = 1.06 + .5 * (1 - out(e / .4)) + Math.min(.12, e * .012); eyes.shake = e < .3 ? jolt(14 * (1 - e / .3)) : [0, 0]; focus = .75 * (1 - out((e - .25) / .7)) + .12;
        once(() => { sound.play("whoosh"); });
        const show = p > .28; if (show && !duel.half) { duel.half = true; duel.at = e; if (fresh) { sound.play("draw"); setTimeout(() => { if (duel.shot === 1) sound.say("harsha"); }, 260); } } if (!show) duel.half = false;
        if (show) { const u = out((e - duel.at) / .45); thumb.on = true; thumb.pan = [0, 0]; thumb.shake = [(1 - u) * W * .7, 0]; thumb.blur = (1 - u) * 260; thumb.zoom = 1.12 + (e - duel.at) * .008; thumb.alpha = clamp(u * 3); }
      }
      if (name === "draw") { const u = out(e / .5); duel.man.style.transform = `scale(${1.5 - .42 * u + Math.min(.1, e * .02)})`; focus = 1; air.now.cx = .5; air.now.cy = .5; once(() => sound.play("whoosh")); }
      if (name === "slash") {
        slash.on = true; const u = out((e - .1) / .8); slash.zoom = 1.5 - .4 * u + Math.min(.08, e * .01); slash.invert = e < .13 ? 1 : 0; slash.shake = e < .5 ? jolt(46 * (1 - e / .5)) : [0, 0]; slash.blur = e < .3 ? 120 * (1 - e / .3) : 0; focus = .7 * (1 - out((e - .2) / .9));
        once(() => { sound.hush(); sound.play("slash"); air.slash(-.1, .92, 1.1, .1); });
      }
      if (name === "still") { still.on = true; still.zoom = 1.1 + .1 * ramp(p, .66, .83); still.focus = [.42, .5]; freeze = live ? 1 : 0; }
      if (name === "mask") { mask.on = true; const u = out((e - .35) / 1.1); mask.split = e > .35 ? 1.5 + u * Math.min(W, H) * .055 : 0; mask.zoom = 1.12 + Math.min(.08, e * .012); mask.shake = e > .3 && e < .6 ? jolt(12) : [0, 0]; if (e > .33) once(() => sound.play("crack")); }
      on(duel.white, name === "draw" && live); duel.subs.forEach((el) => { const [a, b] = el.dataset.sub.split(",").map(Number); on(el, live && p >= a && p < b); }); duel.kana.forEach((el) => on(el, live && el.dataset.kana === name && (name !== "mask" || e > .35) && (name !== "still" || e > .7)));
      return { live, freeze, focus, name };
    },
    ride({ p, live, near }) {
      if (!near) return; const jig = beat % 2 ? 1 : -1, fast = clamp(Math.abs(speed) / 2600);
      ride.focus = [W < H ? .6 : .56, .46]; ride.zoom = 1.07 + fast * .05; ride.shake = [Math.sin(beat * .31) * 7 + fast * 26, jig * (1.2 + fast * 3.4)]; ride.blur = 10 + fast * 90;
      const wide = track.scrollWidth; track.style.transform = `translate3d(${lerp(W * .92, -wide + W * .3, clamp(p / .97))}px,0,0)`;
      return live;
    },
    arms({ p, near }) { if (!near) return; arms.zoom = 1.02 + p * .3; arms.focus = [.495, .56]; real.ink = ramp(p, .34, .8); real.on = p > .33; real.zoom = 1.2 - .14 * ramp(p, .34, 1); real.focus = [W < H ? .46 : .46, .5]; on(realSay, p > .72); },
    moon({ p, near }) { if (!near) return; const narrow = W < H; moon.zoom = lerp(1.95, narrow ? 1.12 : 1.36, ramp(p, 0, .7)); moon.focus = [narrow ? .5 : lerp(.5, .3, ramp(p, .1, .75)), lerp(.55, .47, ramp(p, 0, .7))]; on(end, p > .42); }
  };

  return {
    ink, air, resize, scenes, duel,
    ready: () => ink.ready([art("pass")]) === 1,
    frame(time, dt, velocity) {
      speed += (velocity - speed) * (1 - Math.exp(-dt * 9)); beat = Math.floor(time * 12);
      const at = {}; for (const n in pins) at[n] = through(n);
      scenes.hello(at.hello); scenes.reel(at.reel); const fight = scenes.duel(at.duel, dt), riding = scenes.ride(at.ride); scenes.arms(at.arms); scenes.moon(at.moon);
      ink.pace(dt); ink.measure();

      // Panels soak in as they come up the page, and drift a little behind their frames.
      ink.plates.forEach((q) => { if (!q.auto || q.kind || !q.rect) return; const mid = (q.rect[1] + q.rect[3] / 2) / H - .5; if (q.el.dataset.plate === "panel") { q.ink = Math.max(q.ink * .0, ramp(q.rect[1], H * .96, H * .42)); q.pan = [0, clamp(mid, -1, 1) * .06]; } });
      words.forEach((el) => { const r = el.getBoundingClientRect(); if (r.height) on(el, r.top < H * .86 && r.bottom > -80); });

      heads.forEach((h) => {
        const r = h.stroke.rect, up = r[1] < H * .82 && r[1] + r[3] > 0; h.stroke.ink = ramp(r[1], H * .95, H * .45);
        if (!up) { if (h.live) { h.live = false; h.x = -1; h.run.style.visibility = "hidden"; } return; }
        const tall = h.run.offsetHeight || 1; if (!h.live) { h.live = true; h.x = -tall * 1.1; h.run.style.visibility = ""; }
        if (h.x > W + tall) return; h.x += dt * tall * 2.15; const f = Math.floor(h.x / (tall * 1.75) * 8 + 80) % 8; h.run.style.transform = `translate3d(${h.x}px,0,0)`;
        if (f !== h.frame) { h.frame = f; h.run.style.backgroundPosition = `${f / 7 * 100}% 0`; if (f % 4 === 0 && h.x > 0 && h.x < W) sound.play("step", { pan: h.x / W * 1.6 - .8 }, 90); }
      });

      let given = 0;
      drops.forEach((d) => {
        const r = d.thumb.rect, seen = r[1] < H * .6, gone = r[1] > H * .98;
        d.thumb.ink = ramp(r[1], H * 1.0, H * .66);
        if (seen && !d.done) { d.done = true; d.t = 0; if (r[1] > -H * .5) { sound.play("cloth", {}, 300); air.petals(r[0] + r[2] * .5, r[1] + r[3] * .4, 30); } }
        if (gone && d.done) { d.done = false; d.stamped = false; on(d.seal, false); }
        if (d.done) { d.t += dt; given++; if (d.t > 1.15 && !d.stamped) { d.stamped = true; on(d.seal, true); if (d.place.rect[1] + d.place.rect[3] > 0) sound.play("seal", {}, 200); } }
        d.thumb.bloom = d.done ? ramp(d.t, .1, 2.3) : 0; d.place.lit = lerp(.5, 1, d.done ? ramp(d.t, .3, 1.8) : 0);
      });
      const left = drops.length - given; if (left !== parcels) { parcels = left; onParcels(left); }
      photos.forEach((ph) => { const x = ph.q.rect[0] + ph.q.rect[2] / 2; ph.q.ink = 1; if (ph.q.seen && x < W * .74) ph.t += dt; else if (x > W * 1.05) ph.t = 0; ph.q.bloom = ramp(ph.t, 0, 1.3); });

      // Which chapter's in front of us.
      let i = 0; places.forEach((el, n) => { if (el.getBoundingClientRect().top < H * .5) i = n; });
      if (i !== here) { here = i; onHere(i); }
      const lines = bands.map(({ el, tone }) => [el.getBoundingClientRect().top, tone]); let top = 0, mid = 0; lines.forEach(([y, t]) => { if (y < 40) top = t; if (y < H * .5) mid = t; });
      const inArms = at.arms.live, photo = inArms || at.ride.live; const key = (inArms ? 0 : at.ride.live ? 1 : top) + "" + (photo ? (inArms ? 0 : 1) : mid) + "" + (lines.filter(([y]) => y < H - 30).at(-1)?.[1] ?? 0) ; if (key !== tones) { tones = key; onTone(key); }

      // The rain thins out with every delivery, and stops with the last.
      const inReel = at.reel.live, rain = fight.live ? (fight.name === "draw" ? 0 : 1.5) : i === 0 ? 1.1 : i === 1 ? .55 : i === 2 ? (inReel ? 0 : .35) : i === 3 ? .75 * left / drops.length : 0;
      air.set({ rain, wind: fight.live ? .34 : .22, ink: !fight.live && mid && i > 0 ? 1 : 0, sparks: inReel ? 1 : 0, speed: riding ? .3 + clamp(Math.abs(speed) / 3000) * .7 : 0, focus: fight.live ? fight.focus : 0, freeze: fight.freeze ? 1 : 0, cx: .5, cy: fight.name === "eyes" ? .25 : .45 });
      air.frame(time, dt, velocity);
      sound.set({ music: fight.live ? "duel" : (i === 3 && !left) || i > 3 ? "rest" : "walk", rain: rain * (inReel ? .3 : 1), freeze: fight.freeze, bike: riding ? 1 : inArms ? (1 - at.arms.p) * .5 : 0, load: riding ? .35 + clamp(Math.abs(speed) / 2600) * .65 : 0 });
      return ink.draw(time, window.scrollY, lines.slice(0, 9));
    },
    dispose() { ink.dispose(); }
  };
}
