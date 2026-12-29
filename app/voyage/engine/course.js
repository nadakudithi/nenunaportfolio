import { sectors as PLAN } from "../content";

/*
  Where we are, and the wormholes. Inside a galaxy, scroll is distance. Reach
  its wormhole and the ship takes over: in, through and out the other side on
  its own, one scroll and no more. Scroll up out of a galaxy and it does the
  same in reverse. The map can also send us straight to any of them.

  Some scenes play themselves too (takes: [from, to, seconds], and if different
  parts run at different speeds, [[t, seconds]…] for where it is when; then how much
  quicker it runs backwards). Scroll into one and it carries on by itself; scroll
  back and it runs the other way.

  Nothing ever stops at a join. Every scene and wormhole picks up at the speed we
  were going and hands back at the speed it was going. Where the same speed on
  screen is a different one on the route (the motorbike's), a take's last entry
  says how fast the route goes by just before it and just after, in t a second.
*/

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const starts = (() => { let y = 0; return PLAN.map((p) => { const s = y; y += p.len; return s; }); })();
export const TOTAL = starts[starts.length - 1] + PLAN[PLAN.length - 1].len;
const LAST = PLAN.length - 1;
export const locate = (y) => { let i = LAST; while (i > 0 && y < starts[i]) i--; return { i, t: clamp((y - starts[i]) / PLAN[i].len) }; };
export const place = (i, t) => starts[i] + t * PLAN[i].len;

const ARRIVE = .025;    // how far into a galaxy we are when the controls come back
// Seconds: into the wormhole, down it, and out the other side.
const TIMES = { on: [2.8, 9.5, 2.8], back: [3.6, 6.5, 2.4], warp: [.8, 5, 2.6], cut: [.25, 0, .35] };
const soft = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
// From 0 to 1, setting off and finishing at any speed we like (1 is even; up to 3).
const curve = (x, m0, m1) => { const u = clamp(x), v = u * u; return (v * u - 2 * v + u) * Math.min(3, m0) + (3 * v - 2 * v * u) + (v * u - v) * Math.min(3, m1); };
const WHITE = .955;     // how far down the tunnel it's nothing but light
const DOOR = .24;       // the least we'll be doing as we go into a wormhole, and about what we come out at

