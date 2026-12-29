/*
  The sound of the flight. Two pieces of music that hand over at the edge of the world, rain
  made out of thousands of separate drops, the sea (and what it's like to be under it), the
  bike (the same working engine as in /voyage), and small things done with paper, cloth, wet
  ground and a very big brush. Nothing plays until the first press, and it all follows the
  site's sound switch.
*/
import { thumper } from "../voyage/engine/thumper.js";

const R = Math.random, MUSIC = ["long-rain", "after-rain"];

export function createSound(isOn, level = () => 1) {
  let ctx = null, out = null, noise = null, rain = null, bike = null, knobs = null, sea = null, air = null, gale = null, flame = null, wall = null, last = {}, alive = true;
  const tracks = {}, state = { music: null, rain: 0, bike: 0, load: 0, sea: 0, under: 0, wind: 0, fire: 0, wave: 0 };
  const set = (param, v, tau = .3) => param.setTargetAtTime(v, ctx.currentTime, tau);
  const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const gain = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };

  const buffer = (sec, fill) => { const b = ctx.createBuffer(2, ctx.sampleRate * sec, ctx.sampleRate); for (let c = 0; c < 2; c++) fill(b.getChannelData(c), ctx.sampleRate); return b; };
  const start = () => {
    if (!alive) return; if (ctx) { if (ctx.state !== "running" && isOn()) ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A();
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -5; limit.ratio.value = 10; limit.connect(ctx.destination); out = gain(0, limit);
    noise = buffer(2, (d) => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; });
    // Music and weather come through the air, or through the water. And the sea itself: slow, low noise.
    air = filter("lowpass", 18000, .3, out); sea = { gain: gain(0, out) }; sea.tone = filter("lowpass", 500, .4, sea.gain); { const s = ctx.createBufferSource(), swell = ctx.createOscillator(), depth = gain(.3, null), g = gain(.7, sea.tone); s.buffer = noise; s.loop = true; s.playbackRate.value = .37; s.connect(g); swell.frequency.value = .13; swell.connect(depth).connect(g.gain); swell.start(); s.start(); }
    // Wind past his ears: two bands of air that never blow quite alike.
    gale = { gain: gain(0, out) }; gale.low = filter("bandpass", 260, .5, gale.gain); { const s = ctx.createBufferSource(), high = filter("bandpass", 900, .8, gain(.3, gale.gain)), g = gain(.7, null), gust = ctx.createOscillator(), deep = gain(.3, null); s.buffer = noise; s.loop = true; s.playbackRate.value = .62; s.connect(g); g.connect(gale.low); g.connect(high); gale.high = high; gust.frequency.value = .21; gust.connect(deep).connect(g.gain); gust.start(); s.start(); }
    // Fire: a wide low roar that never holds still, with crackle over it.
    flame = { gain: gain(0, out) }; { const s = ctx.createBufferSource(), low = filter("lowpass", 420, .6, gain(1.1, flame.gain)), mid = filter("bandpass", 1150, .6, gain(.34, flame.gain)), g = gain(.75, null); s.buffer = noise; s.loop = true; s.playbackRate.value = .8; s.connect(g); g.connect(low); g.connect(mid); for (const [f, d] of [[11.3, .16], [6.7, .14]]) { const o = ctx.createOscillator(), a = gain(d, null); o.frequency.value = f; o.connect(a).connect(g.gain); o.start(); } s.start();
      const crack = buffer(3, (d, rate) => { for (let n = 0; n < 150; n++) { const at = Math.floor(R() * d.length), len = rate * (.002 + R() * .006), v = .15 + R() ** 3 * .8; let y = 0; for (let i = 0; i < len * 4; i++) { y += ((R() * 2 - 1) - y) * .5; d[(at + i) % d.length] += y * v * Math.exp(-i / len) * Math.min(1, i / 12); } } }), c = ctx.createBufferSource(); c.buffer = crack; c.loop = true; c.connect(gain(.42, flame.gain)); c.start(); }
    // A hill of water: deeper than the sea, and it leans on you.
    wall = { gain: gain(0, out) }; { const s = ctx.createBufferSource(), low = filter("lowpass", 230, .7, wall.gain), hiss = filter("bandpass", 2100, .5, gain(.13, wall.gain)); s.buffer = noise; s.loop = true; s.playbackRate.value = .45; s.connect(low); s.connect(hiss); wall.low = low; s.start(); }
    // Rain: a soft far-off roar, and over it every near drop landing by itself, some on earth, some on the umbrella.
    const wet = buffer(7, (d, rate) => {
      let low = 0, mid = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; low += (w - low) * .05; mid += (w - mid) * .35; d[i] = low * .34 + (mid - low) * .1; }
      for (let n = 0; n < 5200; n++) { const at = Math.floor(R() * d.length), size = R() ** 5, len = Math.floor(rate * (.0012 + size * .006)), v = .05 + size * .34, soft = .25 + R() * .5; let y = 0; for (let i = 0; i < len * 4; i++) { y += ((R() * 2 - 1) - y) * soft; d[(at + i) % d.length] += y * v * Math.exp(-i / len) * Math.min(1, i / 8); } }
      // Join the end to the start.
      const f = Math.floor(rate * .5); for (let i = 0; i < f; i++) { const u = i / f; d[d.length - f + i] = d[d.length - f + i] * (1 - u) + d[i] * u; }
    });
    rain = { gain: gain(0, air) }; rain.tone = filter("lowpass", 9000, .3, rain.gain); const s = ctx.createBufferSource(); s.buffer = wet; s.loop = true; s.loopStart = .5; s.loopEnd = 7; s.connect(rain.tone); s.start(); rain.source = s;
    for (const name of MUSIC) { const el = new Audio(`/media/sumi/${name}.mp3`); el.loop = true; el.preload = "auto"; const g = gain(0, air); ctx.createMediaElementSource(el).connect(g); tracks[name] = { el, g, on: false }; }
    bike = gain(0, filter("lowpass", 7000, .4, out));
    if (ctx.audioWorklet) {
      const text = `const thumper = ${thumper.toString()};registerProcessor("thumper", class extends AudioWorkletProcessor { static get parameterDescriptors() { return ["rpm", "load", "fuel"].map((name) => ({ name, defaultValue: 0, minValue: 0, maxValue: 9000, automationRate: "k-rate" })); } constructor() { super(); this.run = thumper(sampleRate); this.rest = 0; } process(_, [out], p) { const c = p.fuel[0] > .5 ? 1 : 0, o = out[0]; this.rest = c ? 0 : this.rest + 1; if (this.rest > 900) return true; for (let i = 0; i < o.length; i++) o[i] = this.run(p.rpm[0], p.load[0], c, 0); return true; } });`;
      const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
      ctx.audioWorklet.addModule(url).then(() => { if (!alive) return; const n = new AudioWorkletNode(ctx, "thumper", { numberOfInputs: 0, outputChannelCount: [1] }); n.connect(bike); knobs = n.parameters; }).catch(() => {}).finally(() => URL.revokeObjectURL(url));
    }
    apply();
  };

  // One brush of air. Everything small is made of these.
  const puff = ({ type = "bandpass", from, to = from, q = .8, at = 0, attack = .01, hold = .1, v = .2, pan = 0 }) => {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = gain(0), p = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1), f = filter(type, from, q, g); if (p.pan) p.pan.value = pan;
    s.buffer = noise; s.loop = true; s.playbackRate.value = .85 + R() * .3; s.connect(f); g.connect(p).connect(out); f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + hold);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + hold); s.start(t, R()); s.stop(t + attack + hold + .05);
  };
  const SOUNDS = {
    press: () => puff({ from: 1900, to: 1200, hold: .05, attack: .004, v: .08 }),
    // The seal: paper giving under a palm.
    seal: () => { puff({ type: "lowpass", from: 700, to: 240, hold: .16, attack: .02, v: .42 }); puff({ from: 1700, to: 900, hold: .09, at: .01, attack: .01, v: .1 }); },
    // One stroke of a loaded brush, and one of the brush that draws the road.
    brush: ({ v = 1, pan = 0 } = {}) => { const f = 1100 + R() * 700; puff({ from: f, to: f * .5, hold: .16 + R() * .1, attack: .03, q: .5, v: .26 * v, pan }); puff({ type: "highpass", from: 3600, hold: .12, at: .03, attack: .04, v: .08 * v, pan }); },
    // The wave coming down, and him coming up out of the well.
    wave: () => { puff({ type: "lowpass", from: 260, to: 1100, hold: .7, attack: .35, q: .5, v: .6, pan: .3 }); puff({ from: 1200, to: 260, hold: 2.2, at: .25, attack: .12, q: .35, v: .62 }); puff({ type: "highpass", from: 2600, hold: 1.5, at: .3, attack: .1, v: .13, pan: -.3 }); for (let i = 0; i < 14; i++) puff({ from: 500 + R() * 500, to: 900 + R() * 700, hold: .07, at: .9 + R() * 1.8, attack: .01, q: 5, v: .12, pan: R() - .5 }); },
    gush: () => { puff({ from: 420, to: 1700, hold: .5, attack: .1, q: .5, v: .5 }); puff({ type: "highpass", from: 2400, hold: 1.1, at: .06, attack: .08, v: .12 }); for (let i = 0; i < 12; i++) puff({ from: 1300 + R() * 1500, to: 700, hold: .04, at: .5 + R() * 1.2, attack: .004, q: 1.5, v: .08, pan: R() * 1.4 - .7 }); },
    splat: () => { puff({ type: "lowpass", from: 900, to: 180, hold: .2, attack: .006, v: .95 }); for (let i = 0; i < 6; i++) puff({ from: 1500 + R() * 900, to: 800, hold: .03, at: .05 + R() * .3, attack: .004, q: 1.4, v: .07, pan: R() - .5 }); },
    // Paper the size of a building, torn down the middle.
    rip: () => { puff({ type: "lowpass", from: 520, to: 130, hold: .5, attack: .01, v: 1.2 }); for (let i = 0; i < 16; i++) puff({ from: 1700 + R() * 2600, to: 900 + R() * 800, hold: .05 + R() * .09, at: i * .026 + R() * .03, attack: .004, q: .7, v: .5 * (1 - i / 20), pan: R() * 1.4 - .7 }); puff({ type: "highpass", from: 3200, hold: .9, at: .1, attack: .06, v: .17 }); },
    // A throat like a cave: breath, broken up slowly enough to hear it rattle.
    roar: () => { const t = ctx.currentTime, s = ctx.createBufferSource(), g = gain(0, out), rattle = gain(.55, g), lfo = ctx.createOscillator(), amt = gain(.45, rattle.gain), a = filter("bandpass", 210, 1.5, rattle), b = filter("bandpass", 620, 2.2, gain(.55, rattle)), c = filter("lowpass", 150, .8, gain(.9, rattle)); s.buffer = noise; s.loop = true; s.playbackRate.value = .5; [a, b, c].forEach((f) => s.connect(f)); lfo.type = "triangle"; lfo.frequency.setValueAtTime(34, t); lfo.frequency.linearRampToValueAtTime(19, t + 1.6); lfo.connect(amt); a.frequency.setValueAtTime(160, t); a.frequency.linearRampToValueAtTime(330, t + .35); a.frequency.linearRampToValueAtTime(140, t + 1.7); b.frequency.setValueAtTime(420, t); b.frequency.linearRampToValueAtTime(900, t + .4); b.frequency.linearRampToValueAtTime(380, t + 1.7); g.gain.linearRampToValueAtTime(2.3, t + .16); g.gain.setTargetAtTime(0, t + .8, .32); [s, lfo].forEach((n) => { n.start(t); n.stop(t + 2.6); }); },
    thunder: () => { puff({ from: 2600, to: 500, hold: .22, attack: .004, q: .4, v: .6 }); puff({ type: "lowpass", from: 520, to: 90, hold: 2.6, at: .05, attack: .05, v: 1.7 }); puff({ type: "lowpass", from: 280, to: 70, hold: 2.2, at: .7, attack: .5, v: 1.2, pan: -.4 }); },
    // Something much bigger than a dragon, breathing in and then out.
    growl: ({ v = 1 } = {}) => { puff({ type: "lowpass", from: 130, to: 320, hold: .7, attack: .9, q: 1, v: .9 * v }); const t = ctx.currentTime + .7, s = ctx.createBufferSource(), g = gain(0, out), rattle = gain(.5, g), lfo = ctx.createOscillator(), amt = gain(.5, rattle.gain), a = filter("bandpass", 120, 1.2, rattle), b = filter("bandpass", 380, 2, gain(.7, rattle)), c = filter("bandpass", 760, 3, gain(.25, rattle)); s.buffer = noise; s.loop = true; s.playbackRate.value = .34; [a, b, c].forEach((f) => s.connect(f)); lfo.type = "triangle"; lfo.frequency.setValueAtTime(17, t); lfo.frequency.linearRampToValueAtTime(10, t + 2.8); lfo.connect(amt); b.frequency.setValueAtTime(260, t); b.frequency.linearRampToValueAtTime(520, t + .9); b.frequency.linearRampToValueAtTime(210, t + 3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.8 * v, t + .5); g.gain.setTargetAtTime(0, t + 1.5, .55); [s, lfo].forEach((n) => { n.start(t); n.stop(t + 4.6); }); },
    // Sixty paper birds; one note, gone; a pencil that won't let it go; a button, all the way in.
    cranes: () => { for (let i = 0; i < 34; i++) puff({ from: 1500 + R() * 1700, to: 900, hold: .035, at: .1 + i * .045 + R() * .05, attack: .012, q: .9, v: .085 * (1 - i / 44), pan: R() * 1.6 - .8 }); puff({ from: 500, to: 1500, hold: .9, at: .1, attack: .3, q: .5, v: .12 }); },
    burnt: () => { puff({ type: "lowpass", from: 900, to: 260, hold: .3, attack: .03, v: .5, pan: R() - .5 }); for (let i = 0; i < 9; i++) puff({ from: 2000 + R() * 2400, hold: .02, at: R() * .4, attack: .003, q: 1.2, v: .16, pan: R() - .5 }); },
    pencil: () => { puff({ from: 2300 + R() * 700, to: 1700, hold: .07, attack: .012, q: 1.1, v: .15, pan: R() - .3 }); puff({ from: 2000 + R() * 500, to: 2600, hold: .06, at: .1, attack: .012, q: 1.1, v: .12, pan: R() - .3 }); },
    button: () => { puff({ type: "lowpass", from: 620, to: 260, hold: .1, attack: .012, v: .8 }); puff({ from: 1300, to: 800, hold: .04, attack: .004, v: .2 }); },
    // A gate going by overhead; paper; a parcel through the air.
    gate: ({ v = .4 } = {}) => { puff({ from: 420, to: 1300, hold: .16, attack: .09, q: .6, v: .216 * v, pan: -.25 }); puff({ from: 1200, to: 320, hold: .26, at: .1, attack: .05, q: .6, v: .203 * v, pan: .25 }); },
    throw: () => { puff({ from: 380, to: 1700, hold: .34, attack: .2, q: .7, v: .442, pan: -.35 }); puff({ from: 900, to: 420, hold: .16, at: .5, attack: .015, v: .272 }); },
    whoosh: () => { puff({ from: 260, to: 1500, hold: .55, attack: .28, q: .6, v: .4, pan: -.4 }); puff({ from: 1300, to: 260, hold: .7, at: .3, attack: .1, q: .6, v: .24, pan: .4 }); }
  };

  const apply = () => {
    if (!ctx) return; const on = isOn() && !document.hidden; set(out.gain, on ? level() : 0, .12);
    set(rain.gain.gain, .62 * state.rain ** .8, .7); set(air.frequency, state.under > .5 ? 480 : 18000, .18); set(gale.gain.gain, state.wind * .5 * (state.under > .5 ? .25 : 1), .22); set(gale.low.frequency, 190 + state.wind * 380, .3); set(gale.high.frequency, 700 + state.wind * 1300, .3); set(sea.gain.gain, Math.max(state.sea * .5, state.under * .62), .5); set(sea.tone.frequency, state.under > .5 ? 210 : 620, .3); set(rain.tone.frequency, 2600 + 7000 * Math.min(1, state.rain), .5);
    set(flame.gain.gain, state.fire * .85, state.fire > .5 ? .05 : .16); set(wall.gain.gain, state.wave * .95, .4); set(wall.low.frequency, 150 + state.wave * 260, .4);
    for (const name in tracks) { const t = tracks[name], live = on && state.music === name; set(t.g.gain, live ? .8 : 0, .9); if (live && !t.on) { t.on = true; clearTimeout(t.off); t.el.play().catch(() => { t.on = false; }); } else if (!live && t.on) { t.on = false; t.off = setTimeout(() => t.el.pause(), 3600); } }
    if (bike) { set(bike.gain, state.bike * .5, state.bike ? .25 : .6); if (knobs) { knobs.get("fuel").setValueAtTime(state.bike > .02 ? 1 : 0, ctx.currentTime); set(knobs.get("rpm"), state.bike > .02 ? 1300 + state.load * 3300 : 0, .22); set(knobs.get("load"), state.bike > .02 ? .16 + state.load * .6 : 0, .1); } }
  };
  return {
    start, state,
    set(to) { let changed = false; for (const k in to) if (typeof to[k] === "number" ? Math.abs(to[k] - state[k]) > .015 || (to[k] === 0 && state[k] !== 0) : to[k] !== state[k]) { state[k] = to[k]; changed = true; } if (changed) apply(); },
    refresh: apply,
    play(name, options, gap = 60) { if (!ctx || ctx.state !== "running" || !isOn()) return; const t = performance.now(); if (t - (last[name] || -1e9) < gap) return; last[name] = t; SOUNDS[name]?.(options); },
    stop() { alive = false; Object.values(tracks).forEach((t) => { clearTimeout(t.off); t.el.pause(); t.el.removeAttribute("src"); }); ctx?.close().catch(() => {}); }
  };
}
