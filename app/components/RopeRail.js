import * as THREE from "three";

// The chapter rail: a chrome ball-chain hanging from a little mirror ball,
// with a mirror bead per chapter and a little one of the orange dancer on it.
// The chrome and the mirrors reflect a room of the site's neon (pink, cyan,
// violet), the mirror ball turns and throws sparkles, and with a record on
// they flash in its colour on the beat.
//
// The chain is a Verlet chain (gravity, a stiff length between each pair of
// points, a light breeze), the dancer a heavy weight hung from where his hands
// are, so his weight bends it, his climbing jerks it, a jump swings him and
// the rope with him, and the music sets them both swaying. The pointer pushes
// the chain as it passes. Everything is in CSS pixels of the canvas, y down;
// the meshes are drawn at (x, -y) under an orthographic camera.

const ROPE_X = 100;     // where the chain hangs, across the canvas
const BALL_Y = 18;      // the mirror ball's centre
const BALL_R = 9;
const ANCHOR_Y = BALL_Y + BALL_R + 1;
const FIRST = 16;       // the first bead, along the chain from the ball
const TAIL = 58;        // rope past the last knot
const FOOT_ROOM = 40;   // canvas below the rope's end
const SEGS = 64;
const STEP = 1 / 120;
const GRAV = 900;
const BODY = 32;        // his grip to his hips
const BODY_MASS = 7;    // to one rope point's 1
const ROPE_R = .45;     // the wire between the balls
const SIDES = 8;
const LINK = 3.3;       // ball to ball
const LINK_R = 1.3;
const BEAD_R = 5.4;

// His pose is worked out in a little 44 × 66 box (the rope at x 22, his grip
// at y 4), then hung on the rope.
const LX = 22, GRIP = 4, ARM = 11, LEG = 11;
const CLIMB = 20;     // rope climbed per pull-up
const FEET_UP = 42;   // his feet, tucked up, in his box
// Two-bone reach: the elbow (or knee) between a and b, bent to one side.
const bend = (a, b, l1, l2, side) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.min(l1 + l2 - .01, Math.max(.01, Math.hypot(dx, dy)));
  const k = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx) + side * k;
  return [a[0] + Math.cos(base) * l1, a[1] + Math.sin(base) * l1];
};
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];

// Mirror tiles: a light grid with dark grout, to wrap a faceted sphere.
const tileTexture = (cols, rows) => {
  const c = document.createElement("canvas");
  c.width = cols * 16;
  c.height = rows * 16;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#2a2230";
  g.lineWidth = 2;
  for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, c.height); g.stroke(); }
  for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(0, j * 16); g.lineTo(c.width, j * 16); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};
// A four-point glint.
const sparkTexture = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(.18, "rgba(255,255,255,.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(32, 0); g.lineTo(35, 29); g.lineTo(64, 32); g.lineTo(35, 35);
  g.lineTo(32, 64); g.lineTo(29, 35); g.lineTo(0, 32); g.lineTo(29, 29);
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};
// The room the chrome reflects: dark, with panels of the site's neon.
const neonRoom = (renderer) => {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x24183a);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const materials = [];
  const panel = (color, k, x, y, z, w, h) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
    materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  // A scatter of panels all round (most of them in front, where the
  // mirrors that face us look), so every facet catches something.
  const colors = [0xff4f9a, 0x5ff6ff, 0xb06bff, 0xffffff, 0xff8ad0, 0x6fb8ff, 0xffcf4a];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, z = rand() * 1.6 - .5;
    const r = Math.sqrt(Math.max(0, 1 - Math.min(1, z * z)));
    const c = colors[i % colors.length];
    panel(c, c === 0xffffff ? 2.6 : 2.2, Math.cos(a) * r * 6, Math.sin(a) * r * 6, z * 6, 2.2 + rand() * 1.8, 2.2 + rand() * 1.8);
  }
  panel(0xffffff, 7, -2, 3, 6, 1.4, 1.4);  // a hot spot, for the glints
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, .015).texture;
  pmrem.dispose();
  geometry.dispose();
  materials.forEach((m) => m.dispose());
  return texture;
};

