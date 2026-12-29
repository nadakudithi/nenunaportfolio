"use client";

/*
  The sound of the game: an original little tune and its effects, all made on
  the spot out of the four voices an old console had (two pulses, a triangle
  and noise). The tune grows up along with the picture: as the bits climb it
  gets chords, width and a proper drum.

  Sound is on by default (the same setting as the rest of the site); browsers
  hold it back until the first click, tap or key.
*/

const KEY = "sh-sound-v2";
let context = null;
let master = null;
let music = null;
let tone = null;
let noise = null;
let enabled = true;
let timer = 0;
let step = 0;
let nextAt = 0;
let mood = { world: 0, bits: 0, playing: false };
const listeners = new Set();
if (typeof window !== "undefined") {
  try { enabled = window.localStorage.getItem(KEY) !== "off"; } catch {}
}

const ensure = () => {
  if (context || typeof window === "undefined") return context;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  try {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = enabled ? .8 : 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.ratio.value = 10;
    master.connect(limiter).connect(context.destination);
    tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 3200;
    music = context.createGain();
    music.gain.value = .3;
    music.connect(tone).connect(master);
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    // Held samples: the grit of an old noise channel.
    let held = 0;
    for (let i = 0; i < data.length; i++) { if (i % 3 === 0) held = Math.random() * 2 - 1; data[i] = held; }
  } catch { context = null; }
  return context;
};

const ready = () => enabled && context && context.state === "running";
const hz = (note) => 440 * Math.pow(2, (note - 69) / 12);

const beep = (type, from, { to = from, at = 0, length = .1, peak = .12, out = master, hold = false } = {}) => {
  const t = Math.max(context.currentTime, at || context.currentTime);
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(peak, t);
  if (hold) gain.gain.setValueAtTime(peak, t + length * .7);
  gain.gain.exponentialRampToValueAtTime(.0001, t + length);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + length + .02);
};
const crunch = ({ at = 0, length = .1, peak = .12, rate = 1, out = master, low = 0 } = {}) => {
  const t = Math.max(context.currentTime, at || context.currentTime);
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.setValueAtTime(peak, t);
  gain.gain.exponentialRampToValueAtTime(.0001, t + length);
  if (low) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = low;
    source.connect(filter).connect(gain);
  } else source.connect(gain);
  gain.connect(out);
  source.start(t, Math.random() * .5);
  source.stop(t + length + .02);
};

// ---- The tune: eight bars of sixteenths -------------------------------------------
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67], [57, 60, 64, 67], [53, 57, 60, 65], [50, 57, 62, 65], [52, 56, 59, 64]];
const _ = 0;
const LEAD = [
  [76, _, _, 72, _, _, 69, _, 71, _, 72, _, 71, _, 67, _],
  [69, _, _, _, _, _, 72, _, 76, _, 77, _, 76, _, 72, _],
  [79, _, _, 76, _, _, 72, _, 74, _, 76, _, 74, _, 71, _],
  [74, _, _, _, 71, _, 67, _, 71, _, 74, _, 79, _, _, _],
  [81, _, _, 79, _, _, 76, _, 72, _, 74, _, 76, _, 72, _],
  [77, _, 76, _, 72, _, 69, _, 72, _, _, _, 77, _, 76, _],
  [74, _, _, 77, _, _, 81, _, 79, _, 77, _, 74, _, 72, _],
  [71, _, _, 74, _, _, 76, _, 80, _, _, _, 83, _, _, _]
];

const tick = (at, index) => {
  const bar = Math.floor(index / 16) % 8;
  const s = index % 16;
  const chord = CHORDS[bar];
  const { world, bits } = mood;
  const full = bits > 1;
  // On the drawing board there's hardly any tune at all: a click and a bass.
  const sparse = world === 2 && !full;
  const lead = LEAD[bar][s];
  if (lead && !sparse) {
    beep("square", hz(lead + (world === 1 ? -12 : 0)), { at, length: world === 1 ? .34 : .17, peak: world === 1 ? .1 : .085, out: music, hold: world !== 1 });
    if (full) beep("sawtooth", hz(lead) * 1.006, { at, length: .24, peak: .045, out: music });
  }
  if (s % 2 === 0 && !sparse) beep("square", hz(chord[(s / 2) % 4] + 12), { at, length: .07, peak: .034, out: music });
  if ([0, 3, 6, 8, 11, 14].includes(s)) beep("triangle", hz(chord[0] - (chord[0] > 54 ? 24 : 12) + (s === 14 ? 7 : 0)), { at, length: .17, peak: .24, out: music, hold: true });
  if (full && s === 0) chord.forEach((n) => beep("sawtooth", hz(n), { at, length: 1.7, peak: .022, out: music, hold: true }));
  if (s % 8 === 0) { crunch({ at, length: .06, peak: .1, rate: .35, out: music, low: 500 }); if (full) beep("sine", 130, { to: 42, at, length: .2, peak: .4, out: music }); }
  if (s % 8 === 4 && !sparse) crunch({ at, length: full ? .16 : .08, peak: .1, rate: .8, out: music });
  if (s % 4 === 2 || sparse && s % 4 === 0) crunch({ at, length: .025, peak: .04, rate: 2.4, out: music });
};
const TEMPO = 60 / 138 / 4;
const schedule = () => {
  if (!ready() || !mood.playing || document.hidden) { nextAt = 0; return; }
  if (!nextAt || nextAt < context.currentTime) nextAt = context.currentTime + .06;
  while (nextAt < context.currentTime + .3) {
    tick(nextAt, step++);
    nextAt += TEMPO;
  }
};

