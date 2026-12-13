import * as THREE from "three";
import { createSleigh } from "./Sleigh";
import { createBirds } from "./Birds";
import { play, setRain } from "./sfx";
import { createSurferRig, makePose, mirror, blendPose, ridePose, styleMove, STYLE_MOVES, waveOnBoardPose, airPose, flailPose, swimPose, treadPose, paddlePose } from "./Surfer";

// The hero's backdrop: a digital ocean running out to the horizon, under a
// setting sun by day or a rising moon by night (one sets as the other rises),
// a few thin clouds drifting over the horizon, and islands of wireframe palm trees standing in it. Built in world space in
// units of the screen height H (the group is scaled by H) with the sea surface
// at y = 0; the stage puts the group at floor level below the camera.

const HASH = /* glsl */ `
  float hash1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

// Swell: four travelling sines. Returns the height; grad gets d(height)/d(xz).
const WAVES = /* glsl */ `
  float waves(vec2 q, float t, out vec2 grad){
    float h = 0.;
    grad = vec2(0.);
    vec4 A = vec4(.024, .014, .008, .004);
    vec4 K = vec4(1.5, 2.6, 4.4, 7.6);
    vec4 S = vec4(1.0, 1.45, 2.0, 2.9);
    vec2 d0 = normalize(vec2(.18, 1.)), d1 = normalize(vec2(-.62, .8)), d2 = normalize(vec2(.85, .5)), d3 = normalize(vec2(-.25, -1.));
    float p0 = dot(q, d0) * K.x + t * S.x; h += A.x * sin(p0); grad += A.x * K.x * cos(p0) * d0;
    float p1 = dot(q, d1) * K.y + t * S.y; h += A.y * sin(p1); grad += A.y * K.y * cos(p1) * d1;
    float p2 = dot(q, d2) * K.z + t * S.z; h += A.z * sin(p2); grad += A.z * K.z * cos(p2) * d2;
    float p3 = dot(q, d3) * K.w + t * S.w; h += A.w * sin(p3); grad += A.w * K.w * cos(p3) * d3;
    return h;
  }
`;

// Breakers: now and then a big wave rolls in from beyond the islands, stands
// up, and breaks: the break "peels" sideways along the crest, a curling lip
// throwing out ahead of it and whitewater behind. One at a time.
//   uWave  = (crest z, height, left end of the broken stretch, right end)
//   uWave2 = (how far into breaking 0..1, crest wobble phase, crest tilt, pre-break steepening 0..1)
const BREAK = /* glsl */ `
  uniform vec4 uWave, uWave2;
  float crestZ(float x){ return uWave.x + sin(x * .8 + uWave2.y) * .12 + x * uWave2.z; }
  // broken: 1 in the whitewater; curl: 1 where the lip is pitching over (the
  // barrel, right ahead of the break), fading to a steep wall further along.
  void breakAt(float x, out float broken, out float curl){
    float e = x < uWave.z ? uWave.z - x : (x > uWave.w ? x - uWave.w : -min(x - uWave.z, uWave.w - x));
    broken = uWave2.x * (1. - smoothstep(-.45, 0., e));
    curl = uWave2.x * smoothstep(-.3, 0., e) * exp(-max(e, 0.) / 1.1);
    curl = max(curl, uWave2.w * .25 * (1. - broken));
  }
`;

const NEAR = -.25;   // ocean starts just in front of the camera…
const FAR = -26;     // …and runs out to the horizon (× H)

// Islands: where they sit across the view (sx: −1 left edge … 1 right edge, so
// they flank the name on any screen shape), distance z, radius, height, and
// the palms on each one: [dx, dz, height, lean x, lean z].
const ISLANDS = [
  { sx: -.6, z: -8, r: .95, h: .13, palms: [[-.22, .1, 1.42, -.2, .04], [.26, -.15, 1.02, .26, -.03], [-.62, -.1, .66, -.32, 0], [.58, .12, .56, .34, 0]] },
  { sx: .62, z: -9, r: 1, h: .13, palms: [[.2, .05, 1.55, .22, .03], [-.26, -.15, 1.08, -.26, 0], [.62, -.1, .72, .34, 0], [-.62, .12, .54, -.3, 0]] },
  { sx: .04, z: -17, r: .9, h: .1, palms: [[-.2, 0, 1.0, -.16, 0], [.26, -.1, .74, .22, 0]] }
];

// Height of an island's dome above the sea, at (x, z) relative to its centre x.
function islandHeight(island, x, z) {
  const dx = x / island.r;
  const dz = (z - island.z) / (island.r * .8);
  return island.h * Math.max(0, 1 - dx * dx - dz * dz);
}

// All the trees' lines in one buffer: trunk rings and ribs, frond spines and
// leaflets. Each vertex also carries how high up the tree it is (for the
// sway), where along its frond it is, which tree it belongs to, its kind and a
// random number shared by both ends of its segment (for the dissolve).
function buildPalms(seedBase = 1) {
  const pos = [];
  const info = [];   // aH, aT, aSeed, aKind
  const rnd = [];
  const isl = [];
  let islandIndex = 0;
  let seed = seedBase;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const tips = [];   // leaflet tips, for the sparkle points
  const crowns = []; // crown centres, for the rising motes

  const seg = (a, b, ha, hb, ta, tb, s, kind) => {
    const r = rand();
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    info.push(ha, ta, s, kind, hb, tb, s, kind);
    rnd.push(r, r);
    isl.push(islandIndex, islandIndex);
  };

  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  let treeIndex = 0;
  ISLANDS.forEach((island, ii) => {
    islandIndex = ii;
    island.palms.forEach(([dx, dz, height, lx, lz]) => {
      const s = treeIndex++ * .137 + rand() * .1;
      const bx = dx * island.r;
      const bz = island.z + dz * island.r;
      const by = islandHeight(island, bx, bz) - .01;
      // Trunk: a curve that leans more towards the top.
      const trunk = (t) => v(bx + lx * height * Math.pow(t, 1.7), by + height * t, bz + lz * height * Math.pow(t, 1.7));
      const RINGS = 20;
      const SIDES = 9;
      const radius = (t) => .03 * height * (1 - .45 * t) * (1 + .5 * Math.exp(-t * 14));
      let prev = null;
      for (let i = 0; i <= RINGS; i++) {
        const t = i / RINGS;
        const c = trunk(t);
        const ring = [];
        for (let j = 0; j < SIDES; j++) {
          const a = j / SIDES * Math.PI * 2;
          ring.push(v(c.x + Math.cos(a) * radius(t), c.y + (i % 2 ? .004 : 0) * height, c.z + Math.sin(a) * radius(t)));
        }
        const h = (c.y - by) / 1.4;
        for (let j = 0; j < SIDES; j++) seg(ring[j], ring[(j + 1) % SIDES], h, h, 0, 0, s, 0);
        if (prev) {
          const hp = h - height / RINGS / 1.4;
          for (let j = 0; j < SIDES; j += 3) seg(prev[j], ring[j], hp, h, 0, 0, s, 0);
        }
        prev = ring;
      }

      // Crown: fronds arching out and drooping, leaflets along each one.
      const top = trunk(1);
      const hTop = (top.y - by) / 1.4;
      crowns.push(top.x, top.y, top.z, ii);
      const FRONDS = 11;
      const length = .5 * height + .12;
      for (let f = 0; f < FRONDS; f++) {
        const a = f / FRONDS * Math.PI * 2 + rand() * .4;
        const dir = v(Math.cos(a), 0, Math.sin(a) * .8);
        const lift = .3 + rand() * .3;
        const len = length * (.8 + rand() * .35);
        const point = (u) => v(
          top.x + dir.x * u * len,
          top.y + (Math.sin(u * Math.PI * .5) * lift - u * u * .6) * len,
          top.z + dir.z * u * len
        );
        const STEPS = 10;
        let last = point(0);
        for (let k = 1; k <= STEPS; k++) {
          const u = k / STEPS;
          const p = point(u);
          seg(last, p, hTop, hTop, (k - 1) / STEPS, u, s, 1);
          // Leaflets: a pair at each step, shorter towards the tip, hanging down.
          const side = v(-dir.z, 0, dir.x);
          const leaf = .17 * len * Math.sin(Math.min(1, u * 1.1) * Math.PI) + .012;
          [-1, 1].forEach((sign) => {
            const end = p.clone()
              .addScaledVector(side, sign * leaf * .9)
              .addScaledVector(dir, leaf * .55)
              .add(v(0, -leaf * .32, 0));
            seg(p, end, hTop, hTop, u, u + .08, s, 2);
            tips.push(end.x, end.y, end.z, u, s, ii);
          });
          last = p;
        }
      }
    });
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 4));
  geometry.setAttribute("aRand", new THREE.Float32BufferAttribute(rnd, 1));
  geometry.setAttribute("aIsland", new THREE.Float32BufferAttribute(isl, 1));
  return { geometry, tips, crowns };
}

// Each island's x, set from the screen's shape.
const SHIFT = /* glsl */ `
  uniform vec3 uIx;
  float islandX(float i){ return i < .5 ? uIx.x : i < 1.5 ? uIx.y : uIx.z; }
`;

// Sway shared by the lines, the tip sparkles and the reflection.
const SWAY = /* glsl */ `
  vec3 sway(vec3 p, float h, float t, float s, float kind, float u){
    float k = h * h;
    p.x += (sin(t * .7 + s * 40.) * .6 + sin(t * 1.3 + s * 17.) * .3) * .05 * k;
    p.z += cos(t * .55 + s * 23.) * .025 * k;
    if (kind > .5) p.y += sin(t * 2.2 + u * 5. + s * 60.) * .018 * u;
    return p;
  }
