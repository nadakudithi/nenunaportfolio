// Glitter and confetti thrown over the page (above the UI, unlike the GL room):
// a record starting, the email being copied. A 2D canvas that only runs while
// something is in the air.
const PALETTE = ["#ffffff", "#ffd2b0", "#ff8ac0", "#ff9a3d", "#ffe0c2"];

export function createGlitter(canvas) {
  const g = canvas.getContext("2d");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bits = [];
  let raf = 0;
  let last = 0;
  let ratio = 1;
  let W = 0;
  let H = 0;

  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
  };
  resize();
  window.addEventListener("resize", resize);

  const draw = (now) => {
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age >= b.life) { bits.splice(i, 1); continue; }
      const drag = Math.exp(-dt * b.drag);
      b.vx *= drag;
      b.vy = b.vy * drag + b.gravity * dt;
      b.x += b.vx * dt + Math.sin(b.age * b.wobble + b.seed) * b.sway * dt;
      b.y += b.vy * dt;
      b.spin += b.vspin * dt;
      const fade = Math.min(1, (b.life - b.age) / .5) * Math.min(1, b.age / .05);
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.spin);
      g.fillStyle = b.color;
      if (b.kind === "confetti") {
        // A strip turning over: its width follows the cosine of its flip.
        g.globalAlpha = fade * .9;
        g.scale(Math.cos(b.age * b.flip + b.seed), 1);
        g.fillRect(-b.size / 2, -b.size * .22, b.size, b.size * .44);
      } else {
        const twinkle = .45 + .55 * Math.abs(Math.sin(b.age * b.flip + b.seed));
        const s = b.size * twinkle;
        g.globalAlpha = fade;
        g.beginPath();
        g.moveTo(0, -s);
        g.quadraticCurveTo(0, 0, s, 0);
        g.quadraticCurveTo(0, 0, 0, s);
        g.quadraticCurveTo(0, 0, -s, 0);
        g.quadraticCurveTo(0, 0, 0, -s);
        g.fill();
        g.globalAlpha = fade * .35;
        g.beginPath();
        g.arc(0, 0, s * .55, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    if (bits.length) raf = requestAnimationFrame(draw);
    else { raf = 0; g.clearRect(0, 0, W, H); }
  };

  const burst = (x, y, { count = 120, power = 1, tone } = {}) => {
    if (calm) count = Math.round(count * .25);
    const colors = tone ? [...PALETTE, tone, tone] : PALETTE;
    for (let n = 0; n < count; n++) {
      const confetti = Math.random() < .45;
      const angle = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.5;
      const speed = (260 + Math.random() * 720) * power;
      bits.push({
        kind: confetti ? "confetti" : "spark",
        x: x + (Math.random() - .5) * 30,
        y: y + (Math.random() - .5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: confetti ? 620 : 760,
        drag: confetti ? 2.4 : 1.6,
        sway: confetti ? 60 + Math.random() * 80 : 10,
        wobble: 3 + Math.random() * 4,
        size: confetti ? 7 + Math.random() * 8 : 3 + Math.random() * 6,
        spin: Math.random() * Math.PI,
        vspin: (Math.random() - .5) * 14,
        flip: 6 + Math.random() * 10,
        seed: Math.random() * 10,
        color: colors[Math.floor(Math.random() * colors.length)],
        age: 0,
        life: 1.4 + Math.random() * 1.6
      });
    }
    if (bits.length > 900) bits.splice(0, bits.length - 900);
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  };

  return {
    burst,
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    }
  };
}
