"use client";

// Sound effects, synthesised with Web Audio so there are no files to fetch.
// Browsers only let audio start from a gesture, so nothing plays until the
// first click, tap or key (unless the browser is set to allow it: then it
// starts as the page loads); a sound asked for before then is dropped, not
// queued. Sound is on by default; turning it off is remembered.

// (A new key, so that earlier "off" choices are forgotten once and everyone
// starts with sound on.)
const KEY = "sh-sound-v2";
// Overall level of the effects.
const VOLUME = 1;
// How far up a page's volume control is, 0 to 1. Full unless a page has one.
let level = 1;
let context = null;
let master = null;
let noise = null;
let crackle = null;
let enabled = true;
let quietUntil = 0;
const last = {};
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
    master.gain.value = enabled ? VOLUME * level : 0;
    // A limiter that only catches peaks, so stacked sounds never clip.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 4;
    limiter.ratio.value = 12;
    master.connect(limiter).connect(context.destination);
    const length = context.sampleRate * 2;
    noise = context.createBuffer(1, length, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  } catch {
    context = null;
  }
  return context;
};

// Called on the first gesture (and later ones, in case the tab slept).
export const unlock = () => {
  if (!ensure()) return;
  if (context.state !== "running") context.resume().catch(() => {});
};

const ready = () => enabled && context && context.state === "running";

// ---- Building blocks ---------------------------------------------------------
const envelope = (gain, at, peak, attack, release) => {
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, at + attack + release);
};

const tone = ({ type = "sine", from, to = from, at = 0, attack = .004, release = .12, peak = .2, out = master }) => {
  const now = context.currentTime + at;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, now + attack + release);
  envelope(gain, now, peak, attack, release);
  osc.connect(gain).connect(out);
  osc.start(now);
  osc.stop(now + attack + release + .05);
};

const hiss = ({ filter = "bandpass", from, to = from, q = 1, at = 0, attack = .005, release = .1, peak = .2, out = master }) => {
  const now = context.currentTime + at;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.playbackRate.value = .9 + Math.random() * .2;
  const band = context.createBiquadFilter();
  band.type = filter;
  band.Q.value = q;
  band.frequency.setValueAtTime(from, now);
  if (to !== from) band.frequency.exponentialRampToValueAtTime(to, now + attack + release);
  const gain = context.createGain();
  envelope(gain, now, peak, attack, release);
  source.connect(band).connect(gain).connect(out);
  source.start(now, Math.random() * 1.5);
  source.stop(now + attack + release + .05);
};

// An output panned left/right (−1…1) at a level, for sounds placed in the scene.
const bus = (pan = 0, level = 1) => {
  const gain = context.createGain();
  gain.gain.value = level;
  if (pan && context.createStereoPanner) {
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    gain.connect(panner).connect(master);
  } else gain.connect(master);
  return gain;
};

// A little cartoon voice: a buzz at a pitch path [[t, Hz], …] through two
// formant bands gliding between vowels ([[t, F1, F2], …]), so it says
// something like "hey!" or "oi!".
const voice = ({ pitch, vowels, at = 0, peak = .06, out = master }) => {
  const now = context.currentTime + at;
  const end = Math.max(pitch[pitch.length - 1][0], vowels[vowels.length - 1][0]);
  const osc = context.createOscillator();
  osc.type = "sawtooth";
  pitch.forEach(([t, hz], i) => i ? osc.frequency.linearRampToValueAtTime(hz, now + t) : osc.frequency.setValueAtTime(hz, now + t));
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(peak, now + .025);
  gain.gain.setValueAtTime(peak, now + end * .7);
  gain.gain.exponentialRampToValueAtTime(.0001, now + end + .06);
  [1, 2].forEach((k) => {
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = k === 1 ? 5 : 9;
    vowels.forEach((v, i) => i ? band.frequency.linearRampToValueAtTime(v[k], now + v[0]) : band.frequency.setValueAtTime(v[k], now + v[0]));
    const level = context.createGain();
    level.gain.value = k === 1 ? 1.6 : 1;
    osc.connect(band).connect(level).connect(gain);
  });
  gain.connect(out);
  osc.start(now);
  osc.stop(now + end + .1);
};
const SHOUTS = [
  // "hey!"
  { pitch: [[0, 260], [.08, 330], [.26, 250]], vowels: [[0, 620, 1850], [.12, 560, 1950], [.26, 320, 2350]] },
  // "oi!"
  { pitch: [[0, 240], [.1, 310], [.24, 230]], vowels: [[0, 520, 900], [.1, 480, 1000], [.24, 320, 2250]] },
  // "yo!"
  { pitch: [[0, 300], [.07, 340], [.26, 220]], vowels: [[0, 300, 2200], [.06, 520, 1100], [.26, 460, 850]] }
];

