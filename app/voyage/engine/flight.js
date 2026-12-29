import * as THREE from "three";
import { clamp } from "./kit";

/*
  How things move. A ship key is [t, x, y, z, yaw, hover]: with hover at 0 the
  ship points wherever its path is really going and banks into the turns; at 1
  it's level and faces `yaw`, for landings. A shot key is
  [t, x, y, z, lookX, lookY, lookZ]. Where a scene is cut like a film (film), each
  shot has keys of its own and nothing's joined up between them.
*/

// A smooth curve through keys of uneven spacing that never overshoots them, so
// a ship set down on a pad doesn't dip through it.
const slope = (k, i, n) => {
  const last = k.length - 1;
  const d0 = i > 0 ? (k[i][n] - k[i - 1][n]) / Math.max(1e-5, k[i][0] - k[i - 1][0]) : null;
  const d1 = i < last ? (k[i + 1][n] - k[i][n]) / Math.max(1e-5, k[i + 1][0] - k[i][0]) : null;
  if (d0 === null) return d1; if (d1 === null) return d0;
  if (d0 * d1 <= 0) return 0;
  const h0 = k[i][0] - k[i - 1][0], h1 = k[i + 1][0] - k[i][0], m = (d0 * h1 + d1 * h0) / (h0 + h1);
  return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(d0), Math.abs(d1)));
};
export const along = (keys, t, out) => {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const b = keys[i], c = keys[i + 1], h = c[0] - b[0], u = clamp((t - b[0]) / h), u2 = u * u, u3 = u2 * u;
  for (let n = 1; n < b.length; n++) out[n - 1] = (2 * u3 - 3 * u2 + 1) * b[n] + (u3 - 2 * u2 + u) * slope(keys, i, n) * h + (3 * u2 - 2 * u3) * c[n] + (u3 - u2) * slope(keys, i + 1, n) * h;
  return out;
};
export const key = (t, [x, y, z], yaw = 0, hover = 0) => [t, x, y, z, yaw, hover];
export const plus = ([a, b, c], [x, y, z]) => [a + x, b + y, c + z];

export const HOME = [0, -.82, -5.6];   // where the ship sits in front of the camera in open flight
const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, -1);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/*
  Turning round. Not a spin on the spot: the ship steers out a little, comes
  round in a wide banked loop and rolls level again, back on the line it left.
  The counter-steer is solved so that the loop closes exactly.
*/
const LOOP = (() => {
  const N = 160, sweep = (k, a) => Math.PI * k * k * k * (k * (k * 6 - 15) + 10) - a * Math.sin(k * Math.PI * 2) * Math.sin(k * Math.PI);
  const side = (a) => { let x = 0; for (let i = 0; i < N; i++) x += Math.sin(sweep((i + .5) / N, a)); return x / N; };
  let lo = 0, hi = 2.4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (side(m) > 0) lo = m; else hi = m; }
  const p = [[0, 0]]; for (let i = 0; i < N; i++) { const y = sweep((i + .5) / N, lo); p.push([p[i][0] - Math.sin(y) / N, p[i][1] - Math.cos(y) / N]); }
  return { yaw: (k) => sweep(k, lo), at: (k) => { const f = clamp(k) * N, i = Math.min(N - 1, Math.floor(f)), u = f - i; return [0, 1].map((n) => p[i][n] + (p[i + 1][n] - p[i][n]) * u); } };
})();
// base is which way it was facing (0 on, 1 back), k how far round it is.
export const turning = (base, k, size = 15) => {
  const yaw = LOOP.yaw(k), [x, z] = LOOP.at(k), s = base ? -1 : 1, rate = (LOOP.yaw(Math.min(1, k + .01)) - LOOP.yaw(Math.max(0, k - .01))) / .02;
  return { yaw: yaw + base * Math.PI, x: x * size * s, z: z * size * s, y: Math.sin(k * Math.PI) ** 2 * .5, bank: clamp(rate * .15, -.35, .95) };
};