// ---- Effects ----------------------------------------------------------------------
const last = {};
const effects = {
  coin: () => { beep("square", 988, { length: .06, peak: .07 }); beep("square", 1480, { at: context.currentTime + .055, length: .22, peak: .07 }); },
  jump: () => beep("square", 210, { to: 620, length: .15, peak: .06 }),
  land: () => crunch({ length: .05, peak: .07, rate: .4, low: 900 }),
  stomp: () => { beep("square", 420, { to: 80, length: .16, peak: .1 }); crunch({ length: .12, peak: .12, rate: .7 }); },
  tape: () => {
    crunch({ length: .09, peak: .14, rate: .5, low: 1400 });
    [523, 659, 784, 1047].forEach((f, i) => beep("square", f, { at: context.currentTime + .08 + i * .06, length: .12, peak: .07 }));
  },
  start: () => [392, 523, 659, 784, 1047].forEach((f, i) => beep("square", f, { at: context.currentTime + i * .07, length: .12, peak: .08 })),
  // The Shift key: a thunk, then the whole world being cranked round.
  shift: () => {
    beep("sine", 150, { to: 34, length: .5, peak: .6 });
    crunch({ length: .3, peak: .22, rate: .3, low: 700 });
    beep("sawtooth", 70, { to: 560, at: context.currentTime + .1, length: 2.5, peak: .05 });
    beep("sawtooth", 70.8, { to: 566, at: context.currentTime + .1, length: 2.5, peak: .05 });
  },
  bits: (n) => { const f = [0, 523, 698, 1047][n]; [1, 1.25, 1.5].forEach((r, i) => beep(n > 2 ? "sawtooth" : "square", f * r, { at: context.currentTime + i * .05, length: .3, peak: .06 })); },
  launch: () => {
    crunch({ length: 4.2, peak: .34, rate: .22, low: 420 });
    crunch({ at: context.currentTime + .7, length: 3.2, peak: .16, rate: .5, low: 1500 });
    beep("sawtooth", 46, { to: 150, length: 3.4, peak: .12 });
  },
  piece: () => [659, 784, 988, 1319, 1568, 1976].forEach((f, i) => { beep("square", f, { at: context.currentTime + i * .085, length: .2, peak: .07 }); beep("triangle", f / 2, { at: context.currentTime + i * .085, length: .3, peak: .14 }); }),
  reveal: () => [48, 55, 60, 64, 67, 72, 76].forEach((n, i) => beep("sawtooth", hz(n), { at: context.currentTime + i * .03, length: 2.2, peak: .045, hold: true })),
  type: () => beep("square", 340 + Math.random() * 60, { length: .02, peak: .022 }),
  menu: () => beep("square", 740, { length: .05, peak: .05 })
};
const GAPS = { coin: 45, land: 90, type: 38, jump: 90 };

export const play = (name, detail) => {
  if (!ready() || !effects[name]) return;
  const now = performance.now();
  if (now - (last[name] || 0) < (GAPS[name] || 0)) return;
  last[name] = now;
  effects[name](detail);
};

export const setMood = (next) => {
  mood = { ...mood, ...next };
  if (!context) return;
  tone.frequency.setTargetAtTime([3200, 5200, 9000, 15000][mood.bits] || 3200, context.currentTime, .2);
};
export const unlock = () => {
  if (!enabled || !ensure()) return;
  if (context.state !== "running") context.resume().catch(() => {});
  if (!timer) timer = window.setInterval(schedule, 70);
};
export const isEnabled = () => enabled;
export const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const setEnabled = (on) => {
  enabled = on;
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
  if (on) unlock();
  if (context) master.gain.setTargetAtTime(on ? .8 : 0, context.currentTime, .03);
  listeners.forEach((listener) => listener());
};
export const stop = () => {
  window.clearInterval(timer);
  timer = 0;
  nextAt = 0;
  step = 0;
  mood.playing = false;
  context?.close().catch(() => {});
  context = null;
};
