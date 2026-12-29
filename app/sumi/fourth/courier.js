/*
  Him.

  A shadow with a skeleton. Every way he can move is a function that says where his hands,
  feet and hips go; whichever he's meant to be doing, he eases into it, so nothing's ever
  cut to. His legs turn with the ground he's covered (never with a clock), so his feet don't
  slide however you scroll. The scarf, coat tails and straps are loose cloth.
*/
import { TALL, clamp, hash, lerp, ramp } from "./road";

const T = TALL, INK = [14, 13, 13], PALE = [230, 226, 218], RED = "#c62d22", TAU = Math.PI * 2;
const mix = (a, b, t) => `rgb(${a.map((n, i) => Math.round(lerp(n, b[i], t))).join()})`;

// lean, head, hands (from the shoulder), feet (from the hips), how high the hips are off the ground, turn. 1 is his height; forward is x, up is y. Angles in radians.
const pose = (lean, head, hx, hy, ix, iy, fx, fy, gx, gy, hip, turn = 0) => [lean, head, hx, hy, ix, iy, fx, fy, gx, gy, hip, turn];
const foot = (u, stance, reach, back, high) => { u -= Math.floor(u); if (u < stance) return [lerp(reach, -back, u / stance), 0]; const t = (u - stance) / (1 - stance), e = t * t * (3 - 2 * t); return [lerp(-back, reach, e), high * Math.sin(Math.PI * t ** .8)]; };
const MOVES = {
  stand: ({ clock }) => { const b = Math.sin(clock * 1.7) * .004; return pose(.05, 0, .05, -.275 + b, -.045, -.275 + b, .075, -.485 - b, -.07, -.485 - b, .485 + b); },
  walk: ({ step, clock }) => { const u = step / (T * .72), a = foot(u, .6, .19, .21, .07), b = foot(u + .5, .6, .19, .21, .07), hip = .476 + .012 * Math.cos(u * 2 * TAU), s = Math.sin(u * TAU) * .13; return pose(.12, -.05, .03 - s, -.265, .03 + s, -.265, a[0], a[1] - hip, b[0], b[1] - hip, hip); },
  run: ({ step, speed }) => {
    const long = 1.62, u = step / (T * long), a = foot(u, .34, .27, .3, .3), b = foot(u + .5, .34, .27, .3, .3), hip = .42 + .035 * Math.cos((u - .17) * 2 * TAU + Math.PI), s = Math.cos(u * TAU - .4), hard = clamp((speed - 6) / 16);
    // Arms swing against the legs; flat out, they trail behind him.
    return pose(.42 + hard * .34, -.22 - hard * .2, lerp(.05 - s * .19, -.24, hard * .8), lerp(-.2 + Math.abs(s) * .08, -.1, hard * .8), lerp(.05 + s * .19, -.27, hard * .8), lerp(-.2 + Math.abs(s) * .08, -.04, hard * .8), a[0], a[1] - hip, b[0], b[1] - hip, hip);
  },
  leap: ({ air }) => { const up = clamp(air * .5 + .5); return pose(lerp(.1, .5, up), lerp(.1, -.3, up), lerp(.2, .22, up), lerp(.16, .1, up), lerp(-.2, -.24, up), lerp(.14, -.02, up), lerp(.16, .3, up), lerp(-.42, -.26, up), lerp(-.12, -.3, up), lerp(-.36, -.3, up), .46); },
  sink: ({ clock }) => pose(-.12, .3, .15, .23, -.19, .2, .12, -.38 + .03 * Math.sin(clock * 5), -.1, -.42 - .03 * Math.sin(clock * 5), .3),
  // Breaststroke, more or less. Head first, wherever the road's going.
  swim: ({ step, heading, clock }) => { const u = step / 5.6, c = .5 - .5 * Math.cos(u * TAU), a = lerp(2.95, .5, c ** .8), l = lerp(.29, .27, Math.sin(c * Math.PI)), k = Math.sin(u * TAU) * .1, w = Math.sin(clock * 2.4) * .02; return pose(0, -.12, Math.sin(a) * l + .02, -Math.cos(a) * l, Math.sin(a - .32) * l - .03, -Math.cos(a - .32) * l, .08 + k * .7 + w, -.485 + Math.max(0, k) * .7, -.07 - k * .5 - w, -.49 + Math.max(0, -k) * .7, .05, heading); },
  float: ({ clock }) => { const s = Math.sin(clock * 1.5); return pose(-.04 + s * .05, .12, .035, .275, -.13 + s * .03, -.2, .07 + s * .035, -.43, -.05 + Math.sin(clock * 1.5 - .7) * .06, -.4, .47, s * .07); },
  ride: ({ clock, speed }) => { const b = Math.sin(clock * 31) * .002 * clamp(speed / 6); return pose(.62 + clamp(speed / 40) * .16, -.34, .205, -.135, .19, -.145, .13, -.29, .115, -.285, .5 + b); },
  cheer: ({ clock }) => { const b = Math.sin(clock * 7) * .02; return pose(-.05, .02, .27, .27 + b, -.27, .26 - b, .13, -.29, .115, -.285, .5); }
};
const N = 12;

