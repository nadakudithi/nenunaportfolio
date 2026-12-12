import * as THREE from "three";
import { ASPECT, PALETTE, palJS } from "./Journey";

/*
  The intro's neon night town: a miniature city at night that the mirror ball
  rolls through (MazeJourney.js). Built in the maze's units (× image height,
  photo centred, y up) on the canvas floor (z = 0, up towards the camera).

  - It rises out of the ground as the camera closes in on the landed ball, in
    a ripple out from where it landed, and sinks back if you scroll back up.
  - Blocks of low buildings on a street grid (one draw call): dark facades with
    lit windows and a neon line round each roof. Street lamps, red blinkers on
    the tall ones and cars running the streets.
  - It keeps the silhouette a mystery: the town stands right over the route
    until the ball is nearly there, then those buildings sink into the ground
    just ahead of it (and stay down behind it, leaving the road it made). It
    also parts round the ball as it passes and closes up again behind it.
  - A landmark at each stop of the story, rising as the ball arrives: a glass
    bank tower with a spinning coin (the job), a lighthouse sweeping its beam
    (the mentor), a workshop with a turning gear and sparks (the shift) and a
    launch pad whose rocket lifts off as the silhouette fills (now).
  - It all sinks away as the silhouette fills with shadow and the photo is
    revealed, so nothing stands on the picture.

  It shares the maze floor's uniforms (uTrace, uBall, uFill, uReveal, uFull,
  uA, uBody, uMask, uTime), so it always agrees with the floor.
*/

const C = 1 / 44;                 // the street grid (every other line on the floor's faint grid)
const STREET = .0042;             // half the width of a street
const X0 = -(ASPECT / 2 + .38);   // the town's extent
const X1 = -X0;
const Y0 = -.84;
const Y1 = .84;
const S = .45;                    // the landmarks' scale (they're modelled at S = 1)

const HASH = /* glsl */ `
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

// How much of a thing at c is standing (0 gone … 1 up). sClear: where along the
// route it gives way to the ball (9: never). seed staggers it rising.
const KEEP = /* glsl */ `
  uniform float uTrace, uFill, uReveal, uFull, uA, uRise;
  uniform vec3 uBall;
  uniform vec2 uLand;
  uniform vec2 uBody;
  uniform sampler2D uMask;
  float townKeep(vec2 c, float sClear, float seed){
    // Rising out of the ground as the camera closes in (uRise), in a ripple
    // out from where the ball landed.
    float at = min(1., length(c - uLand) / 1.1) * .6 + seed * .08;
    float t = clamp((uRise - at) / .32, 0., 1.);
    float grow = (1. - (1. - t) * (1. - t) * (1. - t)) * step(.001, uA);
    float road = smoothstep(uTrace + .045, uTrace + .025, sClear);
    float bubble = (1. - smoothstep(.045, .08, length(c - uBall.xy))) * step(.001, uBall.z);
    vec2 uv = vec2(c.x / ${ASPECT.toFixed(6)} + .5, c.y + .5);
    float inPhoto = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
    float shape = texture2D(uMask, clamp(uv, 0., 1.)).r * inPhoto;
    float level = uFill * 1.08 - .02;
    float filled = shape * smoothstep(level + .03, level - .005, uv.y) * step(.001, uFill);
    float front = uReveal * 1.5 - .05;
    float revealed = smoothstep(front + .08, front - .06, length(c - uBody)) * step(.001, uReveal);
    return grow * (1. - road) * (1. - bubble) * (1. - filled) * (1. - revealed) * (1. - uFull);
  }