`;

// How far out the name stands, in the water (× H). The page draws it over the
// whole scene, but the giant reaches it here: the water nearer than this is
// drawn again over the name (StageGL.js's wash layer), and it bursts off the
// letters here.
const NAME_Z = -1.5;

export function createShore({ calm, coarse, onSplash, onWeather, camera, nameShape }) {
  const group = new THREE.Group();
  const scale = new THREE.Group();
  group.add(scale);
  const uTime = { value: 0 };
  const uA = { value: 1 };
  const uWave = { value: new THREE.Vector4(-8, 0, 0, 0) };
  const uWave2 = { value: new THREE.Vector4() };

  // ---- The ocean ----------------------------------------------------------------
  // Rows spaced geometrically so they stay evenly spread on screen, and each row
  // only as wide as the view at that distance.
  const COLS = coarse ? 90 : 150;
  const ROWS = coarse ? 100 : 170;
  const oceanPos = new Float32Array((COLS + 1) * (ROWS + 1) * 3);
  const index = [];
  for (let i = 0; i <= ROWS; i++) {
    const z = NEAR * Math.pow(FAR / NEAR, i / ROWS);
    const half = -z * 1.25 + .6;
    for (let j = 0; j <= COLS; j++) {
      const o = (i * (COLS + 1) + j) * 3;
      oceanPos[o] = (j / COLS * 2 - 1) * half;
      oceanPos[o + 2] = z;
    }
  }
  for (let i = 0; i < ROWS; i++) {
    for (let j = 0; j < COLS; j++) {
      const a = i * (COLS + 1) + j;
      const b = a + COLS + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const oceanGeometry = new THREE.BufferGeometry();
  oceanGeometry.setAttribute("position", new THREE.BufferAttribute(oceanPos, 3));
  oceanGeometry.setIndex(index);
  const oceanMaterial = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime, uA,
      uEye: { value: .2 },
      uWave, uWave2,
      uCell: { value: .2 },
      uNear: { value: new THREE.Color("#18d8e8") },
      uFarC: { value: new THREE.Color("#7b5cff") },
      uSun: { value: new THREE.Color("#b9d2ff") },
      uNight: { value: 1 },   // 0 day … 1 night
      uLight: { value: 1 },   // how much of the sun or moon is up
      uWake: { value: Array.from({ length: 32 }, () => new THREE.Vector4(0, 0, -99, 0)) },  // the surfer's track (see Wake)
      uWakeBox: { value: new THREE.Vector4(0, 0, 0, 0) },
      uOverlay: { value: 0 },   // drawing the wash layer: only the raised water nearer than the name
      uNameZ: { value: NAME_Z },
      uRipple: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) },
      uRain: { value: 0 },    // how hard it's raining 0…1 (see Weather)
      uFlash: { value: 0 }    // lightning
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uEye;
      varying vec3 vP;
      varying float vH;
      varying vec2 vGrad;
      varying vec3 vBreak;   // whitewater, lit face, share of a breaker's height
      ${WAVES}
      ${BREAK}
      void main(){
        vec3 p = position;
        vec2 g;
        // We look across the water at a grazing angle (eye height / distance).
        // A wave steeper than that tips its triangles edge-on to the camera, and
        // the grid's screen-space derivatives there come out as NaN, which the
        // bloom spreads over the whole frame (a black flash). So the swell is
        // kept at under half the grazing angle everywhere: 0.137 is its steepest
        // slope. This also settles it out well before the islands.
        float calmDown = min(1., .5 * uEye / (max(-p.z, .01) * .137));
        float h = waves(p.xz, uTime, g) * calmDown;
        g *= calmDown;
        p.y += h;
        vBreak = vec3(0.);
        if (uWave.y > 0.) {
          float broken, curl;
          breakAt(p.x, broken, curl);
          float zc = crestZ(p.x);
          float d = p.z - zc;   // > 0: the face, on our side of the crest
          // A steep face (steeper as the lip curls) and a long gentle back,
          // longer with distance so it stays shallower than our view across it.
          float wf = mix(.15, .045, curl);
          float wb = .7 + .22 * -zc;
          float wall = d > 0. ? exp(-d * d / (wf * wf)) : exp(-d * d / (wb * wb));
          // Whitewater: lower, wider, tumbling a little ahead of the crest.
          float dd = d - .18 * broken;
          float soft = exp(-dd * dd / .09);
          float wh = uWave.y * mix(wall, .4 * soft, broken);
          p.y += wh;
          vBreak = vec3(broken * soft * smoothstep(0., .06, uWave.y), (1. - broken) * wall * step(0., d) * (.4 + .6 * curl), wh / uWave.y);
        }
        vP = p; vH = h; vGrad = g;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uCell, uNight, uLight, uRain, uFlash;
      uniform vec4 uWake[32], uRipple[8], uWakeBox;
      uniform float uOverlay, uNameZ;
      uniform vec3 uNear, uFarC, uSun;
      varying vec3 vP;
      varying float vH;
      varying vec2 vGrad;
      varying vec3 vBreak;
      ${HASH}
      void main(){
        // The wash layer (over the name): only the wave itself, where it's
        // nearer than the name, soft at its foot.
        float wash = 1.;
        if (uOverlay > .5) {
          if (vP.z < uNameZ) discard;
          // (Not quite solid: the name glows through it, dimly.)
          wash = smoothstep(.03, .14, vBreak.z) * .84;
          if (wash <= 0.) discard;
        }
        float dist = -vP.z;
        float near = exp(-dist / 5.);
        // A grid drawn on the water, drifting in with the swell.
        // (Height counts too, so the grid runs up the face of a breaker
        // instead of bunching into a smear.)
        vec2 q = vec2(vP.x, vP.z - vP.y * 1.4 + uTime * .18) / uCell;
        vec2 w = fwidth(q);
        // Belt and braces: a bad derivative becomes "too fine to draw".
        if (isnan(w.x) || isnan(w.y) || isinf(w.x) || isinf(w.y)) w = vec2(1.);
        vec2 gl = abs(fract(q - .5) - .5) / max(w, 1e-4);
        float line = 1. - min(min(gl.x, gl.y) / 1.2, 1.);
        float lod = 1. - smoothstep(.2, .55, max(w.x, w.y));
        // Bright dots where the lines cross.
        float dots = (1. - min(length(gl) / 2.2, 1.)) * lod;
        float crest = smoothstep(-.005, .03, vH);
        vec3 lineCol = mix(uFarC, uNear, smoothstep(.0, .8, near));

        vec3 col = vec3(.006, .007, .02) + vec3(.02, .006, .03) * (1. - near);
        col += lineCol * line * lod * (.05 + .45 * near) * (.45 + crest * 1.4);
        col += lineCol * dots * (.1 + .9 * near) * crest;
        // The sunset's (or the moon's) haze on the water near the horizon.
        col += mix(uFarC, uSun, .5) * mix(.09, .07, uNight) * smoothstep(5., 22., dist);

        // The sun's (or moon's) path: a glitter column of flickering cells down the middle.
        float spread = .1 + dist * .045;
        // Squares written out: pow() of a negative number is undefined on some GPUs
        // (black pixels that the bloom smears into blocks).
        float px = vP.x / spread;
        float path = exp(-px * px);
        // Thin horizontal glints that come and go, riding the swell.
        float zz = vP.z * 16. / (1. + dist * .2) + vH * 30.;
        float row = floor(zz);
        float on = hash2(vec2(row, floor(uTime * 3. + hash1(row) * 5.)));
        float width = spread * (.25 + on * .9);
        float bx = vP.x / width;
        float bar = smoothstep(.16, 0., abs(fract(zz) - .5)) * exp(-bx * bx) * step(.35, on);
        col += uSun * (path * .05 + bar * mix(.7, .62, uNight)) * smoothstep(.5, 2.5, dist) * uLight;

        // Breakers: the face lights up from within, the crest catches the
        // moonlight, and the whitewater fizzes with cells of light.
        if (vBreak.z > .001) {
          col += mix(uNear, vec3(.75, 1., 1.), .3) * vBreak.y * (.1 + .5 * line * lod + .55 * smoothstep(.45, 1., vBreak.z));
          col += uSun * .18 * smoothstep(.75, 1., vBreak.z) * (1. - vBreak.x);
          // Cells finer up close, so they stay small on screen.
          float fq = 70. * clamp(2.5 / max(dist, .1), 1., 2.5);
          vec3 fc = floor(vec3(vP.x, vP.y * 2., vP.z + uTime * .3) * fq);
          float fizz = hash2(fc.xz + fc.y * 17.13 + floor(uTime * 9.) * .37);
          // (Thinning out right in front of us, where the tagline sits over it.)
          float foam = vBreak.x * smoothstep(.15, .6, vBreak.z) * smoothstep(.75, 1.9, dist);
          col += vec3(.7, 1., .98) * foam * (.12 + .85 * step(.64, fizz)) * (.35 + .65 * near);
        }

        float horizon = 1. - smoothstep(14., 25.5, dist);
        // Never hand the bloom a NaN or an infinity.
        // Rain: rings spreading on the water near us, a drop landing in each
        // little cell of it in turn; the sea dulls under the overcast, and
        // lightning lights it up.
        if (uRain > .01 && dist < 7.) {
          vec2 rc = vP.xz * 9.;
          vec2 ci = floor(rc);
          float rh = hash2(ci);
          float rt = fract(uTime * (.9 + rh * .6) + rh * 7.);
          vec2 ro = vec2(hash2(ci + 3.1), hash2(ci + 7.7)) * .6 + .2;
          float rr = length(rc - ci - ro);
          float ring = smoothstep(.07, 0., abs(rr - rt * .45)) * (1. - rt) * step(rh, uRain * .6);
          col += mix(uNear, vec3(.8, 1., 1.), .5) * ring * .4 * uRain * (1. - smoothstep(3., 7., dist));
        }
        col *= 1. - .25 * uRain;
        // The surfer's wake: a white track of foam behind the board, breaking
        // up and spreading as it ages, and the V of the wake running out from
        // it either side. (uWake: x, z, when, strength; 0 strength is a gap.)
        if (vP.x > uWakeBox.x && vP.x < uWakeBox.z && vP.z > uWakeBox.y && vP.z < uWakeBox.w) {
          float foam = 0., vee = 0.;
          for (int i = 0; i < 31; i++) {
            vec4 a = uWake[i], b = uWake[i + 1];
            float s = min(a.w, b.w);
            if (s <= 0.) continue;
            vec2 ab = b.xy - a.xy;
            float l2 = dot(ab, ab);
            float h = l2 > 1e-7 ? clamp(dot(vP.xz - a.xy, ab) / l2, 0., 1.) : 0.;
            float age = uTime - mix(a.z, b.z, h);
            if (age < 0. || age > 3.) continue;
            float pd = length(vP.xz - a.xy - ab * h);
            float fade = (1. - age / 3.) * s;
            float w = .01 + age * .022;
            float band = exp(-pd * pd / (w * w));
            float bits = hash2(floor(vP.xz * 70.) + floor(age * 5.) * 7.);
            foam = max(foam, band * fade * (.45 + .55 * step(.25 + age * .2, bits)));
            float off = .025 + age * .1;
            float vw = .005 + age * .006;
            float vd = (pd - off) / vw;
            vee = max(vee, exp(-vd * vd) * fade * smoothstep(0., .2, age));
          }
          col += vec3(.85, .97, 1.) * foam * .6 + mix(uNear, vec3(.9, 1., 1.), .4) * vee * .38;
        }
        // Rings where he splashes in, lands, or paddles.
        for (int i = 0; i < 8; i++) {
          vec4 r = uRipple[i];
          float age = uTime - r.z;
          if (r.w <= 0. || age < 0. || age > 2.4) continue;
          float d = length(vP.xz - r.xy);
          float fade = (1. - age / 2.4) * r.w;
          float R1 = age * (.12 + .14 * r.w), R2 = R1 * .62;
          float rw = .005 + age * .01;
          float e1 = (d - R1) / rw, e2 = (d - R2) / rw;
          col += mix(uNear, vec3(.9, 1., 1.), .5) * (exp(-e1 * e1) + .6 * exp(-e2 * e2)) * fade * .55;
        }
        col += vec3(.5, .55, .85) * uFlash * .22 * (1. - near * .5);
        if (isnan(col.r + col.g + col.b) || isinf(col.r + col.g + col.b)) col = vec3(0.);
        // (No bloom on the wash layer: a little brighter to match.)
        if (uOverlay > .5) col *= 1.3;
        gl_FragColor = vec4(clamp(col, 0., 4.), uA * horizon * wash);
      }
    `
  });
  const ocean = new THREE.Mesh(oceanGeometry, oceanMaterial);
  ocean.frustumCulled = false;
  ocean.renderOrder = -4;
  scale.add(ocean);
  ocean.layers.enable(1);

  // ---- The moon and the sun ---------------------------------------------------
  // Whichever is up sits far out past the end of the sea, a little sunk into
  // it: only what is above the horizon is drawn. Changing between day and night
  // the one sinks into the sea and the other rises out of it.
  //
  // The moon: a big full moon rising out of the sea.
  // A flat disc far out past the end of the sea: pale silver-blue, darker seas
  // and a few craters on its face, a halftone dot screen over the shadows, thin
  // scanline gaps sliding down its lower part into the water, and a cold glow
  // round it.
  const SUN_Z = -30;
  const SUN_SINK = .18;   // how far its centre is below the horizon, in radii
  const moonMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime, uA,
      uPix: { value: 26 },
      uSink: { value: SUN_SINK },
      uTop: { value: new THREE.Color("#f4f8ff") },
      uLow: { value: new THREE.Color("#a9b4ff") },
      uSea: { value: new THREE.Color("#6a74c8") },
      uHalo: { value: new THREE.Color("#7fa8ff") }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uPix, uSink;
      uniform vec3 uTop, uLow, uSea, uHalo;
      varying vec2 vUv;   // −1.7…1.7: the disc is radius 1
      float blob(vec2 q, vec2 c, vec2 r){ vec2 d = (q - c) / r; return exp(-dot(d, d)); }
      void main(){
        vec2 q = vUv;
        // Below the sea: nothing.
        if (q.y < -uSink) discard;
        float r = length(q);
        float aa = 1.5 / uPix / 8.;   // about a screen pixel, in radii

        // The glow round it: a soft cold halo and a faint ring further out.
        float ro = max(r - 1., 0.);
        float halo = exp(-ro * 5.) * .34 + exp(-ro * 1.6) * .1;
        float hr = (r - 1.32) * 26.;
        halo += .05 * exp(-hr * hr);
        halo *= smoothstep(1.7, 1.35, r);
        vec4 outside = vec4(uHalo * halo * uA, halo * uA);
        if (r > 1. + aa) { gl_FragColor = outside; return; }

        // The face: lit silver at the top, cooler towards the horizon, the limb
        // a touch darker.
        vec3 col = mix(uLow, uTop, smoothstep(-.6, .9, q.y));
        col *= 1. - .22 * pow(r, 4.);
        // The darker seas.
        float maria = blob(q, vec2(-.28, .32), vec2(.34, .26)) + blob(q, vec2(.18, .5), vec2(.22, .18))
          + blob(q, vec2(.3, .08), vec2(.26, .3)) * .8 + blob(q, vec2(-.12, -.05), vec2(.2, .16)) * .7
          + blob(q, vec2(-.5, .02), vec2(.14, .22)) * .6;
        maria = clamp(maria, 0., 1.);
        // A halftone screen of dots in the seas: the digital part.
        float cells = uPix * .55;
        vec2 hc = q * cells;
        vec2 hf = fract(hc) - .5;
        float dotR = sqrt(maria) * .42;
        float dotM = 1. - smoothstep(dotR - .08, dotR + .08, length(hf));
        col = mix(col, uSea, maria * .5 + dotM * .5);
        // Craters: a dark floor and a bright rim on the side away from the light.
        vec4 cr[5];
        cr[0] = vec4(.42, -.28, .13, 1.); cr[1] = vec4(-.38, .62, .08, .8); cr[2] = vec4(.6, .44, .07, .7);
        cr[3] = vec4(-.62, -.24, .1, .8); cr[4] = vec4(.05, .78, .06, .6);
        for (int i = 0; i < 5; i++) {
          vec2 d = q - cr[i].xy;
          float l = length(d);
          float inner = 1. - smoothstep(cr[i].z * .75, cr[i].z, l);
          float rr = (l - cr[i].z) / (cr[i].z * .2);
          float rim = exp(-rr * rr) * smoothstep(-.2, .6, dot(normalize(d + 1e-5), vec2(.5, -.85)));
          col = mix(col, uSea, inner * .45 * cr[i].w);
          col += vec3(.9, .95, 1.) * rim * .22 * cr[i].w;
        }

        // Scanline gaps across the lower part, wider towards the horizon and
        // sliding down into the sea.
        if (q.y < .45) {
          float y = q.y * uPix + uTime * 1.6;
          float gap = mix(2.4, .4, clamp((q.y + uSink) / (.45 + uSink), 0., 1.));
          if (mod(y, 5.) < gap) { gl_FragColor = outside; return; }
        }
        // A thin bright rim, tinted cyan.
        col = mix(col, vec3(.85, 1., 1.), smoothstep(1. - 4. * aa, 1., r) * .55);
        float edge = 1. - smoothstep(1. - aa, 1. + aa, r);
        gl_FragColor = mix(outside, vec4(col * .74 * uA, uA), edge);
      }
    `
  });
  // ---- The sun: an 8-bit evening sun setting on the horizon -------------------
  // The day sky's: a flat disc in the same place, drawn in chunky pixels: a
  // dithered gradient from gold to magenta, scanline gaps sliding down its
  // lower half, pixel clouds drifting across it and a stepped halo round it.
  const sunMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime, uA,
      uPix: { value: 26 },
      uSink: { value: SUN_SINK },
      uTop: { value: new THREE.Color("#ffe45c") },
      uMid: { value: new THREE.Color("#ff8a3d") },
      uLow: { value: new THREE.Color("#ff3d7f") },
      uCloud: { value: new THREE.Color("#3b1240") }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uPix, uSink;
      uniform vec3 uTop, uMid, uLow, uCloud;
      varying vec2 vUv;   // −1.7…1.7: the disc is radius 1
      // 4×4 ordered dither, the classic console way to fake in-between shades.
      float bayer(vec2 c){
        vec2 a = mod(c, 4.);
        // Bayer 4x4, written out.
        vec4 r0 = vec4(0., 8., 2., 10.), r1 = vec4(12., 4., 14., 6.), r2 = vec4(3., 11., 1., 9.), r3 = vec4(15., 7., 13., 5.);
        vec4 row = a.y < .5 ? r0 : a.y < 1.5 ? r1 : a.y < 2.5 ? r2 : r3;
        float v = a.x < .5 ? row.x : a.x < 1.5 ? row.y : a.x < 2.5 ? row.z : row.w;
        return (v + .5) / 16.;
      }
      void main(){
        // Snap to the pixel grid.
        vec2 cell = floor(vUv * uPix);
        vec2 q = (cell + .5) / uPix;
        // Below the sea: nothing.
        if (q.y < -uSink) discard;
        float r = length(q);
        float th = bayer(cell);

        if (r > 1.) {
          // The halo: three solid stepped rings, fading out.
          float step3 = floor((r - 1.) * uPix / 2.5);
          if (step3 > 2.5) discard;
          float a = step3 < .5 ? .26 : step3 < 1.5 ? .14 : .06;
          vec3 c = mix(uMid, uLow, 1. - smoothstep(0., .5, q.y));
          gl_FragColor = vec4(c * a * uA, a * uA);
          return;
        }

        // Gradient bands, dithered into each other: gold, orange, magenta.
        float g = clamp(q.y, 0., 1.);
        float t = (1. - g) * 3.;            // 0 at the top … 3 at the horizon
        float band = floor(t + th - .5);    // dithered step
        vec3 col = band < .5 ? uTop : band < 1.5 ? mix(uTop, uMid, .55) : band < 2.5 ? uMid : uLow;

        // Scanline gaps across the lower half, wider towards the horizon and
        // sliding down into the sea.
        if (q.y < .55) {
          float y = q.y * uPix + uTime * 1.6;
          float gap = mix(2.6, .6, q.y / .55);
          if (mod(y, 5.) < gap) discard;
        }

        // Pixel clouds: long flat bars drifting across.
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float cy = .62 + fi * .13;
          float len = .5 - fi * .1;
          float cx = mod(uTime * (.03 + fi * .015) + fi * .7, 3.2) - 1.6;
          float dy = abs(q.y - cy) * uPix;
          if (dy < .6 + step(abs(q.x - cx), len * .55) * .6 && abs(q.x - cx) < len) col = mix(col, uCloud, .7);
        }
        // A one-pixel rim of lighter gold, the way sprites are outlined.
        if (r > 1. - 1.2 / uPix) col = mix(col, vec3(1., .93, .6), .45);
        gl_FragColor = vec4(col * .82 * uA, uA);
      }
    `
  });
  const sunGeometry = new THREE.PlaneGeometry(3.4, 3.4);
  const sun = new THREE.Mesh(sunGeometry, sunMaterial);
  const moon = new THREE.Mesh(sunGeometry, moonMaterial);
  [sun, moon].forEach((mesh) => {
    mesh.position.set(0, 0, SUN_Z);
    mesh.frustumCulled = false;
    mesh.renderOrder = -5;
    scale.add(mesh);
  });

  // ---- Clouds: a few thin streaks drifting across the sky ------------------------
  // Kept quiet, a backdrop to the backdrop: long, wispy bands low over the
  // horizon, lit from below by the sunset (or silvered by the moon), glowing
  // where they pass in front of whichever is up, and drifting very slowly.
  // One plane just in front of the sun and the moon; the shader draws the
  // clouds in its own units (× H, y = height above the sea).
  const CLOUD_Z = -28.5;
  const cloudMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime, uA,
      uSize: { value: new THREE.Vector2(40, 10) },
      uBody: { value: new THREE.Vector3(0, -1, 6) },   // the sun's or moon's centre and radius
      uLight: { value: 1 },
      uNight: { value: 1 },
      uDim: { value: new THREE.Color() },
      uLit: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uRain: { value: 0 },
      uFlash: { value: 0 }
    },
    vertexShader: /* glsl */ `
      uniform vec2 uSize;
      varying vec2 vQ;
      void main(){
        vQ = vec2(position.x * uSize.x, (position.y + .5) * uSize.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uLight, uNight, uRain, uFlash;
      uniform vec3 uBody, uDim, uLit, uGlow;
      varying vec2 vQ;
      ${HASH}
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0., a = .5;
        for (int i = 0; i < ${coarse ? 4 : 5}; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; }
        return v;
      }
      void main(){
        vec2 q = vQ;
        // Stretched sideways into long streaks. Two layers drift to the right
        // at different speeds (the lower, thinner one faster, as if nearer),
        // each slowly changing shape as it goes: the warp that bends it moves
        // on its own, so the streaks stretch, merge and come apart.
        vec2 b = vec2(q.x * .15, q.y * .6);
        float t = uTime;
        float warp = fbm(b * vec2(.5, 1.) + vec2(t * .018, 3.7 + t * .014));
        vec2 p = b + vec2(-t * .035 + warp * 1.6, warp * .25 + sin(t * .05 + q.x * .04) * .06);
        float n = fbm(p);
        float warp2 = fbm(b * vec2(.7, 1.3) + vec2(-t * .025, 8.1 - t * .02));
        float n2 = fbm(b * vec2(1.3, 1.7) + vec2(-t * .08 + warp2 * 1.2, 5.3 + warp2 * .3));
        // Only in a band over the horizon, thinning out higher up (the near
        // layer keeps lower still).
        // (In the rain it closes in: thicker, and right up over us.)
        float band = smoothstep(.5, 1.5, q.y) * (1. - smoothstep(4.5 + 5. * uRain, 8. + 6. * uRain, q.y));
        float band2 = smoothstep(.4, 1.1, q.y) * (1. - smoothstep(2.6, 4.6, q.y));
        float c1 = smoothstep(.52 - .32 * uRain, .8 - .26 * uRain, n) * band;
        float c2 = smoothstep(.56, .82, n2) * band2 * .75;
        float cover = 1. - (1. - c1) * (1. - c2);
        if (cover < .002) discard;
        // Lit from below: brighter where the cloud thins out underneath.
        float below = fbm(p - vec2(0., .14));
        float lit = clamp((n - below) * 5. + .45, 0., 1.);
        // The near layer's wisps are thin: lit right through.
        lit = mix(lit, 1., c2 / max(cover, .001) * .6);
        vec3 col = mix(uDim, uLit, lit * .8 + .2 * (1. - smoothstep(1., 4., q.y)));
        // Rain clouds: dark and grey, only a hint of the sky's colour; lit
        // up from inside by the lightning.
        col = mix(col, mix(vec3(.14, .11, .18), vec3(.07, .08, .14), uNight) + uLit * .07 * lit, uRain * .85);
        col += vec3(.72, .72, 1.) * uFlash * (.35 + .65 * lit) * (.4 + .6 * cover);
        // In front of the sun or the moon: backlit, glowing at the edges.
        float d = length(q - uBody.xy) / uBody.z;
        float halo = exp(-max(d - .85, 0.) * 2.4) * uLight;
        col += uGlow * halo * (.35 + .65 * (1. - cover)) * mix(1., .7, uNight);
        float a = min(.92, cover * (mix(.42, .3, uNight) + .55 * uRain)) * uA;
        gl_FragColor = vec4(col * a, a);
      }
    `
  });
  // (Premultiplied: the colour above is already multiplied by alpha.)
  cloudMaterial.blending = THREE.CustomBlending;
  cloudMaterial.blendSrc = THREE.OneFactor;
  cloudMaterial.blendDst = THREE.OneMinusSrcAlphaFactor;
  const cloudGeometry = new THREE.PlaneGeometry(1, 1);
  const clouds = new THREE.Mesh(cloudGeometry, cloudMaterial);
  clouds.frustumCulled = false;
  clouds.renderOrder = -4.95;   // over the sun and moon, under the birds and Santa
  scale.add(clouds);

  // ---- Weather: now and then it rains ---------------------------------------------
  // About a minute clear, then a couple of minutes of rain (building up and
  // easing off over several seconds either way), round and round. While it
  // rains the clouds close in low and dark, rain streaks down past us, rings
  // spread on the water, and now and then lightning strikes out at sea, with
  // thunder after it (later and softer the further off it is). Drops land on
  // the lens and the name too (onWeather; see NameSplash.js). With reduced
  // motion it stays clear.
  const weather = { phase: "clear", left: 50 + Math.random() * 25, rain: 0, flash: 0, pulses: [], strikeIn: 3, lensDrops: 0, nameDrops: 0 };

  // Rain: streaks falling past us, near ones fast and bright, far ones faint,
  // slanting a little in the wind. Each is a short line; the shader moves it.
  const RAIN = coarse ? 700 : 1500;
  const rainSeed = new Float32Array(RAIN * 2 * 4);
  const rainEnd = new Float32Array(RAIN * 2);
  for (let i = 0; i < RAIN; i++) {
    const seed = [Math.random() * 2 - 1, .35 + Math.pow(Math.random(), 1.5) * 9, Math.random(), 2.3 + Math.random() * 1.3];
    for (let end = 0; end < 2; end++) {
      rainSeed.set(seed, (i * 2 + end) * 4);
      rainEnd[i * 2 + end] = end;
    }
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RAIN * 2 * 3), 3));
  rainGeometry.setAttribute("aSeed", new THREE.BufferAttribute(rainSeed, 4));
  rainGeometry.setAttribute("aEnd", new THREE.BufferAttribute(rainEnd, 1));
  const rainMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime, uA, uRain: { value: 0 }, uFlash: { value: 0 }, uHalf: { value: .5 }, uEye: oceanMaterial.uniforms.uEye },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;   // across the view (−1…1), distance, phase, speed
      attribute float aEnd;   // 0 the drop's head, 1 its tail
      uniform float uTime, uRain, uHalf, uEye;
      varying float vA;
      ${HASH}
      void main(){
        float d = aSeed.y;
        // From the top of the view at its distance down to the sea.
        float top = uEye + d * .36 + .05;
        float y = top - mod(aSeed.z * top + uTime * aSeed.w, top);
        float len = aSeed.w * .045;
        float yy = y + aEnd * len;
        vec3 p = vec3(aSeed.x * d * uHalf + yy * .16, yy, -d);
        // Light rain is fewer drops, not fainter ones.
        // (At its heaviest about half of them fall: enough to read as rain
        // without clogging the view.)
        float on = step(hash1(aSeed.z * 91.7), uRain * .5);
        vA = on * (1. - smoothstep(4., 9.4, d)) * (1. - aEnd * .75) * smoothstep(0., .03, y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA, uFlash;
      varying float vA;
      void main(){
        gl_FragColor = vec4(vec3(.72, .88, 1.) * vA * (.25 + .6 * uFlash) * uA, 1.);
      }
    `
  });
  const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
  rain.frustumCulled = false;
  rain.renderOrder = 1;
  rain.visible = false;
  scale.add(rain);

  // Lightning: a jagged bolt from the clouds down to the sea, with a branch
  // or two, far out; a bright core in a wider violet glow. Built new for
  // each strike.
  const boltCoreMaterial = new THREE.MeshBasicMaterial({ color: "#f3efff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const boltGlowMaterial = new THREE.MeshBasicMaterial({ color: "#8f7dff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const boltCore = new THREE.Mesh(new THREE.BufferGeometry(), boltCoreMaterial);
  const boltGlow = new THREE.Mesh(new THREE.BufferGeometry(), boltGlowMaterial);
  [boltGlow, boltCore].forEach((mesh, i) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = -4.93 + i * .001;   // over the clouds, under the birds
    mesh.visible = false;
    scale.add(mesh);
  });
  // A ribbon along each path, as one mesh.
  const ribbon = (paths, width) => {
    const pos = [];
    for (const { pts, w } of paths) {
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay, az] = pts[i - 1], [bx, by, bz] = pts[i];
        let nx = -(by - ay), ny = bx - ax;
        const l = Math.hypot(nx, ny) || 1;
        const k = width * w * (1 - i / pts.length * .5);
        nx = nx / l * k; ny = ny / l * k;
        pos.push(ax - nx, ay - ny, az, ax + nx, ay + ny, az, bx + nx, by + ny, bz);
        pos.push(ax - nx, ay - ny, az, bx + nx, by + ny, bz, bx - nx, by - ny, bz);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return g;
  };
  const strike = (force = false) => {
    if (calm || (!force && weather.rain < .5)) return;
    const now = clock;
    // Sometimes only a flash, deep in the clouds.
    const sheet = !force && Math.random() < .3;
    const near = Math.random();
    const power = sheet ? .45 + Math.random() * .2 : .75 + near * .25;
    weather.pulses = [[now, power], [now + .07 + Math.random() * .06, power * .7]];
    if (!sheet) {
      const Z = -20 - Math.random() * 5;
      const half = -Z * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect;
      const top = .25 + -Z * .36 + .6;
      let x = (Math.random() * 2 - 1) * half * .85;
      const main = [[x, top, Z]];
      const steps = 16;
      for (let i = 1; i <= steps; i++) {
        x += (Math.random() - .5) * 1.1;
        main.push([x, top * (1 - i / steps) + (i < steps ? (Math.random() - .5) * .25 : 0), Z]);
      }
      const paths = [{ pts: main, w: 1 }];
      for (let b = 0; b < 1 + Math.floor(Math.random() * 2); b++) {
        const from = main[2 + Math.floor(Math.random() * 8)];
        let [bx, by] = from;
        const dir = Math.random() < .5 ? -1 : 1;
        const pts = [[bx, by, Z]];
        for (let i = 0; i < 6; i++) {
          bx += dir * (.25 + Math.random() * .5);
          by -= .25 + Math.random() * .45;
          pts.push([bx, by, Z]);
        }
        paths.push({ pts, w: .55 });
      }
      boltCore.geometry.dispose();
      boltGlow.geometry.dispose();
      boltCore.geometry = ribbon(paths, .045);
      boltGlow.geometry = ribbon(paths, .32);
      weather.boltUntil = now + .45;
    }
    // Thunder, later and softer the further off; the page flashes too.
    const pan = 0;
    play("thunder", { level: seaLevel * (sheet ? .6 : .75 + near * .35), after: sheet ? 1.4 + Math.random() * 1.5 : .25 + (1 - near) * 2, near: sheet ? 0 : near, pan });
    onWeather?.({ type: "flash", pulses: weather.pulses.map(([t, p]) => [t - now, p]) });
  };
  const runWeather = (dt) => {
    const w = weather;
    w.left -= dt;
    if (w.left <= 0) {
      if (w.phase === "clear") { w.phase = "rain"; w.left = 105 + Math.random() * 30; w.strikeIn = 9 + Math.random() * 6; }
      else { w.phase = "clear"; w.left = 50 + Math.random() * 30; }
    }
    // It builds up and eases off over about ten seconds.
    const target = w.phase === "rain" ? 1 : 0;
    w.rain += Math.sign(target - w.rain) * Math.min(Math.abs(target - w.rain), dt / 10);
    if (w.phase === "rain" && w.rain > .7) {
      w.strikeIn -= dt;
      if (w.strikeIn <= 0) { strike(); w.strikeIn = 6 + Math.random() * 12; }
    }
    // The flash: each pulse a quick bright burst, dying away.
    let f = 0;
    for (const [t0, p] of w.pulses) if (clock >= t0) f = Math.max(f, p * Math.exp(-(clock - t0) * 11));
    w.flash = f;
    const boltOn = w.boltUntil > clock;
    boltCore.visible = boltGlow.visible = boltOn;
    if (boltOn) {
      boltCoreMaterial.opacity = Math.min(1, f * 1.4);
      boltGlowMaterial.opacity = Math.min(.5, f * .5);
    }
    const r = w.rain * seaLevel;
    rain.visible = r > .01;
    rainMaterial.uniforms.uRain.value = w.rain;
    rainMaterial.uniforms.uFlash.value = f;
    oceanMaterial.uniforms.uRain.value = w.rain;
    oceanMaterial.uniforms.uFlash.value = f;
    cloudMaterial.uniforms.uRain.value = w.rain;
    cloudMaterial.uniforms.uFlash.value = f;
    setRain(r);
    // Drops on the lens, and on the name.
    if (r > .05) {
      w.lensDrops += dt * r * 3.5;
      w.nameDrops += dt * r * 1.5;
      if (w.lensDrops >= 1 || w.nameDrops >= 1) {
        const lens = Math.floor(w.lensDrops), name = Math.floor(w.nameDrops);
        w.lensDrops -= lens;
        w.nameDrops -= name;
        onWeather?.({ type: "drizzle", lens, name });
      }
    }
  };

  // ---- Islands: dark domes with glowing contour lines --------------------------
  const islandMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime, uA, uC: { value: new THREE.Color("#22d3c5") } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vY;
      void main(){ vUv = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA;
      uniform vec3 uC;
      varying vec2 vUv;
      varying float vY;
      void main(){
        vec2 q = vec2(vUv.x * 36., vUv.y * 7.);
        vec2 w = fwidth(q);
        vec2 g = abs(fract(q - .5) - .5) / max(w, 1e-4);
        float line = 1. - min(min(g.x, g.y), 1.);
        float shore = smoothstep(.06, 0., vUv.y);
        vec3 col = vec3(.008, .01, .02) + uC * line * .22 + uC * shore * .5;
        gl_FragColor = vec4(col, uA);
      }
    `
  });
  const islandGeometry = new THREE.SphereGeometry(1, 48, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const islandMeshes = ISLANDS.map((island) => {
    const mesh = new THREE.Mesh(islandGeometry, islandMaterial);
    // The dome reaches below the waterline so the waves never show under it.
    mesh.position.set(0, -.04, island.z);
    mesh.scale.set(island.r, island.h + .04, island.r * .8);
    mesh.renderOrder = -3;
    scale.add(mesh);
    return mesh;
  });

  // ---- Palm trees -----------------------------------------------------------------
  const { geometry: palmGeometry, tips, crowns } = buildPalms(7);
  const uIx = { value: new THREE.Vector3() };
  const palmUniforms = {
    uTime, uA, uIx,
    uMirror: { value: 0 },
    uTrunk: { value: new THREE.Color("#22d3c5") },
    uFrond: { value: new THREE.Color("#3dffb2") },
    uTip: { value: new THREE.Color("#ff4f9a") }
  };
  const palmVertex = /* glsl */ `
    attribute vec4 aInfo;
    attribute float aRand;
    attribute float aIsland;
    uniform float uTime, uMirror;
    ${SHIFT}
    varying vec4 vInfo;
    varying float vRand;
    varying float vDist;
    varying float vY;
    ${SWAY}
    void main(){
      vInfo = aInfo; vRand = aRand;
      vec3 p = sway(position, aInfo.x, uTime, aInfo.z, aInfo.w, aInfo.y);
      p.x += islandX(aIsland);
      vY = p.y;
      if (uMirror > .5) {
        p.y = -p.y;
        p.x += sin(p.y * 40. + uTime * 2.4) * .012 * min(1., -p.y * 4.);
      }
      vDist = -p.z;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }
  `;
  const palmMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: palmUniforms,
    vertexShader: palmVertex,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uMirror;
      uniform vec3 uTrunk, uFrond, uTip;
      varying vec4 vInfo;
      varying float vRand;
      varying float vDist;
      varying float vY;
      void main(){
        // Dissolve: segments drop out at random as the scene leaves.
        if (vRand > uA * 1.15 - .05) discard;
        float kind = vInfo.w;
        float u = vInfo.y;
        vec3 col = kind < .5 ? uTrunk : mix(uFrond, uTip, smoothstep(.45, 1., u));
        // A pulse of light climbing the trunks and running out along the fronds.
        float scan = kind < .5 ? fract(vInfo.x * 1.2 - uTime * .35 + vInfo.z * 3.) : fract(u * .8 - uTime * .35 + vInfo.z * 3.);
        float pulse = smoothstep(.12, 0., abs(scan - .5));
        float flicker = .85 + .15 * sin(uTime * 13. + vRand * 60.);
        // Dim where the fronds bunch together at the crown.
        float a = (kind < .5 ? .38 : kind < 1.5 ? .5 * smoothstep(0., .3, u) + .06 : .26 * smoothstep(.1, .45, u)) * flicker + pulse * .45 * smoothstep(0., .3, u + (kind < .5 ? 1. : 0.));
        float fog = exp(-max(0., vDist - 6.) / 9.);
        float mirror = uMirror > .5 ? .1 * smoothstep(1.4, 0., vY) : 1.;
        gl_FragColor = vec4(col * a * fog * mirror * min(1., uA * 1.4), 1.);
      }
    `
  });
  const palms = new THREE.LineSegments(palmGeometry, palmMaterial);
  palms.frustumCulled = false;
  palms.renderOrder = -1;
  scale.add(palms);
  const reflection = new THREE.LineSegments(palmGeometry, palmMaterial.clone());
  reflection.material.uniforms = { ...palmUniforms, uMirror: { value: 1 } };
  reflection.frustumCulled = false;
  reflection.renderOrder = -2;
  reflection.material.depthTest = false;
  scale.add(reflection);

  // Sparkles on the leaflet tips: pixels that blink like data.
  const tipCount = tips.length / 6;
  const tipPos = new Float32Array(tipCount * 3);
  const tipInfo = new Float32Array(tipCount * 3);
  for (let i = 0; i < tipCount; i++) {
    tipPos.set([tips[i * 6], tips[i * 6 + 1], tips[i * 6 + 2]], i * 3);
    tipInfo.set([tips[i * 6 + 3], tips[i * 6 + 4], tips[i * 6 + 5]], i * 3);
  }
  const tipGeometry = new THREE.BufferGeometry();
  tipGeometry.setAttribute("position", new THREE.BufferAttribute(tipPos, 3));
  tipGeometry.setAttribute("aTip", new THREE.BufferAttribute(tipInfo, 3));
  const pointUniforms = { uTime, uA, uIx, uPx: { value: 1 }, uNight: { value: 1 } };
  const tipMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: pointUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aTip;
      uniform float uTime, uPx;
      varying float vOn;
      varying float vU;
      ${HASH}
      ${SHIFT}
      ${SWAY}
      void main(){
        vec3 p = sway(position, 1., uTime, aTip.y, 2., aTip.x);
        p.x += islandX(aTip.z);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float r = hash2(position.xz * 91.7 + position.y * 13.1);
        vOn = step(.55, fract(r + uTime * (.25 + r * .5))) ;
        vU = aTip.x;
        gl_PointSize = (2. + 2. * r) * uPx;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA, uNight;
      varying float vOn;
      varying float vU;
      void main(){
        vec2 c = gl_PointCoord - .5;
        if (max(abs(c.x), abs(c.y)) > .5) discard;
        // Mint to pink in the sunset; ice to lilac under the moon.
        vec3 col = mix(mix(vec3(.4, 1., .8), vec3(1., .45, .75), vU), mix(vec3(.62, .88, 1.), vec3(.8, .68, 1.), vU), uNight);
        gl_FragColor = vec4(col * vOn * uA * .75, 1.);
      }
    `
  });
  const tipPoints = new THREE.Points(tipGeometry, tipMaterial);
  tipPoints.frustumCulled = false;
  scale.add(tipPoints);

  // Motes: bits of light drifting up out of the crowns.
  const MOTES = coarse ? 70 : 160;
  const motePos = new Float32Array(MOTES * 3);
  const moteSeed = new Float32Array(MOTES * 2);
  for (let i = 0; i < MOTES; i++) {
    const c = (i % (crowns.length / 4)) * 4;
    motePos.set([crowns[c] + (Math.random() - .5) * .5, crowns[c + 1] - .1, crowns[c + 2] + (Math.random() - .5) * .3], i * 3);
    moteSeed.set([Math.random(), crowns[c + 3]], i * 2);
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  moteGeometry.setAttribute("aSeed", new THREE.BufferAttribute(moteSeed, 2));
  const moteMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: pointUniforms,
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime, uPx;
      varying float vLife;
      ${SHIFT}
      void main(){
        float sd = aSeed.x;
        float life = fract(uTime * (.05 + sd * .06) + sd * 7.);
        vec3 p = position + vec3(sin(life * 6. + sd * 30.) * .05 + islandX(aSeed.y), life * .9, 0.);
        vLife = life;
        gl_PointSize = (1.5 + sd * 2.) * uPx;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA, uNight;
      varying float vLife;
      void main(){
        vec2 c = gl_PointCoord - .5;
        if (max(abs(c.x), abs(c.y)) > .5) discard;
        float a = sin(vLife * 3.14159) * uA;
        gl_FragColor = vec4(mix(vec3(.35, 1., .85), vec3(.62, .82, 1.), uNight) * a * .9, 1.);
      }
    `
  });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  motes.frustumCulled = false;
  scale.add(motes);

  // ---- Day and night ------------------------------------------------------------
  // night: 0 day (a sunset) … 1 night (a moonrise), moved smoothly by the stage.
  // Through the change the sun sinks into the sea (first 60%) and the moon
  // rises out of it (last 60%), or the other way round; the colours of the
  // sea, the islands and the palms turn in the middle, while neither is up.
  // By day the palms are mint and pink; under the moon, ice blue and lilac.
  let night = 1;
  let bodyR = 1;
  const DOWN = 1.75;   // how far a body sinks to be gone, halo and all (radii)
  const SKY = {
    farC: ["#ff4f9a", "#7b5cff"], sun: ["#ff9a3d", "#b9d2ff"], island: ["#22d3c5", "#2f8fe6"],
    trunk: ["#22d3c5", "#2fa6ee"], frond: ["#3dffb2", "#9fdcff"], tip: ["#ff4f9a", "#b08cff"],
    // Clouds: plum with pink-orange undersides at sunset; slate with silver under the moon.
    cloudDim: ["#3c1d5e", "#1d2452"], cloudLit: ["#ff7a9c", "#9fb2ff"]
  };
  Object.keys(SKY).forEach((key) => { SKY[key] = SKY[key].map((hex) => new THREE.Color(hex)); });
  const applySky = () => {
    const sunDown = DOWN * smooth(0, .6, night);
    const moonDown = DOWN * (1 - smooth(.4, 1, night));
    [[sun, sunMaterial, sunDown], [moon, moonMaterial, moonDown]].forEach(([mesh, material, down]) => {
      mesh.visible = down < DOWN - .01;
      mesh.position.y = -(SUN_SINK + down) * bodyR;
      material.uniforms.uSink.value = SUN_SINK + down;
    });
    // Its path on the water fades as it goes down and comes back as the other rises.
    oceanMaterial.uniforms.uLight.value = Math.max(0, 1 - Math.min(sunDown, moonDown) / 1.1);
    const k = smooth(.25, .75, night);
    const o = oceanMaterial.uniforms;
    o.uNight.value = k;
    o.uFarC.value.lerpColors(SKY.farC[0], SKY.farC[1], k);
    o.uSun.value.lerpColors(SKY.sun[0], SKY.sun[1], k);
    islandMaterial.uniforms.uC.value.lerpColors(SKY.island[0], SKY.island[1], k);
    palmUniforms.uTrunk.value.lerpColors(SKY.trunk[0], SKY.trunk[1], k);
    palmUniforms.uFrond.value.lerpColors(SKY.frond[0], SKY.frond[1], k);
    palmUniforms.uTip.value.lerpColors(SKY.tip[0], SKY.tip[1], k);
    pointUniforms.uNight.value = k;
    const c = cloudMaterial.uniforms;
    c.uNight.value = k;
    c.uLight.value = o.uLight.value;
    c.uBody.value.set(0, -(SUN_SINK + Math.min(sunDown, moonDown)) * bodyR, bodyR);
    c.uDim.value.lerpColors(SKY.cloudDim[0], SKY.cloudDim[1], k);
    c.uLit.value.lerpColors(SKY.cloudLit[0], SKY.cloudLit[1], k);
    c.uGlow.value.copy(o.uSun.value);
  };

  // ---- Santa: his sleigh crosses the night sky now and then (see Sleigh.js) ----
  const sleigh = createSleigh({ uA, uTime, uPx: pointUniforms.uPx, uNight: pointUniforms.uNight });
  sleigh.objects.forEach((object) => scale.add(object));
  // ---- By day, birds instead: flocks of all kinds (see Birds.js) ----------------
  const birdDay = { value: 0 };
  const birds = createBirds({ uA, uDay: birdDay });
  birds.objects.forEach((object) => scale.add(object));

  // ---- Breakers: the curling lip and its spray ---------------------------------
  // The lip is a wire tube along the crest: lines along it at steps round the
  // curl, and ribs across it. Each vertex knows where it is along the crest
  // (u, −1…1 across the view) and round the curl (s, 0 at the crest … 1 at the
  // lip's edge); the shader bends it to the wave.
  const LIP_X = coarse ? 80 : 150;
  const LIP_S = 9;
  const lipUS = [];
  const at = (i, k) => [i / LIP_X * 2 - 1, k / LIP_S];
  for (let k = 1; k <= LIP_S; k++) for (let i = 0; i < LIP_X; i++) lipUS.push(...at(i, k), ...at(i + 1, k));
  for (let i = 0; i <= LIP_X; i += 2) for (let k = 0; k < LIP_S; k++) lipUS.push(...at(i, k), ...at(i, k + 1));
  const lipGeometry = new THREE.BufferGeometry();
  lipGeometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(lipUS.length / 2 * 3), 3));
  lipGeometry.setAttribute("aUS", new THREE.Float32BufferAttribute(lipUS, 2));
  const lipMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime, uA, uWave, uWave2, uC: { value: new THREE.Color("#5ff6ff") } },
    vertexShader: /* glsl */ `
      attribute vec2 aUS;
      uniform float uTime;
      varying float vA;
      varying float vS;
      ${BREAK}
      void main(){
        float x = aUS.x * (1.25 * -uWave.x + .6);
        float broken, curl;
        breakAt(x, broken, curl);
        float A = uWave.y;
        float top = A * mix(1., .4, broken);
        // Round the curl: up over the crest, out ahead, and down onto the face.
        float th = aUS.y * curl * 3.3;
        float R = A * (.3 + .38 * curl);
        float z = crestZ(x) + R * (sin(th) * 1.6 + aUS.y * curl * .5);
        float y = max(.004, top - R * (1. - cos(th)) * .9);
        // The lip's edge feathers in the wind.
        y += sin(x * 14. + uTime * 7.) * .004 * aUS.y * curl;
        vA = curl * (1. - broken) * (.35 + .65 * aUS.y);
        vS = aUS.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, z, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      uniform vec3 uC;
      varying float vA;
      varying float vS;
      void main(){
        vec3 col = mix(uC, vec3(.9, 1., 1.), smoothstep(.6, 1., vS));
        gl_FragColor = vec4(col * vA * 1.5 * uA, 1.);
      }
    `
  });
  const lip = new THREE.LineSegments(lipGeometry, lipMaterial);
  lip.frustumCulled = false;
  lip.renderOrder = -3;
  scale.add(lip);

  // Spray: thrown off where the lip lands and blown off the whitewater.
  const SPRAY = coarse ? 160 : 380;
  const sprayPos = new Float32Array(SPRAY * 3);
  const sprayLife = new Float32Array(SPRAY);
  const sprayVel = new Float32Array(SPRAY * 3);
  const sprayMax = new Float32Array(SPRAY).fill(1);
  const sprayGeometry = new THREE.BufferGeometry();
  sprayGeometry.setAttribute("position", new THREE.BufferAttribute(sprayPos, 3).setUsage(THREE.DynamicDrawUsage));
  sprayGeometry.setAttribute("aLife", new THREE.BufferAttribute(sprayLife, 1).setUsage(THREE.DynamicDrawUsage));
  const sprayMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: pointUniforms,
    vertexShader: /* glsl */ `
      attribute float aLife;
      uniform float uPx;
      varying float vLife;
      void main(){
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = aLife > 0. ? (1.5 + 2.5 * aLife) * uPx * clamp(3. / -mv.z * 1., .6, 2.2) : 0.;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vLife;
      void main(){
        if (vLife <= 0.) discard;
        vec2 c = gl_PointCoord - .5;
        if (max(abs(c.x), abs(c.y)) > .5) discard;
        gl_FragColor = vec4(vec3(.75, 1., 1.) * vLife * .8 * uA, 1.);
      }
    `
  });
  const spray = new THREE.Points(sprayGeometry, sprayMaterial);
  spray.frustumCulled = false;
  scale.add(spray);
  let sprayNext = 0;
  const emit = (x, y, z, vx, vy, vz, life) => {
    const i = sprayNext;
    sprayNext = (sprayNext + 1) % SPRAY;
    sprayPos.set([x, y, z], i * 3);
    sprayVel.set([vx, vy, vz], i * 3);
    sprayLife[i] = 1;
    sprayMax[i] = life;
  };

  // The same maths as BREAK, for placing the spray.
  const W2 = uWave.value;
  const V2 = uWave2.value;
  const crestZ = (x) => W2.x + Math.sin(x * .8 + V2.y) * .12 + x * V2.z;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const brokenAt = (x) => {
    const e = x < W2.z ? W2.z - x : x > W2.w ? x - W2.w : -Math.min(x - W2.z, W2.w - x);
    return V2.x * (1 - smooth(-.45, 0, e));
  };

  // Timing: a new set rolls in at random intervals.
  let aspect = 1.6;
  let wave = null;
  let nextWave = 1.4;
  // One wave in five is a giant: a wall of water that rears up behind the
  // name, closes out across the whole view and crashes right over it (see
  // NameSplash.js). (If the surfer's still out on the fifth, the next one.)
  let sinceGiant = 0;
  let seaLevel = 1;   // how much of the shore is showing, for the sounds
  const SPAN = 9;   // seconds from out past the islands to the shore
  let queued = false;
  // Called in by the hero's "change" word: a wave now, or the next one close
  // behind the one already rolling. Called waves are quicker, and break near.
  const summon = () => {
    if (calm) return false;
    if (wave) {
      // One still far out hurries in; one already breaking gets another
      // close behind it.
      const tau = (clock - wave.t0) / wave.span;
      if (tau < .25) {
        wave.t0 = clock - .25 * wave.span;
        return true;
      }
      if (queued) return false;
      queued = true;
      return true;
    }
    startWave(true);
    return true;
  };
  const startWave = (called = false, giant = false) => {
    const halfAtBreak = 2.6 * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect;
    const pick = Math.random();
    wave = {
      t0: clock,
      // Up to most of our eye height (.2): a wall of water.
      height: .12 + Math.random() * .05,
      // Peaks off to one side or the other, clear of the name.
      x0: (Math.random() < .5 ? -1 : 1) * (.32 + Math.random() * .38) * halfAtBreak,
      // Peels both ways (an A-frame), or just left, or just right.
      kl: pick < .4 || pick < .7 ? 1 : 0,
      kr: pick < .4 || pick >= .7 ? 1 : 0,
      phase: Math.random() * 6.28,
      tilt: (Math.random() - .5) * .08,
      speed: 3.5 + Math.random() * 2,
      span: called ? 6.5 : SPAN,
      born: clock
    };
    // A called wave starts already on its way in.
    if (called) wave.t0 = clock - .2 * wave.span;
    if (giant) {
      // A wall of water, peaking in the middle, breaking much closer in,
      // and dumping all at once rather than peeling. No surfer. Tall enough
      // that, two units out (just before it breaks), its crest stands almost
      // as high as the top of the sun or moon behind it: from the eye, the
      // crest's rise over that distance matches the sun's top over its own.
      const eye = oceanMaterial.uniforms.uEye.value;
      const sunTop = (1 - SUN_SINK) * bodyR;
      const height = Math.max(.34, eye + .9 * (sunTop - eye) * 2 / -SUN_Z);
      Object.assign(wave, { giant: true, height, x0: (Math.random() - .5) * .25 * halfAtBreak, kl: 1, kr: 1, speed: 30, tilt: (Math.random() - .5) * .03, span: 9.5 });
      sinceGiant = 0;
      play("swell", { level: seaLevel * 1.7, after: .5 * wave.span });
      ride = null;
      return;
    }
    // Its rumble, building until it breaks (at tau = .5).
    play("swell", { pan: wave.x0 / halfAtBreak, level: seaLevel, after: (.5 - (clock - wave.t0) / wave.span) * wave.span });
    // Most sets have a surfer out. Those peel slower (a ridable wave) and
    // peak where his ride along the open side stays on screen.
    // (Always, when he's out in the water from the last one.)
    const swimming = ride && (ride.phase === "under" || ride.phase === "bob" || ride.phase === "swim");
    if (Math.random() < .85 || swimming) {
      // (It comes nearer as he rides, so the view narrows round him: he has
      // to start near the middle and not go far.)
      wave.speed = .9 + Math.random() * .3;
      wave.x0 = Math.sign(wave.x0) * (.27 + Math.random() * .08) * halfAtBreak;
      // Peaking on his side, if he's out there waiting for it.
      // (A touch further out than usual, where he waits clear of the name.)
      if (swimming && ride.x) wave.x0 = Math.sign(ride.x) * (.36 + Math.random() * .04) * halfAtBreak;
      // Always a shoulder to ride on the open side.
      if (wave.x0 > 0) wave.kr = 1; else wave.kl = 1;
      if (swimming) ride.next = wave;
      else if (!ride || ride.phase === "gone" || ride.phase === "wait") newRide();
    } else if (!ride || ride.phase === "gone") ride = null;
  };
  const runWaves = (dt) => {
    if (!wave && clock >= nextWave) {
      sinceGiant++;
      startWave(false, sinceGiant >= 5 && seaLevel > .9 && (!ride || ride.phase === "gone"));
    }
    if (!wave) { W2.y = 0; return; }
    const tau = (clock - wave.t0) / wave.span;
    // (A giant has rushed past us by .8.)
    if (tau >= (wave.giant ? .8 : 1)) {
      wave = null;
      W2.y = 0;
      if (queued) {
        queued = false;
        startWave(true);
      } else {
        nextWave = clock + 1.5 + Math.random() * 5.5;
        return;
      }
      return;
    }
    // It breaks with a crash on its side of the screen; the last of it closes
    // out and washes up the beach.
    const half = 2.6 * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect;
    if (tau >= .5 && !wave.broke && !wave.giant) { wave.broke = true; play("crash", { pan: wave.x0 / half, level: seaLevel }); }
    if (tau >= (wave.giant ? .62 : .82) && !wave.closed) { wave.closed = true; play("wash", { level: seaLevel * (wave.giant ? 1.3 : .8) }); }
    // A giant rears up behind the name, breaks as it reaches it, and slams
    // into it: water thrown off the letters, the name knocked (NameSplash.js),
    // and the wave rolls on over it (the wash layer) and collapses into
    // whitewater.
    if (wave.giant && !wave.hitAt && W2.y > 0 && W2.x >= NAME_Z - .12) {
      wave.hitAt = clock;
      wave.broke = true;
      play("crash", { pan: wave.x0 / half, level: seaLevel * 1.6 });
      play("drench", { level: seaLevel * 1.3 });
      hitName();
      onSplash?.({ crash: true, x: wave.x0 / half });
    }
    // In from beyond the islands, building as it comes, gone at the shore.
    // We see the water from about 0.7 H out; the name covers the far part,
    // so it breaks close in.
    // Its whitewater runs on right up to us and splashes over the lens (a
    // giant comes on closer and faster).
    W2.x = wave.giant ? -6.5 + 9 * tau : -6 + 5.5 * tau + .9 * smooth(.68, 1, tau);
    W2.y = wave.height * smooth(0, .45, tau) * (1 - (wave.giant ? smooth(.6, .76, tau) : smooth(.95, 1, tau))) * smooth(0, .7, clock - wave.born);
    // (Once a giant has crashed down, it's whitewater: much lower.)
    if (wave.hitAt) W2.y *= 1 - .62 * smooth(.45, 1.3, clock - wave.hitAt);
    let r = Math.max(0, tau - .5) * wave.speed;
    if (tau > .85) r += (tau - .85) * 60;   // the last of it closes out
    W2.z = wave.x0 - r * wave.kl;
    W2.w = wave.x0 + r * wave.kr;
    V2.set(wave.giant ? (wave.hitAt ? smooth(0, .35, clock - wave.hitAt) : smooth(.5, .56, tau) * .5) : smooth(.48, .55, tau), wave.phase, wave.tilt, smooth(.2, .5, tau));
    // It hits the lens as its whitewater runs out under the bottom of the
    // view: spray and drops on the glass (see NameSplash.js). Bigger waves
    // splash higher.
    if (!wave.lens && tau > .5) {
      if (-W2.x < .42) {
        wave.lens = true;
        const power = wave.giant ? 1 : Math.min(.85, .42 + (wave.height - .12) * 4 + Math.random() * .18);
        play("splash", { level: seaLevel * (wave.giant ? 1.2 : .75) });
        onSplash?.({ lens: true, power, x: wave.x0 / half });
      }
    }

    // Spray where the lip lands at each end of the break, and off the whitewater.
    if (V2.x > .05 && W2.y > .01) {
      const A = W2.y;
      const ends = [];
      if (wave.kl && tau < .85) ends.push(W2.z);
      if (wave.kr && tau < .85) ends.push(W2.w);
      const big = wave.giant ? 1.9 : 1;
      const burst = dt * (coarse ? 70 : 160) * (wave.giant ? 1.6 : 1);
      for (const ex of ends) {
        for (let n = 0; n < burst; n++) {
          const x = ex + (Math.random() - .5) * .25;
          const z = crestZ(x) + A * .5;
          emit(x, A * .25, z, (Math.random() - .5) * .3 * big, (.25 + Math.random() * .55) * big, (.15 + Math.random() * .4) * big, .7 + Math.random() * .7);
        }
      }
      // Right in front of us, it throws spray up across the whole view.
      const near = -W2.x;
      if (near < 1.4 && near > .2) {
        const hw = near * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect * 1.1;
        for (let n = 0; n < burst * .5; n++) {
          const x = (Math.random() * 2 - 1) * hw;
          emit(x, A * .35, crestZ(x) + .04, (Math.random() - .5) * .2, (.3 + Math.random() * .5) * big, .15 + Math.random() * .2, .5 + Math.random() * .5);
        }
      }
      const lo = Math.max(W2.z, -6);
      const hi = Math.min(W2.w, 6);
      if (hi > lo) {
        for (let n = 0; n < burst * .6; n++) {
          const x = lo + Math.random() * (hi - lo);
          if (brokenAt(x) < .5) continue;
          emit(x, A * .4, crestZ(x) + .1, (Math.random() - .5) * .15, (.08 + Math.random() * .25) * big, (.1 + Math.random() * .25) * big, .5 + Math.random() * .6);
        }
      }
    }
  };
  // ---- The giant hitting the name -----------------------------------------------
  // Water thrown off the letters where the wave meets them, at the name's
  // depth: off each edge of a letter the way it faces (the tops send it up,
  // the sides out), and towards us. Drawn only on the wash layer, over the
  // name (layer 1).
  const IMPACT = coarse ? 600 : 1400;
  const impactPos = new Float32Array(IMPACT * 3);
  const impactVel = new Float32Array(IMPACT * 3);
  const impactLife = new Float32Array(IMPACT);
  const impactMax = new Float32Array(IMPACT).fill(1);
  const impactSize = new Float32Array(IMPACT);
  const impactGeometry = new THREE.BufferGeometry();
  impactGeometry.setAttribute("position", new THREE.BufferAttribute(impactPos, 3).setUsage(THREE.DynamicDrawUsage));
  impactGeometry.setAttribute("aLife", new THREE.BufferAttribute(impactLife, 1).setUsage(THREE.DynamicDrawUsage));
  impactGeometry.setAttribute("aSize", new THREE.BufferAttribute(impactSize, 1).setUsage(THREE.DynamicDrawUsage));
  const impactMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // (Premultiplied, over: the wash layer is see-through.)
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uA, uPx: pointUniforms.uPx, uBufH: { value: 900 } },
    vertexShader: /* glsl */ `
      attribute float aLife, aSize;
      uniform float uPx, uBufH;
      varying float vLife;
      void main(){
        vLife = aLife;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        // Its size in the water, seen from here (bigger as it comes at us).
        float s = length(modelViewMatrix[0].xyz) * aSize;
        gl_PointSize = aLife > 0. ? clamp(s / max(-mv.z, 1.) * projectionMatrix[1][1] * .5 * uBufH, 1.5 * uPx, 60. * uPx) : 0.;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vLife;
      void main(){
        if (vLife <= 0.) discard;
        vec2 c = gl_PointCoord - .5;
        float d = dot(c, c) * 4.;
        if (d > 1.) discard;
        float a = (1. - d) * (1. - d) * min(1., vLife * 1.6) * .7 * uA;
        gl_FragColor = vec4(vec3(.9, .99, 1.) * a, a);
      }
    `
  });
  const impact = new THREE.Points(impactGeometry, impactMaterial);
  impact.frustumCulled = false;
  impact.layers.set(1);
  scale.add(impact);
  let impactNext = 0, impactAlive = 0, impactWas = 0;
  const throwImpact = (x, y, z, vx, vy, vz, life, size) => {
    const i = impactNext;
    impactNext = (impactNext + 1) % IMPACT;
    impactPos.set([x, y, z], i * 3);
    impactVel.set([vx, vy, vz], i * 3);
    impactLife[i] = 1;
    impactMax[i] = life;
    impactSize[i] = size;
  };
  // Where a point on the screen lands on the name's plane, in the water.
  const caster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const toLocal = new THREE.Matrix4();
  const onPlane = (sx, sy, out) => {
    ndc.set(sx * 2 - 1, 1 - sy * 2);
    caster.setFromCamera(ndc, camera);
    const ray = caster.ray.applyMatrix4(toLocal);
    if (Math.abs(ray.direction.z) < 1e-6) return false;
    const t = (NAME_Z - ray.origin.z) / ray.direction.z;
    if (t <= 0) return false;
    out.copy(ray.origin).addScaledVector(ray.direction, t);
    return true;
  };
  const hitName = () => {
    const shape = nameShape?.();
    if (!camera || !shape || !shape.edges.length) return;
    scale.updateWorldMatrix(true, false);
    toLocal.copy(scale.matrixWorld).invert();
    const { x, y, w, h, edges } = shape;
    const P = new THREE.Vector3();
    // Off the edges that face up or sideways (the water's behind the ones
    // facing down); the tops throw the most.
    const n = Math.min(IMPACT, edges.length);
    const pick = edges.filter((e) => e.ny < .45);
    for (let i = 0; i < n; i++) {
      const e = pick[Math.floor(Math.random() * pick.length)];
      if (!e || !onPlane(x + e.u * w, y + e.v * h, P)) continue;
      const up = Math.max(0, -e.ny);
      const sp = .35 + Math.random() * .55 + up * .35;
      throwImpact(P.x, P.y, P.z + .01,
        e.nx * sp * (.6 + Math.random() * .6) + (Math.random() - .5) * .15,
        (-e.ny * .55 + .55 + Math.random() * .5) * sp,
        .25 + Math.random() * .9,
        .7 + Math.random() * .9,
        .0025 + Math.pow(Math.random(), 4) * .008);
    }
  };
  const runImpact = (dt) => {
    impactAlive = 0;
    for (let i = 0; i < IMPACT; i++) {
      if (impactLife[i] <= 0) continue;
      impactLife[i] -= dt / impactMax[i];
      impactVel[i * 3 + 1] -= 1.1 * dt;
      impactPos[i * 3] += impactVel[i * 3] * dt;
      impactPos[i * 3 + 1] += impactVel[i * 3 + 1] * dt;
      impactPos[i * 3 + 2] += impactVel[i * 3 + 2] * dt;
      if (impactLife[i] > 0) impactAlive++;
    }
    // (Uploaded while any are flying, and once more as the last goes.)
    if (impactAlive || impactWas) {
      impactGeometry.attributes.position.needsUpdate = true;
      impactGeometry.attributes.aLife.needsUpdate = true;
      impactGeometry.attributes.aSize.needsUpdate = true;
    }
    impactWas = impactAlive;
  };

  const runSpray = (dt) => {
    for (let i = 0; i < SPRAY; i++) {
      if (sprayLife[i] <= 0) continue;
      sprayLife[i] -= dt / sprayMax[i];
      sprayVel[i * 3 + 1] -= 1.1 * dt;
      sprayPos[i * 3] += sprayVel[i * 3] * dt;
      sprayPos[i * 3 + 1] = Math.max(0, sprayPos[i * 3 + 1] + sprayVel[i * 3 + 1] * dt);
      sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
    }
    sprayGeometry.attributes.position.needsUpdate = true;
    sprayGeometry.attributes.aLife.needsUpdate = true;
  };

  // ---- The surfer ---------------------------------------------------------------------
  // A neon stick figure in a cap, drawn in lines of light (see Surfer.js).
  // Takes off at the peak as the wave stands up and waves hello, then rides
  // the face just ahead of the break along the open side. Every ride ends its own way: he makes it and
  // kicks out over the back, sometimes after an air off the lip; or he wipes
  // out (over the falls with the lip, catching an edge, or nose-diving) and
  // the board goes its own way. Then he surfaces, waves, swims back out with
  // the board on its leash, and paddles into the next wave.
  const SIZE = .13;   // his height, × H
  const G = .85;      // gravity in H/s², about true to his size
  const surferRig = createSurferRig();
  const rig = new THREE.Group();
  rig.add(surferRig.body);
  rig.scale.setScalar(SIZE);
  rig.visible = false;
  scale.add(rig);
  const board = surferRig.board;
  board.scale.setScalar(SIZE);
  board.visible = false;
  scale.add(board);
  [rig, board].forEach((o) => o.traverse((m) => { m.renderOrder = -2.5; }));
  // He's made of light: a soft glow round him.
  const glowMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uA, uO: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uA, uO;
      varying vec2 vUv;
      void main(){
        float r = length(vUv - .5) * 2.;
        float a = exp(-r * r * 3.) * (1. - smoothstep(.8, 1., r));
        gl_FragColor = vec4(vec3(1., .5, .16) * a * .18 * uA * uO, 1.);
      }
    `
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMaterial);
  glow.renderOrder = -2.6;
  glow.frustumCulled = false;
  glow.visible = false;
  scale.add(glow);

  const curlAt = (x) => {
    const e = x < W2.z ? W2.z - x : x > W2.w ? x - W2.w : -Math.min(x - W2.z, W2.w - x);
    const broken = V2.x * (1 - smooth(-.45, 0, e));
    const curl = V2.x * smooth(-.3, 0, e) * Math.exp(-Math.max(e, 0) / 1.1);
    return Math.max(curl, V2.w * .25 * (1 - broken));
  };
  // The water's height at (x, z): the wave's swell, if one's going by.
  const swellAt = (x, z) => {
    if (!wave || W2.y <= 0) return 0;
    const d = z - crestZ(x);
    const w = d > 0 ? .15 + (.045 - .15) * curlAt(x) : .7;
    return W2.y * Math.exp(-(d / w) * (d / w));
  };

  // Scratch space.
  const target = makePose();
  const shown = makePose();
  let posed = false;
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const Y_UP = new THREE.Vector3(0, 1, 0);
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const FLIP = new THREE.Quaternion().setFromAxisAngle(Y_UP, Math.PI);

  // The board, when it isn't under his feet.
  const loose = { on: false, wet: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3() };
  // His body flying through the air in a wipeout.
  const thrown = { p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3() };

  let ride = null;
  const newRide = () => {
    // Out along the open side, clear of the name.
    const dir = wave.x0 > 0 ? 1 : -1;
    const roll = Math.random();
    ride = {
      dir,
      phase: "wait",
      // How it ends: wipes out (35%), or makes it, maybe with an air first.
      wipeAt: roll < .35 ? .6 + Math.random() * .13 : 9,
      airAt: roll >= .35 && Math.random() < .5 ? .6 + Math.random() * .07 : 9,
      t: 0,
      x: 0, y: 0, z: 0,
      yaw: 0,
      seed: Math.random() * 10,
      waveT: -1,   // time since he started waving hello (−1: not waving)
      // About half the rides he waves hello; the rest he shows off instead.
      hello: Math.random() < .55,
      move: null,  // a style move under way: { kind, t0 }
      nextMove: .5 + Math.random() * .4,
      last: ""
    };
    loose.on = false;
  };
  const hide = () => {
    rig.visible = glow.visible = board.visible = false;
    posed = false;
  };
  // His face, from what's happening: a smile riding, a grin waving hello or
  // showing off, "wow" in the air and going over, dizzy when he comes up,
  // focused paddling out, a big laugh kicking out over the back.
  let faceClock = 0;
  const STYLE_FACES = { grab: "focus", shaka: "grin", arch: "laugh", pump: "grin", point: "wink" };
  const faceFor = () => {
    if (!ride) return "smile";
    const phase = ride.phase;
    if (phase === "air" || phase === "fall") return "wow";
    if (phase === "sink" || phase === "under") return "ouch";
    if (phase === "bob") return ride.t < 1.2 ? "dizzy" : "sad";
    if (phase === "swim") return "focus";
    if (phase === "out") return ride.cheer ? STYLE_FACES[ride.cheer] || "grin" : "laugh";
    if (ride.waveT >= 0) return "grin";
    if (ride.move) return STYLE_FACES[ride.move.kind] || "grin";
    return "smile";
  };
  // Pose him (easing towards the target pose) and put him at (x, y, z).
  const show = (x, y, z, quaternion, opacity, boardOpacity = opacity, snap = false) => {
    rig.visible = glow.visible = true;
    rig.position.set(x, y, z);
    rig.quaternion.copy(quaternion);
    if (!posed || snap) Object.keys(shown).forEach((k) => shown[k].copy(target[k]));
    else blendPose(shown, shown, target, 1 - Math.exp(-lastDt * 14));
    posed = true;
    faceClock += lastDt;
    surferRig.setFace(faceFor(), faceClock);
    // Shades in the sun, a beanie under the moon.
    surferRig.setOutfit(pointUniforms.uNight.value > .5 ? "night" : "sunny");
    surferRig.pose(shown, quaternion);
    surferRig.setOpacity(opacity * uA.value, boardOpacity * uA.value);
    // The glow sits on his middle.
    vA.copy(shown.pelvis).lerp(shown.chest, .5).multiplyScalar(SIZE).applyQuaternion(quaternion).add(rig.position);
    glow.position.copy(vA);
    glow.scale.setScalar(SIZE * 2.2);
    glowMaterial.uniforms.uO.value = opacity;
  };
  // The board under his feet: it goes where he goes.
  const boardUnder = () => {
    board.visible = true;
    board.position.copy(rig.position);
    board.quaternion.copy(rig.quaternion);
    if (ride.dir < 0) board.quaternion.multiply(FLIP);
  };
  // Let go of the board, with a shove and a spin.
  const throwBoard = (vx, vy, vz, wx, wy, wz) => {
    loose.on = true;
    loose.wet = false;
    loose.p.copy(board.position);
    loose.q.copy(board.quaternion);
    loose.v.set(vx, vy, vz);
    loose.w.set(wx, wy, wz);
  };
  // A loose board: flies, lands, floats flat, and is towed along on its
  // leash towards `towX, towZ` (when given).
  const runBoard = (dt, towX, towZ, under = false) => {
    if (!loose.on) return;
    board.visible = true;
    const surf = swellAt(loose.p.x, loose.p.z);
    if (loose.p.y > surf + .002 || loose.v.y > 0) {
      loose.v.y -= G * dt;
      loose.p.addScaledVector(loose.v, dt);
      const spin = loose.w.length();
      if (spin > 1e-4) loose.q.premultiply(qA.setFromAxisAngle(vA.copy(loose.w).divideScalar(spin), spin * dt));
    } else {
      if (!loose.wet) { loose.wet = true; splash(loose.p.x, surf, loose.p.z, 18, .8); }
      loose.p.y = surf;
      loose.v.multiplyScalar(Math.exp(-dt * 3));
      loose.v.y = 0;
      loose.p.x += loose.v.x * dt;
      loose.p.z += loose.v.z * dt;
      // Settles flat on the water, keeping the way it points.
      vA.set(1, 0, 0).applyQuaternion(loose.q);
      qB.setFromAxisAngle(Y_UP, Math.atan2(-vA.z, vA.x));
      loose.q.slerp(qB, Math.min(1, dt * 3));
      loose.w.multiplyScalar(Math.exp(-dt * 4));
    }
    if (towX !== undefined && loose.wet) {
      const k = Math.min(1, dt * (under ? 5 : 1.6));
      loose.p.x += (towX - loose.p.x) * k;
      loose.p.z += (towZ - loose.p.z) * k;
    }
    board.position.copy(loose.p);
    board.quaternion.copy(loose.q);
  };
  // Waving hello: a second and a half of it.
  const waving = (dt) => {
    if (ride.waveT < 0) return false;
    ride.waveT += dt;
    if (ride.waveT > 1.5) { ride.waveT = -1; return false; }
    return true;
  };
  // ---- Wake ------------------------------------------------------------------------
  // His track on the water, a point every few centimetres: on the wave
  // face it's kept relative to the crest, so it rides in with the wave; off
  // it, it stays put. And rings where he lands, falls in, or paddles.
  const WAKE = 32;
  let track = [];   // { x, z, off, t, s } (off: from the crest, while on the wave)
  const ripples = [];
  let rippleNext = 0;
  const ripple = (x, z, s = 1) => {
    oceanMaterial.uniforms.uRipple.value[rippleNext].set(x, z, clock, Math.min(1, s));
    rippleNext = (rippleNext + 1) % 8;
  };
  const runWake = () => {
    const phase = ride?.phase;
    const strength = phase === "ride" ? 1 : phase === "out" ? .75 : phase === "swim" && ride.moving ? .35 : 0;
    const last = track[track.length - 1];
    if (strength > 0) {
      const onWave = phase === "ride" && wave;
      if (!last || last.s === 0 || Math.hypot(ride.x - last.x, ride.z - (last.off !== undefined && wave ? crestZ(last.x) + last.off : last.z)) > .025 || clock - last.t > .12) {
        track.push({ x: ride.x, z: ride.z, off: onWave ? ride.z - crestZ(ride.x) : undefined, t: clock, s: strength });
      }
    } else if (last && last.s > 0) track.push({ ...last, t: clock, s: 0 });
    // When the wave goes, what was on it stays where it was.
    for (const p of track) if (p.off !== undefined && (!wave || p.t < (wave?.t0 ?? 0))) { p.off = undefined; }
    track = track.filter((p) => clock - p.t < 3.2).slice(-WAKE);
    const u = oceanMaterial.uniforms;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < WAKE; i++) {
      const p = track[i];
      if (!p) { u.uWake.value[i].set(0, 0, -99, 0); continue; }
      const z = p.off !== undefined && wave ? crestZ(p.x) + p.off : p.z;
      if (p.off !== undefined && wave) p.z = z;
      u.uWake.value[i].set(p.x, z, p.t, p.s);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    // (Only the pixels near it do the work.)
    if (track.length > 1) u.uWakeBox.value.set(x0 - .45, z0 - .45, x1 + .45, z1 + .45);
    else u.uWakeBox.value.set(0, 0, 0, 0);
  };
  const splash = (x, y, z, n, power = 1) => {
    ripple(x, z, .5 + .4 * Math.min(1.5, n / 30) * power);
    for (let i = 0; i < n; i++) emit(x + (Math.random() - .5) * .05 * power, y, z + (Math.random() - .5) * .03, (Math.random() - .5) * .4 * power, (.2 + Math.random() * .6) * power, (Math.random() - .3) * .3 * power, .5 + Math.random() * .6);
  };

  // A wipeout, one of three ways.
  const wipeOut = (A) => {
    const dir = ride.dir;
    const roll = Math.random();
    ride.phase = "fall";
    ride.t = 0;
    ride.waveT = -1;
    ride.fall = roll < .5 ? "falls" : roll < .8 ? "edge" : "nose";
    ride.snap = true;   // straight into the thrown pose, centred on his middle
    // From his middle, about where he stands.
    thrown.p.set(ride.x, ride.y + SIZE * .45, ride.z);
    thrown.q.copy(rig.quaternion);
    // He and the board start off with the wave's own speed towards the beach.
    const surge = wave ? 5.5 / wave.span : .6;
    if (ride.fall === "falls") {
      // The lip picks him up, carries him up the face and pitches him out in
      // front of the wave, head first. The board goes up and over the back.
      thrown.v.set(dir * .05, .14, surge * .7 + .2);
      thrown.w.set(4.2, 0, -dir * .7);
      throwBoard(dir * .08, .3, surge * .4, 2.5, dir * 2, dir * 7);
    } else if (ride.fall === "edge") {
      // Catches a rail: his feet go out from under him and he falls back into
      // the face; the board shoots on along the wave.
      thrown.v.set(dir * .12, .16, surge * .85);
      thrown.w.set(-3.4, 0, dir * 1.6);
      throwBoard(dir * .45, .2, surge, 0, dir * 3, dir * 5);
    } else {
      // The nose digs in: he's flung forward over it, the tail flips up.
      thrown.v.set(dir * .34, .2, surge + .08);
      thrown.w.set(.6, 0, -dir * 6.5);
      throwBoard(dir * .06, .28, surge * .9, 0, 0, dir * 9);
    }
  };

  let lastDt = .016;
  const runSurfer = (dt, tau) => {
    lastDt = dt;
    if (!ride) { hide(); return; }
    const A = W2.y;
    // He pops up once the wave starts to break, and waves hello.
    if (ride.phase === "wait") {
      if (!wave || V2.x < .5) { hide(); return; }
      ride.phase = "ride";
      ride.t = 0;
      ride.waveT = ride.hello ? .0001 : -1;
    }
    ride.t += dt;
    const end = ride.dir > 0 ? W2.w : W2.z;

    if (ride.phase === "ride" || ride.phase === "air") {
      // Just ahead of the break, drifting nearer and further; dropping in
      // from the top of the face at first, then carving up and down it.
      const drop = smooth(0, .6, ride.t);
      const lead = (.05 + .14 * drop) + .05 * Math.sin(ride.t * 1.7 + ride.seed);
      const x = end + ride.dir * lead;
      const carveS = Math.sin(ride.t * 2.3 + ride.seed);
      const f = Math.min(.92, (1 - drop) * .9 + drop * (.5 + .25 * carveS));
      const curl = curlAt(x);
      const wf = .15 + (.045 - .15) * curl;
      const d = wf * Math.sqrt(-Math.log(Math.max(.05, f)));
      let y = A * f;
      // Nose a little towards us, leaning into the face, and rolling with
      // each turn.
      let yaw = -ride.dir * (.3 + .15 * carveS);
      let lean = -.22 - .12 * carveS;
      let roll = -ride.dir * .1 * carveS;
      ridePose(target, drop < 1 ? .8 : .35 + .35 * carveS, ride.t, drop < 1 ? 0 : carveS, ride.seed);
      // Style: once he is up and riding (and not waving), a move now and then.
      if (ride.phase === "ride" && drop > .9 && ride.waveT < 0 && !ride.move && ride.t > ride.nextMove) {
        const kinds = STYLE_MOVES.filter((kind) => kind !== ride.last);
        ride.move = { kind: kinds[Math.floor(Math.random() * kinds.length)], t0: ride.t };
      }
      if (ride.move) {
        const k = (ride.t - ride.move.t0) / 1.25;
        if (k >= 1 || ride.phase !== "ride") {
          ride.last = ride.move.kind;
          ride.move = null;
          ride.nextMove = ride.t + .4 + Math.random() * .8;
        } else styleMove(target, ride.move.kind, k, ride.t);
      }
      // An air: off the lip, a full turn, back down onto the face.
      if (ride.phase === "ride" && tau > ride.airAt) { ride.phase = "air"; ride.airT = 0; }
      if (ride.phase === "air") {
        ride.airT += dt;
        const k = Math.min(1, ride.airT / .8);
        y = A * (f + (1 - f) * Math.sin(k * Math.PI)) + Math.sin(k * Math.PI) * .06;
        yaw += -ride.dir * smooth(.1, .9, k) * Math.PI * 2;
        lean *= 1 - Math.sin(k * Math.PI);
        airPose(target, ride.airT);
        if (k >= 1) { ride.phase = "ride"; ride.airAt = 9; splash(x, y, crestZ(x) + d, 10); }
      }
      // Standing tall to wave, once he's dropped in.
      if (ride.phase === "ride" && ride.t > .45 && waving(dt)) {
        waveOnBoardPose(target, ride.t);
        yaw *= .5;
      }
      mirror(target, ride.dir);
      ride.x = x; ride.y = y; ride.z = crestZ(x) + d;
      // Caught from the water: he comes up from where he paddled.
      let opacity = smooth(0, .25, ride.t);
      if (ride.from) {
        const k = smooth(0, .45, ride.t);
        ride.x = ride.from.x + (ride.x - ride.from.x) * k;
        ride.y = ride.from.y + (ride.y - ride.from.y) * k;
        ride.z = ride.from.z + (ride.z - ride.from.z) * k;
        yaw = ride.from.yaw + (yaw - ride.from.yaw) * k;
        opacity = 1;
        if (k >= 1) ride.from = null;
      }
      ride.yaw = yaw;
      show(ride.x, ride.y + .004, ride.z, qA.setFromEuler(euler.set(lean, yaw, roll)), opacity);
      boardUnder();
      // Spray off the rail as he carves: more the harder he turns.
      if (ride.phase === "ride" && drop >= 1) {
        const turn = Math.abs(Math.cos(ride.t * 2.3 + ride.seed));
        for (let n = 0; n < dt * 160 * turn * turn; n++) {
          emit(ride.x - ride.dir * .035, ride.y + .005, ride.z + .015, -ride.dir * (.08 + Math.random() * .3) + (Math.random() - .5) * .1, .15 + Math.random() * .4 * turn, .1 + Math.random() * .25, .35 + Math.random() * .4);
        }
      }
      // A little wake off the tail of the board.
      if (Math.random() < dt * 40) emit(ride.x - ride.dir * .03, ride.y, ride.z + .01, -ride.dir * (.05 + Math.random() * .1), .05 + Math.random() * .12, .05, .4 + Math.random() * .3);
      // How it ends.
      if (ride.phase === "ride" && tau > ride.wipeAt) wipeOut(A);
      else if (ride.phase === "ride" && tau > .76) {
        // Straightens out for the beach and rides in towards us.
        ride.phase = "out";
        ride.t = 0;
        ride.waveT = -1;
        ride.move = null;
        ride.oyaw = ride.yaw;
        // Where he heads: in near the bottom of the screen, 70% of the way
        // out to his side (the ride itself has carried him out to the edge).
        const az = -.75;
        const ax = ride.dir * .62 * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect * -az;
        ride.target = new THREE.Vector3(ax, 0, az);
        ride.aim = new THREE.Vector3(ax - ride.x, 0, az - ride.z);
        ride.aimLen = ride.aim.length();
        ride.aim.normalize();
        ride.cheer = ["pump", "shaka", "point", "arch"][Math.floor(Math.random() * 4)];
      }
      return;
    }

    if (ride.phase === "fall") {
      const t = ride.t;
      if (ride.fall === "falls" && t < .28) {
        // Sucked up the face with the lip, arms going.
        vB.set(ride.x + ride.dir * .02, A * 1.05 + SIZE * .2, crestZ(ride.x) + .01);
        thrown.p.lerp(vB, Math.min(1, dt * 9));
        thrown.q.slerp(qB.setFromEuler(euler.set(-.6, ride.yaw, 0)), Math.min(1, dt * 6));
        flailPose(target, t, ride.seed);
        mirror(target, ride.dir);
        show(thrown.p.x, thrown.p.y, thrown.p.z, thrown.q, 1, 1, ride.snap);
        ride.snap = false;
        runBoard(dt);
        return;
      }
      // Flying: gravity, a tumble, limbs everywhere.
      thrown.v.y -= G * dt;
      thrown.p.addScaledVector(thrown.v, dt);
      const spin = thrown.w.length();
      if (spin > 1e-4) thrown.q.premultiply(qA.setFromAxisAngle(vA.copy(thrown.w).divideScalar(spin), spin * dt));
      flailPose(target, t, ride.seed);
      mirror(target, ride.dir);
      show(thrown.p.x, thrown.p.y, thrown.p.z, thrown.q, 1, 1, ride.snap);
      ride.snap = false;
      runBoard(dt);
      // Into the water.
      const surf = swellAt(thrown.p.x, thrown.p.z);
      if (thrown.p.y < surf + SIZE * .05 && thrown.v.y < 0) {
        splash(thrown.p.x, surf, thrown.p.z, 40, 1.2);
        ride.phase = "sink";
        ride.t = 0;
      }
      return;
    }
    if (ride.phase === "sink") {
      // Under, slowed hard by the water, still turning a little; gone from
      // sight in a moment.
      const t = ride.t;
      thrown.v.multiplyScalar(Math.exp(-dt * 6));
      thrown.v.y -= .15 * dt;
      thrown.p.addScaledVector(thrown.v, dt);
      thrown.w.multiplyScalar(Math.exp(-dt * 5));
      const spin = thrown.w.length();
      if (spin > 1e-4) thrown.q.premultiply(qA.setFromAxisAngle(vA.copy(thrown.w).divideScalar(spin), spin * dt));
      flailPose(target, t * .4, ride.seed);
      mirror(target, ride.dir);
      show(thrown.p.x, thrown.p.y, thrown.p.z, thrown.q, 1 - smooth(0, .45, t), 1);
      runBoard(dt);
      if (t > .45) {
        ride.phase = "under";
        ride.t = 0;
        ride.x = thrown.p.x;
        ride.z = thrown.p.z;
        rig.visible = glow.visible = false;
        posed = false;
      }
      return;
    }
    if (ride.phase === "under") {
      // The board pops up first; he comes up once the wave has gone on far
      // enough not to hide him. (Not the next one coming in for him: that
      // one he goes out to meet.)
      runBoard(dt);
      if (ride.t < 1.1 || (wave && wave !== ride.next && crestZ(ride.x) < ride.z + .9 && W2.y > .03)) return;
      ride.phase = "bob";
      ride.t = 0;
      splash(ride.x, 0, ride.z, 12);
      return;
    }
    if (ride.phase === "bob") {
      // Up out of the water, facing us, and a wave hello.
      const t = ride.t;
      const surf = swellAt(ride.x, ride.z);
      treadPose(target, t, t > .3);
      show(ride.x, surf - SIZE * .4 * (1 - smooth(0, .4, t)) + Math.sin(t * 3.2) * .003, ride.z, qA.identity(), 1, 1, t < dt * 1.5);
      ride.y = surf;
      // The board drifts in on its leash beside him.
      runBoard(dt, ride.x - ride.dir * SIZE * .7, ride.z + .02);
      if (t > 2.2) { ride.phase = "swim"; ride.t = 0; ride.face = -ride.dir; }
      return;
    }
    if (ride.phase === "swim") {
      // Swims back out to his spot, waits there, and paddles into the next
      // wave. He stays until he's caught one.
      const t = ride.t;
      const caught = ride.next && ride.next === wave;
      if (caught && V2.x > .5) {
        // Up on his feet as it breaks.
        const from = { x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw };
        newRide();
        ride.phase = "ride";
        ride.t = 0;
        ride.waveT = ride.hello ? .0001 : -1;
        ride.from = from;
        return;
      }
      const half = 2.6 * Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect;
      // His spot: out on his side, where the peaks come up.
      const side = Math.sign(ride.x) || ride.dir;
      const tx = caught ? wave.x0 + Math.sign(wave.x0) * .05 : side * .42 * half;
      const dx = tx - ride.x;
      const paddle = caught || t > 1.2;
      const speed = paddle ? .15 : .08;
      ride.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
      ride.z += (-2.6 - ride.z) * Math.min(1, dt * .4);
      const moving = Math.abs(dx) > .01;
      ride.moving = moving;
      if (moving) ride.face = Math.sign(dx);
      // A ring for each stroke.
      if (moving && clock > (ride.stroke ?? 0)) { ride.stroke = clock + .55 + Math.random() * .2; ripple(ride.x + (Math.random() - .5) * .04, ride.z + .02, .35); }
      const face = ride.face || ride.dir;
      const surf = swellAt(ride.x, ride.z);
      ride.y = surf;
      // Swimming to the board first, then lying on it and paddling. As the
      // wave comes up behind him he turns the nose for the beach.
      const near = caught && crestZ(ride.x) > ride.z - 1.2;
      const turn = near ? 1.05 : .25;
      ride.yaw += (-face * turn - ride.yaw) * Math.min(1, dt * 2.5);
      const bob = Math.sin(t * 2.6) * .003;
      if (paddle) {
        paddlePose(target, t * (moving || near ? 1 : .35));
        mirror(target, face);
        show(ride.x, surf + bob, ride.z, qA.setFromEuler(euler.set(0, ride.yaw, 0)), 1);
        // Slides the board under himself.
        runBoard(dt, ride.x, ride.z, true);
        qB.setFromEuler(euler.set(0, ride.yaw, 0));
        if (face < 0) qB.multiply(FLIP);
        loose.q.slerp(qB, Math.min(1, dt * 5));
        loose.p.y = surf + bob;
        board.position.copy(loose.p);
        board.quaternion.copy(loose.q);
      } else {
        swimPose(target, t);
        mirror(target, face);
        show(ride.x, surf + bob, ride.z, qA.setFromEuler(euler.set(0, ride.yaw * .5, 0)), 1);
        runBoard(dt, ride.x + face * SIZE * .35, ride.z - .015);
      }
      if (moving && Math.random() < dt * 6) emit(ride.x - face * SIZE * .6, surf, ride.z + .01, 0, .1 + Math.random() * .15, 0, .3 + Math.random() * .2);
      return;
    }
    if (ride.phase === "out") {
      // Straightening out: a bottom turn off the face, then he rides the
      // whitewater straight in towards us, growing as he comes, throws us a
      // bit of style on the way, and fades out before he reaches the glass.
      const OUT = 2.2;
      const t = ride.t;
      const k = Math.min(1, t / OUT);
      const turn = smooth(0, .32, k);
      // Heading in towards us, beside the name, arriving at the bottom of
      // the screen as he fades.
      const speed = ride.aimLen / (OUT * .78) * (.75 + .5 * smooth(.15, .6, k));
      // Steering for the spot all the way (until he is nearly on it).
      vB.copy(ride.target).sub(vA.set(ride.x, 0, ride.z));
      if (vB.length() > .12) ride.aim.lerp(vB.normalize(), Math.min(1, dt * 4)).normalize();
      // At first still running along the wave, then pointed at us.
      const vx = ride.dir * .12 * (1 - turn) + ride.aim.x * speed * turn;
      const vz = ride.aim.z * speed * turn + .1 * (1 - turn);
      ride.x += vx * dt;
      ride.z += vz * dt;
      const surf = swellAt(ride.x, ride.z);
      ride.y = surf;
      // The board points the way he goes (its nose is +x when he faces +x,
      // and -x when he faces -x).
      const heading = ride.dir > 0 ? Math.atan2(-vz, vx) : Math.atan2(vz, -vx);
      const yaw = ride.oyaw + (heading - ride.oyaw) * turn;
      ride.yaw = yaw;
      const roll = -ride.dir * .42 * Math.sin(turn * Math.PI);
      // Low through the turn, then up and loose.
      const crouch = .75 - .45 * smooth(.2, .4, k) + .3 * smooth(.8, 1, k);
      ridePose(target, crouch, t, .9 * (1 - turn), ride.seed);
      styleMove(target, ride.cheer, (k - .3) / .45, t);
      mirror(target, ride.dir);
      const opacity = 1 - smooth(.62, 1, k);
      show(ride.x, Math.max(0, surf) + .004, ride.z, qA.setFromEuler(euler.set(-.1 * (1 - turn), yaw, roll)), opacity);
      boardUnder();
      // Spray off the rail through the turn, a wake behind him after.
      if (Math.random() < dt * (turn < 1 ? 90 : 45) * opacity) {
        const side = ride.dir * (turn < 1 ? 1 : (Math.random() < .5 ? 1 : -1));
        emit(ride.x - vx * .05, Math.max(0, surf), ride.z - vz * .05, side * (.1 + Math.random() * .25), .1 + Math.random() * .3 * (1.4 - turn), -.05, .35 + Math.random() * .35);
      }
      if (k >= 1) { ride.phase = "gone"; hide(); }
      return;
    }
    hide();
  };

  let clock = 0;
  let unit = 1;
  const layout = ({ W, H, px }) => {
    unit = H;
    aspect = W / H;
    rainMaterial.uniforms.uHalf.value = Math.tan(THREE.MathUtils.degToRad(17.5)) * aspect * 1.15;
    scale.scale.setScalar(H);
    pointUniforms.uPx.value = px;
    // Half the view's width at each island's distance (FOV 35°).
    // On narrow screens the side islands move out to the edges, framing the name.
    const out = W / H < .8 ? 1.45 : 1;
    const xs = ISLANDS.map((island) => island.sx * (Math.abs(island.sx) > .3 ? out : 1) * -island.z * Math.tan(THREE.MathUtils.degToRad(17.5)) * W / H);
    uIx.value.set(xs[0], xs[1], xs[2]);
    islandMeshes.forEach((mesh, index) => { mesh.position.x = xs[index]; });
    // The sun and moon: radius about 0.42 of the screen's height on wide
    // screens, so the top rises above the name like a halo; narrower on tall
    // screens.
    const viewH = 2 * -SUN_Z * Math.tan(THREE.MathUtils.degToRad(17.5));
    const radius = viewH * .38 * Math.min(1, Math.max(.6, (W / H) / 1.25));
    bodyR = radius;
    // Keep their pixels about the same size on screen whatever the size.
    const pix = Math.max(16, Math.round(radius / viewH * H / 8));
    [[sun, sunMaterial], [moon, moonMaterial]].forEach(([mesh, material]) => {
      mesh.scale.setScalar(radius);
      material.uniforms.uPix.value = pix;
    });
    // The clouds' plane: across the whole view at its distance, from the sea up.
    const cloudH = 10;
    const cloudW = 2 * -CLOUD_Z * Math.tan(THREE.MathUtils.degToRad(17.5)) * (W / H) * 1.1 + 2;
    clouds.scale.set(cloudW, cloudH, 1);
    clouds.position.set(0, cloudH / 2, CLOUD_Z);
    cloudMaterial.uniforms.uSize.value.set(cloudW, cloudH);
    applySky();
  };
  // sea: 0 hidden → 1 shown; floorY: sea level (world y); sky: 0 day … 1 night.
  const update = (sea, dt, floorY, sky = 1) => {
    group.visible = sea > .002;
    if (!group.visible) { setRain(0); return; }
    if (sky !== night) { night = sky; applySky(); }
    seaLevel = Math.min(1, sea);
    clock += dt * (calm ? .25 : 1);
    uTime.value = clock;
    // With reduced motion the sea stays calm: no breakers.
    if (!calm) runWaves(Math.min(dt, .05));
    lip.visible = W2.y > 0;
    if (!calm) runSurfer(Math.min(dt, .05), wave ? (clock - wave.t0) / wave.span : 1);
    if (!calm) runWake();
    runSpray(Math.min(dt, .05));
    if (!calm) runImpact(Math.min(dt, .05));
    const nightK = pointUniforms.uNight.value;
    if (!calm) sleigh.update(Math.min(dt, .05), aspect, seaLevel, nightK);
    birdDay.value = 1 - nightK;
    if (!calm) birds.update(Math.min(dt, .05), aspect, weather.rain > .2 ? 0 : 1 - nightK, seaLevel);
    if (!calm) runWeather(Math.min(dt, .05));
    uA.value = sea;
    group.position.y = floorY;
    // Eye height above the water, in the ocean's units (× H).
    oceanMaterial.uniforms.uEye.value = Math.max(.02, -floorY / unit);
  };
  const dispose = () => {
    oceanGeometry.dispose();
    oceanMaterial.dispose();
    islandGeometry.dispose();
    islandMaterial.dispose();
    sunGeometry.dispose();
    sunMaterial.dispose();
    moonMaterial.dispose();
    rainGeometry.dispose();
    rainMaterial.dispose();
    boltCore.geometry.dispose();
    boltGlow.geometry.dispose();
    boltCoreMaterial.dispose();
    boltGlowMaterial.dispose();
    setRain(0);
    cloudGeometry.dispose();
    cloudMaterial.dispose();
    surferRig.dispose();
    sleigh.dispose();
    birds.dispose();
    glow.geometry.dispose();
    glowMaterial.dispose();
    palmGeometry.dispose();
    palmMaterial.dispose();
    reflection.material.dispose();
    tipGeometry.dispose();
    tipMaterial.dispose();
    moteGeometry.dispose();
    moteMaterial.dispose();
    lipGeometry.dispose();
    lipMaterial.dispose();
    sprayGeometry.dispose();
    impactGeometry.dispose();
    impactMaterial.dispose();
    sprayMaterial.dispose();
  };
  const setPixelRatio = (px) => { pointUniforms.uPx.value = px; };
  // The wash layer: wanted while a giant is at or past the name, or its
  // water is still flying; and switched on for its draw.
  const washOn = () => !!(group.visible && ((wave?.giant && W2.y > .005 && W2.x > NAME_Z - .4) || impactAlive));
  const setOverlay = (on, bufH) => {
    oceanMaterial.uniforms.uOverlay.value = on ? 1 : 0;
    if (bufH) impactMaterial.uniforms.uBufH.value = bufH;
  };
  // (Dev: rain now, and a strike.)
  const rainNow = () => {
    if (calm) return false;
    weather.phase = "rain";
    weather.left = 120;
    return true;
  };
  // (Dev: a giant now.)
  const giant = () => {
    if (calm) return false;
    wave = null;
    startWave(false, true);
    return true;
  };
  return { group, layout, update, setPixelRatio, washOn, setOverlay, summon, giant, rainNow, strike: () => strike(true), weather: () => weather, dispose };
}