// One small bell of a sleigh's harness: a cluster of inharmonic partials.
const bell = (out, at, pitch, peak) => {
  [1, 1.47, 2.09, 2.56, 3.14].forEach((ratio, i) => tone({ from: pitch * ratio * (1 + (Math.random() - .5) * .01), at, attack: .002, release: .07 + Math.random() * .1 - i * .01, peak: peak / (1 + i * .5), out }));
  hiss({ filter: "highpass", from: 6000, at, release: .015, peak: peak * .5, out });
};

// A bird's call: a tone gliding through pitch points [[time, Hz], …] (with a
// quieter octave above it for a reedier voice), through a band filter for the
// throat, swelling in and dying away.
const call = ({ path, type = "sine", at = 0, peak = .05, out = master, band = 0, q = 1.5, octave = 0, wobble = 0 }) => {
  const now = context.currentTime + at;
  const end = path[path.length - 1][0];
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(peak, now + Math.min(.02, end * .2));
  gain.gain.setValueAtTime(peak, now + end * .6);
  gain.gain.exponentialRampToValueAtTime(.0001, now + end + .03);
  let into = gain;
  if (band) {
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = band;
    filter.Q.value = q;
    filter.connect(gain);
    into = filter;
  }
  gain.connect(out);
  const voice = (ratio, level) => {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(path[0][1] * ratio, now);
    path.slice(1).forEach(([t, hz]) => osc.frequency.linearRampToValueAtTime(hz * ratio, now + t));
    if (wobble) {
      const lfo = context.createOscillator();
      const depth = context.createGain();
      lfo.frequency.value = wobble;
      depth.gain.value = path[0][1] * ratio * .06;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + end + .05);
    }
    const g = context.createGain();
    g.gain.value = level;
    osc.connect(g).connect(into);
    osc.start(now);
    osc.stop(now + end + .05);
  };
  voice(1, 1);
  if (octave) voice(2, octave);
};
const vary = (x, k = .08) => x * (1 + (Math.random() - .5) * 2 * k);

