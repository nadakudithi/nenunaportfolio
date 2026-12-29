/* The director: reads the scroll, puts him where he should be, points the camera, lights the place and says when things make a noise. */
import { THREE, clamp, forget, lerp, ramp, smooth, FAT } from "./kit";
import { T } from "./times";
import { AIR, O, TURN, strikes } from "./places";
import { createStage } from "./stage";
import { createBrush, createDoll } from "./doll";
import { pathAt, pose, shoot } from "./course";
import { createEnd, createHall } from "./hall";
import { createGates } from "./gates";
import { createDoors } from "./doors";
import { createJobs } from "./jobs";
import { createNight, createSky, createVoid } from "./night";

export async function createFilm(root, { canvas, sound, say }) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 620 || window.matchMedia("(pointer: coarse)").matches, rest = () => new Promise((r) => setTimeout(r));
  await Promise.race([Promise.all([document.fonts.load(`40px ${FAT}`, "FINANCE福一二三四五六七火当たり遊夜楽"), document.fonts.load(`40px ${FAT}`, "ゲームカプセルンタ")]), new Promise((r) => setTimeout(r, 3500))]).catch(() => {});
  const stage = createStage(canvas, AIR, small), { scene, camera } = stage, kit = { scene, stage, small }; await rest();
  const doll = createDoll(small), brush = createBrush(); scene.add(doll.group, brush); await rest();
  const sets = []; for (const make of [createHall, createGates, createDoors]) { sets.push(make(kit)); await rest(); } sets.push(...createJobs(kit)); await rest(); for (const make of [createNight, createSky, createEnd, createVoid]) { sets.push(make(kit)); await rest(); }
  doll.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });

  const D = { p: new THREE.Vector3(), steady: new THREE.Vector3(), roll: 0, lean: 0, tip: 0, yaw: 0, squash: 1 }, cam = { eye: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30, side: 0 }, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), tmp = new THREE.Vector3();
  const marks = [...root.querySelectorAll("[data-a]")].map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b, on: null }));
  let v = 0, was = null, eye = 0, held = false, spin = 0, spinV = 0, mx = 0, my = 0, sx = 0, sy = 0, won = 0, want = 0, last2 = 0, flash = 0, ink = 0, told = {}, painted = false;
  const tell = (k, x) => { if (told[k] !== x) { told[k] = x; say(k, x); } };
  const place = () => {
    let a = 0, t = 0; const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; TURN.forEach(([x, y], i) => { if (v >= x) { a = i; t = smooth(v, x, y); } }); const i = order[a], j = order[Math.min(10, a + 1)]; if (v < TURN[0][0]) t = 0;
    let shut = 0; T.falls.forEach(([x, y], k) => { shut = Math.max(shut, smooth(v, x + .12, x + .34) * (1 - smooth(v, y - .3, y - .02)) * (k === 6 ? smooth(v, x + .35, x + .6) : 1)); }); stage.air(i, j, t, shut); ink = (t < .5 ? AIR[i] : AIR[j]).ink; return shut;
  };
  const paint = (now, dt) => {
    // The first eye. Hold to paint it yourself, or it gets painted as you leave.
    if (held && v < 1) eye = Math.min(1, eye + dt * .62); else if (!painted && eye > 0 && v < T.eye[0]) eye = Math.max(0, eye - dt * .25); if (v > T.eye[0]) eye = Math.max(eye, smooth(v, ...T.eye)); if (eye >= 1 && !painted) { painted = true; sound.play("eye"); } tell("drawn", eye >= 1);
    if (want) last2 = Math.min(1, last2 + dt * .8); else if (!won) last2 = Math.max(0, last2 - dt * 1.2); if (last2 >= 1 && !won) { won = now; spinV += 4.5; sound.play("won"); tell("won", true); }
    doll.eyes[1].set(smooth(eye, .16, 1)); doll.eyes[0].set(smooth(last2, .16, 1));
    const first = v < 1.4, second = v > T.land + .3 && !won, k = first ? eye : last2, E_ = doll.eyes[first ? 1 : 0].e, hover = first ? (1 - smooth(v, .9, 1.35)) * (painted ? 1 - smooth(eye >= 1 ? 1 : 0, 0, 1) : 1) : second ? smooth(v, T.land + .5, T.land + 1.1) : 0; away = lerp(away, first && painted || won ? 1 : 0, 1 - Math.exp(-dt * 4));
    brush.visible = (first || v > T.land + .3) && (hover > .01 || away < .98) && away < .98; if (!brush.visible) return; E_.getWorldPosition(tmp); const touch = smooth(k, 0, .14) * (1 - away), a = k * 21, R = .1 * smooth(k, .14, 1);
    brush.position.set(tmp.x + Math.cos(a) * R * touch + (1 - touch) * (.42 + sx * .12) + away * 3.4 + (1 - hover) * 3, tmp.y + Math.sin(a) * R * touch + (1 - touch) * (.1 + Math.sin(now * 1.7) * .03 + sy * .1) + away * 2.2 + (1 - hover) * 1.5, tmp.z + .085 + (1 - touch) * .4 + away * .5); brush.rotation.set(1.02 + Math.sin(a) * .05 * touch, 0, -.62 + Math.cos(a) * .05 * touch, "YXZ"); brush.scale.setScalar(.72); if (touch > .5 && k < 1) sound.play("brush", null, 260);
  };
  let away = 0;
  const cues = [...T.hits.map((h, i) => [h, "knock", { v: .8 + i * .05 }]), [T.off, "knock", { v: 1 }], ...T.falls.map(([a], i) => [a + .1, "fall", null]), ...T.work.map(([a], i) => [a, ["plop", "coins", "capsules", "land", "land"][i], null]), [T.work[0][0] + 1.95, "tip", null], [T.work[0][0] + 2.72, "clack", null], [T.work[1][0] + 2.28, "swat", null], [T.work[2][0] + .85, "motor", null], [T.work[2][0] + 1.4, "grab", null], [T.work[3][0] + .15, "rake", null], [T.work[4][0] + 1.72, "grab", null], [T.night[0], "land", null], [T.night[1] + .32, "clack", null], [T.fuse - .45, "fizz", null], [T.fuse, "launch", null], [T.bloom, "burst", null], [T.bloom + .28, "burst", { v: .6 }], [T.land, "land", null], [T.gates[0], "land", null]];
  const noises = () => { if (was === null || Math.abs(v - was) > 1.2) return; for (const [at, name, o] of cues) if (was < at && v >= at || (was >= at && v < at && !["launch", "burst", "fizz", "fall"].includes(name))) sound.play(name, o);
    if (v > T.gates[0] && v < T.gates[1]) { const f = (x) => Math.floor(pathAt(ramp(x, ...T.gates)) * 52); if (f(v) !== f(was)) sound.play("gate", { v: .6 + Math.random() * .3 }, 45); } if (v > T.doors[0] && v < T.doors[1]) { const f = (x) => Math.floor((x - T.doors[0]) / (T.doors[1] - T.doors[0]) * 13.6 + .25); if (f(v) !== f(was)) sound.play("slide", null, 120); } };

  const api = {
    get v() { return v; }, get eye() { return eye; }, stage, doll, sets, D,
    frame(now, dt, to) {
      dt = Math.min(dt, .1); v = clamp(to, 0, T.total); if (was !== null && Math.abs(v - was) < 1e-6) v = was; const speed = was === null ? 0 : clamp(Math.abs(v - was) / dt, 0, 6);
      pose(v, D); D.steady.lerp(D.p, was === null || Math.abs(v - was) > .5 ? 1 : 1); sx = lerp(sx, mx, 1 - Math.exp(-dt * 4)); sy = lerp(sy, my, 1 - Math.exp(-dt * 4));
      // Poke him and he rocks. He's built for it.
      spinV += (-spin * 95 - spinV * 3.4) * dt; spin += spinV * dt;
      const G = doll.group; G.position.copy(D.p); q1.setFromAxisAngle(Z, -D.lean - spin); q2.setFromAxisAngle(X, D.roll + D.tip); const y = new THREE.Quaternion().setFromAxisAngle(Y, D.yaw); G.quaternion.copy(q1).multiply(y).multiply(q2); if (Math.abs(D.roll) < .001) { tmp.set(0, -1, 0).applyQuaternion(G.quaternion); G.position.x += -tmp.x * -.6; G.position.y -= (1 + tmp.y) * .3; } G.scale.set(1 / Math.sqrt(D.squash), D.squash, 1 / Math.sqrt(D.squash));
      shoot(v, D, cam); const S = stage.size, wide = S.w / S.h, shut = place(), slack = 1 - shut * .4; camera.position.copy(cam.eye); const far = tmp.copy(cam.look).sub(cam.eye).length(); camera.position.x += sx * far * .035 * slack; camera.position.y += sy * far * .02 * slack; camera.up.set(0, 1, 0); camera.lookAt(cam.look);
      // On tall screens the shot has to be wider, and he sits above the words instead of beside them.
      const half = Math.tan(cam.fov * Math.PI / 360), need = S.tall ? Math.max(1, (cam.side ? .98 : .62) / wide) : Math.max(1, 1.5 / wide); camera.fov = Math.atan(half * need) * 360 / Math.PI; if (S.tall) camera.setViewOffset(S.w, S.h, 0, Math.abs(cam.side) * S.h * (.92 + .4 * smooth(v, T.work[3][0] - .2, T.work[3][0] + .2) * (1 - smooth(v, T.work[3][1] - .1, T.work[3][1] + .3))), S.w, S.h); else camera.setViewOffset(S.w, S.h, -cam.side * S.w, 0, S.w, S.h); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      paint(now, dt); stage.focus.copy(Math.abs(cam.side) > .05 ? cam.look : D.p);
      const s = { v, now, dt, doll: D, camera, stage, ink, won }; for (const x of sets) { x.group.visible = v > x.from && v < x.to; if (x.group.visible) x.update(s); }
      if (was !== null && ((was < T.fuse && v >= T.fuse) || (was < T.bloom && v >= T.bloom))) flash = v - was > 1 ? 0 : .5; flash *= Math.exp(-dt * 5); stage.lens.uFlash.value = flash; const falling = shut, run = v > T.gates[0] && v < T.gates[1] ? .6 : 0; stage.lens.uRush.value = lerp(stage.lens.uRush.value, clamp(speed * .11 * Math.max(falling, run), 0, .3) + (v > T.fuse && v < T.bloom ? .12 * clamp(speed * 2) : 0), 1 - Math.exp(-dt * 9)); tmp.copy(D.p).project(camera); stage.lens.uAt.value.set(clamp(tmp.x * .5 + .5), clamp(tmp.y * .5 + .5));
      for (const m of marks) { const on = v >= m.a && v < m.b; if (on !== m.on) { m.on = on; m.el.dataset.on = on; } }
      noises(); const rolling = (v > T.gates[0] && v < T.doors[1]) || (v > T.night[0] && v < T.night[1]) || (v > T.work[3][0] && v < T.work[3][1]);
      sound.set({ music: v < T.night[0] - .5 || v > T.land - .3 ? "play" : "dusk", roll: rolling ? clamp(speed * .7) : 0, wind: clamp(shut * .5 + (v > T.fuse && v < T.drop ? .3 : 0) + (shut > .3 ? speed * .4 : 0)), water: v > T.work[0][0] - .2 && v < T.work[0][1] + .1 ? 1 : v > T.night[0] - .2 && v < T.fuse ? .28 : 0, belt: v > T.work[4][0] - .2 && v < T.work[4][1] + .1 ? 1 : 0 });
      tell("falls", T.falls.filter(([, b]) => v >= b).length); tell("here", v < T.tower ? 0 : v < T.gates[0] ? 1 : v < T.work[0][0] - .5 ? 2 : v < T.falls[5][0] + .4 ? 3 : v < T.land ? 4 : 5); tell("ink", ink); tell("end", v > T.land + .35);
      stage.render(now, dt); was = v;
    },
    point(x, y) { mx = x; my = y; }, hit(x, y) { tmp.copy(D.p).project(camera); const S = stage.size, r = 1.25 / (Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(D.p)); return Math.hypot((x - tmp.x) * S.w / S.h, y - tmp.y) < r; },
    press(x, y) { if (v < 1 && !painted) { held = true; return true; } if (api.hit(x, y)) { spinV += (x > 0 ? 1 : -1) * 5; sound.play("poke"); } return false; }, lift() { held = false; },
    wish(on) { want = on ? 1 : 0; }, resize() { stage.resize(); }, dispose() { sets.forEach((s) => s.dispose?.()); doll.dispose(); stage.dispose(); forget(); }
  };
  api.frame(0, .016, 0); return api;
}