`;

// ---- Landmark materials --------------------------------------------------------
// A dark facade with lit windows (win: share of windows lit) or neon bands
// (stripe), in the stop's colour.
function facadeMaterial(tint, uTime, { win = 0, stripe = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color(...tint) }, uTime, uWin: { value: win }, uStripe: { value: stripe } },
    vertexShader: /* glsl */ `
      varying vec3 vP, vN;
      void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform float uTime, uWin, uStripe;
      varying vec3 vP, vN;
      ${HASH}
      void main(){
        vec3 n = normalize(vN);
        vec3 col = vec3(.003, .0025, .007);
        if (uStripe > .5) col = mix(col, uTint * .6, step(.5, fract(vP.z / .012)));
        if (uWin > 0. && abs(n.z) < .5) {
          float u = abs(n.x) > abs(n.y) ? vP.y : vP.x;
          vec2 cell = vec2(u / .0036, vP.z / .0042);
          vec2 f = fract(cell);
          float win = step(.22, f.x) * step(f.x, .78) * step(.26, f.y) * step(f.y, .74);
          float rnd = hash2(floor(cell) + n.xy * 31.);
          col += mix(vec3(1., .75, .45), uTint, step(.6, rnd)) * win * step(1. - uWin, rnd) * (.45 + .08 * sin(uTime * 2. + rnd * 30.));
        }
        if (n.z > .5) col += uTint * .03;
        gl_FragColor = vec4(col, 1.);
      }
    `
  });
}
const glowMaterial = (rgb, k = 1.1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb).multiplyScalar(k) });
// Additive light (a beam, a flame): fades along x (beam) or down z (flame).
function lightMaterial(rgb, uTime, mode) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(...rgb) }, uTime, uO: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uC;
      uniform float uTime, uO;
      varying vec3 vP;
      void main(){
        float a = ${mode === "beam" ? "exp(-length(vP.xy) * 7.) * smoothstep(0., .03, length(vP.xy)) * .15" : "smoothstep(-.034, 0., vP.z) * (.8 + .2 * sin(uTime * 40.))"};
        gl_FragColor = vec4(uC * a * uO, 1.);
      }
    `
  });
}
const box = (w, d, h, z = 0) => new THREE.BoxGeometry(w, d, h).translate(0, 0, z + h / 2);
// Cylinders and cones stand up along z.
const upright = (geometry, z) => geometry.rotateX(Math.PI / 2).translate(0, 0, z);

function gearGeometry(r, teeth) {
  const shape = new THREE.Shape();
  for (let k = 0; k <= teeth * 4; k++) {
    const a = (k / (teeth * 4)) * Math.PI * 2;
    const rr = k % 4 < 2 ? r : r * .78;
    k ? shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * .34, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth: .0035, bevelEnabled: false }).translate(0, 0, -.00175);
}