// ---- The sounds ----------------------------------------------------------------
const sounds = {
  // Pointer over a link or button: a soft, high tick.
  hover: () => hiss({ filter: "highpass", from: 5200, q: .7, release: .025, peak: .09 }),
  // A press: a short wooden blip.
  click: () => {
    tone({ type: "triangle", from: 880, to: 520, release: .06, peak: .14 });
    hiss({ from: 2400, q: 2, release: .03, peak: .06 });
  },
  // Chapter changes as you scroll: a tape-like whoosh.
  chapter: () => {
    hiss({ from: 380, to: 2600, q: 1.4, attack: .14, release: .32, peak: .1 });
    tone({ from: 180, to: 90, attack: .02, release: .35, peak: .05 });
  },
  // The motion reel advancing a frame: a projector gate, two quick clicks.
  frame: () => {
    hiss({ filter: "highpass", from: 3200, release: .018, peak: .1 });
    hiss({ filter: "highpass", from: 2600, at: .045, release: .02, peak: .07 });
    tone({ type: "square", from: 120, at: 0, release: .03, peak: .025 });
  },
  // Flipping to the next project in the crate: a cardboard flick.
  flip: () => {
    hiss({ from: 1400, to: 500, q: 1.2, attack: .01, release: .09, peak: .13 });
    tone({ from: 140, to: 70, release: .08, peak: .07 });
  },
  // Polaroids landing on the floor: a camera shutter.
  shutter: () => {
    hiss({ filter: "highpass", from: 2000, release: .03, peak: .14 });
    tone({ type: "square", from: 60, release: .04, peak: .04 });
    hiss({ from: 900, to: 3000, q: 1, at: .06, attack: .02, release: .14, peak: .06 });
    hiss({ filter: "highpass", from: 2400, at: .22, release: .03, peak: .1 });
  },
  // Arriving at the party: a low boom under a rising sweep.
  party: () => {
    tone({ from: 110, to: 38, attack: .01, release: .9, peak: .32 });
    hiss({ from: 300, to: 5000, q: 1.6, attack: .25, release: .5, peak: .09 });
    [523.25, 659.25, 783.99].forEach((f, i) => tone({ type: "triangle", from: f, at: .18 + i * .07, release: .5, peak: .05 }));
  },
  // A record sleeve on the shelf under the pointer: paper sliding.
  sleeve: () => hiss({ from: 900, to: 2400, q: 1.1, attack: .05, release: .16, peak: .1 }),
  // A record pulled out to load: a longer slide.
  pull: () => {
    hiss({ from: 700, to: 3000, q: 1, attack: .12, release: .35, peak: .12 });
    tone({ from: 220, to: 330, attack: .1, release: .2, peak: .025 });
  },
  // The record landing on the platter.
  land: () => {
    tone({ from: 120, to: 55, release: .22, peak: .3 });
    hiss({ filter: "lowpass", from: 900, release: .07, peak: .12 });
  },
  // The needle meeting the groove: a soft thud and a burst of crackle.
  needle: () => {
    tone({ from: 90, to: 50, release: .16, peak: .22 });
    hiss({ filter: "highpass", from: 3500, release: .02, peak: .12 });
    for (let i = 0; i < 9; i++) hiss({ filter: "highpass", from: 2500 + Math.random() * 3000, at: .05 + Math.random() * .7, release: .008, peak: .05 + Math.random() * .06 });
  },
  // Stopping: the arm lifts and the motor winds down.
  stop: () => {
    hiss({ filter: "highpass", from: 3000, release: .02, peak: .09 });
    tone({ type: "sawtooth", from: 160, to: 30, attack: .02, release: .9, peak: .035 });
  },
  // A detent on the volume dial.
  detent: () => tone({ type: "square", from: 2200, release: .012, peak: .03 }),
  // Picking up the tonearm.
  grab: () => hiss({ filter: "highpass", from: 2800, release: .02, peak: .08 }),
  // Copying the email: a bright two-note chime and a sparkle.
  copy: () => {
    tone({ from: 1046.5, release: .35, peak: .12 });
    tone({ from: 1568, at: .08, release: .5, peak: .1 });
    for (let i = 0; i < 6; i++) tone({ from: 2600 + Math.random() * 2400, at: .12 + i * .05, release: .08, peak: .025 });
  },
  // The "change" word glitching to its next word.
  glitch: () => {
    tone({ type: "square", from: 300 + Math.random() * 600, to: 80 + Math.random() * 200, release: .05, peak: .045 });
    hiss({ filter: "highpass", from: 4000, at: .03, release: .03, peak: .04 });
  },
  // A wave called in: a rising wash of surf that breaks and fizzes out.
  surf: () => {
    hiss({ filter: "lowpass", from: 300, to: 2400, q: .7, attack: .35, release: .5, peak: .09 });
    hiss({ filter: "highpass", from: 3000, to: 6000, at: .7, attack: .02, release: .8, peak: .05 });
  },
  // Santa's sleigh bells, one shake of the harness on each stride.
  jingle: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    for (let i = 0; i < 4; i++) bell(out, Math.random() * .05, 2300 + Math.random() * 900, .035);
  },
  // Magic dust off the runners: a soft high chime, now and then.
  twinkle: ({ pan = 0, level = 1 } = {}) => {
    const notes = [1568, 1760, 2093, 2349, 2637, 3136];
    tone({ from: notes[Math.floor(Math.random() * notes.length)], attack: .01, release: .6, peak: .025, out: bus(pan, level) });
  },
  // ---- The orange guy peeking in from the edges (Peeker.js) ----------------
  // Tiptoeing in: two soft plucks.
  tiptoe: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    tone({ type: "triangle", from: 700, to: 640, release: .05, peak: .035, out });
    tone({ type: "triangle", from: 540, to: 500, at: .15, release: .06, peak: .03, out });
  },
  // Clicked: a cartoon bonk on the head.
  bonk: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    tone({ type: "triangle", from: 1300, to: 260, attack: .002, release: .13, peak: .13, out });
    tone({ from: 190, to: 85, attack: .002, release: .16, peak: .2, out });
    hiss({ filter: "highpass", from: 3000, release: .02, peak: .08, out });
  },
  // His cap popping off: a springy boing.
  boing: ({ pan = 0, level = 1 } = {}) => {
    call({ type: "triangle", peak: .07, out: bus(pan, level), wobble: 24, path: [[0, 260], [.18, 760], [.5, 560]] });
  },
  // Running off with it: a zip.
  zip: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    hiss({ from: 600, to: 4200, q: 1.6, attack: .03, release: .24, peak: .07, out });
    tone({ from: 380, to: 1500, attack: .01, release: .2, peak: .035, out });
  },
  // ---- Birds over the sunset (Birds.js); pan and level from where they are ----
  // A gull: a "kee-yow" cry, or now and then its laugh, "ha-ha-ha-ha".
  gull: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    const p = vary(1);
    if (Math.random() < .3) {
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const at = i * vary(.13, .15);
        call({ type: "sawtooth", band: 1900, q: 2.5, at, peak: .05 * (1 - i * .08), out, path: [[0, 1350 * p], [.03, 1750 * p], [.09, 1300 * p]] });
      }
    } else {
      call({ type: "sawtooth", band: 2000, q: 2.2, peak: .055, out, path: [[0, 1250 * p], [.07, 2150 * p], [.16, 2050 * p], [.5, 1350 * p]] });
      hiss({ from: 2400, q: 2, release: .25, peak: .008, out });
    }
  },
  // A goose: a nasal "a-honk", sometimes two.
  honk: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    const p = vary(1, .12);
    const n = Math.random() < .35 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      call({ type: "sawtooth", band: 950, q: 3.5, at: i * .26, peak: .07, out, octave: .4, path: [[0, 290 * p], [.05, 410 * p], [.17, 380 * p], [.22, 300 * p]] });
    }
  },
  // Swallows: a quick twitter of high chirps, sometimes ending in a trill.
  twitter: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    const n = 4 + Math.floor(Math.random() * 6);
    let at = 0;
    for (let i = 0; i < n; i++) {
      const hz = 3400 + Math.random() * 2400;
      const up = Math.random() < .5;
      call({ at, peak: .028, out, path: [[0, hz * (up ? .8 : 1.15)], [.035, hz * (up ? 1.15 : .8)]] });
      at += .045 + Math.random() * .06;
    }
    if (Math.random() < .4) call({ at, peak: .02, out, wobble: 38, path: [[0, 4200], [.28, 3900]] });
  },
  // A pelican's wingbeat: a soft, low "whump" of air.
  whump: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    hiss({ filter: "lowpass", from: 520, to: 180, q: .8, attack: .06, release: .22, peak: .09, out });
    tone({ from: 70, to: 48, attack: .04, release: .18, peak: .03, out });
  },
  // And now and then its low grunt.
  // The dancer shouting for some music ("hey!", "oi!", "yo!"), or the
  // huff when nobody listens.
  shout: ({ pan = 0, level = 1, n = Math.floor(Math.random() * SHOUTS.length) } = {}) => {
    const out = bus(pan, level);
    const k = .92 + Math.random() * .16;
    const { pitch, vowels } = SHOUTS[n % SHOUTS.length];
    voice({ pitch: pitch.map(([t, hz]) => [t, hz * k]), vowels, peak: .07, out });
    hiss({ from: 2400, q: 1.2, release: .05, peak: .02, out });
  },
  huff: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    voice({ pitch: [[0, 190], [.3, 140]], vowels: [[0, 560, 1000], [.3, 420, 900]], peak: .035, out });
    hiss({ filter: "lowpass", from: 1600, to: 600, attack: .03, release: .3, peak: .04, out });
  },
  grunt: ({ pan = 0, level = 1 } = {}) => {
    call({ type: "sawtooth", band: 420, q: 2, peak: .05, out: bus(pan, level), path: [[0, 115], [.1, 98], [.2, 92]] });
  },
  // A murmuration: the rush of thousands of wings swelling and fading...
  murmur: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan * .7, level);
    const center = 700 + Math.random() * 700;
    hiss({ from: center * .7, to: center * 1.3, q: .7, attack: .5, release: .9, peak: .05, out });
    hiss({ filter: "highpass", from: 3000, attack: .4, release: .7, peak: .012, out });
  },
  // ...and their chatter: clicks and little whistles.
  chatter: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    for (let i = 0; i < 8; i++) {
      const at = Math.random() * .5;
      if (Math.random() < .5) hiss({ filter: "highpass", from: 3500 + Math.random() * 2500, at, release: .01, peak: .02, out });
      else {
        const hz = 2200 + Math.random() * 2600;
        call({ at, peak: .016, out, path: [[0, hz], [.04, hz * (Math.random() < .5 ? 1.3 : .75)]] });
      }
    }
  },
  // A big wave rising out of the sea, a low rumble that builds until it
  // breaks `after` seconds from now.
  swell: ({ pan = 0, level = 1, after = 3 } = {}) => {
    const out = bus(pan * .6, level);
    hiss({ filter: "lowpass", from: 140, to: 520, q: .6, attack: Math.max(.5, after), release: 1.2, peak: .1, out });
    hiss({ from: 400, to: 900, q: .8, attack: Math.max(.5, after), release: .9, peak: .03, out });
  },
  // It breaks: the lip lands with a thump, a roar of whitewater, and a long
  // fizz as the foam settles.
  crash: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan * .7, level);
    tone({ from: 72, to: 34, attack: .01, release: .7, peak: .26, out });
    hiss({ filter: "lowpass", from: 3200, to: 520, q: .5, attack: .03, release: 1.9, peak: .2, out });
    hiss({ from: 900, to: 600, q: .6, attack: .35, release: 2.2, peak: .09, out });
    hiss({ filter: "highpass", from: 2600, to: 4200, attack: .3, release: 2.6, peak: .045, out });
  },
  // A giant wave hitting the name: a heavy slap, a roar of spray, and the
  // patter of drops raining back down.
  drench: ({ level = 1 } = {}) => {
    const out = bus(0, level);
    tone({ from: 62, to: 27, attack: .01, release: 1.2, peak: .3, out });
    hiss({ filter: "lowpass", from: 6500, to: 650, q: .4, attack: .01, release: 1.7, peak: .22, out });
    hiss({ filter: "highpass", from: 3400, to: 5200, attack: .06, release: 2.4, peak: .06, out });
    for (let i = 0; i < 16; i++) {
      tone({ from: 900 + Math.random() * 1900, to: 380 + Math.random() * 420, at: .45 + Math.random() * 2.2, attack: .002, release: .05, peak: .012 + Math.random() * .016, out });
    }
  },
  // A wave splashing up against us (the camera): a slap, a spray, and a few
  // drops pattering on the glass.
  splash: ({ level = 1 } = {}) => {
    const out = bus(0, level);
    tone({ from: 120, to: 48, attack: .005, release: .28, peak: .12, out });
    hiss({ filter: "lowpass", from: 5200, to: 900, q: .5, attack: .008, release: .75, peak: .13, out });
    hiss({ filter: "highpass", from: 3800, attack: .02, release: 1.1, peak: .03, out });
    for (let i = 0; i < 6; i++) {
      tone({ from: 1100 + Math.random() * 1500, to: 500 + Math.random() * 300, at: .25 + Math.random() * 1.1, attack: .002, release: .045, peak: .008 + Math.random() * .01, out });
    }
  },
  // Thunder: a sharp crack if it's near, then a long rolling rumble, after
  // the flash (`after` seconds: the further off, the later).
  thunder: ({ level = 1, after = 1, near = .5, pan = 0 } = {}) => {
    const out = bus(pan + (Math.random() - .5) * .6, level);
    const at = after;
    if (near > .45) {
      hiss({ filter: "lowpass", from: 6000, to: 900, q: .4, at, attack: .004, release: .4, peak: .12 * near, out });
      tone({ from: 90, to: 38, at, attack: .006, release: .6, peak: .2 * near, out });
    }
    tone({ from: 52, to: 29, at: at + .05, attack: .12, release: 2.8, peak: .2, out });
    hiss({ filter: "lowpass", from: 460, to: 110, q: .5, at: at + .03, attack: .15, release: 3.6, peak: .3, out });
    for (let i = 0; i < 4; i++) {
      hiss({ filter: "lowpass", from: 260 + Math.random() * 320, to: 85, q: .6, at: at + .4 + i * (.45 + Math.random() * .6), attack: .2, release: 1.3 + Math.random() * 1.1, peak: .12 + Math.random() * .1, out });
    }
  },
  // The last of it closing out and rushing up the beach.
  wash: ({ level = 1 } = {}) => {
    const out = bus(0, level);
    hiss({ filter: "lowpass", from: 2200, to: 380, q: .5, attack: .25, release: 1.7, peak: .11, out });
    hiss({ filter: "highpass", from: 3000, attack: .4, release: 1.8, peak: .03, out });
  },
  // A speaker going over onto the floor (or, quietly, set back down): a heavy
  // wooden thump and the rattle of its stand.
  topple: ({ pan = 0, level = 1 } = {}) => {
    const out = bus(pan, level);
    tone({ from: 82, to: 38, attack: .004, release: .34, peak: .3, out });
    hiss({ filter: "lowpass", from: 900, to: 160, release: .16, peak: .15, out });
    hiss({ filter: "bandpass", from: 2600, q: 3, at: .035, release: .07, peak: .05, out });
    tone({ type: "triangle", from: 1900, to: 1700, at: .05, release: .06, peak: .02, out });
  },
  // The mirror ball hitting the floor (power 0…1): a thud and a glassy clink.
  thud: ({ power = 1 } = {}) => {
    tone({ from: 95, to: 42, attack: .003, release: .18 + .2 * power, peak: .3 * power });
    hiss({ filter: "lowpass", from: 1200, to: 300, release: .08, peak: .14 * power });
    [3100, 4300, 5600].forEach((f, i) => tone({ from: f * (1 + (Math.random() - .5) * .04), at: .005 + i * .012, release: .12 + .1 * power, peak: .035 * power }));
  },
  // The photo bursting through the maze: a boom, a rush of air, a shimmering
  // chord and a scatter of sparkles.
  reveal: () => {
    tone({ from: 82, to: 31, attack: .01, release: 1.5, peak: .24 });
    hiss({ filter: "lowpass", from: 7000, to: 450, q: .6, attack: .02, release: 1.3, peak: .1 });
    hiss({ from: 2000, to: 6000, q: 1.2, attack: .05, release: .9, peak: .05 });
    [659.25, 830.61, 987.77, 1318.51, 1661.22].forEach((f, i) => {
      tone({ type: "triangle", from: f, at: .03 + i * .035, attack: .02, release: 1.8, peak: .045 });
      tone({ from: f * 1.006, at: .03 + i * .035, attack: .02, release: 1.6, peak: .025 });
    });
    for (let i = 0; i < 14; i++) tone({ from: 2600 + Math.random() * 3600, at: .05 + Math.random() * 1.1, release: .1, peak: .02 + Math.random() * .02 });
  },
  // The sun going down for the moon: a falling breath of air and three
  // soft notes stepping down.
  dusk: () => {
    hiss({ from: 2400, to: 420, q: 1.1, attack: .35, release: 1.4, peak: .05 });
    [783.99, 659.25, 523.25].forEach((f, i) => tone({ type: "triangle", from: f, at: .12 + i * .18, attack: .02, release: 1.1, peak: .045 }));
  },
  // The moon going down for the sun: the same, rising.
  dawn: () => {
    hiss({ from: 420, to: 2400, q: 1.1, attack: .35, release: 1.4, peak: .05 });
    [523.25, 659.25, 783.99].forEach((f, i) => tone({ type: "triangle", from: f, at: .12 + i * .18, attack: .02, release: 1.1, peak: .045 }));
  },
  // Sound switched on.
  on: () => {
    tone({ type: "triangle", from: 660, release: .1, peak: .12 });
    tone({ type: "triangle", from: 990, at: .08, release: .16, peak: .12 });
  }
};

