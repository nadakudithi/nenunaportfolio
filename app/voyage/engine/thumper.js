/*
  The bike's engine, run for real: one 411 cc cylinder with a piston, two
  valves and a spark. Gas is squeezed, burnt and let go, and what you hear is
  the pressure of it travelling down the header, through the silencer and out
  of the tailpipe, plus the air being pulled in and the valve gear ticking.
  Nothing in here is a note or a loop. Every stroke is worked out.

  It has to stand on its own (no imports, nothing from outside), because its
  text is handed to the audio thread. See sound.js.
*/
export function thumper(rate) {
  const PI = Math.PI, TAU = 2 * PI, dt = 1 / rate, R = Math.random;
  const SWEPT = 4.11e-4, CLEAR = SWEPT / 8.5, STILL = .03;                  // cubic metres, and how heavy the flywheel is
  const HOT = 540, COLD = 345, ZX = 2.55, ZI = 3.1;                         // speed of sound in the pipes; pressure (atm) per (m3/s) of flow in each
  // A pipe is two waves passing each other.
  const pipe = (metres, c) => { const n = Math.max(4, Math.round(metres / c * rate)), size = n * 2 + 8; return { n, size, out: new Float32Array(size), back: new Float32Array(size), i: 0 }; };
  const header = pipe(.95, HOT), can = pipe(.34, HOT * .86), tail = pipe(.26, HOT * .8), throat = pipe(.42, COLD);
  const read = (line, a, i, d) => { let x = i - d; while (x < 0) x += line.size; const k = Math.floor(x), f = x - k; return a[k % line.size] * (1 - f) + a[(k + 1) % line.size] * f; };
  // Things that ring when they're tapped: rocker cover, fins, casing.
  const bells = [[1180, .006, .5], [1930, .004, .7], [2870, .003, .8], [4150, .0022, .6], [6100, .0014, .4]].map(([f, fall, v]) => { const r = Math.exp(-dt / fall), w = TAU * f * dt; return { a: 2 * r * Math.cos(w), b: -r * r, v: v * Math.sin(w), y1: 0, y2: 0 }; });
  // What the bike's size does to it: weight round 170, less edge up top.
  const tone = (f, q, db, shelf) => { const A = 10 ** (db / 40), w = TAU * f * dt, c = Math.cos(w), al = Math.sin(w) / 2 / q, s = 2 * Math.sqrt(A) * al, k = shelf ? [A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s), A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s] : [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A], n = k.map((x) => x / k[3]); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = n[0] * x + n[1] * x1 + n[2] * x2 - n[4] * y1 - n[5] * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const body = tone(150, .55, 9), chest = tone(380, .7, 9), dull = tone(1900, .6, -8, true);
  let turn = 5.2, w = 0, P = 1, heat = 0, burn = 0, sparkAt = 0, charge = 0, bias = 0, lpEnd = 0, lpCan = 0, lpHead = 0, lpThroat = 0, lastU = 0, lastI = 0, jet1 = 0, jet2 = 0, jet3 = 0, suck1 = 0, suck2 = 0, tap = 0, dc = 0, dcY = 0, whirr = 0, spin = 0, pop = 0, soft1 = 0, rich = 0, gone = 1;
  // How far open a valve is, between two points in the cycle (radians).
  const lift = (at, a, b) => (at > a && at < b ? Math.sin((at - a) / (b - a) * PI) ** 1.3 : 0);
  // Flow through a gap: steep for a small push, choked for a big one.
  const through = (d, top) => { const x = Math.abs(d) / top * 1.5; return Math.sign(d) * Math.min(.8, x / Math.sqrt(x + .05)); };
  const D = PI / 180, EO = 134 * D, EC = 372 * D, IO = 346 * D, IC = 588 * D;
  /*
    rpm is where the engine should be, load how far the throttle's open,
    fuel whether it fires, and crank whether the starter's turning it.
  */
  return (rpm, load, fuel, crank) => {
    const aim = rpm / 60 * TAU, was = turn;
    if (w < 1 && rpm < 60) { P += (1 - P) * .001; }
    // The crank: pushed by the gas, dragged by the bike. That push and drag is the lope you hear ticking over.
    const V = CLEAR + SWEPT * (1 - Math.cos(turn)) / 2, dV = SWEPT / 2 * Math.sin(turn), push = (P - 1) * 101325 * dV;
    bias += (aim - w) * 130 * dt; if (bias > 4000) bias = 4000; if (bias < -4000) bias = -4000; w += (push / STILL + bias + (aim - w) * 16) * dt; if (w < 0) w = 0; if (w > 800) w = 800;
    turn += w * dt; if (turn >= 2 * TAU) turn -= 2 * TAU;
    const at = turn, moved = dV * w * dt;
    // The spark, a little before the top. No two burns are the same, least of all when it's idling.
    if (was < 2 * TAU - .3 && (at >= 2 * TAU - .3 || at < 1)) { sparkAt = 1; const lazy = 1 - load, wild = .07 + .2 * lazy * lazy, over = load < .06 && rpm > 2300; heat = fuel ? (over ? (R() < .42 ? .5 : .06) : 1 + (R() + R() - 1) * wild) : 0; if (over && fuel && heat < .1 && R() < .16) rich = 1; burn = 0; tap += .5 * fuel; }
    if (sparkAt && heat) { const speed = w * dt / (52 * D), k = Math.min(1 - burn, speed); burn += k; P += 5 * charge * k * heat / V; if (burn >= 1) sparkAt = 0; }
    if (was < EC && at >= EC) tap += .55; if (was < IC && at >= IC) { tap += .8; charge = P * V; } if (was < EO && at >= EO) tap += .3;
    // Out through the exhaust valve, into the header.
    const xo = lift(at, EO, EC), io = lift(at, IO, IC), hb = read(header, header.back, header.i, header.n);
    let q = 0; if (xo) { const pp = 1 + 2 * hb, d = P - pp, top = Math.max(P, pp); q = xo * 5.4e-4 * HOT * through(d, top) * Math.min(3, Math.sqrt(top)); const cap = Math.abs(d) / (Math.max(P, .2) * 1.3) * V / dt * .5; if (Math.abs(q) > cap) q = Math.sign(q) * cap; }
    // In through the other, past the throttle.
    const gulp = read(throat, throat.back, throat.i, throat.n), feed = (.34 + .66 * Math.min(1, load * 1.15)) + gulp * 1.4;
    let qi = 0; if (io) { const d = feed - P, top = Math.max(P, feed); qi = io * 6.2e-4 * COLD * through(d, top); const cap = Math.abs(d) / (Math.max(P, .2) * 1.3) * V / dt * .5; if (Math.abs(qi) > cap) qi = Math.sign(qi) * cap; }
    P += -1.32 * P * (moved + (q - qi) * dt) / V + (1 - P) * .4 * dt * 60; if (!(P > .08)) P = .08; if (P > 95) P = 95;
    // Fuel that didn't burn going off in the hot pipe: the pop when you shut the throttle.
    if (rich && xo > .6) { pop = .35 + R() * .35; rich = 0; } pop *= Math.exp(-dt / .0011);
    /*
      Down the header. A strong wave runs faster than a weak one, so it piles up
      into a hard edge on the way: that's the bark.
    */
    const inn = hb * .93 + ZX * q + pop * (R() * .5 + .6); header.out[header.i] = inn; const flat = read(header, header.out, header.i, header.n), sharp = read(header, header.out, header.i, header.n / (1 + Math.max(-.35, Math.min(.75, flat * .8))));
    lpHead += (sharp - lpHead) * .62; const cb = read(can, can.back, can.i, can.n);
    // Into the silencer: a wide box, which throws most of it straight back.
    const r1 = -.62, toCan = lpHead * (1 + r1) - cb * r1, toHead = lpHead * r1 + cb * (1 - r1); header.back[header.i] = toHead * .9; header.i = (header.i + 1) % header.size;
    can.out[can.i] = toCan; const cf = read(can, can.out, can.i, can.n); lpCan += (cf - lpCan) * .3; const tb = read(tail, tail.back, tail.i, tail.n), r2 = .66, toTail = lpCan * (1 + r2) - tb * r2 * .9, toCanBack = lpCan * r2 + tb * (1 - r2); can.back[can.i] = toCanBack * .6; can.i = (can.i + 1) % can.size;
    // And out of the end, where most of the low part turns back again.
    tail.out[tail.i] = toTail; const tf = read(tail, tail.out, tail.i, tail.n); lpEnd += (tf - lpEnd) * .2; tail.back[tail.i] = -lpEnd * .85; tail.i = (tail.i + 1) % tail.size;
    const u = tf + lpEnd * .85, loud = (u - lastU) * rate / 2600; lastU = u;
    // Torn air behind every pulse.
    const n1 = R() * 2 - 1, blow = u * u * .9 + Math.abs(q) * .5; jet1 += (n1 * blow - jet1) * .32; jet2 += (jet1 - jet2) * .05; const hissy = jet1 - jet2;
    // The airbox, breathing in.
    throat.out[throat.i] = gulp * .6 - ZI * qi; const tfw = read(throat, throat.out, throat.i, throat.n); lpThroat += (tfw - lpThroat) * .3; throat.back[throat.i] = -lpThroat * .5; throat.i = (throat.i + 1) % throat.size;
    const ui = tfw + lpThroat * .5, draw = (ui - lastI) * rate / 5200; lastI = ui; suck1 += (draw + (R() * 2 - 1) * ui * ui * .7 - suck1) * .06; suck2 += (suck1 - suck2) * .06;
    // The top end.
    const k = Math.min(1, w / 520), hitit = tap * (.25 + k * .9) * (.75 + R() * .5); tap = 0; jet3 = jet3 * .9 + hitit * (R() * 2 - 1) * 4; let ring = 0; for (let b = 0; b < 5; b++) { const m = bells[b], y = m.a * m.y1 + m.b * m.y2 + (hitit * 3 + jet3) * m.v; m.y2 = m.y1; m.y1 = y; ring += y; }
    // Gears and chain, and the starter while it's working.
    spin += w * dt * 27; if (spin > TAU) spin -= TAU; whirr += ((R() * 2 - 1) - whirr) * .3; const gears = (Math.sin(spin) + .4 * Math.sin(spin * 2 + 1)) * (.004 + k * .012) + whirr * (.004 + k * .02), starter = crank ? (Math.sin(spin * 1.61) + .6 * Math.sin(spin * 3.22) + .4 * Math.sin(spin * 4.83)) * .07 + whirr * .09 : 0;
    const alive = fuel || crank || w > 20 ? 1 : 0; gone += (alive - gone) * .0006;
    const x = dull(chest(body(loud * .95 + u * .5 + hissy * 1.9 + suck2 * .17)) + ring * .008 + gears + starter) * gone; dc += (x - dc) * .0035; soft1 += (x - dc - soft1) * .55; dcY = soft1;
    return Math.tanh(dcY * .62);
  };
}