// Two bones to a joint.
const bend = (a, b, m, n, way) => { const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1e-4, l = Math.min(far, (m + n) * .998), th = Math.atan2(dy, dx) + way * Math.acos(clamp((m * m + l * l - n * n) / (2 * m * l), -1, 1)); return [a[0] + Math.cos(th) * m, a[1] + Math.sin(th) * m]; };

// Loose cloth: a string of points that remember where they were.
function cloth(n, seg, drop) {
  const p = []; let set = false;
  return { p, w: 0, step(x, y, wind, dt, water) {
    if (!set || Math.hypot(p[0][0] - x, p[0][1] - y) > 5) { set = true; for (let i = 0; i < n; i++) p[i] = [x - i * seg * .7, y - i * seg * .5, x - i * seg * .7, y - i * seg * .5]; }
    const keep = water ? .86 : .93, gravity = (water ? 1.2 : -19 * drop) * dt * dt;
    for (let i = 1; i < n; i++) { const q = p[i], vx = clamp((q[0] - q[2]) * keep, -.8, .8), vy = clamp((q[1] - q[3]) * keep, -.8, .8); q[2] = q[0]; q[3] = q[1]; q[0] += vx + (wind[0] + wind[2] * Math.sin(wind[3] * 6.5 - i * .8)) * dt * dt * (.5 + i / n); q[1] += vy + gravity + wind[2] * Math.cos(wind[3] * 5.3 - i * 1.05) * dt * dt * .8 * (.4 + i / n); }
    p[0][0] = x; p[0][1] = y; for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) { const a = p[i - 1], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-4, f = (l - seg) / l, m = i === 1 ? 1 : .6; b[0] -= dx * f * m; b[1] -= dy * f * m; if (i > 1) { a[0] += dx * f * .4; a[1] += dy * f * .4; } }
  } };
}