// Shortest gap between repeats of one sound, so fast scrolling or a jump
// across the page doesn't machine-gun them.
const gaps = { thunder: 1.5, tiptoe: .3, bonk: .2, boing: .2, zip: .5, gull: .5, honk: .3, twitter: .4, whump: .4, grunt: 2, murmur: .9, chatter: .3, dusk: .4, dawn: .4, jingle: .12, twinkle: .15, swell: 2, crash: 1.2, wash: 1.2, thud: .06, reveal: 1.5, hover: .04, chapter: .3, frame: .07, flip: .08, sleeve: .09, glitch: .1, surf: 1.2, detent: .045, shutter: .6, party: 1.5 };
const scrolled = new Set(["chapter", "frame", "flip", "shutter", "party", "thud", "reveal"]);

export const play = (name, options) => {
  if (!ready() || !sounds[name]) return;
  const now = context.currentTime;
  if (scrolled.has(name) && performance.now() < quietUntil) return;
  if (last[name] !== undefined && now - last[name] < (gaps[name] ?? .03)) return;
  last[name] = now;
  try { sounds[name](options); } catch (error) { if (process.env.NODE_ENV !== "production") console.warn("sfx", name, error); }
};

// Mute the scroll-driven sounds for a while (a jump across the page).
export const hush = (ms) => { quietUntil = Math.max(quietUntil, performance.now() + ms); };