export function createFlight() {
  const buf = new Float32Array(5), shot = new Float32Array(6);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), look = new THREE.Vector3();
  const e = new THREE.Euler(0, 0, 0, "YXZ"), qPath = new THREE.Quaternion(), qHover = new THREE.Quaternion(), qShot = new THREE.Quaternion(), m = new THREE.Matrix4();
  const out = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), hover: 0, bank: 0 };
  const cam = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
  // The path carries on in a straight line past both ends.
  const at = (s, t, v) => {
    const k = clamp(t);
    along(s.path, k, buf); v.set(buf[0], buf[1], buf[2]);
    if (t !== k) v.z -= (t - k) * s.len * 5;
    return v;
  };
  const heading = (s, t, step) => { at(s, t + step, b).sub(at(s, t - step, a)); return b.lengthSq() < 1e-7 ? null : Math.atan2(-b.x, -b.z); };
  return {
    hovering(s, t) { along(s.path, clamp(t), buf); return clamp(buf[4]); },
    // turn is from turning(), above.
    ship(s, t, turn) {
      const step = .16 / s.len;
      const yaw = heading(s, t, step) ?? 0, len = b.length(), pitch = len ? clamp(Math.asin(clamp(b.y / len, -1, 1)), -.75, .75) : 0;
      const y1 = heading(s, t + step * 3, step), y0 = heading(s, t - step * 3, step);
      const bank = y1 === null || y0 === null ? 0 : clamp(wrap(y1 - y0) * 1.6, -.6, .6);
      const edge = clamp(t / .02) * clamp((1 - t) / .02);
      at(s, t, out.position); along(s.path, clamp(t), buf);
      const hover = clamp(buf[4]), open = 1 - hover;
      const head = wrap(yaw) * edge, way = Math.cos(turn.yaw), c = Math.cos(head), q = Math.sin(head);
      out.position.x += (turn.x * c + turn.z * q) * open; out.position.z += (turn.z * c - turn.x * q) * open; out.position.y += turn.y * open;
      e.set(pitch * edge * way, head + turn.yaw, bank * edge * way + turn.bank);
      qPath.setFromEuler(e); e.set(0, buf[3], 0); qHover.setFromEuler(e);
      out.quaternion.copy(qPath).slerp(qHover, hover);
      out.hover = hover; out.bank = bank * edge * open;
      return out;
    },
    // Behind the ship on the open stretches, a planned shot where there's a story.
    camera(s, t, narrow) {
      at(s, t + .35 / s.len, b); at(s, t - .7 / s.len, a); d.subVectors(b, a); d.y *= .55;
      const edge = clamp(t / .03) * clamp((1 - t) / .03);
      if (d.lengthSq() < 1e-6) d.copy(AHEAD); d.normalize().lerp(AHEAD, 1 - edge).normalize();
      cam.sway = 0; at(s, t, cam.position).addScaledVector(d, HOME[2] - narrow * 1.9).addScaledVector(UP, -HOME[1] - narrow * .1);
      m.lookAt(a.set(0, 0, 0), d, UP); cam.quaternion.setFromRotationMatrix(m);
      let w = 0; cam.reach = 40; cam.cut = 0; cam.film = null;
      for (const [a0, a1, b0, b1] of s.hold) w = Math.max(w, Math.min(clamp((t - a0) / Math.max(1e-4, a1 - a0)), clamp((b1 - t) / Math.max(1e-4, b1 - b0))));
      const cut = s.film?.find((f) => t >= f.from && t < f.to); if (cut?.hard) w = 1;   // (cut straight to it, not eased into)
      if (w > 0) {
        w = w * w * (3 - 2 * w);
        cam.cut = cut?.id || 0; cam.film = cut || null; cam.sway = cut?.sway || 0;
        along(cut?.keys || s.shots, t, shot); a.set(shot[0], shot[1], shot[2]); look.set(shot[3], shot[4], shot[5]); if (cut?.near) { at(s, t, d); a.add(d); if (cut.both) look.add(d); }
        // On a tall screen the words are underneath, so the subject comes to the middle.
        const f = cut ? undefined : s.focus?.(t); if (f?.isVector3) look.lerp(f, narrow * .9); else if (f !== undefined) look.x += (f - look.x) * narrow * .85;
        if (cut?.aside && narrow) { const [x, y, z] = cut.aside(t); look.x += x * narrow; look.y += y * narrow; look.z += z * narrow; }   // (what a wide screen fits in at the edge)
        const back = cut ? a.distanceTo(look) * (cut.wide ?? .7) : s.back; if (back) a.add(d.subVectors(a, look).normalize().multiplyScalar(back * narrow)); if (cut?.floor !== undefined) a.y = Math.max(a.y, cut.floor);   // (never backing down through the ground)
        m.lookAt(a, look, UP); qShot.setFromRotationMatrix(m);
        cam.reach = a.distanceTo(look); cam.position.lerp(a, w); cam.quaternion.slerp(qShot, w);
      }
      cam.shot = w;
      return cam;
    }
  };
}
