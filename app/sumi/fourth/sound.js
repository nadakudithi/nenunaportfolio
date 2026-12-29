/*
  The sound of the road. Two pieces of music that hand over at the edge of the world, rain
  made out of thousands of separate drops, the sea (and what it's like to be under it), the
  bike (the same working engine as in /voyage), and small things done with paper, cloth, wet
  ground and a very big brush. Nothing plays until the first press, and it all follows the
  site's sound switch.
*/
import { thumper } from "../../voyage/engine/thumper.js";

const R = Math.random, MUSIC = ["long-rain", "after-rain"];

export function createSound(isOn, level = () => 1) {
  let ctx = null, out = null, noise = null, rain = null, bike = null, knobs = null, sea = null, air = null, last = {}, alive = true;
  const tracks = {}, state = { music: null, rain: 0, bike: 0, load: 0, sea: 0, under: 0 };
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
    step: ({ pan = 0 } = {}) => { puff({ from: 900 + R() * 300, to: 420, hold: .07, attack: .012, v: .07, pan }); puff({ type: "highpass", from: 2600, hold: .09, at: .015, attack: .02, v: .022, pan }); },
    press: () => puff({ from: 1900, to: 1200, hold: .05, attack: .004, v: .08 }),
    // The seal: paper giving under a palm.
    seal: () => { puff({ type: "lowpass", from: 700, to: 240, hold: .16, attack: .02, v: .42 }); puff({ from: 1700, to: 900, hold: .09, at: .01, attack: .01, v: .1 }); },
    cloth: () => { puff({ from: 500, to: 1500, hold: .34, attack: .14, v: .12 }); puff({ from: 1900, to: 700, hold: .3, at: .22, attack: .08, v: .07 }); },
    // One stroke of a loaded brush, and one of the brush that draws the road.
    brush: ({ v = 1, pan = 0 } = {}) => { const f = 1100 + R() * 700; puff({ from: f, to: f * .5, hold: .16 + R() * .1, attack: .03, q: .5, v: .26 * v, pan }); puff({ type: "highpass", from: 3600, hold: .12, at: .03, attack: .04, v: .08 * v, pan }); },
    stroke: () => { puff({ from: 380, to: 900, hold: 2.3, attack: .5, q: .5, v: .3, pan: -.2 }); puff({ type: "highpass", from: 3000, hold: 2, at: .2, attack: .7, v: .05, pan: .2 }); puff({ type: "lowpass", from: 300, to: 120, hold: .5, attack: .05, v: .35 }); },
    // The wave coming down, and him coming up out of the well.
    wave: () => { puff({ type: "lowpass", from: 260, to: 1100, hold: .7, attack: .35, q: .5, v: .6, pan: .3 }); puff({ from: 1200, to: 260, hold: 2.2, at: .25, attack: .12, q: .35, v: .62 }); puff({ type: "highpass", from: 2600, hold: 1.5, at: .3, attack: .1, v: .13, pan: -.3 }); for (let i = 0; i < 14; i++) puff({ from: 500 + R() * 500, to: 900 + R() * 700, hold: .07, at: .9 + R() * 1.8, attack: .01, q: 5, v: .12, pan: R() - .5 }); },
    gush: () => { puff({ from: 420, to: 1700, hold: .5, attack: .1, q: .5, v: .5 }); puff({ type: "highpass", from: 2400, hold: 1.1, at: .06, attack: .08, v: .12 }); for (let i = 0; i < 12; i++) puff({ from: 1300 + R() * 1500, to: 700, hold: .04, at: .5 + R() * 1.2, attack: .004, q: 1.5, v: .08, pan: R() * 1.4 - .7 }); },
    leap: ({ v = 1 } = {}) => { puff({ from: 420, to: 1900, hold: .2, attack: .08, q: .7, v: .3 * v, pan: -.2 }); puff({ from: 1700, to: 700, hold: .16, at: .1, attack: .03, v: .12 * v, pan: .25 }); },
    ground: ({ v = 1 } = {}) => { puff({ type: "lowpass", from: 900, to: 260, hold: .3, attack: .012, v: .4 * v }); puff({ from: 2400, to: 900, hold: .42, at: .02, attack: .03, q: .5, v: .13 * v }); },
    // A gate going by overhead; paper; a parcel through the air.
    gate: ({ v = .4 } = {}) => { puff({ from: 420, to: 1300, hold: .16, attack: .09, q: .6, v: .216 * v, pan: -.25 }); puff({ from: 1200, to: 320, hold: .26, at: .1, attack: .05, q: .6, v: .203 * v, pan: .25 }); },
    paper: () => { puff({ from: 2300 + R() * 900, to: 1500, hold: .3, attack: .1, q: .5, v: .095 }); puff({ type: "highpass", from: 4200, hold: .2, at: .06, attack: .06, v: .034 }); },
    throw: () => { puff({ from: 380, to: 1700, hold: .34, attack: .2, q: .7, v: .442, pan: -.35 }); puff({ from: 900, to: 420, hold: .16, at: .5, attack: .015, v: .272 }); },
    whoosh: () => { puff({ from: 260, to: 1500, hold: .55, attack: .28, q: .6, v: .4, pan: -.4 }); puff({ from: 1300, to: 260, hold: .7, at: .3, attack: .1, q: .6, v: .24, pan: .4 }); }
  };

  const apply = () => {
    if (!ctx) return; const on = isOn() && !document.hidden; set(out.gain, on ? level() : 0, .12);
    set(rain.gain.gain, .62 * state.rain ** .8, .7); set(air.frequency, state.under > .5 ? 480 : 18000, .18); set(sea.gain.gain, Math.max(state.sea * .5, state.under * .62), .5); set(sea.tone.frequency, state.under > .5 ? 210 : 620, .3); set(rain.tone.frequency, 2600 + 7000 * Math.min(1, state.rain), .5);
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