// Rain: a steady hiss of it, its level (0…1) following the weather. Call it
// every frame; it stops on its own at 0.
let rainLoop = null;
export const setRain = (level) => {
  if (!context || !noise) return;
  if (level > .01 && !rainLoop) {
    if (context.state !== "running") return;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = .9;
    const hissBand = context.createBiquadFilter();
    hissBand.type = "bandpass";
    hissBand.frequency.value = 3000;
    hissBand.Q.value = .35;
    const body = context.createBiquadFilter();
    body.type = "lowpass";
    body.frequency.value = 800;
    const bodyLevel = context.createGain();
    bodyLevel.gain.value = .6;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(hissBand).connect(gain);
    source.connect(body).connect(bodyLevel).connect(gain);
    gain.connect(master);
    source.start();
    rainLoop = { source, gain, level: 0 };
  }
  if (!rainLoop) return;
  const now = context.currentTime;
  if (Math.abs(level - rainLoop.level) > .01 || (level <= .01 && rainLoop.level > 0)) {
    rainLoop.level = level <= .01 ? 0 : level;
    rainLoop.gain.gain.setTargetAtTime(rainLoop.level * .055, now, .4);
  }
  if (rainLoop.level === 0 && rainLoop.gain.gain.value < .001) {
    rainLoop.source.stop();
    rainLoop = null;
  }
};