export function createCourier(size = 1024) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; const g = canvas.getContext("2d", { willReadFrequently: false });
  const SPAN = 9.6, now = MOVES.stand({ clock: 0 }), scarf = [cloth(11, T * .085, .22), cloth(9, T * .085, .3)], tails = Array.from({ length: 5 }, (_, i) => cloth(5, T * .05, .9 + i * .1));
  let face = 1, turned = 1, salt = 0, beat = 0, umbrella = 0, bike = 0;
  const wob = (n) => (hash(beat * 7.3 + n) - .5) * 2;
  // Shapes, with a brush's edge. All wound the same way, so they add up.
  const wind = (pts) => { let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; } return area < 0 ? [...pts].reverse() : pts; };
  const soft = (path, pts, rough) => { const p = wind(pts).map(([x, y]) => rough ? [x + wob(salt++) * rough, y + wob(salt++) * rough] : [x, y]), n = p.length, mid = (i) => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2], m = mid(n - 1); path.moveTo(m[0], m[1]); for (let i = 0; i < n; i++) { const q = mid(i); path.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); } path.closePath(); };
  const hard = (path, pts) => { wind(pts).forEach((p, i) => i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])); path.closePath(); };
  const limb = (path, a, b, wa, wm, wb, rough = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, at = (t, w) => [a[0] + dx * t - uy * w, a[1] + dy * t + ux * w]; soft(path, [[a[0] - ux * wa * .7, a[1] - uy * wa * .7], at(0, wa), at(.3, lerp(wa, wm, .7)), at(.6, wm), at(1, wb), [b[0] + ux * wb * .7, b[1] + uy * wb * .7], at(1, -wb), at(.6, -wm), at(.3, -lerp(wa, wm, .7)), at(0, -wa)], rough); };
  const strip = (path, pts, w0, w1, rough = 0) => { const l = [], r = [], n = pts.length - 1; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, i / n) * (1 + Math.sin(i * 1.9) * .14); l.push([p[0] - dy / m * w, p[1] + dx / m * w]); r.push([p[0] + dy / m * w, p[1] - dx / m * w]); }); soft(path, [...l, ...r.reverse()], rough); };

  // The bike, side on. Drawn in units, wheels on the ground, y up.
  const WHEEL = .52, AXLE = 1.04;
  const machine = (spin, ink, paper, dust) => {
    const wheel = (x) => { g.save(); g.translate(x, WHEEL); g.strokeStyle = paper; g.lineWidth = .24; g.beginPath(); g.arc(0, 0, WHEEL - .07, 0, TAU); g.stroke(); g.strokeStyle = ink; g.lineWidth = .17; g.stroke(); g.rotate(-spin / WHEEL); g.lineWidth = .05; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * WHEEL * .98, Math.sin(a) * WHEEL * .98); g.lineTo(Math.cos(a) * WHEEL * 1.07, Math.sin(a) * WHEEL * 1.07); g.stroke(); } g.lineWidth = .018; g.globalAlpha = .9 - dust * .55; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * WHEEL * .85, Math.sin(a) * WHEEL * .85); g.stroke(); } g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.arc(0, 0, .1, 0, TAU); g.fill(); g.restore(); };
    wheel(-AXLE); wheel(AXLE); const body = new Path2D(), lines = new Path2D(), light = new Path2D();
    hard(body, [[-1.42, 1.3], [-1.2, 1.2], [-.62, 1.16], [-.1, 1.2], [.0, 1.34], [-.35, 1.36], [-.95, 1.33], [-1.36, 1.38]]); soft(body, [[-.12, 1.18], [.02, 1.5], [.34, 1.56], [.62, 1.42], [.6, 1.16], [.2, 1.1]], 0); hard(body, [[-.4, 1.16], [.52, 1.2], [.46, .62], [.22, .42], [-.28, .42], [-.46, .7]]); hard(body, [[.5, 1.34], [.66, 1.42], [1.16, .62], [1.08, .5], [.98, .56]]); hard(body, [[-.3, .7], [-.34, .56], [-1.12, .46], [-1.12, .6]]); hard(body, [[-.9, 1.18], [-.78, 1.16], [-.72, .56], [-.84, .56]]);
    hard(body, [[.62, .98], [.76, 1.12], [1.05, 1.16], [1.4, 1.02], [1.56, .8], [1.36, .96], [1.05, 1.06], [.8, 1.02]]); hard(body, [[-1.02, .84], [-.3, .62], [-.3, .52], [-1.36, .76], [-1.4, .86]]); soft(body, [[.7, 1.3], [.66, 1.5], [.82, 1.58], [.98, 1.48], [.96, 1.28], [.82, 1.22]], 0); hard(body, [[.44, 1.5], [.36, 1.72], [.24, 1.72], [.22, 1.68], [.32, 1.66], [.4, 1.46]]);
    for (let i = 0; i < 5; i++) { lines.moveTo(-.2, .78 + i * .075); lines.lineTo(.36, .8 + i * .075); } lines.moveTo(-1.2, 1.28); lines.lineTo(-.2, 1.27); lines.moveTo(.08, 1.44); lines.lineTo(.46, 1.45); lines.moveTo(-1.3, .8); lines.lineTo(-.4, .59); light.arc(.97, 1.39, .09, 0, TAU);
    g.lineJoin = "round"; g.strokeStyle = paper; g.lineWidth = .07; g.stroke(body); g.fillStyle = ink; g.fill(body); g.strokeStyle = paper; g.lineWidth = .022; g.globalAlpha = .7; g.stroke(lines); g.globalAlpha = 1; g.fillStyle = paper; g.fill(light);
  };
  const brolly = (at, a, open, ink, paper) => {
    // A paper umbrella: ribs, a rim, and a handle down to his fist.
    const R = lerp(.12, 1.42, open), H = lerp(1.1, .5, open); g.save(); g.translate(at[0], at[1]); g.rotate(a); g.lineCap = "round"; g.strokeStyle = paper; g.lineWidth = .14; g.beginPath(); g.moveTo(0, -.42); g.lineTo(0, 1.36); g.stroke(); g.strokeStyle = ink; g.lineWidth = .075; g.stroke(); g.translate(0, 1.36);
    const top = new Path2D(); top.moveTo(-R, -H); top.quadraticCurveTo(-R * .62, .0, 0, .1); top.quadraticCurveTo(R * .62, 0, R, -H); for (let i = 5; i >= 0; i--) { const x = lerp(-R, R, i / 6), m = lerp(-R, R, (i + .5) / 6); top.quadraticCurveTo(m, -H + .13 * open, x, -H); } top.closePath(); g.lineJoin = "round"; g.strokeStyle = paper; g.lineWidth = .09; g.stroke(top); g.fillStyle = ink; g.fill(top); g.strokeStyle = paper; g.lineWidth = .026; g.globalAlpha = .75; for (let i = 1; i < 6; i++) { const x = lerp(-R, R, i / 6); g.beginPath(); g.moveTo(0, .08); g.quadraticCurveTo(x * .7, -H * .16, x, -H); g.stroke(); } g.beginPath(); g.moveTo(-R * .66, -H * .4); g.quadraticCurveTo(0, -H * .1 + .06, R * .66, -H * .4); g.stroke(); g.globalAlpha = 1; g.strokeStyle = RED; g.lineWidth = .05; g.beginPath(); g.moveTo(-R * .86, -H * .72); g.quadraticCurveTo(-R * .5, -.02 - H * .1, 0, .02); g.quadraticCurveTo(R * .5, -.02 - H * .1, R * .86, -H * .72); g.stroke(); g.restore();
  };

  return {
    canvas, span: SPAN,
    /*
      o: x, y (where he is), move, way (1 right, -1 left), step (how far he's gone), speed, clock, dark (0 ink on paper,
      1 paper on ink), parcels, scale (pixels in a unit), toss (0 to 1), tilt (the slope), heading (which way he's swimming), wind
    */
    draw(o, dt) {
      beat = Math.floor(o.clock * 12); salt = 0; const dive = o.move === "swim", riding = o.move === "ride" || o.move === "cheer";
      if (o.way !== face) face = o.way; turned += (face - turned) * (1 - Math.exp(-dt * 16)); const f = Math.abs(turned) < .12 ? .12 * Math.sign(turned || 1) : turned;
      let want = MOVES[o.move]({ ...o, heading: dive ? o.heading : 0 }); if (o.move === "run" && o.speed < 7) { const w = MOVES.walk(o), u = ramp(o.speed, 2.6, 6.4); want = want.map((n, i) => lerp(w[i], n, u)); }
      const quick = 1 - Math.exp(-dt * (o.move === "run" || o.move === "walk" ? 24 : 10)); now.forEach((n, i) => { let d = want[i] - n; if (i === 11) d = Math.atan2(Math.sin(d), Math.cos(d)); now[i] = n + d * quick; });
      const [lean, head, hx, hy, ix, iy, fx, fy, gx, gy, hipUp, turn] = now; umbrella += ((o.move === "float" ? 1 : 0) - umbrella) * (1 - Math.exp(-dt * 7)); bike += ((riding ? 1 : 0) - bike) * (1 - Math.exp(-dt * 12));
      // Everything below is in units, y up, from the spot he's standing on.
      const c = Math.cos(turn), s = Math.sin(turn), hip = [riding ? -.25 * f : 0, hipUp * T], out = ([x, y]) => [hip[0] + f * (x * c + y * s) * T, hip[1] + (-x * s + y * c) * T];
      const most = o.move === "cheer" ? .41 : .303, chest = [Math.sin(lean) * .29, Math.cos(lean) * .29], H = lean * .55 + head, crown = (d) => [chest[0] + Math.sin(H) * d, chest[1] + Math.cos(H) * d], reach = (x, y) => { const l = Math.hypot(x, y), k = l > most ? most / l : 1; return [chest[0] + x * k, chest[1] + y * k]; };
      let near = reach(hx, hy); if (o.toss > 0 && o.toss < 1) { const a = lerp(-2.6, 1.5, ramp(o.toss, .1, .55)), w = ramp(o.toss, 0, .15) * (1 - ramp(o.toss, .7, 1)), t = reach(Math.sin(a + 1) * .29, Math.cos(a + 1) * .29); near = near.map((n, i) => lerp(n, t[i], w)); }
      const far = reach(ix, iy), j = { hip: [0, 0], chest, neck: crown(.05), head: crown(.12), hand: near, off: far, foot: [fx, fy], heel: [gx, gy], elbow: bend(chest, near, .155, .155, hy > .1 ? 1 : -1), wing: bend(chest, far, .155, .155, iy > .1 ? 1 : -1), knee: bend([.02, 0], [fx, fy], .255, .255, 1), shin: bend([-.02, 0], [gx, gy], .255, .255, 1), back: [chest[0] - Math.cos(lean) * .11, chest[1] + Math.sin(lean) * .11], rump: [-Math.cos(lean) * .115, Math.sin(lean) * .115 + .02] };
      for (const n in j) j[n] = out(j[n]);

      const dark = o.dark, ink = mix(INK, PALE, dark), paper = mix(PALE, INK, dark), k = Math.min(o.scale, size / SPAN), slope = o.tilt || 0, r = T * .005;
      const lx = Math.cos(slope), ly = Math.sin(slope), put = ([x, y]) => [o.x + x * lx - y * ly, o.y + x * ly + y * lx], pull = ([x, y]) => { const a = x - o.x, b = y - o.y; return [a * lx + b * ly, -a * ly + b * lx]; };
      const n = dt > .02 ? 2 : 1, blow = [o.wind || 0, 0, dive ? 3 : 7 + Math.min(16, o.speed * .5), o.clock]; for (let i = 0; i < n; i++) { const nk = put(j.neck); scarf.forEach((q, a) => q.step(nk[0], nk[1] + a * .02, blow, dt / n, dive)); tails.forEach((q, a) => { const p = put(a % 2 ? j.rump : j.hip); q.step(p[0] - f * a * .035, p[1], blow, dt / n, dive); }); }

      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); g.setTransform(k, 0, 0, -k, SPAN / 2 * k, size - (SPAN - (SPAN * .62)) * k); g.rotate(slope); g.lineJoin = "round"; g.lineCap = "round";
      const body = new Path2D(), fold = new Path2D(), red = new Path2D(), pole = new Path2D(), cloths = new Path2D();
      const crease = (a, b, w, m, id) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, sx = -dy / l, sy = dx / l; for (let i = 0; i < m; i++) { const q = id * 17 + i, u = (hash(q) * 1.7 - .85) * w, v = u * (.55 + hash(q + 5) * .7), t0 = hash(q + 3) * .45, t1 = t0 + .25 + hash(q + 7) * .5, h = T * (.0018 + hash(q + 9) ** 3 * .005), A = [a[0] + dx * t0 + sx * u, a[1] + dy * t0 + sy * u], B = [a[0] + dx * t1 + sx * v, a[1] + dy * t1 + sy * v], M = [(A[0] + B[0]) / 2 + sx * (h + T * .008), (A[1] + B[1]) / 2 + sy * (h + T * .008)]; fold.moveTo(...A); fold.quadraticCurveTo(...M, ...B); fold.quadraticCurveTo(M[0] - sx * h * 2, M[1] - sy * h * 2, ...A); } };
      crease(j.chest, j.hip, T * .075, 12, 1); crease(j.hip, j.knee, T * .066, 9, 2); crease(j.hip, j.shin, T * .066, 8, 3); crease(j.knee, j.foot, T * .036, 5, 4); crease(j.shin, j.heel, T * .036, 5, 5); crease(j.chest, j.elbow, T * .046, 6, 6); crease(j.chest, j.wing, T * .046, 5, 8);
      [["shin", "heel"], ["knee", "foot"]].forEach(([a, b]) => { limb(body, j.hip, j[a], T * .068, T * .078, T * .06, r); limb(body, j[a], j[b], T * .058, T * .042, T * .024, r * .7); const [x, y] = j[b], point = dive || o.move === "float" || o.move === "sink"; soft(body, point ? [[x - f * T * .03, y + T * .02], [x + f * T * .03, y + T * .02], [x + f * T * .04, y - T * .07], [x - f * T * .01, y - T * .07]] : [[x - f * T * .03, y + T * .02], [x + f * T * .03, y + T * .024], [x + f * T * .098, y + T * .008], [x + f * T * .09, y - T * .012], [x - f * T * .035, y - T * .012]], r * .4); });
      limb(body, j.hip, j.chest, T * .076, T * .078, T * .098, r); tails.forEach((q, i) => strip(body, q.p.map(pull), T * (.06 - i * .004), T * .006, r));
      [["wing", "off"], ["elbow", "hand"]].forEach(([a, b]) => { limb(body, j.chest, j[a], T * .056, T * .05, T * .05, r); const m = [lerp(j[a][0], j[b][0], .45), lerp(j[a][1], j[b][1], .45)], sag = T * .085 * (dive ? .3 : 1); soft(body, [[j[a][0], j[a][1] + T * .035], [m[0], m[1] + T * .03], [m[0], m[1] - T * .05], [j[a][0] - f * T * .03, j[a][1] - sag], [j[a][0] - f * T * .05, j[a][1]]], r); limb(body, j[a], j[b], T * .032, T * .024, T * .026, r * .4); });
      soft(body, Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return [j.head[0] + Math.cos(a) * T * .062, j.head[1] + Math.sin(a) * T * .07]; }), r * .5); limb(body, j.chest, j.head, T * .045, T * .036, T * .036);
      const tip = (H + turn) * f, tc = Math.cos(tip), ts = Math.sin(tip), on = (x, y) => [j.head[0] + (f * x * tc + y * ts) * T, j.head[1] + (-f * x * ts + y * tc) * T], eye = new Path2D();
      hard(body, [on(-.195, .012), on(-.1, .062), on(-.012, .125), on(.012, .125), on(.1, .06), on(.205, 0), on(.1, .015), on(-.09, .024)]); hard(eye, [on(.028, -.006), on(.066, -.012), on(.064, -.022), on(.03, -.017)]);
      const bx = j.back[0] - j.rump[0], by = j.back[1] - j.rump[1], side = [by, -bx], m = Math.hypot(...side) || 1, sx = -Math.sign(f) * Math.abs(side[0]) / m * (side[0] * f < 0 ? -1 : 1), sy = (side[1] / m) * -Math.sign(f);
      if (o.pack !== false) { hard(pole, [[j.rump[0] - bx * .12, j.rump[1] - by * .12], [j.rump[0] - bx * .12 + sx * .035, j.rump[1] - by * .12 + sy * .035], [j.back[0] + bx * .5 + sx * .035, j.back[1] + by * .5 + sy * .035], [j.back[0] + bx * .5, j.back[1] + by * .5]]); [.0, 1.36].forEach((t) => { const x = j.rump[0] + bx * t, y = j.rump[1] + by * t, w = T * .11; hard(pole, [[x, y], [x + sx * w, y + sy * w], [x + sx * w + bx * .035, y + sy * w + by * .035], [x + bx * .035, y + by * .035]]); }); }
      for (let i = 0; i < o.parcels; i++) { const t = .05 + i * .26, w = T * .1, x = j.rump[0] + bx * t, y = j.rump[1] + by * t; hard(red, [[x, y], [x + sx * w, y + sy * w], [x + sx * w + bx * .22, y + sy * w + by * .22], [x + bx * .22, y + by * .22]]); }
      scarf.forEach((q, i) => strip(cloths, q.p.map(pull), T * .034, T * .013, r));

      // The dry end of the brush, when he's quick.
      if (o.speed > 7 && !dive && bike < .5) { const long = Math.min(1.5, (o.speed - 7) * .11), from = ["hip", "chest", "head", "elbow", "knee", "foot", "wing", "heel", "rump"], tr = o.trail || [-f, 0]; g.fillStyle = ink; for (let i = 0; i < 26; i++) { const p = j[from[i % 9]], a = hash(beat + i * 3.1), l = long * (.12 + hash(beat * 3 + i) ** 2 * 1.1), w = T * .015 * a * a + .006, x = p[0] + wob(i + 50) * T * .06, y = p[1] + wob(i + 90) * T * .06; g.beginPath(); g.moveTo(x - tr[1] * w, y + tr[0] * w); g.lineTo(x + tr[0] * l, y + tr[1] * l); g.lineTo(x + tr[1] * w, y - tr[0] * w); g.fill(); } }
      if (bike > .02) { g.save(); g.globalAlpha = bike; g.scale(f, 1); machine(o.spin || 0, ink, paper, clamp(o.speed / 14)); g.restore(); g.globalAlpha = 1; }
      g.strokeStyle = paper; g.lineWidth = T * .036; g.stroke(cloths); g.fillStyle = RED; g.fill(cloths); if (o.parcels || o.pack !== false) { g.stroke(pole); if (o.parcels) { g.stroke(red); g.fill(red); g.strokeStyle = mix(INK, INK, 0); g.lineWidth = T * .008; g.stroke(red); } g.fillStyle = ink; g.fill(pole); g.strokeStyle = paper; g.lineWidth = T * .036; }
      if (umbrella > .03) brolly(j.hand, -turn * f + Math.sin(o.clock * 1.5) * .04, umbrella, ink, paper);
      g.strokeStyle = paper; g.lineWidth = T * .034; g.stroke(body); g.fillStyle = ink; g.fill(body); g.fillStyle = paper; g.globalAlpha = .5; g.fill(fold); g.globalAlpha = 1; g.fill(eye);
      return { k, back: put([(j.back[0] + j.rump[0]) / 2, (j.back[1] + j.rump[1]) / 2]), hand: put(j.hand), foot: j.foot };
    },
    // The bike by itself, to leave parked.
    parked() { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); const k = 256, c = document.createElement("canvas"); c.width = k * 3.6; c.height = k * 2; g.setTransform(k, 0, 0, -k, c.width / 2, c.height - 4); machine(0, mix(INK, PALE, 0), mix(PALE, INK, 0), 0); c.getContext("2d").drawImage(canvas, 0, 0); return c; }
  };
}