// segs: the route as [x0, y0, x1, y1, s0, s1] segments.
export function createTown({ route, stops, segs, uniforms, coarse, calm, body }) {
  const group = new THREE.Group();
  const disposables = [];
  const track = (thing) => { disposables.push(thing); return thing; };
  const uTime = uniforms.uTime;
  const colors = stops.map((s) => palJS(s * 1.1 + .02));

  // ---- Landmarks: one beside each stop ------------------------------------------
  // Each stands on the inner side of the route (the chase camera looks in from
  // outside, so it never blocks the ball), as close as it fits clear of it.
  const toRoute = (x, y) => {
    let best = Infinity;
    for (const [x0, y0, x1, y1] of segs) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1e-9)));
      best = Math.min(best, Math.hypot(x - x0 - dx * t, y - y0 - dy * t));
    }
    return best;
  };
  const FOOT = [.047, .031, .042, .037];   // each landmark's footprint radius
  const marks = stops.map((s, i) => {
    const p = route.at(s, new THREE.Vector3());
    const need = (FOOT[i] ?? .045) * S + .017 + .01;
    const inX = body.x - p.x;
    const inY = body.y - p.y;
    const inLen = Math.hypot(inX, inY) || 1;
    let best = null;
    for (const radius of [.04, .048, .056, .066, .078, .092]) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const x = p.x + Math.cos(a) * radius;
        const y = p.y + Math.sin(a) * radius;
        const facing = (Math.cos(a) * inX + Math.sin(a) * inY) / inLen;
        if (facing < .15) continue;
        const clear = toRoute(x, y);
        const score = (clear >= need ? 10 : clear) - radius * 2 + facing * .02;
        if (!best || score > best.score) best = { x, y, score };
      }
    }
    return { s, at: new THREE.Vector3(best.x, best.y, 0), rig: new THREE.Group(), top: .08, foot: (FOOT[i] ?? .045) * S, clear: (FOOT[i] ?? .045) * S + .006 };
  });
  const kinds = ["bank", "lighthouse", "workshop", "pad"];
  const parts = {};
  marks.forEach((mark, i) => {
    const tint = colors[i];
    const rig = mark.rig;
    rig.position.set(mark.at.x, mark.at.y, 0);
    group.add(rig);
    const add = (geometry, material, parent = rig) => {
      const mesh = new THREE.Mesh(track(geometry), material);
      parent.add(mesh);
      return mesh;
    };
    const kind = kinds[i] || "bank";
    if (kind === "bank") {
      // A glass bank tower on a podium, a neon crown, and a coin spinning above.
      const face = track(facadeMaterial(tint, uTime, { win: .62 }));
      const neon = track(glowMaterial(tint, 1.15));
      add(box(.075, .055, .012), face);
      add(box(.034, .034, .085, .012), face);
      add(box(.037, .037, .003, .094), neon);
      add(box(.026, .026, .01, .097), face);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => add(box(.0018, .0018, .085, .012).translate(x * .0172, y * .0172, 0), neon));
      add(upright(new THREE.CylinderGeometry(.0012, .0012, .03, 6), .122), neon);
      const coin = new THREE.Group();
      coin.position.z = .15;
      rig.add(coin);
      add(new THREE.CylinderGeometry(.013, .013, .003, 32), track(glowMaterial([1, .78, .3], 1.1)), coin);
      add(new THREE.TorusGeometry(.0135, .0012, 8, 40).rotateX(Math.PI / 2), neon, coin);
      parts.coin = coin;
      mark.top = .165;
    } else if (kind === "lighthouse") {
      // A striped lighthouse on its rock, its lamp sweeping a beam over the town.
      const dark = track(facadeMaterial(tint, uTime));
      add(upright(new THREE.CylinderGeometry(.026, .03, .008, 24), .004), dark);
      add(upright(new THREE.CylinderGeometry(.0095, .015, .07, 24), .043), track(facadeMaterial(tint, uTime, { stripe: 1 })));
      add(upright(new THREE.CylinderGeometry(.013, .013, .0025, 24), .0793), track(glowMaterial(tint, 1.1)));
      add(upright(new THREE.CylinderGeometry(.0085, .0085, .011, 16), .0861), track(glowMaterial([.85, 1, 1], 1.3)));
      add(upright(new THREE.ConeGeometry(.011, .012, 16), .0976), dark);
      const beam = new THREE.Group();
      beam.position.z = .086;
      rig.add(beam);
      const cone = new THREE.ConeGeometry(.05, .5, 24, 1, true).translate(0, -.25, 0).rotateZ(Math.PI / 2).rotateY(.16);
      const light = track(lightMaterial([.7, 1, .97], uTime, "beam"));
      add(cone, light, beam);
      add(cone.clone().rotateZ(Math.PI), light, beam);
      parts.beam = beam;
      parts.beamLight = light;
      mark.top = .104;
    } else if (kind === "workshop") {
      // A workshop: gabled roofs, a neon sign, the door glowing, sparks flying
      // out of it and a big gear turning on the roof.
      const face = track(facadeMaterial(tint, uTime, { win: .45 }));
      add(box(.068, .044, .022), face);
      [-.0227, 0, .0227].forEach((x) => add(new THREE.CylinderGeometry(.0131, .0131, .044, 3).translate(x, 0, .022 + .00655), face));
      add(box(.04, .0012, .0045, .013).translate(0, -.0226, 0), track(glowMaterial(tint, 1.2)));
      add(box(.015, .0016, .011).translate(.018, -.0222, 0), track(glowMaterial([1, .55, .2], 1.1)));
      const pivot = new THREE.Group();
      pivot.position.set(-.004, .006, .05);
      pivot.rotation.x = Math.PI / 2;
      rig.add(pivot);
      parts.gear = add(gearGeometry(.017, 12), track(glowMaterial(tint, 1.15)), pivot);
      // Sparks: little ballistic arcs out of the door, worked out on the GPU.
      const SPARKS = 48;
      const seed = new Float32Array(SPARKS);
      for (let k = 0; k < SPARKS; k++) seed[k] = Math.random();
      const sparkGeometry = track(new THREE.BufferGeometry());
      sparkGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
      sparkGeometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      const sparkMaterial = track(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime, uScale: { value: 1 }, uO: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aSeed;
          uniform float uTime, uScale;
          varying float vA;
          void main(){
            float t = fract(uTime * .9 + aSeed * 7.);
            float a = aSeed * 6.283;
            vec3 v = vec3(cos(a) * .06, -.05 - fract(aSeed * 13.) * .05, .07 + fract(aSeed * 29.) * .05);
            vec3 p = vec3(.018, -.024, .004) + v * t + vec3(0., 0., -.25) * t * t;
            p.z = max(p.z, 0.);
            vA = (1. - t) * step(.0005, p.z);
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            gl_PointSize = .0022 * ${S} * uScale / max(-mv.z, 1.);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uO;
          varying float vA;
          void main(){
            float r = length(gl_PointCoord - .5) * 2.;
            gl_FragColor = vec4(vec3(1., .62, .3) * 1.6 * exp(-r * r * 3.) * vA * uO, 1.);
          }
        `
      }));
      const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
      sparks.frustumCulled = false;
      sparks.renderOrder = 5;
      rig.add(sparks);
      parts.sparks = sparkMaterial;
      mark.top = .07;
    } else {
      // A launch pad and its rocket; the rocket lifts off as the silhouette
      // fills with light (see update).
      const dark = track(facadeMaterial(tint, uTime));
      const neon = track(glowMaterial(tint, 1.15));
      add(upright(new THREE.CylinderGeometry(.034, .036, .006, 32), .003), dark);
      add(new THREE.TorusGeometry(.031, .0012, 8, 48).translate(0, 0, .0062), neon);
      add(box(.006, .006, .066, .006).translate(.02, 0, 0), track(facadeMaterial(tint, uTime, { stripe: 1 })));
      add(box(.012, .0018, .0018, .05).translate(.013, 0, 0), neon);
      const rocket = new THREE.Group();
      rocket.position.z = .006;
      group.add(rocket);
      rocket.position.x = mark.at.x;
      rocket.position.y = mark.at.y;
      const hull = track(glowMaterial([.95, .9, .92], .78));
      add(upright(new THREE.CylinderGeometry(.0075, .0085, .042, 16), .021), hull, rocket);
      add(upright(new THREE.ConeGeometry(.0075, .017, 16), .0505), track(glowMaterial(tint, 1.2)), rocket);
      [0, 1, 2].forEach((k) => {
        const fin = add(box(.0012, .009, .012), neon, rocket);
        fin.geometry.translate(0, .009, 0).rotateZ(k * Math.PI * 2 / 3);
      });
      add(new THREE.SphereGeometry(.0028, 12, 8).translate(0, -.0078, .033), track(glowMaterial([.6, .95, 1], 1.1)), rocket);
      const flame = add(new THREE.ConeGeometry(.0068, .034, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.017), track(lightMaterial([1, .62, .28], uTime, "flame")), rocket);
      parts.rocket = rocket;
      parts.flame = flame;
      mark.top = .075;
    }
  });

  // ---- The town: blocks, buildings, lamps, blinkers, cars -------------------------
  const town = { buildings: null, lights: null };
  const pointScale = { value: 1 };
  // Haze: things fade into the night with distance from the camera (in the
  // town's units; uFogNear: how far the camera is from the ball).
  const fog = { uUnit: { value: 1 }, uFogNear: { value: .3 }, uRise: { value: 0 }, uLand: { value: new THREE.Vector2().copy(route.at(0, new THREE.Vector3())) } };
  const FOG = /* glsl */ `
    uniform float uUnit, uFogNear;
    float townFog(float depth){
      float d = depth / uUnit;
      return clamp(1. - (d - uFogNear * 1.05) / (uFogNear * 2.2 + .05), .06, 1.);
    }
  `;
  const SLAB = .0008;   // pavement height

  // Built once the maze's distance field is baked (it says where the route runs).
  // dist/along: the field over the photo (FW × FH texels).
  const build = (dist, along, FW, FH) => {
    if (town.buildings) return;
    const sample = (x, y, radius) => {
      // The route nearby: how far along it gives way (9: never).
      const u = x / ASPECT + .5;
      const v = y + .5;
      const cu = Math.min(1, Math.max(0, u));
      const cv = Math.min(1, Math.max(0, v));
      const outside = Math.hypot((u - cu) * ASPECT, v - cv);
      const index = Math.min(FH - 1, Math.round(cv * FH - .5)) * FW + Math.min(FW - 1, Math.round(cu * FW - .5));
      const d = dist[index] + outside;
      return d < .017 * 2.4 + radius ? along[index] : 9;
    };
    const nearMark = (x, y, pad) => marks.some((mark) => Math.hypot(x - mark.at.x, y - mark.at.y) < mark.clear + pad);

    // One box per instance: x, y, width, depth | height, route s, seed, tint |
    // base z, kind (0 building, 1 roof kit, 2 pavement, 3 pole), top of its stack, roof neon.
    const boxes = [];
    const infos = [];
    const parts = [];
    const lights = [];   // x, y, z, kind, seed, sClear, speed
    const put = (x, y, w, d, h, sClear, seed, tint, z0, kind, top, neon) => {
      boxes.push(x, y, w, d);
      infos.push(h, sClear, seed, tint);
      parts.push(z0, kind, top, neon);
    };
    const R = Math.random;
    const lot = (x, y, w, d, far) => {
      if (nearMark(x, y, Math.max(w, d) * .5)) return;
      const seed = R();
      const tint = .08 + R() * .84;
      const sClear = sample(x, y, Math.hypot(w, d) * .5);
      const tall = R() < .08;
      // Tiers: a tall one steps back as it rises.
      const tiers = [tall ? .013 + R() * .014 : .0035 + R() ** 2 * .009];
      if (tall && R() < .75) tiers.push(tiers[0] * (.3 + R() * .3));
      if (tall && tiers.length > 1 && R() < .45) tiers.push(tiers[1] * (.5 + R() * .4));
      const neon = R() < .22 ? 1 : 0;
      const pole = tall && R() < .6 ? .005 + R() * .004 : 0;
      let top = SLAB + tiers.reduce((a, b) => a + b, 0);
      const stackTop = top + pole;
      let z = SLAB;
      let cw = w;
      let cd = d;
      tiers.forEach((h, i) => {
        put(x, y, cw, cd, h, sClear, seed, tint, z, 0, stackTop, i === tiers.length - 1 ? neon : 0);
        z += h;
        if (i < tiers.length - 1) { cw *= .62 + R() * .12; cd *= .62 + R() * .12; }
      });
      if (pole) {
        put(x + cw * .2, y - cd * .15, .0005, .0005, pole, sClear, seed, tint, z, 3, stackTop, 0);
        lights.push(x + cw * .2, y - cd * .15, z + pole + .0003, 1, seed, sClear, 0);
      } else if (!far) {
        // Roof kit: plant boxes, a water tank.
        const kit = Math.floor(R() * 3);
        for (let k = 0; k < kit; k++) {
          const s = .0016 + R() * .0018;
          put(x + (R() - .5) * (cw - s) * .8, y + (R() - .5) * (cd - s) * .8, s, s * (.6 + R() * .6), .0007 + R() * .0012, sClear, seed, tint, z, 1, stackTop, 0);
        }
      }
    };
    const INSET = .0016;
    for (let i = Math.floor(X0 / C); i < Math.ceil(X1 / C); i++) {
      for (let j = Math.floor(Y0 / C); j < Math.ceil(Y1 / C); j++) {
        const bx = i * C;
        const by = j * C;
        const cx = bx + C / 2;
        const cy = by + C / 2;
        // Thinning out past the photo.
        const out = Math.max(0, Math.abs(cx) - ASPECT / 2, Math.abs(cy) - .5);
        if (R() < out * 1.8) continue;
        const far = out > .05;
        // The block's pavement.
        const pave = C - STREET * 2;
        const blockClear = sample(cx, cy, pave * .72);
        put(cx, cy, pave, pave, SLAB, blockClear, R(), 0, 0, 2, SLAB, 0);
        // A street lamp at some corners.
        if (R() < .3) {
          const lx = bx + STREET + .0009;
          const ly = by + STREET + .0009;
          if (!nearMark(lx, ly, .005)) {
            const s = sample(lx, ly, .004);
            put(lx, ly, .0004, .0004, .0042, s, R(), 0, SLAB, 3, SLAB + .0042, 0);
            lights.push(lx, ly, SLAB + .0044, 0, R(), s, 0);
          }
        }
        if (R() < .08) continue;   // a little square
        const x0 = bx + STREET + INSET;
        const y0 = by + STREET + INSET;
        const size = C - (STREET + INSET) * 2;
        const gap = .0013;
        const split = R();
        if (split < (coarse ? .55 : .3)) lot(x0 + size / 2, y0 + size / 2, size - gap, size - gap, far);
        else if (split < (coarse ? 1 : .65)) {
          const across = R() < .5;
          for (let k = 0; k < 2; k++) {
            if (across) lot(x0 + size * (.25 + k * .5), y0 + size / 2, size / 2 - gap, size - gap, far);
            else lot(x0 + size / 2, y0 + size * (.25 + k * .5), size - gap, size / 2 - gap, far);
          }
        } else {
          for (let k = 0; k < 4; k++) lot(x0 + size * (.25 + (k % 2) * .5), y0 + size * (.25 + Math.floor(k / 2) * .5), size / 2 - gap, size / 2 - gap, far);
        }
      }
    }
    // Cars: up and down the streets, headlights one way, tail lights the other.
    const CARS = coarse ? 90 : 200;
    for (let k = 0; k < CARS; k++) {
      const vertical = R() < .5;
      const dir = R() < .5 ? 1 : -1;
      const line = vertical ? Math.round((X0 + R() * (X1 - X0)) / C) * C : Math.round((Y0 + R() * (Y1 - Y0)) / C) * C;
      lights.push(line + dir * .0016, vertical ? 1 : 0, .0012, 2, R(), 9, dir * (.035 + R() * .04));
    }

    // All of it as instances of one box.
    const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, .5));
    geometry.instanceCount = boxes.length / 4;
    geometry.setAttribute("aBox", new THREE.InstancedBufferAttribute(new Float32Array(boxes), 4));
    geometry.setAttribute("aInfo", new THREE.InstancedBufferAttribute(new Float32Array(infos), 4));
    geometry.setAttribute("aPart", new THREE.InstancedBufferAttribute(new Float32Array(parts), 4));
    const material = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...fog },
      vertexShader: /* glsl */ `
        attribute vec4 aBox;    // centre x, y; width, depth
        attribute vec4 aInfo;   // height, route s where it gives way, seed, tint
        attribute vec4 aPart;   // base z, kind, top of its stack, roof neon
        varying vec3 vL, vN, vW;
        varying vec4 vInfo, vPart;
        varying vec2 vBox;
        varying float vDepth;
        ${KEEP}
        void main(){
          float keep = townKeep(aBox.xy, aInfo.y, aInfo.z);
          if (keep < .002) { gl_Position = vec4(0., 0., 2., 1.); return; }
          float h = aInfo.x;
          vec3 p = position;
          vL = vec3(p.xy * aBox.zw, p.z * h);
          vN = normal;
          vInfo = aInfo;
          vPart = aPart;
          vBox = aBox.zw;
          // The whole stack sinks into the ground (the floor draws over what's below it).
          vW = vec3(aBox.xy + vL.xy, aPart.x + vL.z - aPart.z * (1. - keep));
          vec4 mv = modelViewMatrix * vec4(vW, 1.);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uBall;
        varying vec3 vL, vN, vW;
        varying vec4 vInfo, vPart;
        varying vec2 vBox;
        varying float vDepth;
        ${PALETTE}
        ${HASH}
        ${FOG}
        void main(){
          vec3 n = normalize(vN);
          vec3 tint = pal(vInfo.w);
          float h = vInfo.x;
          float kind = vPart.y;
          // Moonlight from high up the beach side, and a violet sky fill.
          vec3 L = normalize(vec3(-.45, -.5, .74));
          float lambert = max(0., dot(n, L));
          vec3 light = vec3(.16, .12, .3) + vec3(.55, .66, 1.) * lambert;
          vec3 col;
          if (kind > 1.5 && kind < 2.5) {
            // Pavement: a slab with a pale kerb.
            vec2 e = vBox * .5 - abs(vL.xy);
            float kerb = 1. - smoothstep(.0002, .0006, min(e.x, e.y));
            col = vec3(.03, .026, .045) * light + vec3(.05, .045, .08) * kerb * step(.5, n.z);
          } else if (kind > 2.5) {
            col = vec3(.05, .05, .07) * light;
          } else if (kind > .5) {
            col = vec3(.04, .036, .055) * light;
          } else if (n.z > .5) {
            // Roof: lit by the moon, a neon line round some.
            vec2 e = vBox * .5 - abs(vL.xy);
            float edge = min(e.x, e.y);
            float rim = 1. - smoothstep(.0002, .0006, edge);
            float parapet = 1. - smoothstep(.0003, .0005, edge);
            col = vec3(.022, .019, .034) * light * (1. - parapet * .4) + vec3(.06, .06, .1) * parapet * .45;
            col += tint * rim * vPart.w * .7;
          } else {
            // Walls: rows of windows, some lit (warm, cool, or the building's colour).
            float across = abs(n.x) > .5 ? vL.y : vL.x;
            float width = abs(n.x) > .5 ? vBox.y : vBox.x;
            float face = abs(n.x) > .5 ? sign(n.x) * 2. : sign(n.y) * 3.;
            vec2 cell = vec2(across / .0022, vL.z / .0026);
            vec2 f = fract(cell);
            float win = step(.22, f.x) * step(f.x, .78) * step(.3, f.y) * step(f.y, .78);
            // No half windows at the corners.
            win *= step(.0012, width * .5 - abs(across));
            float rnd = hash2(floor(cell) + vec2(face * 13.1, vInfo.z * 71.));
            float on = step(.45, rnd) * step(.25, hash2(floor(cell) + floor(uTime * .15 + rnd * 9.) + vInfo.z));
            vec3 wc = rnd > .93 ? tint : (rnd > .78 ? vec3(.55, .78, 1.) : vec3(1., .7, .4));
            vec3 wall = vec3(.06, .05, .085) * light;
            // Corners catch a little light; the foot of the wall is in shadow.
            float corner = 1. - smoothstep(.0002, .0006, width * .5 - abs(across));
            wall += vec3(.05, .05, .09) * corner * (.3 + lambert);
            wall *= .55 + .45 * smoothstep(0., .004, vW.z);
            vec3 glass = vec3(.008, .01, .02) + vec3(.03, .04, .08) * lambert;
            col = mix(wall, on > .5 ? wc * .95 : glass, win);
            // Shopfronts glowing along the street.
            float shop = step(vPart.x, ${(SLAB + .0001).toFixed(5)}) * (1. - smoothstep(.0011, .0016, vL.z)) * step(.0003, vL.z) * step(.45, fract(vInfo.z * 13.));
            col = mix(col, tint * .55 + vec3(.12, .06, .02), shop * step(.0012, width * .5 - abs(across)));
            // A neon band under the roof of some.
            col += tint * (1. - smoothstep(.00015, .0005, h - vL.z)) * vPart.w * .8;
          }
          // The ball lights up the town round it.
          vec3 toBall = vec3(uBall.xy, .012) - vW;
          col += vec3(1., .55, .85) * max(0., dot(n, normalize(toBall))) * exp(-dot(toBall.xy, toBall.xy) * 700.) * .45 * step(.001, uBall.z);
          col = mix(vec3(.004, .002, .008), col, townFog(vDepth));
          gl_FragColor = vec4(col, 1.);
        }
      `
    });
    town.buildings = new THREE.Mesh(geometry, material);
    town.buildings.frustumCulled = false;
    group.add(town.buildings);

    // Lamps, blinkers and cars: glowing points.
    const count = lights.length / 7;
    const pos = new Float32Array(count * 3);
    const info = new Float32Array(count * 4);
    for (let k = 0; k < count; k++) {
      pos.set(lights.slice(k * 7, k * 7 + 3), k * 3);
      info.set(lights.slice(k * 7 + 3, k * 7 + 7), k * 4);
    }
    const lightGeometry = new THREE.BufferGeometry();
    lightGeometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    lightGeometry.setAttribute("aInfo", new THREE.BufferAttribute(info, 4));
    const lightMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...uniforms, ...fog, uScale: pointScale },
      vertexShader: /* glsl */ `
        attribute vec4 aInfo;   // kind (0 lamp, 1 blinker, 2 car), seed, route s, speed
        uniform float uTime, uScale;
        varying vec3 vCol;
        varying float vA;
        ${KEEP}
        ${FOG}
        void main(){
          vec3 p = position;
          float kind = aInfo.x;
          float size = .0032;
          vec3 col = vec3(1., .72, .42) * 1.25;
          float a = 1.;
          if (kind > 1.5) {
            // Along its street: position.x is the street, position.y says which way it runs.
            float span = p.y > .5 ? ${(Y1 - Y0).toFixed(4)} : ${(X1 - X0).toFixed(4)};
            float t = fract(aInfo.y + uTime * aInfo.w / span);
            p = p.y > .5 ? vec3(p.x, ${Y0.toFixed(4)} + t * span, p.z) : vec3(${X0.toFixed(4)} + t * span, p.x, p.z);
            col = aInfo.w > 0. ? vec3(1., .92, .75) * 1.5 : vec3(1., .14, .12) * 1.5;
            size = .0022;
            a = smoothstep(0., .04, t) * smoothstep(1., .96, t);
          } else if (kind > .5) {
            col = vec3(1., .12, .14) * 2.;
            a = step(.62, fract(uTime * .7 + aInfo.y * 7.));
            size = .0024;
          }
          float keep = townKeep(p.xy, aInfo.z, aInfo.y);
          if (kind < 1.5) { p.z *= keep; a *= step(.05, keep); } else a *= keep;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          a *= townFog(-mv.z);
          vCol = col;
          vA = a;
          gl_PointSize = a > .001 ? size * uScale / max(-mv.z, 1.) : 0.;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vA;
        void main(){
          float r = length(gl_PointCoord - .5) * 2.;
          gl_FragColor = vec4(vCol * exp(-r * r * 4.) * (1. - smoothstep(.8, 1., r)) * vA, 1.);
        }
      `
    });
    town.lights = new THREE.Points(lightGeometry, lightMat);
    town.lights.frustumCulled = false;
    town.lights.renderOrder = 5;
    group.add(town.lights);
    disposables.push(geometry, material, lightGeometry, lightMat);
  };

  // ---- Per frame --------------------------------------------------------------------
  // Whether a point is inside the silhouette (the mask's white), for the landmarks.
  const maskImage = uniforms.uMask.value.image;
  const maskData = maskImage.getContext("2d").getImageData(0, 0, maskImage.width, maskImage.height).data;
  const inside = (x, y) => {
    const u = x / ASPECT + .5;
    const v = .5 - y;
    if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
    return maskData[(Math.min(maskImage.height - 1, Math.floor(v * maskImage.height)) * maskImage.width + Math.min(maskImage.width - 1, Math.floor(u * maskImage.width))) * 4] / 255;
  };
  marks.forEach((mark) => { mark.inside = inside(mark.at.x, mark.at.y); });
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // trace: how far the ball has rolled (0…1).
  const update = (p, dt, time, trace) => {
    // The town rises as the camera closes in (jRise).
    fog.uRise.value = p.jRise ?? 1;
    const level = p.jFill * 1.08 - .02;
    const front = p.jReveal * 1.5 - .05;
    marks.forEach((mark, i) => {
      const rise = smooth(mark.s - .07, mark.s - .012, trace) * smooth(0, .5, p.jPlane);
      const filled = mark.inside * (p.jFill > .001 ? smooth(level + .03, level - .005, mark.at.y + .5) : 0);
      const revealed = p.jReveal > .001 ? smooth(front + .08, front - .06, Math.hypot(mark.at.x - body.x, mark.at.y - body.y)) : 0;
      const k = rise * (1 - filled) * (1 - revealed) * (1 - p.jFull);
      mark.k = k;
      mark.rig.scale.set(S, S, S * Math.max(.001, k));
      mark.rig.visible = k > .01;
    });
    const spin = calm ? .2 : 1;
    if (parts.coin) parts.coin.rotation.z = time * 1.6 * spin;
    if (parts.beam) {
      parts.beam.rotation.z = time * 1.1 * spin;
      parts.beamLight.uniforms.uO.value = marks[1]?.k ?? 1;
    }
    if (parts.gear) parts.gear.rotation.z = time * .9 * spin;
    if (parts.sparks) parts.sparks.uniforms.uO.value = calm ? 0 : marks[2]?.k ?? 1;
    if (parts.rocket) {
      // Lift-off as the silhouette fills; it climbs past the camera.
      const pad = marks[3];
      const launch = smooth(.02, .75, p.jFill);
      parts.rocket.position.z = (.006 + launch * launch * 1.3) * S;
      const up = smooth(pad.s - .07, pad.s - .012, trace) * smooth(0, .5, p.jPlane) * (1 - p.jFull);
      parts.rocket.scale.setScalar(S * Math.max(.001, up));
      parts.rocket.visible = up > .01 && parts.rocket.position.z < .55;
      parts.flame.visible = launch > .001;
      parts.flame.scale.set(1, 1, .8 + .3 * Math.sin(time * 37) + launch);
    }
  };

  // Where a landmark's card points (its top), in the maze's units; and whether it's up.
  const anchor = (i, out) => {
    const mark = marks[i];
    if (!mark) return false;
    out.set(mark.at.x, mark.at.y, mark.top * S * (mark.k || 0) * .7);
    return (mark.k || 0) > .5;
  };

  // scale: pixels per unit at distance 1 (image height × D × pixel ratio).
  const setScale = (scale, unit) => {
    pointScale.value = scale;
    fog.uUnit.value = unit;
    if (parts.sparks) parts.sparks.uniforms.uScale.value = scale;
  };

  const dispose = () => disposables.forEach((thing) => thing.dispose?.());

  // near: how far the camera is from the ball, in the town's units.
  const setFog = (near) => { fog.uFogNear.value = near; };
  const foot = (i) => marks[i]?.foot ?? .02;

  return { group, build, update, anchor, foot, setScale, setFog, dispose };
}