export function createRopeRail({ canvas, zone, knots, say, ctl, state, count }) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -100, 100);
  const disposables = [];
  const keep = (thing) => { disposables.push(thing); return thing; };
  scene.environment = keep(neonRoom(renderer));
  scene.add(new THREE.HemisphereLight(0xffe6f4, 0x2a1640, .35));

  // ---- The chain ------------------------------------------------------------
  const chrome = keep(new THREE.MeshStandardMaterial({ color: 0xe8e6f0, metalness: 1, roughness: .18 }));
  // The wire through the balls: a thin tube along the simulated curve.
  const rings = SEGS + 1, around = SIDES + 1;
  const ropePos = new Float32Array(rings * around * 3);
  const ropeNor = new Float32Array(rings * around * 3);
  const ropeIndex = [];
  for (let i = 0; i < SEGS; i++) {
    for (let j = 0; j < SIDES; j++) {
      const a = i * around + j, b = a + around;
      ropeIndex.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const ropeGeometry = keep(new THREE.BufferGeometry());
  ropeGeometry.setAttribute("position", new THREE.BufferAttribute(ropePos, 3).setUsage(THREE.DynamicDrawUsage));
  ropeGeometry.setAttribute("normal", new THREE.BufferAttribute(ropeNor, 3).setUsage(THREE.DynamicDrawUsage));
  ropeGeometry.setIndex(ropeIndex);
  const wire = new THREE.Mesh(ropeGeometry, keep(new THREE.MeshStandardMaterial({ color: 0x8c8a99, metalness: 1, roughness: .35 })));
  wire.frustumCulled = false;
  scene.add(wire);
  // The balls, one every LINK along it (and up off the top, to the ceiling).
  const MAX_BALLS = 400;
  const balls = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(LINK_R, 10, 8)), chrome, MAX_BALLS);
  balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  balls.frustumCulled = false;
  scene.add(balls);
  const ballMatrix = new THREE.Matrix4();
  // The clasp at the bottom end.
  const end = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.5, 1.5, 4.5, 12)), chrome);
  scene.add(end);

  // The mirror ball it hangs from.
  const ballTiles = keep(tileTexture(18, 12));
  const mirror = keep(new THREE.MeshStandardMaterial({ map: ballTiles, color: 0xffffff, metalness: 1, roughness: .1, flatShading: true }));
  const discoBall = new THREE.Mesh(keep(new THREE.SphereGeometry(BALL_R, 18, 12)), mirror);
  discoBall.position.set(ROPE_X, -BALL_Y, 0);
  discoBall.rotation.x = .25;
  scene.add(discoBall);
  const ballCap = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.8, 2.4, 2.4, 12)), chrome);
  ballCap.position.set(ROPE_X, -(BALL_Y - BALL_R - .6), 0);
  scene.add(ballCap);

  // A mirror bead per chapter, threaded on the chain.
  const beadTiles = keep(tileTexture(10, 7));
  const beadGeometry = keep(new THREE.SphereGeometry(1, 10, 7));
  const knotMeshes = Array.from({ length: count }, () => {
    const material = keep(new THREE.MeshStandardMaterial({ map: beadTiles, metalness: 1, roughness: .12, flatShading: true, emissive: 0x000000 }));
    const mesh = new THREE.Mesh(beadGeometry, material);
    mesh.scale.setScalar(BEAD_R);
    scene.add(mesh);
    return mesh;
  });

  // Sparkles: glints off the mirrors.
  const sparkMaterialBase = keep(new THREE.SpriteMaterial({ map: keep(sparkTexture()), blending: THREE.AdditiveBlending, depthTest: false, transparent: true }));
  const sparks = Array.from({ length: 14 }, () => {
    const sprite = new THREE.Sprite(keep(sparkMaterialBase.clone()));
    sprite.visible = false;
    sprite.renderOrder = 10;
    scene.add(sprite);
    return { sprite, life: 1, max: 1, size: 8, spin: 0 };
  });
  let sparkAt = 0;
  const spark = (x, y, size, color) => {
    const s = sparks.find((item) => item.life >= item.max);
    if (!s) return;
    s.life = 0;
    s.max = .35 + Math.random() * .35;
    s.size = size * (.7 + Math.random() * .6);
    s.spin = (Math.random() - .5) * 3;
    s.sprite.position.set(x, -y, 12);
    s.sprite.material.color.set(color);
    s.sprite.material.rotation = Math.random() * Math.PI;
    s.sprite.visible = true;
  };

  // ---- Him ------------------------------------------------------------------
  const orange = keep(new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  const headMaterial = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(.78) }));
  // His DJ kit (the big one's party-DJ colours): a pink jacket, dark
  // trousers, white sneakers, headphones, shades, a silver chain.
  const jacket = keep(new THREE.MeshBasicMaterial({ color: 0xff4f9a }));
  const trousers = keep(new THREE.MeshBasicMaterial({ color: 0x35215c }));
  const sneakers = keep(new THREE.MeshBasicMaterial({ color: 0xfff0dc }));
  const silver = keep(new THREE.MeshBasicMaterial({ color: 0xe6e8f2 }));
  const phonesMaterial = keep(new THREE.MeshBasicMaterial({ color: 0x5ff6ff }));
  const cupsMaterial = keep(new THREE.MeshBasicMaterial({ color: 0xb06bff }));
  const shadesMaterial = keep(new THREE.MeshBasicMaterial({ color: 0x14081c }));
  const glintMaterial = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const boneGeometry = keep(new THREE.CylinderGeometry(1.35, 1.35, 1, 10));
  const jointGeometry = keep(new THREE.SphereGeometry(1.35, 10, 8));
  const figure = new THREE.Group();
  figure.position.z = 6;
  scene.add(figure);
  // Bones, in the order they're posed: shoulders, upper arms and the body
  // in the jacket (the body wide and flat), forearms bare, legs in trousers.
  const boneLook = [
    [jacket, 1.3, 1.3], [jacket, 1.3, 1.3], [orange, 1, 1],
    [jacket, 1.3, 1.3], [jacket, 1.3, 1.3], [orange, 1, 1],
    [jacket, 2.35, 1.6],
    [trousers, 1.15, 1.15], [trousers, 1.1, 1.1], [trousers, 1.15, 1.15], [trousers, 1.1, 1.1]
  ];
  const bones = boneLook.map(([material, w, d]) => {
    const m = new THREE.Mesh(boneGeometry, material);
    m.userData.w = w;
    m.userData.d = d;
    figure.add(m);
    return m;
  });
  // Joints: neck, shoulders, elbows, hands, hips, knees, feet (sneakers).
  const jointLook = [
    [jacket, 1.3], [jacket, 1.3], [jacket, 1.3], [jacket, 1.25], [jacket, 1.25], [orange, 1.05], [orange, 1.05],
    [trousers, 2], [trousers, 1.15], [trousers, 1.15], [sneakers, 1.75], [sneakers, 1.75]
  ];
  const joints = jointLook.map(([material, k]) => {
    const m = new THREE.Mesh(jointGeometry, material);
    m.scale.set(k, k * (material === sneakers ? .75 : 1), k);
    figure.add(m);
    return m;
  });
  const chain = new THREE.Mesh(keep(new THREE.TorusGeometry(2.7, .5, 6, 18, Math.PI)), silver);
  figure.add(chain);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(keep(new THREE.SphereGeometry(5.2, 20, 14)), headMaterial));
  // Headphones: a band over the top, a cup each side.
  const band = new THREE.Mesh(keep(new THREE.TorusGeometry(5.9, .85, 8, 24, Math.PI)), phonesMaterial);
  band.position.y = .2;
  head.add(band);
  const cupGeometry = keep(new THREE.CylinderGeometry(2.1, 2.1, 2.4, 14));
  [-1, 1].forEach((side) => {
    const cup = new THREE.Mesh(cupGeometry, cupsMaterial);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 5.9, -.4, 0);
    head.add(cup);
  });
  // Shades, with a glint.
  const shades = new THREE.Mesh(keep(new THREE.BoxGeometry(7.2, 2.3, 1)), shadesMaterial);
  shades.position.set(0, -.2, 5);
  head.add(shades);
  const glint = new THREE.Mesh(keep(new THREE.BoxGeometry(1.7, .5, .4)), glintMaterial);
  glint.position.set(-1.9, .35, 5.6);
  glint.rotation.z = .35;
  head.add(glint);
  figure.add(head);

  // ---- The simulation -----------------------------------------------------
  const P = new Float32Array(rings * 2);   // now
  const Q = new Float32Array(rings * 2);   // a step ago
  const body = { x: ROPE_X, y: 0, px: ROPE_X, py: 0 };
  let W = 0, H = 0, span = 0, total = 0, seg = 1;
  let sGrip = FIRST;

  const reset = () => {
    for (let i = 0; i < rings; i++) {
      P[i * 2] = Q[i * 2] = ROPE_X;
      P[i * 2 + 1] = Q[i * 2 + 1] = ANCHOR_Y + i * seg;
    }
    sGrip = FIRST + state.target * span;
    const g = ropeAt(sGrip, [0, 0]);
    body.x = body.px = g[0];
    body.y = body.py = g[1] + BODY;
  };
  const layout = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return false;
    renderer.setSize(W, H, false);
    camera.right = W;
    camera.bottom = -H;
    camera.updateProjectionMatrix();
    const next = H - ANCHOR_Y - FIRST - TAIL - FOOT_ROOM;
    if (Math.abs(next - span) > .5) {
      span = Math.max(60, next);
      total = FIRST + span + TAIL;
      seg = total / SEGS;
      reset();
    }
    return true;
  };
  // A point on the rope, by length along it.
  function ropeAt(s, out) {
    const f = Math.min(SEGS - 1e-4, Math.max(0, s / seg));
    const k = Math.floor(f), t = f - k;
    out[0] = P[k * 2] + (P[k * 2 + 2] - P[k * 2]) * t;
    out[1] = P[k * 2 + 1] + (P[k * 2 + 3] - P[k * 2 + 1]) * t;
    return out;
  }
  // Velocity in px/s, added to a point.
  const push = (i, vx, vy) => { Q[i * 2] -= vx * STEP; Q[i * 2 + 1] -= vy * STEP; };
  const pushBody = (vx, vy) => { body.px -= vx * STEP; body.py -= vy * STEP; };

  let t = 0;
  const simulate = () => {
    t += STEP;
    const damp = calm ? .965 : .996;
    const breeze = calm ? 0 : Math.sin(t * .63) * 7 + Math.sin(t * 1.71 + 1) * 3;
    const hh = STEP * STEP;
    for (let i = 1; i < rings; i++) {
      const x = P[i * 2], y = P[i * 2 + 1];
      const vx = (x - Q[i * 2]) * damp, vy = (y - Q[i * 2 + 1]) * damp;
      Q[i * 2] = x;
      Q[i * 2 + 1] = y;
      P[i * 2] = x + vx + breeze * hh * (i / rings);
      P[i * 2 + 1] = y + vy + GRAV * hh;
    }
    {
      const vx = (body.x - body.px) * damp, vy = (body.y - body.py) * damp;
      body.px = body.x;
      body.py = body.y;
      body.x += vx;
      body.y += vy + GRAV * hh;
    }
    // Where he holds on.
    const f = Math.min(SEGS - 1e-4, Math.max(0, sGrip / seg));
    const k = Math.floor(f), u = f - k;
    for (let n = 0; n < 18; n++) {
      P[0] = ROPE_X;
      P[1] = ANCHOR_Y;
      for (let i = 0; i < SEGS; i++) {
        const a = i * 2, b = a + 2;
        const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1];
        const d = Math.hypot(dx, dy) || 1e-6;
        const wa = i === 0 ? 0 : 1, wb = 1;
        const c = (d - seg) / (d * (wa + wb));
        P[a] += dx * c * wa;
        P[a + 1] += dy * c * wa;
        P[b] -= dx * c * wb;
        P[b + 1] -= dy * c * wb;
      }
      // His body, a rod's length from his grip; his weight shared out
      // between the two rope points either side of it.
      const a = k * 2, b = a + 2;
      const gx = P[a] + (P[b] - P[a]) * u, gy = P[a + 1] + (P[b + 1] - P[a + 1]) * u;
      const dx = body.x - gx, dy = body.y - gy;
      const d = Math.hypot(dx, dy) || 1e-6;
      const nx = dx / d, ny = dy / d;
      const wa = k === 0 ? 0 : 1 - u, wb = u, wBody = 1 / BODY_MASS;
      const lambda = (d - BODY) / (wBody + wa * wa + wb * wb);
      body.x -= nx * lambda * wBody;
      body.y -= ny * lambda * wBody;
      P[a] += nx * lambda * wa * (k === 0 ? 0 : 1);
      P[a + 1] += ny * lambda * wa * (k === 0 ? 0 : 1);
      P[b] += nx * lambda * wb;
      P[b + 1] += ny * lambda * wb;
      // The screen's edge is a wall: he (and the rope) bump off it.
      if (body.x > W - 16) body.x = W - 16;
      for (let i = 1; i < rings; i++) P[i * 2] = Math.min(W - 6, Math.max(14, P[i * 2]));
    }
  };

  // ---- The pointer pushes the rope ------------------------------------------
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, at: 0 };
  const onMove = (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    const now = performance.now();
    const dt = Math.max(8, now - pointer.at) / 1000;
    if (now - pointer.at < 120) {
      pointer.vx = Math.max(-600, Math.min(600, (x - pointer.x) / dt));
      pointer.vy = Math.max(-900, Math.min(900, (y - pointer.y) / dt));
    } else pointer.vx = pointer.vy = 0;
    pointer.x = x;
    pointer.y = y;
    pointer.at = now;
  };
  zone.addEventListener("pointermove", onMove);
  const brush = (now) => {
    if (calm || now - pointer.at > 60 || (!pointer.vx && !pointer.vy)) return;
    const R = 26;
    for (let i = 1; i < rings; i++) {
      const d = Math.hypot(P[i * 2] - pointer.x, P[i * 2 + 1] - pointer.y);
      if (d < R) push(i, pointer.vx * (1 - d / R) * .4, pointer.vy * (1 - d / R) * .12);
    }
    const d = Math.hypot(body.x - pointer.x, body.y - 14 - pointer.y);
    if (d < R + 10) pushBody(pointer.vx * (1 - d / (R + 10)) * .4, 0);
    pointer.vx *= .5;
    pointer.vy *= .5;
  };

  // ---- His pose ---------------------------------------------------------------
  const cur = { hL: [20.5, GRIP], hR: [23.5, GRIP], fL: [19, 56], fR: [25, 56], body: 0, lean: 0, onL: 1, onR: 1, feetOn: 0 };
  let vel = 0, climbed = 0, lastCycle = 0, level = 0, avg = 0, data = null, beat = 0, kClimb = 0, kSlide = 0, lastKick = 0, kickSide = 1;
  let wasMoving = false, topSpeed = 0;

  const setBone = (mesh, a, b) => {
    const dx = b[0] - a[0], dy = -(b[1] - a[1]);
    const len = Math.hypot(dx, dy) || 1e-4;
    mesh.position.set((a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, 0);
    mesh.quaternion.setFromUnitVectors(UP, tmpDir.set(dx / len, dy / len, 0));
    mesh.scale.set(mesh.userData.w || 1, len, mesh.userData.d || 1);
  };
  const UP = new THREE.Vector3(0, 1, 0), tmpDir = new THREE.Vector3();
  const g0 = [0, 0], g1 = [0, 0], gHand = [0, 0], prev = [0, 0], next = [0, 0];

  // ---- Each frame -----------------------------------------------------------
  let raf = 0, last = performance.now(), acc = 0, ready = false;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (!canvas.offsetWidth) return;
    if (!ready) { ready = layout(); if (!ready) return; }
    const dt = Math.min(.05, Math.max(.001, (now - last) / 1000));
    last = now;
    const clock = now / 1000;

    // Along the rope, toward the page's place: down he slides, quick; up he
    // has to climb, so he's slower.
    const goal = FIRST + state.target * span;
    const before = sGrip;
    sGrip = calm ? goal : ease(sGrip, goal, goal > sGrip ? 16 : 6, dt);
    const ds = sGrip - before;
    vel = ease(vel, ds / dt, 10, dt);
    const speed = Math.abs(vel);
    if (ds < 0) climbed -= ds;
    kClimb = ease(kClimb, vel < -12 ? 1 : 0, 10, dt);
    kSlide = ease(kSlide, vel > 12 ? 1 : 0, 12, dt);
    // Each pull-up (hands reaching higher) jerks the rope.
    const cycle = Math.floor(climbed / CLIMB);
    if (cycle !== lastCycle) {
      if (kClimb > .4 && !calm) pushBody((cycle & 1 ? 1 : -1) * 30, -28);
      lastCycle = cycle;
    }
    // Stopping after a run swings him on; the faster he came, the bigger.
    const moving = speed > 30;
    topSpeed = moving ? Math.max(topSpeed, speed) : topSpeed;
    if (wasMoving && !moving && !calm) {
      pushBody((Math.random() < .5 ? -1 : 1) * (50 + Math.min(500, topSpeed) * .45), 0);
      topSpeed = 0;
    }
    wasMoving = moving;

    // The music, if a record's on: kicks are the bass above its average.
    let kick = 0;
    const live = ctl.live && state.analyser && !calm;
    if (live) {
      const analyser = state.analyser;
      if (!data || data.length !== analyser.frequencyBinCount) data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 1; i < 14; i++) sum += data[i];
      const bass = sum / (13 * 255);
      avg += (bass - avg) * .04;
      kick = Math.min(1, Math.max(0, (bass - avg) * 9));
      beat += dt * (2.1 + level * 1.5);
      // A big kick swings him (and the rope) to and fro.
      if (kick > .55 && now - lastKick > 260) {
        kickSide = -kickSide;
        pushBody(kickSide * 70 * kick, -20 * kick);
        lastKick = now;
      }
    }
    level = ease(level, kick, kick > level ? 30 : 7, dt);

    // Physics, in fixed steps.
    brush(now);
    acc += dt;
    let n = 0;
    while (acc >= STEP && n++ < 8) { simulate(); acc -= STEP; }
    if (n >= 8) acc = 0;

    // ---- His pose (in his little box), as before ---------------------------
    let hL = [20.5, GRIP], hR = [23.5, GRIP], fL, fR, lift = 0, lean = 0, onL = 1, onR = 1, feetOn = 0;
    const waving = now < ctl.waveUntil || (ctl.hover && speed < 12);
    if (calm) {
      fL = [17.5, 57]; fR = [26.5, 57];
    } else if (live) {
      hL = [LX, GRIP];
      hR = [33, 16 - level * 9 + Math.sin(beat * Math.PI * 2) * 1.5];
      onR = 0;
      const s = Math.sin(beat * Math.PI * 2);
      fL = [16 - Math.max(0, s) * 3, 56 - Math.max(0, s) * 9];
      fR = [28 + Math.max(0, -s) * 3, 56 - Math.max(0, -s) * 9];
      lift = level * 2.2 - .6;
      lean = s * 1.5;
    } else {
      const kickLeg = Math.max(0, Math.sin(clock * .9) - .85) * 6.6;
      fL = [17.5 + Math.sin(clock * 1.7) * 1.2 - kickLeg * 2, 57 - kickLeg * 5];
      fR = [26.5 + Math.sin(clock * 1.7 + 1.3) * 1.2, 57];
      if (waving) {
        hL = [LX, GRIP];
        hR = [33.5 + Math.sin(clock * 13) * 2.5, 9 + Math.cos(clock * 13) * 1.2];
        onR = 0;
      }
      // Climbing up, a real rope climb: hands hold while the knees tuck up
      // and the feet slide up the rope; the feet clamp it and he stands up
      // on them; then the hands let go and reach higher. Anything that's
      // holding the rope stays put on it while he rises past.
      if (kClimb > .01) {
        const u = (climbed / CLIMB) % 1;
        const smooth = (x) => x * x * (3 - 2 * x);
        const hands = u < .45 ? u * CLIMB : (1 - smooth((u - .45) / .55)) * .45 * CLIMB;
        const feet = u < .35 ? (1 - smooth(u / .35)) * .65 * CLIMB : (u - .35) * CLIMB;
        hL = mix(hL, [LX - .6, GRIP + hands], kClimb);
        hR = mix(hR, [LX + .6, GRIP + hands + 3], kClimb);
        onR += (1 - onR) * kClimb;
        fL = mix(fL, [LX - 2, FEET_UP + feet], kClimb);
        fR = mix(fR, [LX + 2, FEET_UP + feet + 3.5], kClimb);
        feetOn += (1 - feetOn) * kClimb;
        lift += kClimb * (u < .45 ? -1.5 * (u / .45) : -1.5 * (1 - smooth((u - .45) / .55)));
      }
      // Coming down: a quick slide, hands high, feet wrapped on the rope.
      if (kSlide > .01) {
        hL = mix(hL, [LX - .4, GRIP], kSlide);
        hR = mix(hR, [LX + .4, GRIP + 2.6], kSlide);
        onR += (1 - onR) * kSlide;
        fL = mix(fL, [LX - 1.2, 49], kSlide);
        fR = mix(fR, [LX + 1.5, 53], kSlide);
        feetOn += (1 - feetOn) * kSlide;
        lift -= kSlide * 2;
      }
    }
    const r = 1 - Math.exp(-(calm ? 60 : 22) * dt);
    cur.hL = mix(cur.hL, hL, r);
    cur.hR = mix(cur.hR, hR, r);
    cur.fL = mix(cur.fL, fL, r);
    cur.fR = mix(cur.fR, fR, r);
    cur.body += (lift - cur.body) * r;
    cur.lean += (lean - cur.lean) * r;
    cur.onL += (onL - cur.onL) * r;
    cur.onR += (onR - cur.onR) * r;
    cur.feetOn += (feetOn - cur.feetOn) * r;

    // ---- Hung on the rope ----------------------------------------------------
    // His frame: down is from his grip to his hips; his hands, when they're
    // on the rope, are on the rope itself, wherever it's bending.
    const G = ropeAt(sGrip, g0);
    let dx = body.x - G[0], dy = body.y - G[1];
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    const rx = dy, ry = -dx;  // his right
    const place = (p) => [G[0] + (p[0] - LX) * rx + (p[1] - GRIP) * dx, G[1] + (p[0] - LX) * ry + (p[1] - GRIP) * dy];
    const onRope = (p, side) => {
      const q = ropeAt(sGrip + (p[1] - GRIP), gHand);
      ropeAt(sGrip + (p[1] - GRIP) - 2, prev);
      ropeAt(sGrip + (p[1] - GRIP) + 2, next);
      let tx = next[0] - prev[0], ty = next[1] - prev[1];
      const tl = Math.hypot(tx, ty) || 1;
      return [q[0] + (ty / tl) * side * 1.2, q[1] - (tx / tl) * side * 1.2];
    };
    const handL = mix(place(cur.hL), onRope(cur.hL, -1), cur.onL);
    const handR = mix(place(cur.hR), onRope(cur.hR, 1), cur.onR);
    const neck = place([LX + cur.lean * .5, 20 + cur.body]);
    const hip = place([LX + cur.lean, 36 + cur.body]);
    const sL = place([LX - 3.4 + cur.lean * .5, 21.5 + cur.body]);
    const sR = place([LX + 3.4 + cur.lean * .5, 21.5 + cur.body]);
    const footL = mix(place(cur.fL), onRope(cur.fL, -1.7), cur.feetOn);
    const footR = mix(place(cur.fR), onRope(cur.fR, 1.7), cur.feetOn);
    const eL = bend(sL, handL, ARM, ARM, -1), eR = bend(sR, handR, ARM, ARM, 1);
    const kL = bend(hip, footL, LEG, LEG, 1), kR = bend(hip, footR, LEG, LEG, -1);
    const pairs = [[neck, sL], [sL, eL], [eL, handL], [neck, sR], [sR, eR], [eR, handR], [neck, hip], [hip, kL], [kL, footL], [hip, kR], [kR, footR]];
    pairs.forEach(([a, b], i) => setBone(bones[i], a, b));
    // The chain round his neck.
    const tilt = -Math.atan2(ry, rx);
    chain.position.set(neck[0] + dx * 1.6, -(neck[1] + dy * 1.6), 2.6);
    chain.rotation.z = tilt + Math.PI;
    [neck, sL, sR, eL, eR, handL, handR, hip, kL, kR, footL, footR].forEach((p, i) => joints[i].position.set(p[0], -p[1], 0));
    const headAt = place([LX + cur.lean * .4, 13.6 + cur.body * .8]);
    head.position.set(headAt[0], -headAt[1], 1);
    head.rotation.z = -Math.atan2(ry, rx) + (live ? Math.sin(beat * Math.PI * 2) * .14 : 0);
    phonesMaterial.color.set(ctl.live && ctl.tone ? ctl.tone : "#5ff6ff");
    if (say) say.style.transform = "translate(" + (headAt[0] - 8).toFixed(1) + "px," + (headAt[1] - 7).toFixed(1) + "px)";

    // ---- The chain, drawn -----------------------------------------------------
    for (let i = 0; i < rings; i++) {
      const a = Math.max(0, i - 1), b = Math.min(SEGS, i + 1);
      let tx = P[b * 2] - P[a * 2], ty = P[b * 2 + 1] - P[a * 2 + 1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const nx = -ty, ny = tx;  // across the chain, in the screen
      for (let j = 0; j < around; j++) {
        const ang = (j / SIDES) * Math.PI * 2;
        const cx = Math.cos(ang), cz = Math.sin(ang);
        const o = (i * around + j) * 3;
        ropePos[o] = P[i * 2] + nx * cx * ROPE_R;
        ropePos[o + 1] = -(P[i * 2 + 1] + ny * cx * ROPE_R);
        ropePos[o + 2] = cz * ROPE_R;
        ropeNor[o] = nx * cx;
        ropeNor[o + 1] = -ny * cx;
        ropeNor[o + 2] = cz;
      }
    }
    ropeGeometry.attributes.position.needsUpdate = true;
    ropeGeometry.attributes.normal.needsUpdate = true;
    // Balls along it: up off the top to the ceiling, then down the chain.
    let nBalls = 0;
    for (let y = BALL_Y - BALL_R - 2.5; y > -LINK && nBalls < MAX_BALLS; y -= LINK) {
      balls.setMatrixAt(nBalls++, ballMatrix.makeTranslation(ROPE_X, -y, 0));
    }
    for (let sb = LINK * .5; sb < total && nBalls < MAX_BALLS; sb += LINK) {
      const p = ropeAt(sb, g1);
      balls.setMatrixAt(nBalls++, ballMatrix.makeTranslation(p[0], -p[1], 0));
    }
    balls.count = nBalls;
    balls.instanceMatrix.needsUpdate = true;
    {
      const i = SEGS;
      const tx = P[i * 2] - P[i * 2 - 2], ty = P[i * 2 + 1] - P[i * 2 - 1];
      setBone(end, [P[i * 2] - tx * .3, P[i * 2 + 1] - ty * .3], [P[i * 2], P[i * 2 + 1]]);
      end.scale.set(1, 1, 1);
    }
    // The mirror ball turns (faster, and bobs, to the music).
    discoBall.rotation.y += dt * (calm ? 0 : .7 + level * 4);
    const glow = live && ctl.tone ? ctl.tone : null;
    mirror.emissive.set(glow || 0x000000);
    mirror.emissiveIntensity = glow ? .15 + level * .9 : 0;

    // The beads (and their links, which follow them).
    for (let k = 0; k < count; k++) {
      const sk = FIRST + (k / (count - 1)) * span;
      const p = ropeAt(sk, g1);
      const mesh = knotMeshes[k];
      mesh.position.set(p[0], -p[1], 1);
      mesh.rotation.y += dt * (calm ? 0 : .9 + k * .07);
      const material = mesh.material;
      if (k === ctl.active) {
        material.color.set(0xffffff);
        material.emissive.set(glow || 0xff4f9a);
        material.emissiveIntensity = .55 + (glow ? level * .8 : Math.sin(clock * 3) * .15);
        mesh.scale.setScalar(BEAD_R * 1.18);
      } else {
        material.color.set(k < ctl.active ? 0xffc2dc : 0xffffff);
        material.emissive.set(glow || 0x000000);
        material.emissiveIntensity = glow ? level * .35 : 0;
        mesh.scale.setScalar(BEAD_R);
      }
      const link = knots[k];
      if (link) link.style.transform = "translate(" + (p[0] - 22).toFixed(1) + "px," + (p[1] - 13).toFixed(1) + "px)";
    }

    // Glints: off the mirror ball now and then, off the bead he's at, and
    // showers of them on the beat.
    if (!calm) {
      sparkAt -= dt;
      if (sparkAt <= 0) {
        sparkAt = .22 + Math.random() * .35;
        const a = Math.random() * Math.PI * 2;
        const r = BALL_R * (.35 + Math.random() * .6);
        spark(ROPE_X + Math.cos(a) * r, BALL_Y + Math.sin(a) * r * .9, 9, Math.random() < .5 ? 0xffffff : (glow || (Math.random() < .5 ? 0xff9ccc : 0x9ffbff)));
        if (Math.random() < .55) {
          const p = ropeAt(FIRST + (ctl.active / (count - 1)) * span, g1);
          spark(p[0] + (Math.random() - .5) * 7, p[1] + (Math.random() - .5) * 7, 7, glow || 0xffffff);
        }
      }
      if (live && kick > .55 && now - lastKick < 20) {
        for (let i = 0; i < 4; i++) {
          const k = Math.floor(Math.random() * count);
          const p = ropeAt(FIRST + (k / (count - 1)) * span, g1);
          spark(p[0] + (Math.random() - .5) * 8, p[1] + (Math.random() - .5) * 8, 8, Math.random() < .5 ? glow || 0xffffff : 0xffffff);
        }
      }
      for (const s of sparks) {
        if (s.life >= s.max) { s.sprite.visible = false; continue; }
        s.life += dt;
        const u = Math.min(1, s.life / s.max);
        s.sprite.scale.setScalar(s.size * Math.sin(u * Math.PI));
        s.sprite.material.rotation += s.spin * dt;
        s.sprite.material.opacity = Math.sin(u * Math.PI);
      }
    }

    renderer.render(scene, camera);
  };

  const resize = new ResizeObserver(() => { ready = layout(); });
  resize.observe(canvas);
  raf = requestAnimationFrame(frame);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      resize.disconnect();
      zone.removeEventListener("pointermove", onMove);
      disposables.forEach((thing) => thing.dispose());
      renderer.dispose();
    }
  };
}