export function createCourse({ catches, takes = [], limit = () => 9, calm, play, onLock, onArrive, onSettle, onOut }) {
  const state = { i: 0, t: 0, s: -1, n: 0, far: 0, flash: 0, dark: 0, back: false, riding: false, to: 0, out: 0, take: false, ahead: false };
  let ride = null, begun = false, take = null;
  const start = (kind, to, land, v = 0) => {
    ride = { kind: calm ? "cut" : kind, to, land, from: state.i, t0: state.t, v: Math.abs(v), at: 0, phase: -1 };
    state.riding = true; state.to = to; state.back = ride.kind === "back"; onLock(true);
  };
  const enter = (phase) => {
    if (ride.phase >= phase) return; ride.phase = phase; if (phase === 2) onOut?.(ride.to, ride.kind);
    const name = { on: ["suck", "enter", "exit"], back: ["suckBack", "enter", "exit"], warp: ["suckBack", "enter", "exit"], cut: [] }[ride.kind][phase]; if (name) play(name, { long: TIMES[ride.kind][1] * WHITE });
  };
  const finish = (t, v = 0, late = 0) => {
    const to = ride.to; ride = null; t += v * late / PLAN[to].len; Object.assign(state, { i: to, t, s: -1, flash: 0, dark: 0, out: 0, back: false, riding: false });
    onArrive(place(to, t), to, v); onLock(false);
  };
  // How fast we're going when a wormhole lets go of us, and how far that last stretch is.
  const away = (to, back) => Math.min(DOOR, limit(to, back ? catches[to] - .02 : ARRIVE)), far_ = (to, back, end) => (back ? 1.02 - catches[to] : end) * PLAN[to].len;
  const step = (dt) => {
    const [a, b, c] = TIMES[ride.kind], { kind, to, from, t0 } = ride; ride.at += dt;
    const p = ride.at, back = kind === "back", end = ride.land ?? (to ? ARRIVE : 0);
    if (p < a) {
      enter(0); const k = p / a; state.i = from; state.s = -1;
      if (kind === "on") state.t = t0 + (1 - t0) * curve(k, ride.v * a / Math.max(.01, (1 - t0) * PLAN[from].len), 2); else if (back) { state.t = t0 - (ride.v * p + .2 * p * p) / PLAN[from].len; state.flash = soft(.78, 1, k); } else if (kind === "warp") state.flash = k * k * k; else state.dark = k;
    } else if (p < a + b) {
      enter(1); const u = (p - a) / b, even = u - Math.sin(u * Math.PI * 2) / (Math.PI * 2) * .55;
      state.s = back ? 1 - even : kind === "warp" ? .1 + even * .9 : even;
      state.n = back ? to : kind === "warp" ? Math.max(0, to - 1) : from; state.far = back ? from : to; state.i = back ? to : from; state.t = back ? 1 : state.t;
      // The light at the end fills everything before there's anywhere to see: white, the bang, and only then the place itself.
      state.out = u; state.flash = Math.max(kind === "on" ? 0 : clamp(1 - u * 6), kind === "cut" ? 0 : soft(.87, WHITE, u)); if (u >= WHITE) enter(2);
    } else if (p < a + b + c) {
      enter(2); const x = (p - a - b) / c, k = curve(x, 2, away(to, back) * c / Math.max(.01, far_(to, back, end))); state.s = -1; state.i = to;
      state.t = back ? 1 + (catches[to] - .02 - 1) * k : ride.land ?? end * k; state.flash = kind === "cut" ? 0 : 1 - soft(.2, 1.9, p - a - b); state.dark = kind === "cut" ? 1 - x : 0;
    } else finish(back ? catches[to] - .02 : end, kind === "cut" || ride.land !== undefined || (!back && !end) ? 0 : away(to, back) * (back ? -1 : 1), p - a - b - c);
  };
  /*
    Either end of a scene that plays itself: how fast the route goes by just
    outside it, and how much slower than full speed that has the scene running.
  */
  const marksOf = ([a, b, sec, marks]) => marks || [[a, 0], [b, sec]];
  const seam = (i, tk, end, on) => {
    const m = marksOf(tk), [p, q] = end ? m.slice(-2) : m, slope = tk[5]?.[end] ?? (q[0] - p[0]) / (q[1] - p[1]), full = slope * PLAN[i].len / (on ? 1 : tk[4] ?? .85), v = Math.min(full, limit(i, end ? tk[1] + 1e-4 : tk[0] - 1e-4));
    return { v, k: v / full };
  };
  // Has the scroll just carried us into a scene that plays itself? Drifting a hair over the line doesn't count.
  const reach = (y0, y1, v, dt) => {
    if (calm || y0 === y1 || Math.abs(y1 - y0) > .04) return y1;
    for (const tk of takes[state.i] || []) {
      const [a, b] = tk, on = y1 > y0;
      if (on ? y1 > a && y0 < b - 1e-6 : y1 < b && y0 > a + 1e-6) { if (Math.abs(v) < .008) return y0 <= a + 1e-6 ? a : y0 >= b - 1e-6 ? b : y0; begin(tk, on, v); roll(dt); return state.t; }
    }
    return y1;
  };
  // From one column of the marks to the other.
  const read = (marks, x, p, q) => { let k = 0; while (k < marks.length - 2 && x >= marks[k + 1][p]) k++; const a = marks[k], b = marks[k + 1]; return a[q] + (b[q] - a[q]) * clamp((x - a[p]) / (b[p] - a[p])); };
  /*
    It runs to its own clock, at full speed all the way but for the first moment,
    when it's still getting there from ours, and the last, when it's coming to the
    speed of whatever's next.
  */
  const begin = (tk, on, v) => {
    const marks = marksOf(tk), i = state.i, into = seam(i, tk, on ? 0 : 1, on), out = seam(i, tk, on ? 1 : 0, on), s = read(marks, state.t, 0, 1), to = on ? tk[1] : tk[0], stop = read(marks, to, 0, 1), quick = on ? 1 : 1 / (tk[4] ?? .85), sec = Math.abs(stop - s) / quick;
    take = { marks, to, s, stop, way: on ? quick : -quick, at: 0, blend: Math.min(.9, sec * .25), k0: clamp(Math.abs(v) / into.v * into.k, .4, 1.6)   /* (any further off and the music would have to jump to keep up) */, k1: Math.max(.2, out.k), v: out.v * (on ? 1 : -1) };
    state.take = true; state.ahead = on; onLock(true);
  };
  const drop = () => { if (!take) return; take = null; state.take = false; onLock(false); };
  const roll = (dt) => {
    const { marks, to, stop, way, blend, k0, k1, v } = take; take.at += dt; const left = Math.abs(stop - take.s) / Math.abs(way), run = k0 + (1 - k0) * soft(0, blend, take.at);
    take.s += way * dt * (k1 + (run - k1) * soft(0, blend, left));
    if (way > 0 ? take.s < stop : take.s > stop) state.t = read(marks, take.s, 1, 0); else { const y = place(state.i, to) + v * Math.abs(take.s - stop) / Math.abs(way) / k1; state.t = locate(y).t; drop(); onSettle?.(y, v); }
  };
  return {
    state, drop,
    // For testing: straight to the last few seconds of whatever's playing.
    skip(left) { if (take) take.s = take.stop - take.way * left; else if (ride) ride.at = TIMES[ride.kind].reduce((p, q) => p + q) - left; },
    // The next join along from here, that way: where it is, and how fast to be going when we get there. brake is for the ones that want us slower.
    next(y, way) {
      const { i, t } = locate(y); let to = null;
      const ask = (e, v, brake) => { const far = (e - t) * way; if (far > 1e-7 && (!to || far < to.far)) to = { far, y: place(i, e), v, brake }; };
      for (const tk of takes[i] || []) { const end = way > 0 ? 0 : 1; ask(tk[end], seam(i, tk, end, way > 0).v, true); }
      if (way > 0) { if (i < LAST) ask(catches[i], DOOR, false); } else if (i > 0) ask(0, DOOR, false);
      return to;
    },
    // Straight to a galaxy, from anywhere.
    go(to, land) { if (!ride) { drop(); start("warp", to, land); } },
    step(y, dt, v = 0) {
      if (!begun) { begun = true; Object.assign(state, locate(y)); return state; }
      if (ride) { step(dt); return state; }
      if (take) { roll(dt); return state; }
      const p = locate(y), now = state.i;
      if (p.i === now && (now === LAST || p.t < catches[now])) state.t = reach(state.t, p.t, v, dt);
      else if (p.i === now) { start("on", now + 1, undefined, v); step(dt); }
      else { start(p.i === now + 1 ? "on" : p.i === now - 1 ? "back" : "warp", p.i, undefined, v); step(dt); }
      return state;
    }
  };
}