// Vinyl surface noise under the music while a record plays.
export const setCrackle = (on) => {
  if (!context) return;
  const now = context.currentTime;
  if (on && !crackle && enabled) {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const r = Math.random();
      data[i] = (r < .0007 ? (Math.random() * 2 - 1) * .9 : r < .004 ? (Math.random() * 2 - 1) * .25 : 0) + (Math.random() * 2 - 1) * .012;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = "highpass";
    band.frequency.value = 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.09, now + .8);
    source.connect(band).connect(gain).connect(master);
    source.start();
    crackle = { source, gain };
  } else if (!on && crackle) {
    const { source, gain } = crackle;
    crackle = null;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + .5);
    source.stop(now + .55);
  }
};

// The mirror ball rolling through the maze: a low rumble that pulses with
// each turn of the ball, and the faint glassy hiss of its facets on the rail.
// Call every frame with its speed (0 still … 1 fast); it fades out on its own
// if not called.
let roller = null;
export const setRoll = (speed) => {
  if (!ready()) return;
  const now = context.currentTime;
  const s = performance.now() < quietUntil ? 0 : Math.max(0, Math.min(1.4, speed));
  if (!roller) {
    if (s < .01) return;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const low = context.createBiquadFilter();
    low.type = "lowpass";
    low.Q.value = 1.4;
    const pulse = context.createGain();
    const lfo = context.createOscillator();
    const depth = context.createGain();
    depth.gain.value = .45;
    lfo.connect(depth).connect(pulse.gain);
    pulse.gain.value = .55;
    const level = context.createGain();
    level.gain.value = 0;
    source.connect(low).connect(pulse).connect(level).connect(master);
    const glass = context.createBiquadFilter();
    glass.type = "bandpass";
    glass.frequency.value = 5200;
    glass.Q.value = 1.5;
    const glassLevel = context.createGain();
    glassLevel.gain.value = 0;
    source.connect(glass).connect(glassLevel).connect(master);
    source.start();
    lfo.start();
    roller = { low, lfo, level, glassLevel, timer: 0 };
  }
  const r = roller;
  r.low.frequency.setTargetAtTime(160 + 700 * s, now, .08);
  r.lfo.frequency.setTargetAtTime(3 + 14 * s, now, .08);
  r.level.gain.setTargetAtTime(.32 * Math.min(1, s * 1.6), now, .07);
  r.glassLevel.gain.setTargetAtTime(.022 * Math.min(1, s), now, .07);
  // Not called for a moment (the maze is off screen): fade out.
  clearTimeout(r.timer);
  r.timer = setTimeout(() => {
    if (roller !== r) return;
    const at = context.currentTime;
    r.level.gain.setTargetAtTime(0, at, .1);
    r.glassLevel.gain.setTargetAtTime(0, at, .1);
  }, 150);
};

