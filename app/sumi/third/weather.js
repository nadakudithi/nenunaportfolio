/*
  What's in the air, drawn over the pictures: rain, splashes, red petals, lantern
  sparks, and the lines anime uses for shock and speed. Everything is a stroke of
  a brush: thin where it starts, fat where it stops.

  set({ rain, wind, ink, freeze, sparks, focus, speed }) says what it should be
  like; it gets there gradually, the way weather does.
*/
const R = Math.random, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function createWeather(canvas) {
  const g = canvas.getContext("2d");
  const want = { rain: 0, wind: .2, ink: 0, freeze: 0, sparks: 0, focus: 0, speed: 0, petals: 0, floor: 1, cx: .5, cy: .5 }, now = { ...want };
  let W = 1, H = 1, drops = [], splashes = [], petals = [], birds = [], sparks = [], strokes = [], dirty = false, beat = -1, lines = [], streaks = [];
  const drop = (d = {}, anywhere) => { const z = R() ** 1.6; return Object.assign(d, { x: R() * 1.5 - .3, y: anywhere ? R() * 1.2 - .1 : -.1 - R() * .25, z, v: 1.5 + z * 1.7 + R() * .4, len: .022 + z * .05 + R() * .02, w: .7 + z * 2.1, land: .82 + R() * .2 }); };
  for (let i = 0; i < 300; i++) drops.push(drop({}, true));
  // One dab: a point at a, a round belly at b.
  const dab = (ax, ay, bx, by, w) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; g.moveTo(ax, ay); g.lineTo(bx + nx, by + ny); g.arc(bx, by, w / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx)); g.closePath(); };

  return {
    resize() { const d = Math.min(window.devicePixelRatio || 1, 1.5); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); },
    set(to) { Object.assign(want, to); },
    now,
    // Straight there, for a cut.
    snap(to) { Object.assign(want, to); Object.assign(now, to); },
    petals(x, y, n = 26) { for (let i = 0; i < n; i++) petals.push({ x, y, vx: (R() - .5) * 620, vy: -120 - R() * 420, r: R() * 6.3, s: (R() - .5) * 6, size: 5 + R() * 9, t: 0, life: 4 + R() * 3, sway: R() * 6.3 }); if (petals.length > 160) petals = petals.slice(-160); },
    // Water kicked up by a foot.
    puff(x, y, n = 6) { for (let i = 0; i < n; i++) splashes.push({ x: x + (R() - .5) * 90, y: y + (R() - .5) * 14, t: -i * .02, s: 1.6 + R() * 1.6 }); },
    // Folded paper cranes, in a loose line. dir: which way they're going.
    flock(n, x, y, spread, dir = 1) { if (birds.length > 9) return; for (let i = 0; i < n; i++) birds.push({ x: x - dir * i * (70 + R() * 60), y: y + (R() - .5) * spread + i * 12, dir, v: 150 + R() * 40, s: 20 + R() * 16, p: R() * 6.3, f: 5.2 + R() * 1.6, red: i === 1 }); },
    // A sword's path across the screen.
    slash(ax, ay, bx, by) { strokes.push({ ax, ay, bx, by, t: 0 }); },
    frame(time, dt, scrolled) {
      const k = 1 - Math.exp(-dt * 3.2); for (const n in now) now[n] += (want[n] - now[n]) * (n === "focus" || n === "speed" || n === "freeze" ? 1 - Math.exp(-dt * 14) : k);
      const any = now.rain > .01 || now.petals > .01 || petals.length || birds.length || splashes.length || sparks.length || now.sparks > .01 || now.focus > .02 || now.speed > .02 || strokes.length;
      if (!any && !dirty) return; g.clearRect(0, 0, W, H); dirty = any; if (!any) return;

      // Rain. Scrolling runs him through it, so it leans and stretches.
      const flow = 1 - now.freeze, lean = now.wind + clamp(scrolled * .00012, -.25, .25), rush = 1 + clamp(Math.abs(scrolled) * .0002, 0, .8), n = Math.floor(clamp(now.rain, 0, 1.6) * 185 * clamp(W / 1100, .5, 1.1)), shade = Math.round(245 - now.ink * 205);
      if (n) for (let layer = 0; layer < 3; layer++) {
        g.beginPath();
        for (let i = 0; i < n && i < drops.length; i++) {
          const d = drops[i]; if (Math.floor(d.z * 2.99) !== layer) continue;
          d.y += d.v * dt * flow * rush; d.x -= lean * d.v * dt * flow * rush * H / W;
          const x = d.x * W, y = d.y * H, l = d.len * H * rush * (1 - now.freeze * .72);
          dab(x + lean * l, y - l, x, y, d.w);
          if (d.y > d.land * now.floor + .02) { if (d.z > .45 && R() < .5 && splashes.length < 70) splashes.push({ x, y, t: 0, s: .6 + d.z }); drop(d); }
        }
        g.fillStyle = `rgba(${shade},${shade},${shade},${[.3, .48, .74][layer] * (1 - now.ink * .42)})`; g.fill();
      }
      splashes = splashes.filter((s) => (s.t += dt * flow) < .26);
      if (splashes.length) { g.beginPath(); splashes.forEach((s) => { const u = s.t / .26, w = (4 + u * 13) * s.s; g.moveTo(s.x - w, s.y - 5 * s.s * u); g.quadraticCurveTo(s.x, s.y + 3, s.x + w, s.y - 5 * s.s * u); if (u < .6) { g.moveTo(s.x - 2, s.y - 7 * s.s * u); g.lineTo(s.x - 4 * s.s, s.y - 16 * s.s * u); g.moveTo(s.x + 2, s.y - 6 * s.s * u); g.lineTo(s.x + 5 * s.s, s.y - 13 * s.s * u); } }); g.strokeStyle = `rgba(${shade},${shade},${shade},.6)`; g.lineWidth = 1.3; g.stroke(); }

      if (R() < now.sparks * dt * 9) sparks.push({ x: R() * W, y: H * (.7 + R() * .35), t: 0, life: 3 + R() * 4, s: .8 + R() * 1.6, p: R() * 9 });
      sparks = sparks.filter((s) => (s.t += dt) < s.life);
      sparks.forEach((s) => { const u = s.t / s.life, y = s.y - s.t * 46, x = s.x + Math.sin(s.t * 1.3 + s.p) * 18; g.fillStyle = `rgba(238,234,226,${.75 * Math.sin(u * Math.PI) * (.6 + .4 * Math.sin(s.t * 9 + s.p))})`; g.fillRect(x, y, s.s * 1.7, s.s * 1.7); });

      if (R() < now.petals * dt * 2.6 && petals.length < 70) petals.push({ x: W * (.2 + R() * 1.1), y: -20, vx: -60 - R() * 60, vy: 30, r: R() * 6.3, s: (R() - .5) * 5, size: 4 + R() * 7, t: 0, life: 9, sway: R() * 6.3 });
      petals = petals.filter((p) => (p.t += dt) < p.life && p.y < H + 40);
      petals.forEach((p) => {
        const drag = Math.exp(-dt * 1.7); p.vx *= drag; p.vy = p.vy * drag + 118 * dt; p.x += (p.vx + Math.sin(p.t * 2.2 + p.sway) * 46 - 26) * dt; p.y += (p.vy + 34 * clamp(p.t)) * dt - scrolled * dt * .9; p.r += p.s * dt;
        const flip = Math.cos(p.t * 3 + p.sway), a = clamp((p.life - p.t) * 1.4); g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, .3 + .7 * Math.abs(flip)); g.fillStyle = flip > 0 ? `rgba(205,45,36,${a})` : `rgba(158,28,24,${a})`;
        g.beginPath(); g.moveTo(-p.size, 0); g.quadraticCurveTo(-p.size * .2, -p.size * .85, p.size, -p.size * .16); g.lineTo(p.size * .74, 0); g.lineTo(p.size, p.size * .16); g.quadraticCurveTo(-p.size * .2, p.size * .85, -p.size, 0); g.fill(); g.restore();
      });

      birds = birds.filter((b) => (b.dir > 0 ? b.x < W + 140 : b.x > -140) && b.y > -H && b.y < H * 1.6);
      birds.forEach((b) => {
        b.x += b.dir * b.v * dt; b.y -= (8 + Math.sin(time * .9 + b.p) * 14) * dt + scrolled * dt * .55; const a = Math.sin(time * b.f + b.p), s = b.s, face = (list, c) => { g.beginPath(); list.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); };
        const [lit, mid, low] = b.red ? ["#d23a2c", "#b02a1f", "#7d1c15"] : ["#f3f1ec", "#c9c6bf", "#8f8c86"]; g.save(); g.translate(b.x, b.y + a * -s * .16); g.scale(b.dir, 1); g.rotate(-.1 + Math.sin(time * .7 + b.p) * .06); g.lineWidth = 1.3; g.strokeStyle = "#101010"; g.lineJoin = "round";
        const up = -1.75 * a - .1, sweep = -.35 - Math.abs(a) * .1;
        face([[.42, .02], [-.3, -.02], [sweep + .42, up * .92]], low);
        face([[-.42, .1], [-1.75, -.72], [-.12, .34]], mid); face([[.36, .1], [1.28, -.92], [.14, .34]], lit); face([[1.28, -.92], [1.74, -.66], [1.12, -.72]], b.red ? low : "#c62d22");
        face([[-.6, .08], [0, -.12], [.55, .06], [0, .46]], mid);
        face([[.4, .1], [.02, .16], [sweep, up]], lit); face([[.02, .16], [-.46, .1], [sweep, up]], mid); g.restore();
      });

      // Lines that all point at one thing, redrawn twelve times a second.
      const b = Math.floor(time * 12); if (b !== beat) { beat = b; lines = Array.from({ length: 92 }, (_, i) => ({ a: (i + R() * .9) / 92 * 6.283, r: .74 + R() * .5, w: .004 + R() ** 3 * .022, white: R() < .32 })); streaks = Array.from({ length: 46 }, () => ({ x: R() * 1.6 - .3, y: R(), l: .16 + R() * .6, w: .8 + R() ** 3 * 6, white: R() < .62 })); }
      if (now.focus > .02) {
        const cx = now.cx * W, cy = now.cy * H, far = Math.hypot(W, H) * .62; [false, true].forEach((white) => { g.beginPath(); lines.forEach((l) => { if (l.white !== white) return; const inner = far * (l.r - .36 * now.focus), c = Math.cos(l.a), s = Math.sin(l.a) * .8, c1 = Math.cos(l.a + l.w), s1 = Math.sin(l.a + l.w) * .8, c0 = Math.cos(l.a - l.w), s0 = Math.sin(l.a - l.w) * .8; g.moveTo(cx + c * inner, cy + s * inner); g.lineTo(cx + c1 * far * 1.7, cy + s1 * far * 1.7); g.lineTo(cx + c0 * far * 1.7, cy + s0 * far * 1.7); g.closePath(); }); g.fillStyle = white ? `rgba(240,239,235,${.85 * clamp(now.focus)})` : `rgba(8,8,8,${.92 * clamp(now.focus)})`; g.fill(); });
      }
      if (now.speed > .02) [false, true].forEach((white) => { g.beginPath(); streaks.forEach((l) => { if (l.white !== white) return; const y = l.y * H, x = l.x * W, len = l.l * W; g.moveTo(x, y); g.lineTo(x + len, y - l.w / 2); g.lineTo(x + len * 1.04, y); g.lineTo(x + len, y + l.w / 2); g.closePath(); }); g.fillStyle = white ? `rgba(238,237,233,${.6 * clamp(now.speed)})` : `rgba(10,10,10,${.6 * clamp(now.speed)})`; g.fill(); });

      strokes = strokes.filter((s) => (s.t += dt) < .5);
      strokes.forEach((s) => { const head = clamp(s.t / .09), tail = clamp((s.t - .1) / .34), w = (1 - tail) * Math.min(W, H) * .035, mx = (s.ax + s.bx) / 2 * W, my = (s.ay + s.by) / 2 * H, X = (u) => (s.ax + (s.bx - s.ax) * u) * W, Y = (u) => (s.ay + (s.by - s.ay) * u) * H, dx = X(1) - X(0), dy = Y(1) - Y(0), l = Math.hypot(dx, dy); g.beginPath(); g.moveTo(X(tail * .5), Y(tail * .5)); g.quadraticCurveTo(mx - dy / l * w, my + dx / l * w, X(head), Y(head)); g.quadraticCurveTo(mx + dy / l * w, my - dx / l * w, X(tail * .5), Y(tail * .5)); g.fillStyle = "#fff"; g.fill(); });
    }
  };
}