export const isEnabled = () => enabled;
export const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

export const getLevel = () => level;
export const setLevel = (to) => {
  level = Math.min(1, Math.max(0, to));
  if (master && enabled) master.gain.setTargetAtTime(VOLUME * level, context.currentTime, .04);
  listeners.forEach((listener) => listener());
};

export const setEnabled = (on) => {
  enabled = on;
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
  unlock();
  if (master) {
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(on ? VOLUME * level : 0, now, .04);
  }
  if (!on) setCrackle(false);
  listeners.forEach((listener) => listener());
  if (on) setTimeout(() => play("on"), 30);
};

// Generic hover and click sounds for every link and button, by delegation.
// Elements with their own sounds opt out: data-sfx="own", or the selector given.
export const installUiSounds = (root = document, own = "[data-sfx='own']") => {
  const target = (event) => event.target.closest?.("a, button, [role='button'], label.volume-control");
  const over = (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    const element = target(event);
    if (!element || element.contains(event.relatedTarget)) return;
    if (element.closest(own)) return;
    play("hover");
  };
  // Every kind of interaction a browser accepts as a go-ahead for audio
  // (scrolling is not one of them).
  const down = () => unlock();
  const GESTURES = ["pointerdown", "pointerup", "touchend", "mousedown", "keydown", "click"];
  const click = (event) => {
    const element = target(event);
    if (!element || element.closest(own)) return;
    play("click");
  };
  // Start straight away where the browser allows sound without a gesture
  // (its autoplay setting, or Chrome's for sites you often play sound on).
  // Where it says no up front, wait for the gesture instead.
  if (enabled) {
    let policy = "allowed";
    try { policy = navigator.getAutoplayPolicy?.("audiocontext") ?? "allowed"; } catch {}
    if (policy !== "disallowed") unlock();
  }
  root.addEventListener("pointerover", over, { passive: true });
  GESTURES.forEach((type) => root.addEventListener(type, down, { passive: true, capture: true }));
  root.addEventListener("click", click, { capture: true });
  return () => {
    root.removeEventListener("pointerover", over);
    GESTURES.forEach((type) => root.removeEventListener(type, down, { capture: true }));
    root.removeEventListener("click", click, { capture: true });
  };
};
