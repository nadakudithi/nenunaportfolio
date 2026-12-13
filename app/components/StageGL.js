import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createJourney } from "./Journey";
import { createMazeJourney } from "./MazeJourney";
import { createShore } from "./Shore";
import { createDancer } from "./Dancer";
import { createPeeker } from "./Peeker";
import { isEnabled as soundOn } from "./sfx";

/*
  The stage's WebGL layer.

  Everything is measured in CSS pixels: the camera sits exactly far enough back
  that one world unit at depth D equals one pixel on screen, so the record can
  hand off to the DOM portrait without a seam.

  Objects that must stay framed (record, disco ball, beams) ride on the camera;
  only the dance floor lives in the world, so pitching the camera is a real tilt
  that drops the floor out of view and brings it back for the finale.

  page.js tweens the numbers in `p` from its scroll timeline.
*/

const FOV = 35;
const INK = "#0a070e";
const PAPER = "#edebe6";
const BLUE = "#ff4f9a";
const RED = "#ff6a3d";

const HASH = /* glsl */ `
  float hash1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
  float hash2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

// Reflections thrown by a turning mirror ball: they all sweep the same way.
// Where each spot is and how bright it flickers is worked out once per frame on
// the CPU (see updateSpots); the shaders only measure distance to each one.
const SPOT_COUNT = 34;
const SPOTS = /* glsl */ `
  uniform vec4 uSpotA[${SPOT_COUNT}];
  uniform vec3 uSpotT[${SPOT_COUNT}];
  vec3 discoSpots(vec2 uv, float aspect, float count){
    vec3 acc = vec3(0.);
    for (int i = 0; i < ${SPOT_COUNT}; i++) {
      if (float(i) >= count) break;
      vec4 spot = uSpotA[i];
      vec2 d = (uv - spot.xy) * vec2(aspect * .8, 1.);
      acc += uSpotT[i] * smoothstep(spot.z, spot.z * .2, length(d)) * spot.w;
    }
    return acc;
  }
`;
const spotHash = (n) => { const v = Math.sin(n * 91.345) * 47453.5453; return v - Math.floor(v); };
const spotSeeds = Array.from({ length: SPOT_COUNT }, (_, i) => {
  const sz = spotHash(i * 7.3 + 4.1);
  return { i, sx: spotHash(i * 1.71 + .3), sy: spotHash(i * 3.17 + 1.9), sz, tint: sz < .18 ? [.55, .62, 1] : sz > .86 ? [1, .55, .68] : [1, 1, 1] };
});

function makeLabelTexture(fontFamily) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const c = size / 2;
  g.save();
  g.beginPath();
  g.arc(c, c, c, 0, Math.PI * 2);
  g.clip();
  if (g.createConicGradient) {
    const conic = g.createConicGradient(200 * Math.PI / 180, c, c);
    [["#ff4f9a", 0], ["#ffc69e", .25], ["#ff8ac0", .5], ["#6d2a9c", .75], ["#ff4f9a", 1]].forEach(([color, stop]) => conic.addColorStop(stop, color));
    g.fillStyle = conic;
  } else {
    g.fillStyle = BLUE;
  }
  g.fillRect(0, 0, size, size);
  // Paper grain.
  const grain = g.getImageData(0, 0, size, size);
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = (Math.random() - .5) * 14;
    grain.data[i] += n; grain.data[i + 1] += n; grain.data[i + 2] += n;
  }
  g.putImageData(grain, 0, 0);
  g.strokeStyle = "rgba(255,255,255,.22)";
  g.lineWidth = 3;
  g.beginPath(); g.arc(c, c, c * .92, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(10,10,15,.18)";
  g.beginPath(); g.arc(c, c, c * .3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#0a0a0f";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `600 ${size * .062}px ${fontFamily}`;
  if ("letterSpacing" in g) g.letterSpacing = size * .015 + "px";
  g.fillText("SRI HARSHA", c, c - size * .28);
  g.globalAlpha = .7;
  g.font = `500 ${size * .042}px ${fontFamily}`;
  g.fillText("SIDE A · 33⅓", c, c + size * .28);
  g.globalAlpha = 1;
  // Spindle hole.
  g.fillStyle = "#0b0b0e";
  g.beginPath(); g.arc(c, c, size * .075, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e9e8e3";
  g.beginPath(); g.arc(c, c, size * .045, 0, Math.PI * 2); g.fill();
  g.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeEnvironment(renderer) {
  // A dark club with a few hard lights: what the mirror tiles reflect.
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .026, .05), side: THREE.BackSide })));
  const lamp = (color, x, y, z, w, h = w) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    env.add(mesh);
  };
  lamp(new THREE.Color(5, 5, 5), -14, 18, 26, 4);
  lamp(new THREE.Color(4, 4, 4.3), 22, 10, 18, 3);
  lamp(new THREE.Color(6, 1.3, 4.6), -30, -4, 4, 5, 9);
  lamp(new THREE.Color(1.1, 4.6, 4.4), 26, -10, -18, 6);
  lamp(new THREE.Color(7.5, 3, 1.2), 6, 24, -26, 5);
  lamp(new THREE.Color(6, 1.4, 2.4), -18, -20, -20, 4);
  lamp(new THREE.Color(.7, .28, .55), 0, -40, 0, 60, 60);
  lamp(new THREE.Color(5, 5, 5), 0, 40, 10, 3);
  lamp(new THREE.Color(.66, .52, .5), 0, 30, 30, 40, 22);
  lamp(new THREE.Color(.5, .3, .42), 0, 0, 45, 60, 14);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, y = ((i * 37) % 26) / 26 * 60 - 30;
    const tone = i % 5 === 0 ? new THREE.Color(1.2, 4.4, 4.2) : i % 7 === 0 ? new THREE.Color(5, 1.4, 3.2) : new THREE.Color(4, 4, 4.2);
    lamp(tone, Math.cos(a) * 40, y, Math.sin(a) * 40, 1.4);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0);
  pmrem.dispose();
  env.traverse((child) => {
    child.geometry?.dispose();
    child.material?.dispose();
  });
  return target;
}

// scenery: "shore" (digital ocean and palms behind the name) or "record".
export function createStageGL(canvas, { intro = "maze", scenery = intro === "trace" ? "record" : "shore", onSplash, onWeather, nameShape, deck: deckApi = null, shout: shoutEl = null } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  if (!renderer.getContext()) return null;

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const maxRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.3 : 1.5);
  renderer.setPixelRatio(maxRatio);
  // Resolution the scene is drawn at. The canvas always stays at maxRatio; on a
  // slow GPU only the effects pipeline drops (see watchSpeed).
  let ratio = maxRatio;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(INK, 1);

  // Numbers the scroll timeline drives.
  const p = {
    paper: 0,          // 0 ink → 1 paper
    glow: 1,           // horizon glow
    pointer: 1,        // cursor light on the background
    spots: .2,        // disco reflections on the walls
    pitch: .038,       // camera tilt (radians, + looks up)
    floorH: .2,       // camera height above the floor (× H)
    floorA: 1,
    recDepth: 3.2,     // record distance (× D)
    recY: .07,         // record centre below screen centre (× H)
    recScale: .78,
    recTilt: -.12,     // lean back (radians)
    recA: 1,
    recSheen: 1,
    discoY: -.42,      // ball offset from its rest spot (× H, + down)
    discoA: 1,
    rays: 0,
    dust: .25,
    bloom: .95,
    parallax: 1,
    reelA: 0,          // the film drum
    reelX: 0,          // strip position at screen centre (px along the strip)
    reelBend: 0,       // 0 flat → 1 wrapped round the drum
    reelVel: 0,        // scroll speed, −1…1
    tint: 0,           // how much the playing clip lights the room
    workA: 0,          // the record crate
    workX: 0,          // crate centre, px from screen centre
    workF: -1,         // which sleeve is pulled out (fractional while flipping)
    encore: 0,         // how much the room dances to the contact turntable
    party: 0,          // the finale: text ring round the ball, lasers
    tiles: .85,        // light-up dance-floor tiles (every chapter with a floor)
    deckA: 0,          // the 3D turntable on the contact floor
    discoS: 1,         // mirror ball size multiplier
    // The hero → intro journey (see Journey.js).
    jGrow: 0, jBall: 0, jPlane: 0, jTrace: 0, jOrbit: 0, jFollow: 0, jCamZ: 2, jSink: 0, jReveal: 0, jFull: 0, jFill: 0, jZoom: 0, jRise: 0,
    // The maze intro: jPull scales the chase camera back out (1 → 0) and jHand
    // hands over to the page photo (0 → 1). Only the scroll timeline drives
    // these; the real-time drop drives jFollow and jPlane.
    jPull: 1, jHand: 0,
    sea: 0             // the digital ocean and palms (see Shore.js)
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 4, 1);
  scene.add(camera);

  const envTarget = makeEnvironment(renderer);
  const env = envTarget.texture;

  const color = (hex) => new THREE.Color(hex);
  const spotA = spotSeeds.map(() => new THREE.Vector4());
  const spotT = spotSeeds.map((seed) => new THREE.Vector3(...seed.tint));
  const updateSpots = (time) => {
    spotSeeds.forEach(({ i, sx, sy, sz }, index) => {
      const x = sx + time * (.028 + .01 * sz);
      spotA[index].set((x - Math.floor(x)) * 1.5 - .25, .06 + sy * .9, .012 + sz * .02, .55 + .45 * Math.sin(time * (1.3 + sz * 2) + i * 2.1));
    });
  };
  const shared = {
    uSpotA: { value: spotA },
    uSpotT: { value: spotT },
    uTime: { value: 0 },
    uInk: { value: color(INK) },
    uPaperC: { value: color(PAPER) },
    uBlue: { value: color(BLUE) },
    uRed: { value: color(RED) },
    // The song's room: how much of it (0…1) and its third colour.
    uSongK: { value: 0 },
    uSongC: { value: color(BLUE) }
  };

  // ---- Background: ink ↔ paper, horizon glow, wall reflections, grain ------
  const bgMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...shared,
      uRes: { value: new THREE.Vector2(1, 1) },
      uPaper: { value: 0 },
      uGlow: { value: 1 },
      uSpots: { value: 0 },
      uPointerA: { value: 1 },
      uPointer: { value: new THREE.Vector2(.5, .5) },
      uHorizon: { value: .44 },
      uTint: { value: color(BLUE) },
      uTintA: { value: 0 },
      uNight: { value: 0 },
      uStorm: { value: 0 },   // the hero's rain (Shore.js): an overcast
      uFlash: { value: 0 }    // …and its lightning
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uPaper, uGlow, uSpots, uPointerA, uHorizon, uTintA, uNight, uSongK, uStorm, uFlash;
      uniform vec2 uRes, uPointer;
      uniform vec3 uInk, uPaperC, uBlue, uRed, uTint, uSongC;
      varying vec2 vUv;
      ${HASH}
      ${SPOTS}
      void main(){
        vec2 uv = vUv;
        float aspect = uRes.x / uRes.y;
        float ink = 1. - uPaper;
        // Over the sea (uNight) the ink turns to a deep night blue.
        vec3 col = mix(mix(uInk, vec3(.0016, .0022, .0085), uNight), uPaperC, uPaper);

        // Glow sitting on the horizon, cooler in the middle, warmer at the sides
        // (at night: moonlit blue in the middle, violet at the sides).
        vec2 g = vec2((uv.x - .5) * aspect, uv.y - uHorizon);
        float glow = exp(-(g.x * g.x * 1.4 + g.y * g.y * 40.) * 2.4);
        float wide = exp(-(g.x * g.x * .3 + g.y * g.y * 18.) * 2.);
        vec3 gIn = mix(uBlue, vec3(.45, .62, 1.), uNight), gOut = mix(uRed, vec3(.42, .25, .95), uNight);
        col += (gIn * .13 * glow + mix(gIn, gOut, smoothstep(.1, .9, abs(g.x))) * .035 * wide) * uGlow * ink;
        // Sunset sky: orange on the horizon, pink above it, night purple higher up.
        // At night: a pale haze on the horizon under indigo, then deep blue.
        float sky = uv.y - uHorizon;
        vec3 sunset = mix(uRed, uBlue, smoothstep(.0, .14, sky));
        sunset = mix(sunset, mix(vec3(.32, .1, .42), uSongC * .4, uSongK), smoothstep(.14, .5, sky));
        // (Linear values: the output pass brightens them into sRGB.)
        vec3 night = mix(vec3(.16, .26, .9), vec3(.06, .035, .38), smoothstep(.0, .12, sky));
        night = mix(night, vec3(.006, .01, .08), smoothstep(.12, .5, sky));
        sunset = mix(sunset, night, uNight);
        float sunsetA = smoothstep(-.02, .015, sky) * exp(-max(sky, 0.) * mix(3.2, 4., uNight)) * (.75 + .25 * exp(-g.x * g.x * 2.));
        col += sunset * .2 * sunsetA * uGlow * ink;

        // Stars: a fixed field above the horizon, rising and setting with it,
        // each twinkling at its own pace; thinner down in the horizon haze.
        if (uNight > .001 && sky > 0.) {
          vec2 sp = vec2((uv.x - .5) * aspect, sky) * 90.;
          vec2 sc = floor(sp);
          float sh = hash2(sc);
          if (sh > .955) {
            vec2 so = vec2(hash2(sc + 7.1), hash2(sc + 3.7)) * .7 + .15;
            float sd = length(sp - sc - so);
            float big = step(.993, sh);
            float tw = .55 + .45 * sin(uTime * (1.2 + hash2(sc + 1.3) * 3.) + sh * 40.);
            float star = exp(-sd * sd * mix(26., 9., big)) * tw * (.35 + .65 * hash2(sc + 9.2));
            vec3 sCol = mix(vec3(.75, .85, 1.), vec3(1., .85, .95), step(.5, hash2(sc + 4.4)));
            col += sCol * star * mix(.32, .8, big) * smoothstep(.02, .14, sky) * uNight * ink;
          }
          // Now and then a shooting star streaks down across the sky.
          float sn = floor(uTime / 7.);
          float sk = fract(uTime / 7.) * 7.;
          if (sk < .7) {
            vec2 s0 = vec2((hash1(sn) - .5) * aspect * .9, .22 + hash1(sn + 3.) * .3);
            vec2 sdir = normalize(vec2(hash1(sn + 5.) > .5 ? 1. : -1., -.42));
            vec2 head = s0 + sdir * sk * .55;
            vec2 rel = vec2((uv.x - .5) * aspect, sky) - head;
            float along = -dot(rel, sdir);
            float across = abs(rel.x * sdir.y - rel.y * sdir.x);
            float tail = step(0., along) * exp(-along * 9.) * exp(-across * across * 6e5);
            col += vec3(.85, .92, 1.) * tail * sin(sk / .7 * 3.1416) * .9 * uNight * ink;
          }
        }

        // Cursor light.
        vec2 pd = (uv - uPointer) * vec2(aspect, 1.);
        col += uBlue * .07 * exp(-dot(pd, pd) * 16.) * uPointerA * ink;

        // Light spilling off the clip that's playing.
        vec2 td = vec2((uv.x - .5) * aspect, uv.y - .5);
        col += uTint * (.05 * exp(-(td.x * td.x * .9 + td.y * td.y * 4.) * 1.5) + .007 * exp(-(td.x * td.x * .25 + td.y * td.y))) * uTintA * ink;

        // Mirror-ball reflections: bright on ink, a soft warm dapple on paper.
        if (uSpots > .001) col += discoSpots(uv, aspect, mix(34., 18., uPaper)) * uSpots * mix(.09, .035, uPaper) * mix(vec3(1.), vec3(1., .93, .82), uPaper);

        // Rain: a heavy overcast dims the sky; lightning lights it up.
        col = mix(col, col * .5 + vec3(.008, .008, .014) * ink, uStorm * .85);
        col += vec3(.42, .4, .62) * uFlash * (.3 + .7 * smoothstep(-.05, .2, uv.y - uHorizon)) * ink;

        // Vignette and grain.
        float v = length((uv - .5) * vec2(aspect * .8, 1.));
        col *= 1. - mix(.55, .08, uPaper) * smoothstep(.35, 1.1, v);
        col += (hash2(uv * uRes + fract(uTime * 7.) * 400.) - .5) * mix(.0035, .05, uPaper);
        gl_FragColor = vec4(max(col, 0.), 1.);
      }
    `
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMaterial);
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  scene.add(bg);

  // ---- Dance floor (world space) -------------------------------------------
  const floorMaterial = new THREE.ShaderMaterial({
    transparent: true,
    // No depth: the floor is a backdrop; things riding the camera (the deck on
    // the contact floor sits geometrically "below" it) always stand on top.
    depthWrite: false,
    uniforms: {
      ...shared,
      uA: { value: 1 },
      uCell: { value: 100 },
      uFar: { value: 10000 },
      uSpots: { value: 0 },
      uPool: { value: new THREE.Vector3(0, 0, 0) },
      uTint: { value: color(BLUE) },
      uTintA: { value: 0 },
      uTintZ: { value: 1000 },
      uTiles: { value: 0 },
      uBeat: { value: 0 },
      uPartyT: { value: 0 },
      uTone: { value: color(BLUE) }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uA, uCell, uFar, uSpots, uTintA, uTintZ, uTiles, uBeat, uPartyT;
      uniform vec3 uInk, uBlue, uRed, uPool, uTint, uTone, uSongC;
      uniform float uSongK;
      varying vec3 vWorld;
      ${HASH}
      ${SPOTS}
      void main(){
        float dist = length(vWorld.xz);
        vec2 q = vWorld.xz / uCell;
        q.y += uTime * .35;
        vec2 w = fwidth(q);
        vec2 grid = abs(fract(q - .5) - .5) / max(w, 1e-4);
        float line = 1. - min(min(grid.x, grid.y) / 1.1, 1.);
        float near = exp(-dist / (uCell * 16.));
        float lod = 1. - smoothstep(.18, .5, max(w.x, w.y));
        vec3 col = uInk * .6;
        col += uBlue * line * lod * (.035 + .34 * near);

        // Light-up dance floor: tiles flick on in random sets and diagonal
        // chases; with music the sets change on the beat.
        if (uTiles > .001) {
          vec2 cell = floor(q);
          vec2 d = abs(fract(q) - .5);
          float h = hash2(cell * 1.7 + 3.1);
          float tick = floor(uPartyT * 2.);
          float pick = hash2(cell + tick * 17.31);
          float on = step(.8 - uBeat * .2, pick);
          float chase = smoothstep(.6, 1., sin((cell.x * .7 + cell.y * .45) - uPartyT * 2.6));
          float lit = max(on, chase * .75);
          float box = 1. - smoothstep(.4, .47, max(d.x, d.y));
          float inner = 1. - max(d.x, d.y) * 1.1;
          vec3 tileCol = h < .26 ? uBlue * 1.5 : h < .46 ? mix(vec3(1., .42, .12), uRed, uSongK) : h < .62 ? mix(vec3(.12, .85, .8), uSongC, uSongK) : h < .8 ? uTone * 1.2 : mix(vec3(.62, .28, 1.), uBlue * 1.2, uSongK);
          float lodT = 1. - smoothstep(.22, .6, max(w.x, w.y));
          col += tileCol * lit * box * inner * lodT * uTiles * (.12 + .55 * near) * (.75 + uBeat * .9);
          col += tileCol * box * .025 * lodT * uTiles * near;
        }

        // Light pooling where the record stands.
        vec2 pd = (vWorld.xz - uPool.xy) / vec2(uCell * 4.5, uCell * 7.);
        col += mix(uBlue, uRed, .25) * .16 * exp(-dot(pd, pd)) * uPool.z;

        // The film's light on the floor in front of the drum.
        vec2 td = (vWorld.xz - vec2(0., -uTintZ)) / vec2(uCell * 9., uCell * 5.);
        col += uTint * .14 * exp(-dot(td, td)) * uTintA;

        // Ball reflections skating across the floor.
        vec2 fuv = vec2(vWorld.x / (uCell * 30.) + .5, fract(-vWorld.z / (uCell * 26.)));
        if (uSpots > .001) col += discoSpots(fuv, 1., 24.) * uSpots * .12 * near;

        float fade = 1. - smoothstep(uFar * .04, uFar * .7, dist);
        gl_FragColor = vec4(col, uA * fade);
      }
    `
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -5;
  scene.add(floor);

  // ---- The surfer, off duty: dancing at the back of the contact floor -------
  // (He works the deck himself, through the page's controls, when nobody
  // puts anything on.)
  const dancer = createDancer({ calm, onDeck: (action, index) => {
    const api = deckApi?.current;
    if (action === "load") api?.load(index);
    else if (action === "drop") api?.drop(index);
    else if (action === "volume") api?.setVolume(index);
  } });
  dancer.group.traverse((o) => { o.renderOrder = -2; });
  scene.add(dancer.group);
  let dancerKick = false;
  // The same guy, sneaking about the chapters between the hero and contact:
  // peeking in from the edges of the screen (Peeker.js).
  // He gets a canvas of his own, over the page (the revealed intro photo,
  // the text…) rather than under it in the room; the neon glow there comes
  // from CSS, not the bloom. Only drawn while he's out.
  const peeker = calm ? null : createPeeker();
  let peekView = null;
  if (peeker) {
    const peekCanvas = document.createElement("canvas");
    peekCanvas.className = "st-peek";
    peekCanvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(peekCanvas);
    const peekRenderer = new THREE.WebGLRenderer({ canvas: peekCanvas, antialias: true, alpha: true });
    peekRenderer.setPixelRatio(maxRatio);
    peekRenderer.setClearColor(0x000000, 0);
    const peekScene = new THREE.Scene();
    const peekCamera = new THREE.PerspectiveCamera(FOV, 1, 1, 10);
    peekScene.add(peekCamera);
    peekCamera.add(peeker.root);
    peekView = { canvas: peekCanvas, renderer: peekRenderer, scene: peekScene, camera: peekCamera, shown: false };
  }
  // What he wears in each (Surfer.js's outfits).
  const PEEK_DRESS = { intro: "gent", gallery: "movie", work: "dj", about: "tourist" };
  let peekChapter = "";
  // The contact dancer puts on DJ headphones while a record plays.
  let djOn = false;
  let peekHover = false;

  // ---- The digital shore (world space) ---------------------------------------
  const shore = scenery === "shore" ? createShore({ calm, coarse, camera, nameShape: () => nameShape?.(), onSplash: (event) => onSplash?.(event), onWeather: (event) => onWeather?.(event) }) : null;
  // The hero sky: 0 day (a sunset) … 1 night (a moonrise). setSky moves it to
  // the other over SKY_TIME seconds, in real time (not with the scroll).
  const SKY_TIME = calm ? 1.2 : 3.4;
  let sky = 1;
  let skyTarget = 1;
  if (shore) scene.add(shore.group);

  // ---- The record (rides the camera) ---------------------------------------
  const recordRig = new THREE.Group();     // position / scale / tilt
  const recordSpin = new THREE.Group();    // spins about the disc axis
  recordRig.add(recordSpin);
  camera.add(recordRig);

  const grooveMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      ...shared,
      uOpacity: { value: 1 },
      uSheen: { value: 1 },
      uLight: { value: -.7 },
      uCenter: { value: new THREE.Vector3() },
      uAxisX: { value: new THREE.Vector3(1, 0, 0) },
      uAxisY: { value: new THREE.Vector3(0, 1, 0) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main(){
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uSheen, uLight, uTime;
      uniform vec3 uCenter, uAxisX, uAxisY;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main(){
        vec2 pq = vUv * 2. - 1.;
        float r = length(pq);
        // Angle measured in the non-spinning frame so the sheen stays put.
        vec3 d = vWorld - uCenter;
        float phiX = dot(d, uAxisX);
        float phi = atan(dot(d, uAxisY), abs(phiX) < 1e-5 ? 1e-5 : phiX);

        float fw = fwidth(r) * 1400.;
        float fine = mix(.5, .5 + .5 * sin(r * 1400.), 1. - smoothstep(.6, 2.2, fw));
        float wobble = .5 + .5 * sin(r * 170. + 1.3);
        float gaps = 0.;
        gaps += smoothstep(.007, 0., abs(r - .5));
        gaps += smoothstep(.006, 0., abs(r - .61));
        gaps += smoothstep(.007, 0., abs(r - .71));
        gaps += smoothstep(.006, 0., abs(r - .8));
        gaps += smoothstep(.008, 0., abs(r - .89));
        float lead = smoothstep(.945, .955, r) * (1. - smoothstep(.975, .985, r));

        float a = abs(cos(phi - uLight));
        float sheen = pow(a, 90.) * .5 + pow(a, 14.) * .05 + pow(a, 2.) * .005;
        float grooves = mix(.7, 1.2, fine) * mix(.85, 1.1, wobble) * (1. - gaps * .7);
        vec3 tint = mix(vec3(1., .84, .76), vec3(1., .7, .86), smoothstep(.5, .95, r));
        vec3 col = vec3(.005, .005, .007) + vec3(.003) * wobble;
        col += tint * sheen * grooves * uSheen * smoothstep(.36, .5, r);
        col += vec3(.03, .033, .05) * (gaps + lead * .6) * (.2 + pow(a, 4.) * 1.5);
        col += vec3(.1, .105, .13) * smoothstep(.982, .996, r) * (.4 + pow(a, 3.));
        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });
  const sideMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.01, .01, .013), transparent: true });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .012, 160, 1), [sideMaterial, grooveMaterial, grooveMaterial]);
  disc.rotation.x = Math.PI / 2;
  disc.renderOrder = 1;
  recordSpin.add(disc);
  const labelMaterial = new THREE.MeshBasicMaterial({ transparent: true, color: new THREE.Color(.92, .92, .92) });
  const label = new THREE.Mesh(new THREE.CircleGeometry(.18, 96), labelMaterial);
  label.position.z = .0065;
  label.renderOrder = 2;
  recordSpin.add(label);
  let labelFont = "";

  // ---- The ball that traces the portrait ------------------------------------
  // Two takes on the hero → intro journey: a neon trace, or a maze.
  const journey = (intro === "trace" ? createJourney : createMazeJourney)({ renderer, env, calm, coarse, ratio: () => ratio });
  camera.add(journey.group);
  // Where the mirror ball hangs, so the journey can take it off its string.
  const discoInfo = { pos: new THREE.Vector3(), r: 1, turn: 0 };

  // ---- Mirror ball (rides the camera) --------------------------------------
  const discoRig = new THREE.Group();
  const ball = new THREE.Group();
  discoRig.add(ball);
  camera.add(discoRig);

  const rows = coarse ? 16 : 22;
  const normals = [];
  for (let i = 0; i < rows; i++) {
    const lat = -Math.PI / 2 + (i + .5) / rows * Math.PI;
    const count = Math.max(5, Math.round(rows * 2 * Math.cos(lat)));
    for (let j = 0; j < count; j++) {
      const lon = (j + (i % 2) * .5) / count * Math.PI * 2;
      normals.push(new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)));
    }
  }
  const tile = Math.PI / rows * .9;
  const tileMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .13, envMap: env, envMapIntensity: 1.5, transparent: true });
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(tile, tile, tile * .18), tileMaterial, normals.length);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  normals.forEach((normal, index) => {
    dummy.position.copy(normal);
    dummy.lookAt(normal.clone().multiplyScalar(2));
    dummy.updateMatrix();
    tiles.setMatrixAt(index, dummy.matrix);
    const roll = Math.random();
    if (roll < .12) tint.setRGB(.62, .68, 1);
    else if (roll < .2) tint.setRGB(1, .66, .78);
    else tint.setScalar(.72 + Math.random() * .28);
    tiles.setColorAt(index, tint);
  });
  ball.add(tiles);
  const coreMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.006, .006, .01), transparent: true });
  const core = new THREE.Mesh(new THREE.SphereGeometry(.97, 32, 16), coreMaterial);
  ball.add(core);

  const wireMaterial = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, metalness: 1, roughness: .35, envMap: env, transparent: true });
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8), wireMaterial);
  discoRig.add(wire);

  // Glints: star flashes pinned to tiles, only when facing us.
  const glintCount = coarse ? 10 : 16;
  const glintPositions = new Float32Array(glintCount * 3);
  const glintSeeds = new Float32Array(glintCount);
  for (let i = 0; i < glintCount; i++) {
    const normal = normals[Math.floor(Math.random() * normals.length)];
    glintPositions.set([normal.x * 1.02, normal.y * 1.02, normal.z * 1.02], i * 3);
    glintSeeds[i] = Math.random();
  }
  const glintGeometry = new THREE.BufferGeometry();
  glintGeometry.setAttribute("position", new THREE.BufferAttribute(glintPositions, 3));
  glintGeometry.setAttribute("seed", new THREE.BufferAttribute(glintSeeds, 1));
  const glintMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    // uClock: the glints' own time (it runs faster with a bright song playing);
    // uColor/uTintA: the song's colour on them.
    uniforms: { ...shared, uSize: { value: 40 }, uA: { value: 1 }, uClock: { value: 0 }, uColor: { value: new THREE.Color(1, 1, 1) }, uTintA: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uClock, uSize;
      varying float vPulse;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * position);
        float facing = smoothstep(.15, .6, dot(n, normalize(-mv.xyz)));
        float phase = fract(uClock * (.18 + seed * .22) + seed * 7.);
        vPulse = pow(max(0., sin(phase * 3.14159)), 14.) * facing;
        gl_PointSize = uSize * (.6 + seed * .7) * vPulse;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA, uTintA;
      uniform vec3 uColor;
      varying float vPulse;
      void main(){
        vec2 c = gl_PointCoord - .5;
        float core = exp(-dot(c, c) * 90.);
        float streak = exp(-abs(c.x) * 55.) * exp(-abs(c.y) * 5.) + exp(-abs(c.y) * 55.) * exp(-abs(c.x) * 5.);
        float a = (core * 1.4 + streak * .9) * vPulse * uA;
        // White at the heart, the song's colour in the streaks.
        vec3 col = mix(vec3(1., .97, .95), uColor, uTintA * (.35 + .65 * (1. - core)));
        gl_FragColor = vec4(col * a * 1.15, a);
      }
    `
  });
  const glints = new THREE.Points(glintGeometry, glintMaterial);
  glints.frustumCulled = false;
  ball.add(glints);

  // Beams of light falling from the ball.
  const beamColors = [color("#ffffff"), color(BLUE), color("#ff9a3d"), color("#ffd2b0"), color(BLUE)];
  const beams = beamColors.map((beamColor, index) => {
    const pivot = new THREE.Group();
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: beamColor }, uA: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main(){
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uA;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main(){
          float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
          float along = smoothstep(0., .85, vUv.y) * (1. - smoothstep(.96, 1., vUv.y) * .6);
          gl_FragColor = vec4(uColor * core * along * uA * .16, 1.);
        }
      `
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), material);
    pivot.add(cone);
    pivot.userData = { cone, material, angle: (index - 2) * .36, seed: index * 1.7, base: beamColor.clone() };
    discoRig.add(pivot);
    return pivot;
  });

  // Dust in the air, visible where light is.
  const dustCount = coarse ? 140 : 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) dustPositions.set([Math.random() - .5, Math.random() - .5, Math.random()], i * 3);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uBox: { value: new THREE.Vector3(1, 1, 1) }, uA: { value: 0 }, uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uPx;
      uniform vec3 uBox;
      varying float vTw;
      void main(){
        vec3 q = position;
        q.y = fract(q.y + .5 + uTime * (.006 + q.z * .01)) - .5;
        q.x += sin(uTime * .3 + q.z * 20.) * .02;
        vec3 world = vec3(q.x * uBox.x, q.y * uBox.y, -uBox.z * (.55 + q.z * .9));
        vec4 mv = modelViewMatrix * vec4(world, 1.);
        vTw = .5 + .5 * sin(uTime * 2. + q.z * 40.);
        gl_PointSize = (1.2 + q.z * 2.4) * uPx;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying float vTw;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, 0., d) * uA * (.35 + .65 * vTw);
        gl_FragColor = vec4(vec3(1., .88, .82) * a, a);
      }
    `
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  camera.add(dust);

  // ---- The party (contact chapter) -------------------------------------------
  // A ring of chrome type orbiting the ball, lasers fanning from the back of
  // the room, and glitter. p.party brings them in; music makes them dance.
  const PINK = "#ff9a3d";
  const makeRingTexture = (fontFamily) => {
    const canvas = document.createElement("canvas");
    canvas.width = 4096;
    canvas.height = 320;
    const g = canvas.getContext("2d");
    const chrome = g.createLinearGradient(0, 40, 0, 280);
    chrome.addColorStop(0, "#ffffff");
    chrome.addColorStop(.42, "#ffe3d1");
    chrome.addColorStop(.52, "#7a3d8f");
    chrome.addColorStop(.6, "#fff1e6");
    chrome.addColorStop(.82, "#ffb27a");
    chrome.addColorStop(1, "#ff9a3d");
    g.fillStyle = chrome;
    g.font = `600 214px ${fontFamily}`;
    g.textBaseline = "middle";
    // The text, then Phosphor's four-point star (fill weight), as one unit.
    const phrase = "LET’S TALK ";
    const star = new Path2D("M240,128a15.79,15.79,0,0,1-10.5,15l-63.44,23.07L143,229.5a16,16,0,0,1-30,0L89.94,166.06,26.5,143a16,16,0,0,1,0-30L89.94,89.94,113,26.5a16,16,0,0,1,30,0l23.07,63.44L229.5,113A15.79,15.79,0,0,1,240,128Z");
    const starSize = 150, gap = 56;
    const textWidth = g.measureText(phrase).width;
    const width = textWidth + starSize + gap;
    // Two copies, stretched to tile exactly across the canvas.
    g.save();
    g.scale(2048 / width, 1);
    for (const x of [0, width]) {
      g.fillText(phrase, x, 168);
      // Placed via the path (not the context) so the chrome gradient lines up.
      const placed = new Path2D();
      placed.addPath(star, new DOMMatrix().translate(x + textWidth, 168 - starSize / 2).scale(starSize / 256));
      g.fill(placed);
    }
    g.restore();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.wrapS = THREE.RepeatWrapping;
    return texture;
  };
  const ringMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uMap: { value: null }, uA: { value: 0 }, uBeat: { value: 0 }, uTone: { value: color(BLUE) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFace;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * normal);
        vFace = dot(n, normalize(-mv.xyz));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uA, uBeat;
      uniform vec3 uTone;
      varying vec2 vUv;
      varying float vFace;
      void main(){
        vec4 tex = texture2D(uMap, vec2(fract(vUv.x * 3.), vUv.y));
        float front = smoothstep(-.05, .35, vFace);
        vec3 col = tex.rgb;
        // The far side reads through, dim and coloured by the room.
        col = mix(uTone * .45 + col * .12, col * (.95 + uBeat * .35), front);
        float edge = smoothstep(0., .25, abs(vFace)) * .6 + .4;
        float a = tex.a * uA * mix(.5, 1., front) * edge;
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true), ringMaterial);
  ring.renderOrder = 3;
  discoRig.add(ring);
  let ringFont = "";
  let ringTurn = 0;

  const laserColors = [color(BLUE), color(PINK), color("#ffd2b0"), color(PINK), color(BLUE), color("#ffffff")];
  const laserGeometry = new THREE.PlaneGeometry(1, 1);
  laserGeometry.translate(0, .5, 0);
  const lasers = [];
  [-1, 1].forEach((side) => {
    laserColors.forEach((laserColor, index) => {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: laserColor.clone() }, uBase: { value: laserColor.clone() }, uA: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uA;
          varying vec2 vUv;
          void main(){
            float x = (vUv.x - .5) * 2.;
            float core = exp(-x * x * 90.);
            float glow = exp(-x * x * 6.) * .34;
            float along = smoothstep(0., .03, vUv.y) * pow(clamp(1. - vUv.y, 0., 1.), 1.6);
            float a = (core * 1.25 + glow) * along * uA;
            gl_FragColor = vec4(mix(uColor * 1.3, vec3(1.), core * .35) * a, a);
          }
        `
      });
      const mesh = new THREE.Mesh(laserGeometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.userData = { side, index, material, seed: index * 1.37 + (side > 0 ? 4.1 : 0) };
      camera.add(mesh);
      lasers.push(mesh);
    });
  });
  let laserClock = 0;

  // Glitter: bursts on cue (a record starts, the email is copied) and a slow
  // rain from the ball while music plays. Simulated on the CPU, in pixels.
  const GLITTER = coarse ? 220 : 420;
  const glitterPos = new Float32Array(GLITTER * 3);
  const glitterLife = new Float32Array(GLITTER);
  const glitterSeed = new Float32Array(GLITTER);
  const glitterVel = new Float32Array(GLITTER * 3);
  const glitterTone = new Float32Array(GLITTER * 3);
  const glitterSpan = new Float32Array(GLITTER);
  for (let i = 0; i < GLITTER; i++) glitterSeed[i] = Math.random();
  const glitterGeometry = new THREE.BufferGeometry();
  glitterGeometry.setAttribute("position", new THREE.BufferAttribute(glitterPos, 3).setUsage(THREE.DynamicDrawUsage));
  glitterGeometry.setAttribute("life", new THREE.BufferAttribute(glitterLife, 1).setUsage(THREE.DynamicDrawUsage));
  glitterGeometry.setAttribute("seed", new THREE.BufferAttribute(glitterSeed, 1));
  glitterGeometry.setAttribute("tone", new THREE.BufferAttribute(glitterTone, 3).setUsage(THREE.DynamicDrawUsage));
  const glitterMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uPx: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float life, seed;
      attribute vec3 tone;
      uniform float uTime, uPx;
      varying float vLife, vTw;
      varying vec3 vTone;
      void main(){
        vLife = life;
        vTone = tone;
        vTw = pow(.5 + .5 * sin(uTime * (9. + seed * 14.) + seed * 40.), 3.);
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = life <= 0. ? 0. : (5. + seed * 9.) * uPx * (.35 + .65 * vTw) * min(1., life * 3.);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vLife, vTw;
      varying vec3 vTone;
      void main(){
        vec2 c = gl_PointCoord - .5;
        float core = exp(-dot(c, c) * 60.);
        float star = exp(-abs(c.x) * 34.) * exp(-abs(c.y) * 4.) + exp(-abs(c.y) * 34.) * exp(-abs(c.x) * 4.);
        float a = (core + star * .8 * vTw) * clamp(vLife * 2., 0., 1.);
        gl_FragColor = vec4(mix(vTone, vec3(1.), core * .6) * a * 1.3, a);
      }
    `
  });
  const glitter = new THREE.Points(glitterGeometry, glitterMaterial);
  glitter.frustumCulled = false;
  glitter.renderOrder = 6;
  camera.add(glitter);
  let glitterNext = 0;
  let glitterLive = 0;
  const glitterPalette = [color("#ffffff"), color("#ffd2b0"), color(BLUE), color(PINK)];
  const spawnGlitter = (x, y, z, vx, vy, vz, life, tone) => {
    const i = glitterNext;
    glitterNext = (glitterNext + 1) % GLITTER;
    glitterPos.set([x, y, z], i * 3);
    glitterVel.set([vx, vy, vz], i * 3);
    glitterLife[i] = 1;
    glitterSpan[i] = life;
    const c = tone && Math.random() < .45 ? tone : glitterPalette[Math.floor(Math.random() * glitterPalette.length)];
    glitterTone.set([c.r, c.g, c.b], i * 3);
    glitterLive = Math.max(glitterLive, life + .2);
  };
  // Screen pixels → camera space at depth D (1 unit = 1 px there).
  const burst = (sx, sy, { count = 120, power = 1 } = {}) => {
    if (calm) count = Math.round(count * .3);
    const { W, H, D } = view;
    const tone = music.hasTone ? music.tone : null;
    for (let n = 0; n < count; n++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (160 + Math.random() * 620) * power;
      spawnGlitter(
        sx - W / 2, H / 2 - sy, -D,
        Math.cos(angle) * speed, Math.sin(angle) * speed * .8 + 320 * power, (Math.random() - .3) * 300,
        1.3 + Math.random() * 1.4, tone
      );
    }
  };
  const updateGlitter = (dt, rain, ballPos) => {
    if (rain > .01) {
      const count = Math.random() < rain * dt * 40 ? 1 + (Math.random() < rain * .5 ? 1 : 0) : 0;
      for (let n = 0; n < count; n++) {
        const a = Math.random() * Math.PI * 2;
        const r = view.ball * .5 * p.discoS * (.6 + Math.random() * .5);
        const k = view.D / -ballPos.z;
        spawnGlitter(
          (ballPos.x + Math.cos(a) * r) * k, (ballPos.y + Math.sin(a) * r * .6) * k, -view.D,
          (Math.random() - .5) * 120, -40 - Math.random() * 60, (Math.random() - .5) * 80,
          2.4 + Math.random() * 1.6, music.hasTone ? music.tone : null
        );
      }
    }
    if (glitterLive <= 0) { glitter.visible = false; return; }
    glitter.visible = true;
    glitterLive -= dt;
    const drag = Math.exp(-dt * 1.4);
    for (let i = 0; i < GLITTER; i++) {
      if (glitterLife[i] <= 0) continue;
      glitterLife[i] -= dt / glitterSpan[i];
      const j = i * 3;
      glitterVel[j] *= drag;
      glitterVel[j + 1] = glitterVel[j + 1] * drag - 520 * dt;
      glitterVel[j + 2] *= drag;
      glitterPos[j] += glitterVel[j] * dt + Math.sin(glitterSeed[i] * 30 + shared.uTime.value * 3) * 12 * dt;
      glitterPos[j + 1] += glitterVel[j + 1] * dt;
      glitterPos[j + 2] += glitterVel[j + 2] * dt;
    }
    glitterGeometry.attributes.position.needsUpdate = true;
    glitterGeometry.attributes.life.needsUpdate = true;
    glitterGeometry.attributes.tone.needsUpdate = true;
  };

  // ---- The contact deck: a 3D turntable lying on the dance floor ------------
  // Modelled in units of the deck's width, with the top face spanning
  // x 0…1, y 0…DH (y away from the viewer), z up out of the deck. Each frame
  // it is scaled and placed on the DOM deck's box, and the (invisible) DOM deck
  // is warped onto its top face so the tonearm, platter and knob are grabbed
  // exactly where they are drawn.
  const DECK_ASPECT = 1.38;
  const DH = 1 / DECK_ASPECT;
  const TH = .11;                                    // plinth thickness
  const PCX = .385;                                  // platter centre, as the DOM lays it out
  const PCY = DH - (.06 * DH + .325);
  const PR = .325;                                   // platter radius
  const DR = .295;                                   // record radius
  const deckRig = new THREE.Group();
  const deckBody = new THREE.Group();
  deckBody.position.x = -.5;
  deckRig.add(deckBody);
  deckRig.visible = false;
  camera.add(deckRig);
  const metal = (shade, roughness = .25) => new THREE.MeshStandardMaterial({ color: new THREE.Color(shade, shade, shade * 1.04), metalness: 1, roughness, envMap: env, envMapIntensity: 1 });

  const plinthMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.018, .019, .026), metalness: .6, roughness: .2, envMap: env, envMapIntensity: 1.1 });
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(1, DH, TH, 5, .028), plinthMaterial);
  plinth.position.set(.5, DH / 2, -TH / 2);
  deckBody.add(plinth);

  const makeDeckPlate = (fontFamily) => {
    const cw = 2048;
    const ch = Math.round(cw * DH);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const g = canvas.getContext("2d");
    const base = g.createLinearGradient(0, 0, cw * .3, ch);
    base.addColorStop(0, "#2a2c3a");
    base.addColorStop(1, "#101119");
    g.fillStyle = base;
    g.fillRect(0, 0, cw, ch);
    for (let y = 0; y < ch; y += 2) {
      g.fillStyle = Math.random() < .5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.05)";
      g.fillRect(0, y, cw, 1);
    }
    g.strokeStyle = "rgba(255,255,255,.1)";
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(30, 30, cw - 60, ch - 60, 34);
    g.stroke();
    // The well the platter sits in.
    const pcx = PCX * cw;
    const pcy = (DH - PCY) * cw;
    g.fillStyle = "#050609";
    g.beginPath();
    g.arc(pcx, pcy, (PR + .018) * cw, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(255,138,192,.35)";
    g.lineWidth = 4;
    g.stroke();
    g.textBaseline = "alphabetic";
    g.textAlign = "right";
    g.fillStyle = "#b4b7c6";
    g.font = `600 ${cw * .036}px ${fontFamily}`;
    g.fillText("SH–01", cw * .945, ch * .875);
    g.fillStyle = "#62657a";
    g.font = `500 ${cw * .0125}px ${fontFamily}`;
    g.fillText("DIRECT DRIVE · MANUAL", cw * .945, ch * .915);
    g.textAlign = "center";
    g.fillText("VOL", (.68 + .028) * cw, ch * .975);
    g.textAlign = "left";
    g.fillStyle = "#ff8ac0";
    g.fillText("STROBE", cw * .035, ch * .965);
    g.fillStyle = "#62657a";
    g.fillText("33    45", cw * .78, ch * .66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
  const deckPlateMaterial = new THREE.MeshStandardMaterial({ metalness: .5, roughness: .34, envMap: env, envMapIntensity: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1 - .03, DH - .03), deckPlateMaterial);
  plate.position.set(.5, DH / 2, .0006);
  deckBody.add(plate);
  let deckPlateFont = "";

  // 33 / 45 buttons and the strobe strobeLamp: little LEDs that wake up when playing.
  const ledMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.2, .21, .26) });
  const ledOnMaterial = new THREE.MeshBasicMaterial({ color: color(BLUE).multiplyScalar(2.2) });
  const speedButtons = [.79, .845].map((x, index) => {
    const button = new THREE.Mesh(new RoundedBoxGeometry(.045, .028, .012, 2, .005), metal(.4, .3));
    button.position.set(x + .02, DH * .38, .006);
    const led = new THREE.Mesh(new THREE.CircleGeometry(.0055, 16), index ? ledMaterial : ledOnMaterial);
    led.position.set(x + .02, DH * .38 + .028, .0015);
    deckBody.add(button, led);
    return led;
  });
  const strobeLamp = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, .04, 20), metal(.35, .3));
  strobeLamp.rotation.x = Math.PI / 2;
  strobeLamp.position.set(.05, .1, .02);
  const strobeLampGlow = new THREE.Mesh(new THREE.CircleGeometry(.014, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .35, .45).multiplyScalar(2) }));
  strobeLampGlow.position.set(.05, .1, .0405);
  deckBody.add(strobeLamp, strobeLampGlow);

  // Platter, strobe dots, mat, record.
  const platterGroup = new THREE.Group();
  platterGroup.position.set(PCX, PCY, 0);
  deckBody.add(platterGroup);
  const platterSpin = new THREE.Group();
  platterGroup.add(platterSpin);
  const platterBody = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR * .985, .03, 128), new THREE.MeshStandardMaterial({ color: new THREE.Color(.8, .82, .88), metalness: .75, roughness: .28, envMap: env, envMapIntensity: 1.8 }));
  platterBody.rotation.x = Math.PI / 2;
  platterBody.position.z = .017;
  platterSpin.add(platterBody);
  const strobeMaterial = new THREE.ShaderMaterial({
    uniforms: { uTone: { value: color(BLUE) }, uLit: { value: .4 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone;
      uniform float uLit;
      varying vec2 vUv;
      void main(){
        float dot1 = step(.45, fract(vUv.x * 160.)) * step(.3, vUv.y) * step(vUv.y, .7);
        vec3 col = vec3(.16, .17, .2) + mix(vec3(1., .9, .92), uTone, .35) * dot1 * (.35 + uLit * 1.6);
        gl_FragColor = vec4(col, 1.);
      }
    `
  });
  const strobe = new THREE.Mesh(new THREE.CylinderGeometry(PR + .0015, PR + .0015, .022, 128, 1, true), strobeMaterial);
  strobe.rotation.x = Math.PI / 2;
  strobe.position.z = .017;
  platterSpin.add(strobe);
  const mat = new THREE.Mesh(new THREE.CircleGeometry(DR, 96), new THREE.MeshStandardMaterial({ color: new THREE.Color(.02, .02, .025), roughness: .85, metalness: 0 }));
  mat.position.z = .0325;
  platterSpin.add(mat);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .03, 16), metal(.85, .15));
  spindle.rotation.x = Math.PI / 2;
  spindle.position.z = .045;
  platterGroup.add(spindle);

  const discGroup = new THREE.Group();
  platterGroup.add(discGroup);
  const vinylMaterial = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uHas: { value: 0 }, uLight: { value: 0 }, uTone: { value: color(BLUE) }, uBeat: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHas, uLight, uBeat;
      uniform vec3 uTone;
      varying vec2 vUv;
      void main(){
        vec2 c = vUv - .5;
        float r = length(c) * 2.;
        float a = atan(c.y, abs(c.x) < 1e-5 ? 1e-5 : c.x);
        float groove = .5 + .5 * sin(r * 520.);
        vec3 col = vec3(.018, .019, .024) + groove * .014;
        // Two bright fans of light across the grooves, opposite each other.
        float fan = pow(abs(cos(a - uLight)), 36.) + pow(abs(cos(a - uLight - 1.2)), 80.) * .5;
        float band = smoothstep(.37, .42, r) * (1. - smoothstep(.95, .99, r));
        col += fan * band * (.32 + .18 * groove) * mix(vec3(1., .88, .82), uTone, .45) * (1. + uBeat * .8);
        col += smoothstep(.975, 1., r) * .05;
        if (r < .345) {
          vec3 label = uHas > .5 ? texture2D(uMap, c / .345 + .5).rgb : uTone * .6;
          col = label * .92 * (1. - smoothstep(.33, .345, r) * .5);
        }
        col = mix(col, vec3(.75), 1. - smoothstep(.018, .026, r));
        gl_FragColor = vec4(col, 1.);
      }
    `
  });
  const vinyl = new THREE.Mesh(new THREE.CircleGeometry(DR, 128), vinylMaterial);
  vinyl.position.z = .036;
  const vinylEdge = new THREE.Mesh(new THREE.CylinderGeometry(DR, DR, .004, 128, 1, true), new THREE.MeshBasicMaterial({ color: 0x050507 }));
  vinylEdge.rotation.x = Math.PI / 2;
  vinylEdge.position.z = .034;
  discGroup.add(vinyl, vinylEdge);
  discGroup.visible = false;
  const labelCache = new Map();
  const labelFor = (url) => {
    if (!labelCache.has(url)) {
      const texture = new THREE.TextureLoader().load(url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      labelCache.set(url, texture);
    }
    return labelCache.get(url);
  };

  // Tonearm, built to match the DOM one at rotate(0) so its angle can be copied.
  const ARM_Z = .062;
  const armPivot = new THREE.Vector2(.9322, DH * (1 - .154));
  const armStart = new THREE.Vector2(.939, DH * (1 - .1464)).sub(armPivot);
  const armDir = new THREE.Vector2(-.438, -.899);
  const armEnd = armStart.clone().add(armDir.clone().multiplyScalar(.532 * DH));
  const tonearm = new THREE.Group();
  tonearm.position.set(armPivot.x, armPivot.y, 0);
  deckBody.add(tonearm);
  const pivotBase = new THREE.Mesh(new THREE.CylinderGeometry(.05, .056, .03, 40), metal(.5, .25));
  pivotBase.rotation.x = Math.PI / 2;
  pivotBase.position.set(armPivot.x, armPivot.y, .015);
  deckBody.add(pivotBase);
  const pivotRing = new THREE.Mesh(new THREE.TorusGeometry(.04, .004, 8, 40), new THREE.MeshBasicMaterial({ color: color(BLUE).multiplyScalar(1.6) }));
  pivotRing.position.set(armPivot.x, armPivot.y, .031);
  deckBody.add(pivotRing);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(.013, .016, ARM_Z, 16), metal(.8, .18));
  riser.rotation.x = Math.PI / 2;
  riser.position.z = ARM_Z / 2;
  tonearm.add(riser);
  const tube = (from, to, radius, material) => {
    const length = from.distanceTo(to);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), material);
    mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, ARM_Z);
    mesh.rotation.z = Math.atan2(to.y - from.y, to.x - from.x) - Math.PI / 2;
    return mesh;
  };
  const armMaterial = metal(.88, .14);
  tonearm.add(tube(new THREE.Vector2(0, 0), armStart, .008, armMaterial));
  tonearm.add(tube(armStart, armEnd, .0075, armMaterial));
  const back = armDir.clone().multiplyScalar(-.075);
  const weight = tube(back.clone().multiplyScalar(.4), back, .026, metal(.3, .3));
  tonearm.add(weight);
  const head = new THREE.Group();
  head.position.set(armEnd.x, armEnd.y, ARM_Z - .008);
  head.rotation.z = Math.atan2(armDir.y, armDir.x) - Math.PI / 2;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(.05, .085, .016, 2, .005), new THREE.MeshStandardMaterial({ color: new THREE.Color(.05, .05, .06), metalness: .7, roughness: .3, envMap: env }));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(.052, .008, .017), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .25, .4).multiplyScalar(1.8) }));
  stripe.position.y = -.03;
  head.add(shell, stripe);
  tonearm.add(head);

  // Volume knob.
  const knob = new THREE.Group();
  deckBody.add(knob);
  const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(.024, .027, .03, 40), metal(.55, .32));
  knobBody.rotation.x = Math.PI / 2;
  knobBody.position.z = .015;
  const knobMark = new THREE.Mesh(new THREE.BoxGeometry(.004, .016, .004), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6) }));
  knobMark.position.set(0, .012, .031);
  knob.add(knobBody, knobMark);

  // LED spectrum along the front of the plinth.
  const BANDS = 32;
  const bandLevels = new Float32Array(BANDS);
  const ledStripMaterial = new THREE.ShaderMaterial({
    uniforms: { ...shared, uBands: { value: bandLevels }, uTone: { value: color(BLUE) }, uIdle: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uBands[${BANDS}];
      uniform float uTime, uIdle;
      uniform vec3 uTone;
      varying vec2 vUv;
      void main(){
        float column = min(floor(vUv.x * ${BANDS}.), ${BANDS - 1}.);
        float fx = fract(vUv.x * ${BANDS}.);
        float rows = 5.;
        float row = floor(vUv.y * rows);
        float fy = fract(vUv.y * rows);
        float level = clamp(uBands[int(column)], 0., 1.2);
        level = max(level, uIdle * (.35 + .3 * sin(column * .55 - uTime * 3.)));
        float on = step((row + .5) / rows, level);
        float cell = smoothstep(.08, .2, fx) * smoothstep(.92, .8, fx) * smoothstep(.1, .25, fy) * smoothstep(.9, .75, fy);
        vec3 lit = mix(uTone * 1.5, vec3(1.6, .55, .8), row / (rows - 1.));
        vec3 col = vec3(.012, .013, .02) + lit * cell * (on * 1.6 + .08);
        gl_FragColor = vec4(col, 1.);
      }
    `
  });
  const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(1 - .08, TH * .62), ledStripMaterial);
  ledStrip.rotation.x = Math.PI / 2;
  ledStrip.position.set(.5, -.0012, -TH * .5);
  deckBody.add(ledStrip);

  // Neon tube round the top edge, in the record's colour.
  const neonMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uTone: { value: color(BLUE) }, uA: { value: 0 }, uBeat: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone;
      uniform float uA, uBeat, uTime;
      varying vec2 vP;
      void main(){
        vec2 halfSize = vec2(.5 - .012, ${(DH / 2 - .012).toFixed(4)});
        vec2 q = abs(vP) - halfSize + .035;
        float d = abs(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .035);
        float line = exp(-d * 900.) * 1.6 + exp(-d * 120.) * .35;
        // A brighter pulse runs round the edge.
        float around = atan(vP.y, abs(vP.x) < 1e-5 ? 1e-5 : vP.x);
        float chase = .55 + .45 * pow(.5 + .5 * sin(around * 2. - uTime * 3.), 6.);
        gl_FragColor = vec4(mix(uTone, vec3(1.), .15) * line * uA * chase * (1. + uBeat * .6), 1.);
      }
    `
  });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(1.06, DH + .06), neonMaterial);
  neon.position.set(.5, DH / 2, .002);
  neon.renderOrder = 5;
  deckBody.add(neon);

  // Neon underglow on the floor round the deck.
  const glowMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTone: { value: color(BLUE) }, uA: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone;
      uniform float uA;
      varying vec2 vP;
      void main(){
        vec2 halfSize = vec2(.5, ${(DH / 2).toFixed(4)});
        vec2 q = abs(vP) - halfSize + .03;
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .03;
        float glow = d > 0. ? exp(-d * 9.) * .75 + exp(-d * 40.) * .6 : 0.;
        gl_FragColor = vec4(uTone * glow * uA, 1.);
      }
    `
  });
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, DH + .8), glowMaterial);
  glowPlane.position.set(.5, DH / 2, -TH - .002);
  glowPlane.renderOrder = -1;
  deckBody.add(glowPlane);

  // The record's cover as a hologram over the deck while it plays.
  const holoMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uMap: { value: null }, uA: { value: 0 }, uTone: { value: color(BLUE) }, uBeat: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uA, uTime, uBeat;
      uniform vec3 uTone;
      varying vec2 vUv;
      void main(){
        vec3 tex = texture2D(uMap, vUv).rgb;
        float luma = dot(tex, vec3(.3, .59, .11));
        vec3 col = mix(tex * 1.6, uTone, .2) * (.7 + luma * 1.1);
        float scan = .65 + .35 * sin(vUv.y * 260. - uTime * 9.);
        float edge = smoothstep(0., .06, vUv.x) * smoothstep(1., .94, vUv.x) * smoothstep(0., .06, vUv.y) * smoothstep(1., .94, vUv.y);
        float flicker = .86 + .14 * sin(uTime * 37.) * sin(uTime * 13.);
        float frame = (1. - smoothstep(.0, .012, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)))) * 1.4;
        float a = uA * flicker * (edge * scan * (.55 + uBeat * .5) + frame);
        gl_FragColor = vec4((col + uTone * frame) * a, a);
      }
    `
  });
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), holoMaterial);
  holo.renderOrder = 7;
  deckBody.add(holo);

  // A light of the record's colour over the deck, pulsing with the kick.
  const deckLight = new THREE.PointLight(0xff8ac0, 0, 0, 0);
  deckBody.add(deckLight);
  deckLight.position.set(.4, DH * .6, .5);

  // The floor is drawn in the transparent pass and lies geometrically in front of
  // the deck, so the deck joins that pass and is ordered after it: underglow,
  // then the solid parts, then neon, then the hologram.
  deckRig.traverse((object) => {
    if (!object.isMesh) return;
    const additive = object.material.blending === THREE.AdditiveBlending;
    if (!additive) object.material.transparent = true;
    object.renderOrder = object === glowPlane ? 9 : object === neon ? 12 : object === holo ? 13 : additive ? 11 : 10;
  });

  let deckEls = null;
  let discUrl = "";
  let dropT = 1;
  // Set by the records: a record is flying to the platter, so the deck's own
  // copy stays hidden until it lands. deckAngle is where the label last sat.
  let deckHold = false;
  let deckAngle = 0;
  let holoA = 0;
  let deckTransform = "";
  const cornerLocal = [[0, DH], [1, DH], [1, 0], [0, 0]];
  const corner = new THREE.Vector3();
  const domAngle = (element) => {
    if (!element) return 0;
    const value = getComputedStyle(element).transform;
    if (!value || value === "none") return 0;
    const numbers = value.slice(value.indexOf("(") + 1, -1).split(",").map(Number);
    return Math.atan2(numbers[1], numbers[0]);
  };
  // The CSS matrix3d that maps a w×h box onto four screen points (TL TR BR BL).
  const quadMatrix = (w, h, q) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
    const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 1e-9) return "";
    const g = (sx * dy2 - dx2 * sy) / den;
    const hh = (dx1 * sy - sx * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3;
    const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
    const f = (n) => n.toFixed(6);
    return `matrix3d(${f(a / w)},${f(d / w)},0,${f(g / w)},${f(b / h)},${f(e / h)},0,${f(hh / h)},0,0,1,0,${f(x0)},${f(y0)},0,1)`;
  };
  const setDeck = (elements) => { deckEls = elements; };

  const placeDeck = (W, H, D, px, py, dt, pulse, dance) => {
    const on = !!deckEls && p.deckA > .002;
    deckRig.visible = on;
    if (!on) return;
    const { main, deck, tonearm: armEl, slot, volume } = deckEls;
    const box = main.getBoundingClientRect();
    if (!box.width || !main.offsetWidth) { deckRig.visible = false; return; }
    const s = box.width / main.offsetWidth;
    const w = box.width;
    const enter = 1 - p.deckA;
    const tilt = .64 + enter * .85 - py * .02;
    const yaw = -.09 + px * .03 + enter * .5;
    deckRig.position.set(box.left + w / 2 - W / 2, H / 2 - (box.top + w * DH) - enter * H * .4, -D);
    deckRig.rotation.set(-tilt, 0, yaw);
    deckRig.scale.setScalar(w * (1 + pulse * .012));
    deckRig.updateMatrix();

    // The DOM deck, warped onto the top face.
    const points = [];
    cornerLocal.forEach(([x, y]) => {
      corner.set(x - .5, y, 0).applyMatrix4(deckRig.matrix);
      const k = D / -corner.z;
      points.push((W / 2 + corner.x * k - box.left) / s, (H / 2 - corner.y * k - box.top) / s);
    });
    const transform = quadMatrix(deck.offsetWidth, deck.offsetHeight, points);
    if (transform && transform !== deckTransform) {
      deckTransform = transform;
      deck.style.transform = transform;
    }

    // State copied from the DOM deck: tonearm, record, knob.
    tonearm.rotation.z = -domAngle(armEl);
    const disc = slot.firstElementChild;
    const url = disc ? (disc.style.getPropertyValue("--disc-art").match(/url\(["']?([^"')]+)/) || [])[1] || "" : "";
    if (url !== discUrl) {
      discUrl = url;
      if (url) {
        vinylMaterial.uniforms.uMap.value = labelFor(url);
        vinylMaterial.uniforms.uHas.value = 1;
        holoMaterial.uniforms.uMap.value = vinylMaterial.uniforms.uMap.value;
        dropT = deckHold || calm ? 1 : 0;
      }
    }
    discGroup.visible = !!url && !deckHold;
    if (url) {
      if (deckHold) dropT = 1;
      dropT = Math.min(1, dropT + dt / 1.05);
      const fall = 1 - Math.pow(1 - dropT, 3);
      const bounce = Math.sin(dropT * Math.PI * 3) * (1 - dropT) * .02;
      const angle = -domAngle(disc);
      discGroup.position.z = (1 - fall) * .55 + Math.max(0, bounce);
      discGroup.rotation.set((1 - fall) * .7, (1 - fall) * -.4, angle - (1 - fall) * 7);
      vinylMaterial.uniforms.uLight.value = 2.3 + px * .5 - discGroup.rotation.z;
      deckAngle = discGroup.rotation.z;
    }
    platterSpin.rotation.z = url ? discGroup.rotation.z : platterSpin.rotation.z;
    const volumeValue = volume ? Number(volume.value) : .72;
    const dial = volume?.parentElement;
    if (dial) {
      const dw = deck.offsetWidth || 1;
      knob.position.set((dial.offsetLeft + dial.offsetWidth / 2) / dw, DH - (dial.offsetTop + dial.offsetWidth / 2) / dw, 0);
      knob.scale.setScalar(dial.offsetWidth / dw / .054);
    }
    knob.rotation.z = -THREE.MathUtils.degToRad(-135 + volumeValue * 270);

    // Lights and music.
    const tone = tintNow;
    const playing = music.playing && !!url;
    holoA += ((playing ? 1 : 0) - holoA) * Math.min(1, dt * 2.5);
    strobeMaterial.uniforms.uTone.value.copy(tone);
    strobeMaterial.uniforms.uLit.value = .3 + holoA * .7 + pulse * .6;
    vinylMaterial.uniforms.uTone.value.copy(tone);
    vinylMaterial.uniforms.uBeat.value = pulse;
    ledStripMaterial.uniforms.uTone.value.copy(tone);
    ledStripMaterial.uniforms.uIdle.value = 1 - holoA;
    if (music.analyser && music.data && playing) {
      const data = music.data;
      for (let i = 0; i < BANDS; i++) {
        const from = Math.floor(1 + Math.pow(i / BANDS, 1.8) * 150);
        const to = Math.max(from + 1, Math.floor(1 + Math.pow((i + 1) / BANDS, 1.8) * 150));
        let sum = 0;
        for (let j = from; j < to; j++) sum += data[j];
        const level = sum / ((to - from) * 255);
        bandLevels[i] = Math.max(level * 1.25, bandLevels[i] - dt * 1.6);
      }
    } else {
      for (let i = 0; i < BANDS; i++) bandLevels[i] = Math.max(0, bandLevels[i] - dt * 1.6);
    }
    glowMaterial.uniforms.uTone.value.copy(tone);
    glowMaterial.uniforms.uA.value = p.deckA * (.75 + holoA * .3 + pulse * .55);
    neonMaterial.uniforms.uTone.value.copy(tone);
    neonMaterial.uniforms.uA.value = p.deckA * (.65 + holoA * .2);
    neonMaterial.uniforms.uBeat.value = pulse;
    ledOnMaterial.color.copy(tone).multiplyScalar(2.2);
    speedButtons[1].material = playing ? ledOnMaterial : ledMaterial;
    deckLight.color.copy(tone);
    deckLight.intensity = (holoA * .25 + pulse * .6) * p.deckA;

    holo.visible = holoA > .01 && !!holoMaterial.uniforms.uMap.value;
    if (holo.visible) {
      const bob = Math.sin(shared.uTime.value * 1.4) * .012;
      holo.position.set(PCX, PCY + .04, .26 + bob);
      holo.rotation.set(tilt, Math.sin(shared.uTime.value * .6) * .35, -yaw);
      holo.scale.setScalar(.5 + holoA * .3 + pulse * .05);
      holoMaterial.uniforms.uA.value = holoA * 1.1;
      holoMaterial.uniforms.uTone.value.copy(tone);
      holoMaterial.uniforms.uBeat.value = pulse;
    }
  };

  // ---- The hi-fi console on the contact page ---------------------------------
  // The deck stands on a gunmetal and glass cabinet. On its top shelf the deck bar (DOM)
  // is the receiver's display, set in a brushed-silver faceplate between two
  // knobs; on the bottom shelf the four records stand face-out, leaning back
  // so their covers show; a speaker stands either side, its woofer
  // pumping with the bass. All of it is placed from the DOM every frame: the
  // cabinet from the deck bar and the record row, the speakers from the side
  // columns the CSS keeps clear. The record buttons stay the click targets:
  // hover pulls a record forward and slides its vinyl out, and on a swap the
  // vinyl follows the DOM disc back from the deck.
  const shelfRig = new THREE.Group();
  shelfRig.visible = false;
  camera.add(shelfRig);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const smooth = THREE.MathUtils.smoothstep;
  // Seeded random, so the grain comes out the same every visit.
  const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const canvasTexture = (w, h, draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d"), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  };

  const brushed = canvasTexture(512, 64, (g, w, h) => {
    const rand = seeded(3);
    g.fillStyle = "#9c9ea6";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      g.fillStyle = `rgba(${rand() < .5 ? "255,255,255" : "0,0,0"},${rand() * .14})`;
      g.fillRect(0, y, w, 1);
    }
  });
  // The console's body, to match the deck: dark brushed gunmetal (the grain
  // turned for the upright boards), smoked glass side panels, chrome legs.
  const brushedV = brushed.clone();
  brushedV.center.set(.5, .5);
  brushedV.rotation = Math.PI / 2;
  const gunmetalMaterial = (map) => new THREE.MeshStandardMaterial({ color: new THREE.Color(.055, .058, .075), map, metalness: .85, roughness: .22, envMap: env, envMapIntensity: 1.15, emissive: new THREE.Color(.008, .009, .014) });
  const gunmetal = gunmetalMaterial(brushed);
  const gunmetalV = gunmetalMaterial(brushedV);
  const smokedGlass = new THREE.MeshStandardMaterial({ color: new THREE.Color(.012, .015, .03), metalness: .5, roughness: .04, envMap: env, envMapIntensity: 1.6, opacity: .62 });
  const chrome = metal(.8, .15);
  const cabinetInner = new THREE.MeshStandardMaterial({ color: new THREE.Color(.012, .013, .02), roughness: .6, metalness: .4, envMap: env, envMapIntensity: .3 });
  const faceplateMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, map: brushed, metalness: .85, roughness: .34, envMap: env, envMapIntensity: .8, emissive: 0xffffff, emissiveMap: brushed, emissiveIntensity: .08 });
  const knobMaterial = metal(.6, .22);
  const knobMarkMaterial = new THREE.MeshBasicMaterial({ color: color(BLUE) });
  const knobGeometry = new THREE.CylinderGeometry(.5, .5, 1, 48);
  const legGeometry = new THREE.CylinderGeometry(.5, .3, 1, 20);
  // Cabinet trim: chrome rods along the front edges and up the front corners
  // (framing the glass sides), feet under the legs,
  // screws in the faceplate's corners.
  const rodGeometry = new THREE.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2);
  const uprightGeometry = new THREE.CylinderGeometry(1, 1, 1, 16);
  const footGeometry = new THREE.CylinderGeometry(1, 1.15, 1, 24);
  const plateScrewGeometry = new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2);

  // Strip lights: a line under a shelf's front edge, and the light it throws
  // down the back panel. A small spot sits over each of the four records you
  // can play, and the line brightens under the hovered one.
  const stripMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTone: { value: color(BLUE) }, uBase: { value: 0 }, uSpot: { value: new THREE.Vector4(-9, -9, 0, 0) }, uMarks: { value: new THREE.Vector4(-9, -9, -9, -9) }, uMarkA: { value: 0 }, uSpill: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone;
      uniform float uBase, uSpill;
      uniform vec4 uSpot, uMarks;
      uniform float uMarkA;
      varying vec2 vUv;
      void main(){
        float hx = (vUv.x - uSpot.x) * 7., sx = (vUv.x - uSpot.y) * 7.;
        float spot = exp(-hx * hx) * uSpot.z + exp(-sx * sx) * uSpot.w;
        vec4 m = (vec4(vUv.x) - uMarks) * 30.;
        spot += dot(exp(-m * m), vec4(1.)) * uMarkA;
        float ends = smoothstep(0., .03, vUv.x) * smoothstep(1., .97, vUv.x);
        // Clamped: on a strip this thin vUv can land a hair outside 0…1, and
        // pow() of a negative is NaN (which survives mix(…, 0) and bloom spreads).
        float fall = uSpill > .5 ? pow(clamp(vUv.y, 0., 1.), 2.2) * .22 : 1.;
        gl_FragColor = vec4(uTone * (uBase + spot) * ends * fall, 1.);
      }
    `
  });
  // Light pooling on the floor under the console.
  const poolMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTone: { value: color(BLUE) }, uA: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone;
      uniform float uA;
      varying vec2 vUv;
      void main(){
        vec2 q = (vUv - .5) * 2.;
        float d = length(q * vec2(1., 1.6));
        float pool = pow(max(0., 1. - d), 2.2);
        gl_FragColor = vec4(uTone * pool * uA, 1.);
      }
    `
  });

  // The cabinet, modelled in pixels from its top front edge: x across, y up
  // (so everything below the top is negative), z out of the front.
  const cabinet = new THREE.Group();
  const part = (geometry, material, parent = cabinet) => {
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  };
  const cab = {
    top: part(unitBox, gunmetal),
    mid: part(unitBox, gunmetal),
    bottom: part(unitBox, gunmetal),
    sides: [part(unitBox, smokedGlass), part(unitBox, smokedGlass)],
    back: part(unitBox, cabinetInner),
    faceplate: part(unitBox, faceplateMaterial),
    legs: [0, 1, 2, 3].map(() => part(legGeometry, chrome)),
    knobs: [0, 1].map(() => {
      const knob = new THREE.Group();
      const body = part(knobGeometry, knobMaterial, knob);
      body.rotation.x = Math.PI / 2;
      const mark = part(unitBox, knobMarkMaterial, knob);
      mark.position.set(0, .3, .5);
      mark.scale.set(.07, .26, .04);
      cabinet.add(knob);
      return knob;
    }),
    glassTop: part(unitBox, smokedGlass),
    rods: [0, 1].map(() => part(rodGeometry, chrome)),
    uprights: [0, 1].map(() => part(uprightGeometry, chrome)),
    feet: [0, 1, 2, 3].map(() => part(footGeometry, chrome)),
    screws: [0, 1, 2, 3].map(() => part(plateScrewGeometry, chrome)),
    lip: part(unitPlane, stripMaterial.clone()),
    spill: part(unitPlane, stripMaterial.clone())
  };
  cab.spill.material.uniforms.uSpill.value = 1;

  // The receiver's display, drawn here from the DOM deck bar (which stays in
  // the page, invisible, for its text and aria-live) so a record flying up to
  // the deck passes in front of it instead of behind the page.
  const DISPLAY_GLOW = 14;
  const displayCanvas = document.createElement("canvas");
  const displayTexture = new THREE.CanvasTexture(displayCanvas);
  displayTexture.colorSpace = THREE.SRGBColorSpace;
  displayTexture.anisotropy = 4;
  const displayMaterial = new THREE.MeshBasicMaterial({ map: displayTexture, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(.94, .94, .94) });
  cab.display = part(unitPlane, displayMaterial);
  const displayLedMaterial = new THREE.MeshBasicMaterial({ color: 0x3a3c47, toneMapped: false });
  cab.led = part(new THREE.CircleGeometry(.5, 24), displayLedMaterial);
  let displayKey = "";
  const roundRect = (g, x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  // Draws the bar as the CSS lays it out: panel, glow, the two lines of text
  // where the DOM puts them, in its fonts. Only when something changes.
  const drawDisplay = (bar, scale, toneCss) => {
    const label = bar.querySelector(".deck-readout span");
    const title = bar.querySelector(".deck-readout b");
    if (!label || !title) return;
    const bw = bar.offsetWidth, bh = bar.offsetHeight;
    const key = [bw, bh, label.textContent, title.textContent, toneCss, document.fonts?.status].join("|");
    if (key === displayKey) return;
    displayKey = key;
    const pad = DISPLAY_GLOW, dpr = 2.5;
    displayCanvas.width = Math.round((bw + pad * 2) * dpr);
    displayCanvas.height = Math.round((bh + pad * 2) * dpr);
    const g = displayCanvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
    const radius = Math.min(9, bh / 2);
    // Soft glow in the record's colour, then the panel.
    g.save();
    g.shadowColor = toneCss;
    g.shadowBlur = 16;
    g.globalAlpha = .55;
    roundRect(g, 2, 2, bw - 4, bh - 4, radius);
    g.fillStyle = "#0b0c12";
    g.fill();
    g.restore();
    const body = g.createLinearGradient(0, 0, 0, bh);
    body.addColorStop(0, "#06070b");
    body.addColorStop(1, "#0e0f15");
    roundRect(g, 0, 0, bw, bh, radius);
    g.fillStyle = body;
    g.fill();
    g.save();
    g.clip();
    const shade = g.createLinearGradient(0, 0, 0, bh * .6);
    shade.addColorStop(0, "rgba(0,0,0,.55)");
    shade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = shade;
    g.fillRect(0, 0, bw, bh);
    g.restore();
    roundRect(g, .5, .5, bw - 1, bh - 1, radius);
    g.strokeStyle = "rgba(255,255,255,.07)";
    g.lineWidth = 1;
    g.stroke();
    // Text, placed where the DOM lays it out.
    const barRect = bar.getBoundingClientRect();
    const write = (element, glow) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const x = (rect.left - barRect.left) / scale;
      const y = (rect.top + rect.height / 2 - barRect.top) / scale;
      const width = rect.width / scale;
      g.font = style.font;
      if ("letterSpacing" in g) g.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      g.textBaseline = "middle";
      let text = element.textContent;
      if (style.textTransform === "uppercase") text = text.toUpperCase();
      if (g.measureText(text).width > width) {
        while (text.length > 1 && g.measureText(text + "…").width > width) text = text.slice(0, -1);
        text += "…";
      }
      g.fillStyle = style.color;
      if (glow) {
        g.save();
        g.shadowColor = toneCss;
        g.shadowBlur = 10;
        g.fillText(text, x, y);
        g.restore();
      }
      g.fillText(text, x, y);
    };
    write(label, false);
    write(title, true);
    displayTexture.needsUpdate = true;
  };
  cab.lip.material.uniforms.uTone = cab.spill.material.uniforms.uTone = stripMaterial.uniforms.uTone;
  shelfRig.add(cabinet);
  const pool = part(unitPlane, poolMaterial, shelfRig);

  // Speakers, modelled in units of their width from the floor up. A stand:
  // a gunmetal base on spikes, four chrome posts, a smoked-glass top plate,
  // rubber pucks. On it a bevelled gunmetal box with a gloss-black baffle:
  // a tweeter in a flared waveguide, a chrome badge, a woofer (trim ring and
  // screws, rubber surround, ribbed cone, dust cap) in a neon ring, and a
  // slot port lit from inside. The woofer pumps with the bass.
  const SPK_STAND = .5;
  const SPK_PUCK = .02;
  const SPK_BOX = 1.5;
  const SPK_DEPTH = .82;
  const SPK_TALL = SPK_STAND + SPK_PUCK + SPK_BOX;
  const SPK_TOE = .34;
  const WOOFER_R = .36;
  const TWEETER_R = .085;
  const edgePoint = new THREE.Vector3();
  const v2 = (x, y) => new THREE.Vector2(x, y);
  const lacquer = new THREE.MeshStandardMaterial({ color: new THREE.Color(.008, .009, .013), metalness: .55, roughness: .1, envMap: env, envMapIntensity: 1.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: new THREE.Color(.018, .018, .021), roughness: .7, envMap: env, envMapIntensity: .45 });
  const coneTexture = canvasTexture(64, 256, (g, w, h) => {
    g.fillStyle = "#2a2b33";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 5) {
      g.fillStyle = `rgba(255,255,255,${y % 25 ? .05 : .16})`;
      g.fillRect(0, y, w, 1.5);
    }
  });
  const coneMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, map: coneTexture, metalness: .4, roughness: .42, envMap: env, envMapIntensity: 1, side: THREE.DoubleSide });
  const capMaterial = metal(.5, .3);
  const silkMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.09, .09, .1), roughness: .55, envMap: env, envMapIntensity: .8 });
  const holeMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
  // Flares and trims are open lathes, seen from inside as much as out.
  lacquer.side = chrome.side = THREE.DoubleSide;
  // Drivers face +z: lathe profiles are (radius, height) and turned to face out.
  const faceOut = (geometry) => geometry.rotateX(Math.PI / 2);
  const speakerBoxGeometry = new RoundedBoxGeometry(1, SPK_BOX, SPK_DEPTH, 4, .045);
  const inlayGeometry = new RoundedBoxGeometry(.88, .012, SPK_DEPTH - .12, 2, .005);
  const plateGeometry = new RoundedBoxGeometry(1.06, .035, SPK_DEPTH + .06, 3, .012);
  const postGeometry = new THREE.CylinderGeometry(.022, .022, 1, 16);
  const spikeGeometry = new THREE.ConeGeometry(.032, .06, 16).rotateX(Math.PI);
  const puckGeometry = new THREE.CylinderGeometry(.045, .045, SPK_PUCK, 16);
  const trimGeometry = faceOut(new THREE.LatheGeometry([v2(.84, -.01), v2(.86, .025), v2(.93, .05), v2(1, .035), v2(1.03, 0)], 72));
  const surroundGeometry = new THREE.TorusGeometry(.8, .07, 12, 72).scale(1, 1, .55);
  const coneGeometry = faceOut(new THREE.LatheGeometry([v2(.2, -.3), v2(.32, -.27), v2(.5, -.19), v2(.68, -.1), v2(.75, -.04)], 72));
  const screwGeometry = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2);
  const waveguideGeometry = faceOut(new THREE.LatheGeometry([v2(.55, -.35), v2(.7, -.3), v2(1.05, -.16), v2(1.45, -.04), v2(1.62, 0)], 64));
  const domeGeometry = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const ringGeometry = new THREE.TorusGeometry(1, .03, 10, 72);
  const slotGeometry = new RoundedBoxGeometry(1, 1, 1, 2, .2);
  // Where the drivers sit, from the box's centre.
  const TWEETER_Y = SPK_BOX * .34, WOOFER_Y = -SPK_BOX * .13, PORT_Y = -SPK_BOX * .43, BADGE_Y = SPK_BOX * .175;
  // The baffle: a bevelled gloss panel with real openings for the drivers and
  // the port (the box itself has no front face), dark inside.
  const roundedRect = (path, w, h, r) => {
    path.moveTo(-w / 2 + r, -h / 2);
    path.lineTo(w / 2 - r, -h / 2);
    path.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    path.lineTo(w / 2, h / 2 - r);
    path.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    path.lineTo(-w / 2 + r, h / 2);
    path.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    path.lineTo(-w / 2, -h / 2 + r);
    path.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return path;
  };
  const baffleShape = roundedRect(new THREE.Shape(), .96, SPK_BOX - .04, .035);
  const hole = (x, y, r) => { const path = new THREE.Path(); path.absarc(x, y, r, 0, Math.PI * 2, true); return path; };
  baffleShape.holes.push(hole(0, TWEETER_Y, TWEETER_R * 1.58), hole(0, WOOFER_Y, WOOFER_R * .87));
  const portHole = roundedRect(new THREE.Path(), .5, .062, .028);
  baffleShape.holes.push(new THREE.Path(portHole.getPoints().map((point) => new THREE.Vector2(point.x, point.y + PORT_Y))));
  // The port's chrome lip: a flat rounded ring round the opening.
  const portLipShape = roundedRect(new THREE.Shape(), .54, .1, .045);
  portLipShape.holes.push(portHole);
  const portLipGeometry = new THREE.ExtrudeGeometry(portLipShape, { depth: .004, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 24 });
  const baffleGeometry = new THREE.ExtrudeGeometry(baffleShape, { depth: .012, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, curveSegments: 48 });
  const hiddenMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const makeSpeaker = () => {
    const group = new THREE.Group();
    // (All of it in a body that can tip over about a bottom edge, when the
    // dancer knocks it.)
    const body = new THREE.Group();
    group.add(body);
    const add = (geometry, material, parent = body) => part(geometry, material, parent);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: color(BLUE) });

    // The stand.
    const baseY = .06;
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => {
      add(spikeGeometry, chrome).position.set(x * .44, .03, z * .36);
      const post = add(postGeometry, chrome);
      const postLow = baseY + .035, postHigh = SPK_STAND - .035;
      post.scale.y = postHigh - postLow;
      post.position.set(x * .38, (postLow + postHigh) / 2, z * .3);
      add(puckGeometry, rubber).position.set(x * .36, SPK_STAND + SPK_PUCK / 2, z * .28);
    });
    add(plateGeometry, gunmetal).position.y = baseY + .0175;
    add(plateGeometry, smokedGlass).position.y = SPK_STAND - .0175;

    // The box.
    const boxY = SPK_STAND + SPK_PUCK + SPK_BOX / 2;
    add(speakerBoxGeometry, [gunmetalV, gunmetalV, gunmetal, gunmetal, hiddenMaterial, cabinetInner]).position.y = boxY;
    add(inlayGeometry, smokedGlass).position.set(0, boxY + SPK_BOX / 2 + .004, 0);
    const front = SPK_DEPTH / 2;
    add(baffleGeometry, lacquer).position.set(0, boxY, front - .016);
    const inside = add(unitPlane, holeMaterial);
    inside.scale.set(.9, SPK_BOX - .1, 1);
    inside.position.set(0, boxY, front - .2);

    // Tweeter in its waveguide.
    const tweeter = new THREE.Group();
    tweeter.position.set(0, boxY + TWEETER_Y, front);
    tweeter.scale.setScalar(TWEETER_R);
    body.add(tweeter);
    add(waveguideGeometry, lacquer, tweeter);
    const tweeterTrim = add(ringGeometry, chrome, tweeter);
    tweeterTrim.scale.set(1.64, 1.64, 1.2);
    const dome = add(domeGeometry, silkMaterial, tweeter);
    dome.rotation.x = Math.PI / 2;
    dome.scale.set(.62, .62, .4);
    dome.position.z = -.3;
    const plug = add(domeGeometry, chrome, tweeter);
    plug.rotation.x = Math.PI / 2;
    plug.scale.set(.16, .16, .2);
    plug.position.z = -.16;

    // Badge.
    const badge = add(slotGeometry, chrome);
    badge.scale.set(.16, .028, .012);
    badge.position.set(0, boxY + BADGE_Y, front + .004);

    // Woofer: the trim and its screws stay put, the rest pumps.
    const wooferY = boxY + WOOFER_Y;
    const frame = new THREE.Group();
    frame.position.set(0, wooferY, front);
    frame.scale.setScalar(WOOFER_R);
    body.add(frame);
    add(trimGeometry, chrome, frame);
    for (let i = 0; i < 8; i++) {
      const angle = (i + .5) / 8 * Math.PI * 2;
      const screw = add(screwGeometry, chrome, frame);
      screw.scale.set(.025, .025, .03);
      screw.position.set(Math.cos(angle) * .935, Math.sin(angle) * .935, .055);
    }
    const woofer = new THREE.Group();
    woofer.position.set(0, wooferY, front);
    body.add(woofer);
    const driver = new THREE.Group();
    driver.scale.setScalar(WOOFER_R);
    woofer.add(driver);
    add(surroundGeometry, rubber, driver).position.z = -.01;
    add(coneGeometry, coneMaterial, driver);
    const cap = add(domeGeometry, capMaterial, driver);
    cap.rotation.x = Math.PI / 2;
    cap.scale.set(.24, .24, .1);
    cap.position.z = -.29;
    const ring = add(ringGeometry, ringMaterial);
    ring.scale.set(WOOFER_R * 1.1, WOOFER_R * 1.1, WOOFER_R);
    ring.position.set(0, wooferY, front + .012);

    // Slot port, lit from inside.
    const portY = boxY + PORT_Y;
    add(portLipGeometry, chrome).position.set(0, portY, front + .002);
    const port = add(unitPlane, holeMaterial);
    port.scale.set(.5, .062, 1);
    port.position.set(0, portY, front - .06);
    const portLight = add(unitPlane, ringMaterial);
    portLight.scale.set(.46, .01, 1);
    portLight.position.set(0, portY - .024, front - .03);

    shelfRig.add(group);
    return { group, body, woofer, ringMaterial };
  };
  const speakers = [makeSpeaker(), makeSpeaker()];

  // The records: each a sleeve with its cover on the front, its vinyl and a
  // neon glow.
  const sleeveEdgeMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.05, .05, .065), metalness: .5, roughness: .35, envMap: env });
  const sleeveBackMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.09, .09, .11), metalness: .3, roughness: .5, envMap: env });
  const shelfSleeveGeometry = new RoundedBoxGeometry(1, 1, .035, 2, .012);
  const recordDiscGeometry = new THREE.CircleGeometry(.46, 96);
  const recordGlowGeometry = new THREE.PlaneGeometry(1.9, 1.9);
  const recordGlowMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uTone: { value: color(BLUE) }, uGlow: { value: 0 }, uLine: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTone;
      uniform float uGlow, uLine, uTime, uSeed;
      varying vec2 vP;
      void main(){
        vec2 q = abs(vP) - .5 + .02;
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .02;
        float halo = d > 0. ? exp(-d * 7.) * .55 + exp(-d * 30.) * .5 : 0.;
        // atan(0, 0) is undefined (NaN on some GPUs, and bloom spreads it).
        float around = atan(vP.y, abs(vP.x) < 1e-5 ? 1e-5 : vP.x);
        float chase = .5 + .5 * pow(.5 + .5 * sin(around * 2. - uTime * 4. + uSeed), 5.);
        float line = exp(-abs(d) * 260.) * 1.5 * chase;
        vec3 col = uTone * (halo * uGlow + line * uLine);
        gl_FragColor = vec4(col, 1.);
      }
    `
  });
  const recordTiles = [];
  let recordEls = null;

  // ---- The record's flight between its sleeve and the platter ----
  const flyerEdgeGeometry = new THREE.CylinderGeometry(.46, .46, .006, 96, 1, true).rotateX(Math.PI / 2);
  const flyerEdgeMaterial = new THREE.MeshBasicMaterial({ color: 0x07070a });
  // Timings (s), matched to the DOM swap so the landing sound lines up.
  const SLIDE_OUT = .75, LAND = 2.05, LIFT_OFF = 1.1, SLIDE_IN = 1.85, OUT_Y = .66;
  const pose = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() });
  const poseA = pose(), poseB = pose(), poseNow = pose();
  const poseM = new THREE.Matrix4(), poseL = new THREE.Matrix4(), invShelf = new THREE.Matrix4();
  const flightMid = new THREE.Vector3(), flightTwist = new THREE.Quaternion(), flightTilt = new THREE.Quaternion();
  const axisX = new THREE.Vector3(1, 0, 0), axisZ = new THREE.Vector3(0, 0, 1);
  const inOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const outQuint = (t) => 1 - Math.pow(1 - t, 5);
  // The disc in its sleeve, offset x, y from all the way in, in shelf space.
  const sleevePose = (tile, x, y, spin, out) => {
    poseL.makeRotationZ(-spin).setPosition(x, y, -.01);
    poseM.multiplyMatrices(tile.group.matrix, poseL).decompose(out.p, out.q, out.s);
    return out;
  };
  // The disc lying on the platter, label turned to angle, in shelf space.
  const platterPose = (angle, out) => {
    const k = DR / .46;
    poseL.makeRotationZ(angle).scale(new THREE.Vector3(k, k, k)).setPosition(0, 0, .037);
    poseM.multiplyMatrices(platterGroup.matrixWorld, poseL).premultiply(invShelf).decompose(out.p, out.q, out.s);
    return out;
  };
  // Along an arc from A to B that bows up and towards you, turning once
  // and tipping its face to you on the way.
  const flight = (A, B, u, turn, out) => {
    const d = A.p.distanceTo(B.p);
    flightMid.addVectors(A.p, B.p).multiplyScalar(.5);
    flightMid.y += d * .24;
    flightMid.z += d * .5;
    const iu = 1 - u;
    out.p.copy(A.p).multiplyScalar(iu * iu).addScaledVector(flightMid, 2 * iu * u).addScaledVector(B.p, u * u);
    out.q.slerpQuaternions(A.q, B.q, u)
      .multiply(flightTilt.setFromAxisAngle(axisX, Math.sin(Math.PI * u) * .45))
      .multiply(flightTwist.setFromAxisAngle(axisZ, turn * Math.PI * 2 * u));
    out.s.lerpVectors(A.s, B.s, u);
    return out;
  };
  const capture = (object) => ({ p: object.position.clone(), q: object.quaternion.clone(), s: object.scale.clone() });
  // Moves tile.flyer along its path for this frame; false once it's home.
  const flyRecord = (tile, dt) => {
    const move = tile.move;
    move.t += dt;
    const t = move.t;
    let at;
    if (tile.toDeck) {
      // Drawn up out of the top of the sleeve (from wherever the hover peek
      // left it; skipped if it was already in the air), then flies.
      const start = move.from ? 0 : SLIDE_OUT;
      const end = move.from ? 1.2 : LAND;
      if (!move.from && t < SLIDE_OUT) {
        const k = inOut(t / SLIDE_OUT);
        at = sleevePose(tile, move.x0 * (1 - k), OUT_Y * k, move.a0 + k * Math.PI * .5, poseNow);
      } else {
        const u = Math.min(1, (t - start) / (end - start));
        const A = move.from || sleevePose(tile, 0, OUT_Y, move.a0 + Math.PI * .5, poseA);
        at = flight(A, platterPose(0, poseB), inOut(u), -1, poseNow);
      }
      if (t >= end) return false;
    } else {
      // Lifts off the platter and flies to just above its sleeve, then drops in.
      if (t < LIFT_OFF) {
        const A = move.from || platterPose(move.a0, poseA);
        at = flight(A, sleevePose(tile, 0, OUT_Y, Math.PI * .5, poseB), inOut(t / LIFT_OFF), 1, poseNow);
      } else {
        const k = outQuint(Math.min(1, (t - LIFT_OFF) / (SLIDE_IN - LIFT_OFF)));
        at = sleevePose(tile, 0, OUT_Y * (1 - k), Math.PI * .5 * (1 - k), poseNow);
      }
      if (t >= SLIDE_IN) { tile.spin = 0; return false; }
    }
    tile.flyer.position.copy(at.p);
    tile.flyer.quaternion.copy(at.q);
    tile.flyer.scale.copy(at.s);
    return true;
  };

  const makeRecord = (index) => {
    const group = new THREE.Group();
    const coverMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: .55, envMap: env, envMapIntensity: .18, emissive: 0xffffff, emissiveIntensity: .45 });
    const sleeve = new THREE.Mesh(shelfSleeveGeometry, [sleeveEdgeMaterial, sleeveEdgeMaterial, sleeveEdgeMaterial, sleeveEdgeMaterial, coverMaterial, sleeveBackMaterial]);
    const discMaterial = vinylMaterial.clone();
    discMaterial.side = THREE.DoubleSide;
    const disc = new THREE.Mesh(recordDiscGeometry, discMaterial);
    // The record in flight between its sleeve and the platter.
    const flyer = new THREE.Group();
    flyer.add(new THREE.Mesh(recordDiscGeometry, discMaterial), new THREE.Mesh(flyerEdgeGeometry, flyerEdgeMaterial));
    flyer.visible = false;
    const glowMaterial = recordGlowMaterial.clone();
    glowMaterial.uniforms.uTime = shared.uTime;
    glowMaterial.uniforms.uSeed.value = index * 1.9;
    const glow = new THREE.Mesh(recordGlowGeometry, glowMaterial);
    glow.position.z = .03;
    group.add(disc, sleeve, glow);
    shelfRig.add(group, flyer);
    return { group, sleeve, disc, flyer, glow, coverMaterial, discMaterial, glowMaterial, hover: 0, sel: 0, reveal: 0, spin: 0, discX: 0, toDeck: false, move: null };
  };

  const setRecords = ({ row, tones }) => {
    if (!row) { recordEls = null; return; }
    const buttons = [...row.querySelectorAll("button")];
    recordEls = {
      row,
      items: buttons.map((button, index) => {
        const sleeve = button.querySelector(".sleeve");
        const id = button.dataset.trackId;
        const disc = row.ownerDocument.querySelector(`.contact-disc[data-home="${id}"]`);
        const url = ((disc?.style.getPropertyValue("--disc-art") || "").match(/url\(["']?([^"')]+)/) || [])[1] || "";
        return { button, sleeve, disc, url, tone: color(tones[index] || BLUE) };
      })
    };
    while (recordTiles.length < buttons.length) recordTiles.push(makeRecord(recordTiles.length));
    recordEls.items.forEach((item, index) => {
      const tile = recordTiles[index];
      if (!item.url) return;
      const texture = labelFor(item.url);
      tile.coverMaterial.map = texture;
      tile.coverMaterial.emissiveMap = texture;
      tile.coverMaterial.needsUpdate = true;
      tile.discMaterial.uniforms.uMap.value = texture;
      tile.discMaterial.uniforms.uHas.value = 1;
      tile.discMaterial.uniforms.uTone.value.copy(item.tone);
      tile.glowMaterial.uniforms.uTone.value.copy(item.tone);
    });
    prepareConsole();
  };

  // Everything in the console draws after the floor, like the deck does.
  const prepareConsole = () => {
    shelfRig.traverse((object) => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      const additive = materials[0].blending === THREE.AdditiveBlending;
      materials.forEach((material) => { if (!additive) material.transparent = true; });
      object.renderOrder = object === pool ? 9 : additive ? 11 : 10;
    });
  };

  // The cabinet and speakers on the floor, in the dancer's units, for him to
  // walk round, bump into and knock over (Dancer.js). Null when they aren't
  // there (or still dropping in).
  let kitInfo = null;
  const kitPoint = new THREE.Vector3();
  const camPoint = new THREE.Vector3();
  const camRim = new THREE.Vector3();
  const toDancer = (object, x, y, z) => dancer.group.worldToLocal(object.localToWorld(kitPoint.set(x, y, z)));
  const placeRecords = (W, H, D, px, py, dt, pulse, dance) => {
    kitInfo = null;
    const on = !!recordEls && !!deckEls && p.deckA > .002;
    shelfRig.visible = on;
    if (!on) { deckHold = false; return; }
    const { row, items } = recordEls;
    const main = deckEls.main;
    const bar = main.querySelector(".deck-bar");
    const stand = main.parentElement;
    const rowBox = row.getBoundingClientRect();
    if (!bar || !rowBox.width || !row.offsetWidth) { shelfRig.visible = false; return; }
    const s = rowBox.width / row.offsetWidth;
    const mainBox = main.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    const standBox = stand.getBoundingClientRect();
    const time = shared.uTime.value;
    const a = Math.min(1, p.deckA * 1.3);
    const tone = tintNow;
    const bass = Math.min(1, (bandLevels[0] + bandLevels[1] + bandLevels[2] + bandLevels[3]) * .32);
    const drop = (1 - p.deckA) * H * .4;

    // The cabinet, from the deck bar (top shelf) and the record row (bottom).
    const w = mainBox.width;
    const b = Math.max(5, w * .024);
    const pad = w * .02;
    const left = mainBox.left - b - pad;
    const right = mainBox.right + b + pad;
    const cw = right - left;
    const depth = w * .5;
    const top = barBox.top - pad - b;
    const midTop = barBox.bottom + pad;
    const shelfTop = midTop + b;
    const floor0 = rowBox.bottom;
    const legH = w * .055;
    const floorY = floor0 + b + legH;
    const y = (screen) => top - screen;
    const rock = dancer.group.visible ? dancer.cabBump() : 0;
    cabinet.position.set((left + right) / 2 - W / 2 + rock * Math.sin(time * 46) * w * .008, H / 2 - top - drop, -D);
    cabinet.rotation.set(-.06 - py * .03, -px * .04, rock * Math.sin(time * 46 + 1) * .012);
    const inner = cw - 2 * b;
    const body = floor0 - top - b;
    cab.top.scale.set(cw, b, depth);
    cab.top.position.set(0, -b / 2, -depth / 2);
    cab.bottom.scale.set(cw, b, depth);
    cab.bottom.position.set(0, y(floor0) - b / 2, -depth / 2);
    cab.mid.scale.set(inner, b, depth - 4);
    cab.mid.position.set(0, y(midTop) - b / 2, -depth / 2 - 2);
    cab.sides.forEach((board, side) => {
      board.scale.set(b, body, depth);
      board.position.set((side ? 1 : -1) * (cw - b) / 2, -b - body / 2, -depth / 2);
    });
    cab.back.scale.set(inner, body, 2);
    cab.back.position.set(0, -b - body / 2, -depth + 1);
    const plateH = midTop - top - b;
    cab.faceplate.scale.set(inner - 2, plateH - 2, 6);
    cab.faceplate.position.set(0, -b - plateH / 2, -4);
    // The display, over the faceplate where the DOM bar sits, and its lamp:
    // dark with no record, breathing while it waits for the needle, lit as it plays.
    const turntableEl = stand;
    const toneCss = getComputedStyle(turntableEl).getPropertyValue("--tone").trim() || BLUE;
    drawDisplay(bar, s, toneCss);
    const glowPx = DISPLAY_GLOW * s;
    cab.display.scale.set(barBox.width + glowPx * 2, barBox.height + glowPx * 2, 1);
    cab.display.position.set(barBox.left + barBox.width / 2 - (left + right) / 2, y(barBox.top + barBox.height / 2), -.6);
    displayMaterial.opacity = a;
    const ledEl = bar.querySelector(".deck-led");
    cab.led.visible = !!ledEl;
    if (ledEl) {
      const ledBox = ledEl.getBoundingClientRect();
      cab.led.scale.setScalar(ledBox.width);
      cab.led.position.set(ledBox.left + ledBox.width / 2 - (left + right) / 2, y(ledBox.top + ledBox.height / 2), -.4);
      const loaded = turntableEl.classList.contains("has-record");
      const lit = turntableEl.classList.contains("is-playing");
      if (!loaded) displayLedMaterial.color.set(0x3a3c47);
      else displayLedMaterial.color.copy(tone).multiplyScalar(lit ? 1.6 : calm ? 1 : .35 + .65 * (.5 - .5 * Math.cos(time * Math.PI * 2 / 1.6)));
      displayLedMaterial.opacity = a;
    }
    const screwR = Math.max(1.3, plateH * .045);
    cab.screws.forEach((screw, index) => {
      screw.scale.set(screwR, screwR, 2);
      screw.position.set((index % 2 ? 1 : -1) * (inner / 2 - 1 - screwR * 3), -b - (index < 2 ? screwR * 3 + 1 : plateH - 1 - screwR * 3), -.5);
    });
    cab.glassTop.scale.set(cw + 8, Math.max(2, b * .35), depth + 6);
    cab.glassTop.position.set(0, Math.max(2, b * .35) / 2, -depth / 2 + 3);
    const rodR = Math.max(1.2, b * .2);
    cab.rods.forEach((rod, index) => {
      rod.scale.set(cw + 2, rodR, rodR);
      rod.position.set(0, index ? y(floor0) - b + rodR * .4 : -rodR * .4, rodR * .6);
    });
    const tall = floor0 - top;
    cab.uprights.forEach((upright, side) => {
      upright.scale.set(rodR, tall, rodR);
      upright.position.set((side ? 1 : -1) * (cw / 2 - rodR * .3), -tall / 2, rodR * .6);
    });
    const knobGap = barBox.left - (left + b);
    const knobR = Math.max(4, Math.min(knobGap * .3, plateH * .3));
    cab.knobs.forEach((knob, side) => {
      knob.position.set((side ? 1 : -1) * (barBox.width / 2 + knobGap / 2), -b - plateH / 2, -1 + knobR * .45);
      knob.scale.set(knobR * 2, knobR * 2, knobR * .9);
    });
    const volume = deckEls.volume ? Number(deckEls.volume.value) : .72;
    cab.knobs[0].rotation.z = -THREE.MathUtils.degToRad(-135 + volume * 270);
    cab.knobs[1].rotation.z -= dt * holoA * 1.2;
    knobMarkMaterial.color.copy(tone).multiplyScalar(1.4 * a);
    cab.legs.forEach((leg, index) => {
      const lw = b * 1.5;
      leg.scale.set(lw, legH, lw);
      leg.position.set((index % 2 ? 1 : -1) * (cw / 2 - b * 2.2), y(floor0) - b - legH / 2, index < 2 ? -b * 2 : -depth + b * 2);
      const foot = cab.feet[index];
      foot.scale.set(lw * .62, Math.max(1.5, legH * .12), lw * .62);
      foot.position.set(leg.position.x, y(floor0) - b - legH + Math.max(1.5, legH * .12) / 2, leg.position.z);
    });
    // Strip light under the middle shelf, and its light on the back panel.
    const shelfH = floor0 - shelfTop;
    cab.lip.scale.set(inner, Math.max(1.5, 2.2 * s), 1);
    cab.lip.position.set(0, y(shelfTop) - 1.5, -3);
    cab.spill.scale.set(inner, shelfH, 1);
    cab.spill.position.set(0, y(shelfTop) - shelfH / 2, -depth + 3);
    stripMaterial.uniforms.uTone.value.copy(tone);
    let hoverAt = -9, hoverA = 0, selAt = -9, selA = 0;
    const marks = [-9, -9, -9, -9];
    items.forEach(({ button }, index) => {
      const tile = recordTiles[index];
      const at = (button.offsetLeft + button.offsetWidth / 2) / row.offsetWidth;
      if (index < 4) marks[index] = at;
      if (tile.hover > hoverA) { hoverA = tile.hover; hoverAt = at; }
      if (tile.sel > selA) { selA = tile.sel; selAt = at; }
    });
    [cab.lip.material, cab.spill.material].forEach((material) => {
      material.uniforms.uBase.value = (.6 + bass * .5 + pulse * .4) * a;
      material.uniforms.uSpot.value.set(hoverAt, selAt, hoverA * 1.2 * a, selA * (.6 + pulse * .6) * a);
      material.uniforms.uMarks.value.fromArray(marks);
      material.uniforms.uMarkA.value = (1.6 + pulse * .6) * a;
    });
    pool.position.set(standBox.left + standBox.width / 2 - W / 2, H / 2 - floorY - drop, -D - depth * .6);
    pool.scale.set(standBox.width * 1.15, w * .5, 1);
    poolMaterial.uniforms.uTone.value.copy(tone);
    poolMaterial.uniforms.uA.value = (.32 + holoA * .25 + pulse * .35) * a;

    // Speakers, in the side columns, standing on the same floor and turned in
    // towards the deck. Perspective shows more of whichever side faces the
    // middle of the screen, so each is placed by its edge as drawn: the same
    // gap from the cabinet as drawn, on both sides.
    const cabH = floorY - top;
    cabinet.updateMatrix();
    const screenX = (x, y, z, matrix) => {
      edgePoint.set(x, y, z).applyMatrix4(matrix);
      return W / 2 + edgePoint.x * D / -edgePoint.z;
    };
    const cabEdge = (side) => {
      let edge = side ? -Infinity : Infinity;
      [0, -(floorY - top)].forEach((cy) => [0, -depth].forEach((cz) => {
        const x = screenX((side ? 1 : -1) * cw / 2, cy, cz, cabinet.matrix);
        edge = side ? Math.max(edge, x) : Math.min(edge, x);
      }));
      return edge;
    };
    speakers.forEach((speaker, side) => {
      const gap = w * .09;
      const from = side ? right + gap : standBox.left;
      const to = side ? standBox.right : left - gap;
      const column = to - from;
      const sw = Math.min(column * .8, (cabH + w * .16) / SPK_TALL);
      speaker.group.visible = sw > 36;
      if (!speaker.group.visible) return;
      let cx = side ? from + sw / 2 : to - sw / 2;
      const place = () => {
        speaker.group.position.set(cx - W / 2, H / 2 - floorY - drop, -D - sw * SPK_DEPTH / 2);
        speaker.group.rotation.set(-.06 - py * .03, (side ? -1 : 1) * SPK_TOE - px * .04, 0);
        speaker.group.scale.setScalar(sw);
        speaker.group.updateMatrix();
      };
      place();
      let inner = side ? Infinity : -Infinity;
      [-.52, .52].forEach((x) => [0, SPK_TALL].forEach((y) => [-.45, .45].forEach((z) => {
        const at = screenX(x, y, z, speaker.group.matrix);
        inner = side ? Math.min(inner, at) : Math.max(inner, at);
      })));
      const edge = cabEdge(side);
      cx += side ? edge + gap - inner : edge - gap - inner;
      place();
      // Knocked over (or being stood back up): tipped about the bottom edge
      // on the side it leans to.
      const tilt = dancer.group.visible ? dancer.speakerTilt(side) : 0;
      const pivot = tilt ? Math.sign(tilt) * .52 : 0;
      speaker.body.rotation.z = -tilt;
      speaker.body.position.set(pivot - pivot * Math.cos(tilt), pivot * Math.sin(tilt), 0);
      const thump = bass * .05 + pulse * dance * .025;
      speaker.woofer.position.z = SPK_DEPTH / 2 + thump;
      speaker.woofer.scale.setScalar(1 + thump * .6);
      speaker.ringMaterial.color.copy(tone).multiplyScalar((.55 + bass * 1.1 + pulse * .5) * a);
    });

    if (p.deckA > .985 && dancer.group.visible) {
      cabinet.updateWorldMatrix(true, false);
      dancer.group.updateWorldMatrix(true, false);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, ground = 0;
      [-1, 1].forEach((sx) => [0, -depth].forEach((cz) => {
        const v = toDancer(cabinet, sx * cw / 2, y(floorY), cz);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
        z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z);
        ground = v.y;
      }));
      const cab = { x0, x1, z0, z1, h: toDancer(cabinet, 0, 0, 0).y - ground };
      kitInfo = {
        floor: ground,
        cab,
        speakers: speakers.map((speaker, side) => {
          if (!speaker.group.visible) return null;
          speaker.group.updateWorldMatrix(false, false);
          const foot = toDancer(speaker.group, 0, 0, 0).clone();
          const edge = toDancer(speaker.group, .52, 0, 0);
          const pw = Math.hypot(edge.x - foot.x, edge.z - foot.z);
          const h = toDancer(speaker.group, 0, SPK_TALL, 0).y - foot.y;
          let hw = 0, hd = 0;
          [-.5, .5].forEach((cx) => [-.45, .45].forEach((cz) => {
            const v = toDancer(speaker.group, cx, 0, cz);
            hw = Math.max(hw, Math.abs(v.x - foot.x));
            hd = Math.max(hd, Math.abs(v.z - foot.z));
          }));
          // Tipped in towards the cabinet, it comes to rest against it.
          const gap = side ? foot.x - pw - cab.x1 : cab.x0 - foot.x - pw;
          const restIn = THREE.MathUtils.clamp(Math.atan2(Math.max(gap, .02), cab.h), .12, 1.2);
          return { x: foot.x, z: foot.z, hw, hd, pw, h, inward: side ? -1 : 1, restIn };
        })
      };
      // Where to reach for the records and the tonearm from in front of the
      // cabinet: each sleeve's middle, and the arm's head seen from the
      // camera, brought forward to where he stands (z: front, heights
      // above the kit's floor).
      const front = cab.z1 + .16;
      dancer.group.worldToLocal(camera.getWorldPosition(camPoint));
      const forward = (v) => {
        const k = (front - camPoint.z) / (v.z - camPoint.z);
        return { x: camPoint.x + (v.x - camPoint.x) * k, y: camPoint.y + (v.y - camPoint.y) * k - ground };
      };
      kitInfo.front = front;
      kitInfo.sleeves = recordTiles.slice(0, items.length).map((tile) => {
        const v = dancer.group.worldToLocal(tile.group.getWorldPosition(kitPoint));
        return { x: v.x, y: v.y - ground, z: v.z };
      });
      tonearm.updateWorldMatrix(true, false);
      kitInfo.arm = forward(toDancer(tonearm, armEnd.x, armEnd.y, ARM_Z).clone());
      knob.updateWorldMatrix(true, false);
      kitInfo.knob = forward(toDancer(knob, 0, 0, 0).clone());
    }

    // The records themselves.
    let holding = false;
    if (recordTiles.some((tile) => tile.move) || items.some(({ button }, index) => button.classList.contains("selected") !== recordTiles[index].toDeck)) {
      deckRig.updateMatrixWorld(true);
      shelfRig.updateWorldMatrix(false, false);
      invShelf.copy(shelfRig.matrixWorld).invert();
    }
    items.forEach((item, index) => {
      const tile = recordTiles[index];
      const { button, sleeve, disc } = item;
      const style = button.style;
      const alpha = style.visibility === "hidden" ? 0 : style.opacity === "" ? 1 : parseFloat(style.opacity);
      tile.group.visible = alpha > .01;
      if (!tile.group.visible) { tile.flyer.visible = false; tile.move = null; tile.toDeck = button.classList.contains("selected"); return; }
      const box = sleeve.getBoundingClientRect();
      const size = box.height;
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const hovered = button.matches(":hover, :focus-visible") || dancer.pulling() === index;
      const selected = button.classList.contains("selected");
      tile.hover += ((hovered ? 1 : 0) - tile.hover) * Math.min(1, dt * 7);
      tile.sel += ((selected ? 1 : 0) - tile.sel) * Math.min(1, dt * 4);
      const reach = hovered || !!tile.move;
      tile.reveal += ((reach ? 1 : 0) - tile.reveal) * Math.min(1, dt * (reach ? 5 : 7));
      const r = tile.reveal;
      const out = smooth(r, 0, .7);
      const lift = smooth(r, .3, 1);
      // Face-out on the shelf, leaning back against the back panel and turned
      // a little, alternately (the empty sleeve of the record on the deck
      // leans further). Hover pulls it forward and upright.
      const lean = (.2 + tile.sel * .14) * (1 - out);
      const yaw = (index % 2 ? -1 : 1) * .1 * (1 - out);
      tile.group.position.set(
        cx - W / 2,
        H / 2 - cy - drop + lift * size * .1,
        -D - size * .3 + out * size * .5
      );
      tile.group.rotation.set(
        -lean - py * .03,
        yaw - px * .04 + out * Math.sin(time * 1.5 + index) * .05,
        -domAngle(button)
      );
      tile.group.scale.setScalar(size * (1 + lift * .1) * (.85 + alpha * .15));

      tile.group.updateMatrix();

      // The vinyl. Hovered, it peeks out of its sleeve. Loaded, it slides out,
      // lifts off the shelf and flies in an arc onto the platter; swapped out,
      // it flies back and slips into its sleeve. The flight is 3D, between the
      // sleeve and the platter as they are on this frame, so nothing jumps
      // when the DOM record changes parent.
      if (selected !== tile.toDeck) {
        const from = tile.move ? capture(tile.flyer) : null;
        tile.toDeck = selected;
        tile.move = calm ? null : { t: 0, from, x0: tile.discX, a0: selected ? tile.spin : deckAngle };
      }
      if (tile.move && !flyRecord(tile, dt)) tile.move = null;
      if (tile.move && tile.toDeck) holding = true;
      tile.flyer.visible = !!tile.move;
      const home = !!disc && disc.parentElement === sleeve && !selected;
      tile.disc.visible = home && !tile.move && r > .2;
      tile.discX = tile.disc.visible ? .34 * smooth(r, .4, 1) : 0;
      if (tile.disc.visible) {
        tile.spin += dt * tile.hover * 5;
        tile.disc.position.set(tile.discX, 0, -.01);
        tile.disc.rotation.z = -tile.spin;
      }
      tile.discMaterial.uniforms.uLight.value = 2.3 + px * .5 + tile.spin;
      tile.discMaterial.uniforms.uBeat.value = pulse;
      // Kept under the bloom threshold even for a white cover facing the camera.
      tile.coverMaterial.emissiveIntensity = Math.min(.68, .48 + tile.hover * .1 + pulse * .06);
      tile.coverMaterial.opacity = alpha * a;
      tile.glowMaterial.uniforms.uGlow.value = (.1 + tile.hover * .8 + tile.sel * .35 + pulse * (.2 + tile.sel * .5)) * alpha;
      tile.glowMaterial.uniforms.uLine.value = (tile.sel * (.8 + pulse * .8) + tile.hover * .5) * alpha;
    });
    deckHold = holding;
    // The record on its way to the deck, for the dancer to carry: where it
    // is, seen from the camera, brought forward to where he stands.
    if (kitInfo) {
      const flying = recordTiles.find((tile) => tile.move && tile.toDeck && tile.flyer.visible);
      if (flying) {
        flying.flyer.updateWorldMatrix(true, false);
        const v = dancer.group.worldToLocal(flying.flyer.getWorldPosition(kitPoint));
        const k = (kitInfo.front - camPoint.z) / (v.z - camPoint.z);
        // (And how big it looks there: its rim, the same way.)
        const rim = dancer.group.worldToLocal(flying.flyer.localToWorld(camRim.set(.46, 0, 0)));
        const kr = (kitInfo.front - camPoint.z) / (rim.z - camPoint.z);
        const fx = camPoint.x + (v.x - camPoint.x) * k, fy = camPoint.y + (v.y - camPoint.y) * k;
        const r = Math.hypot(camPoint.x + (rim.x - camPoint.x) * kr - fx, camPoint.y + (rim.y - camPoint.y) * kr - fy);
        kitInfo.flyer = { x: fx, y: fy - kitInfo.floor, r, t: flying.move.t };
      } else kitInfo.flyer = null;
    }

    [gunmetal, gunmetalV, chrome, cabinetInner, faceplateMaterial, knobMaterial, lacquer, rubber, silkMaterial, holeMaterial, coneMaterial, capMaterial, sleeveEdgeMaterial, sleeveBackMaterial].forEach((material) => { material.opacity = a; });
    smokedGlass.opacity = .62 * a;
  };

  // ---- The reel: the film strip wrapped round a drum (rides the camera) -----
  // Strip coordinates are pixels along the film, with frame 0 centred at s = 0.
  // The vertex shader rolls them onto a drum whose front touches depth D, so
  // with no bend the strip sits flat and lines up with the DOM conveyor.
  const BEND = /* glsl */ `
    uniform float uOffset, uBend;
    varying float vTh;
    vec3 bendStrip(float s, float y){
      float x = s - uOffset;
      vTh = x * uBend;
      if (uBend < 1e-7) return vec3(x, y, 0.);
      return vec3(sin(vTh) / uBend, y, (cos(vTh) - 1.) / uBend);
    }
  `;
  // Faces turned more than ~70° away fade out; nothing wraps round the back.
  const DRUM = /* glsl */ `
    float drumVis(float th){ return 1. - smoothstep(1.05, 1.5, abs(th)); }
    float drumSheen(float th){ return pow(max(0., cos(th * 1.7 + .6)), 36.); }
  `;
  const reelRig = new THREE.Group();
  reelRig.visible = false;
  camera.add(reelRig);
  const reelU = { uOffset: { value: 0 }, uBend: { value: 0 }, uA: { value: 0 }, uPaper: { value: 0 } };

  const bandMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...shared,
      ...reelU,
      uMid: { value: 0 }, uLen: { value: 1 }, uHalf: { value: 1 },
      uLeft: { value: 0 }, uRight: { value: 1 },
      uBand: { value: 20 }, uFh: { value: 100 }, uFw: { value: 100 }, uStep: { value: 100 },
      uRows: { value: 1 }, uCapW: { value: 100 }, uCapH: { value: 10 }, uCaps: { value: null },
      uGold: { value: color("#d9a441") },
      uBack: { value: new THREE.Color(.78, .6, .4) }
    },
    vertexShader: /* glsl */ `
      ${BEND}
      uniform float uMid, uLen, uHalf;
      varying vec2 vL;
      void main(){
        float s = uMid + position.x * uLen;
        float y = position.y * uHalf * 2.;
        vL = vec2(s, y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(bendStrip(s, y), 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA, uPaper, uLeft, uRight, uBand, uFh, uFw, uStep, uRows, uCapW, uCapH;
      uniform sampler2D uCaps;
      uniform vec3 uGold, uBack;
      varying vec2 vL;
      varying float vTh;
      ${DRUM}
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main(){
        float edgeY = uFh * .5 + uBand;
        float ay = abs(vL.y);

        // Sprocket holes, lit from behind like a projector gate.
        float pitch = uBand * .84;
        vec2 hp = vec2(mod(vL.x - uLeft, pitch) - pitch * .25, ay - (edgeY - uBand * .41));
        float hd = box(hp, vec2(uBand * .21, uBand * .15), uBand * .05);
        float hole = 1. - smoothstep(-.6, .6, hd / max(fwidth(hd), 1e-3) * .5);

        vec3 col = vec3(.011, .0105, .013);
        col += vec3(.05, .048, .055) * drumSheen(vTh) * smoothstep(edgeY, edgeY - uBand * .2, ay);
        col += vec3(.025) * smoothstep(1.2, 0., abs(ay - edgeY + .6));

        // Edge print under each frame.
        float idx = floor((vL.x + uStep * .5) / uStep);
        float lx = vL.x - (idx * uStep - uFw * .5) - 6.;
        float cy = -(uFh * .5 + uBand * .22);
        float v = (vL.y - (cy - uCapH * .5)) / uCapH;
        if (idx >= 0. && idx < uRows && lx >= 0. && lx < uCapW && v >= 0. && v <= 1.) {
          float t = texture2D(uCaps, vec2(lx / uCapW, 1. - (idx + 1. - v) / uRows)).a;
          col = mix(col, uGold * .8, t * .9);
        }

        float flick = .92 + .08 * sin(vL.x * .013 + vTh * 9.);
        col = mix(col, uBack * flick * (1. - uPaper), hole);
        float ends = smoothstep(uLeft, uLeft + 2., vL.x) * (1. - smoothstep(uRight - 2., uRight, vL.x));
        float a = uA * drumVis(vTh) * ends * mix(1., 1. - uPaper, hole);
        gl_FragColor = vec4(col, a);
      }
    `
  });

  const frameGeometry = new THREE.PlaneGeometry(1, 1, 40, 1);
  const makeFrameMaterial = () => new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      ...shared,
      ...reelU,
      uS: { value: 0 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uMap: { value: null },
      uMedia: { value: 16 / 9 },
      uContain: { value: 0 },
      uHas: { value: 0 },
      uDecode: { value: 0 },
      uFocus: { value: 0 },
      // A collage: up to four clips in a grid of uGrid (columns, rows; 0: not
      // a collage), uMap and uMap1…3 (each one's aspect in uCells, whether it
      // has a frame yet in uCellHas), each fitted as uContain says.
      uGrid: { value: new THREE.Vector2() },
      uMap1: { value: null },
      uMap2: { value: null },
      uMap3: { value: null },
      uCells: { value: new THREE.Vector4(16 / 9, 16 / 9, 16 / 9, 16 / 9) },
      uCellHas: { value: new THREE.Vector4() }
    },
    vertexShader: /* glsl */ `
      ${BEND}
      uniform float uS;
      uniform vec2 uSize;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(bendStrip(uS + position.x * uSize.x, position.y * uSize.y), 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap, uMap1, uMap2, uMap3;
      uniform vec2 uSize;
      uniform float uA, uMedia, uContain, uHas, uFocus, uDecode;
      uniform vec2 uGrid;
      uniform vec4 uCells, uCellHas;
      varying vec2 vUv;
      varying float vTh;
      ${DRUM}
      void main(){
        vec2 p = (vUv - .5) * uSize;
        vec2 q = abs(p) - (uSize * .5 - 4.);
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 4.;
        float mask = 1. - smoothstep(-.5, .5, d / max(fwidth(d), 1e-3));

        // object-fit: cover, or contain for the portrait clips.
        vec2 uv = vUv - .5;
        float ratio = uMedia / (uSize.x / uSize.y);
        if (uContain > .5) { if (ratio > 1.) uv.y *= ratio; else uv.x /= ratio; }
        else { if (ratio > 1.) uv.x /= ratio; else uv.y *= ratio; }
        uv += .5;
        float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        vec3 tex = texture2D(uMap, clamp(uv, 0., 1.)).rgb;
        float has = inside * uHas;
        if (uGrid.x > .5) {
          // Which cell (left to right, then top to bottom), and where in it,
          // with a thin gap between them.
          float gap = 3.;
          vec2 cell = (uSize - gap * (uGrid - 1.)) / uGrid;
          vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
          vec2 at = clamp(floor(px / (cell + gap)), vec2(0.), uGrid - 1.);
          vec2 local = (px - at * (cell + gap)) / cell;
          float k = at.x + at.y * uGrid.x;
          vec4 pick = vec4(step(k, .5), step(abs(k - 1.), .5), step(abs(k - 2.), .5), step(2.5, k));
          vec2 cuv = local - .5;
          float cr = dot(uCells, pick) / (cell.x / cell.y);
          if (uContain > .5) { if (cr > 1.) cuv.y *= cr; else cuv.x /= cr; }
          else { if (cr > 1.) cuv.x /= cr; else cuv.y *= cr; }
          cuv = vec2(cuv.x, -cuv.y) + .5;
          float fits = step(0., cuv.x) * step(cuv.x, 1.) * step(0., cuv.y) * step(cuv.y, 1.);
          cuv = clamp(cuv, 0., 1.);
          tex = texture2D(uMap, cuv).rgb * pick.x + texture2D(uMap1, cuv).rgb * pick.y
              + texture2D(uMap2, cuv).rgb * pick.z + texture2D(uMap3, cuv).rgb * pick.w;
          has = step(0., local.x) * step(local.x, 1.) * step(0., local.y) * step(local.y, 1.) * fits * dot(uCellHas, pick);
        }
        // Video textures arrive sRGB-encoded; the portrait canvas is already linear.
        if (uDecode > .5) tex = mix(tex / 12.92, pow((tex + .055) / 1.055, vec3(2.4)), step(.04045, tex));
        // Peak just under the bloom threshold: bright UI clips stay crisp, not haloed.
        vec3 col = mix(vec3(.007, .007, .009), tex * .86, has);

        // The clip in the gate is lit; the rest wait in the dark.
        col *= mix(.2, 1., uFocus);
        col *= mix(.15, 1., smoothstep(.05, 1., cos(vTh)));
        // (Faint: any brighter and it greys out the clip under it.)
        col += vec3(1., .86, .8) * drumSheen(vTh) * .016;
        gl_FragColor = vec4(col, mask * uA * drumVis(vTh));
      }
    `
  });

  // Media textures are made once per element and kept across rebuilds.
  const mediaTextures = new Map();
  const mediaFor = (el) => {
    let entry = mediaTextures.get(el);
    if (entry) return entry;
    if (el.tagName === "VIDEO") {
      entry = { video: el, texture: new THREE.VideoTexture(el), last: -1, ready: false };
    } else if (el.tagName === "DIV") {
      // A collage: its clips, each its own video texture, laid out in a grid
      // by the frame's shader.
      entry = { collage: [...el.querySelectorAll("video")].slice(0, 4).map(mediaFor), ready: false };
      mediaTextures.set(el, entry);
      return entry;
    } else {
      const canvas = document.createElement("canvas");
      entry = { img: el, canvas, texture: new THREE.CanvasTexture(canvas), ready: false };
    }
    entry.texture.colorSpace = THREE.SRGBColorSpace;
    entry.texture.minFilter = THREE.LinearFilter;
    entry.texture.generateMipmaps = false;
    mediaTextures.set(el, entry);
    return entry;
  };
  const refreshMedia = (entry) => {
    if (entry.collage) {
      entry.collage.forEach(refreshMedia);
      entry.ready = entry.collage.some((clip) => clip.ready);
    } else if (entry.video) {
      const video = entry.video;
      if (video.readyState < 2) return;
      if (!entry.ready || (!video.paused && video.currentTime !== entry.last)) {
        entry.last = video.currentTime;
        entry.texture.needsUpdate = true;
        entry.ready = true;
      }
    } else if (!entry.ready && entry.img.complete && entry.img.naturalWidth) {
      // The portrait is huge; a 1600px copy is plenty for one frame.
      const { img, canvas } = entry;
      canvas.width = 1600;
      canvas.height = Math.round(1600 * img.naturalHeight / img.naturalWidth);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      entry.texture.needsUpdate = true;
      entry.ready = true;
    }
  };
  const mediaAspect = (entry, fallback) => {
    if (entry.video) return entry.video.videoWidth ? entry.video.videoWidth / entry.video.videoHeight : fallback;
    return entry.canvas.width > 300 ? entry.canvas.width / entry.canvas.height : fallback;
  };

  let reel = null;
  let captionTexture = null;
  const setReel = ({ items, centres, fw, fh, band, left, right, captions, R }) => {
    if (reel) {
      reelRig.remove(reel.band);
      reel.band.geometry.dispose();
      reel.frames.forEach((item) => { reelRig.remove(item.mesh); item.mesh.material.dispose(); });
    }
    const step = centres.length > 1 ? centres[1] - centres[0] : fw;

    // Edge-print captions, one row each, drawn once into an atlas.
    const fontPx = 26;
    const rowH = 40;
    const atlas = document.createElement("canvas");
    atlas.width = 1024;
    atlas.height = rowH * captions.length;
    const g = atlas.getContext("2d");
    g.fillStyle = "#fff";
    g.textBaseline = "middle";
    g.font = `500 ${fontPx}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
    if ("letterSpacing" in g) g.letterSpacing = fontPx * .14 + "px";
    captions.forEach((text, index) => g.fillText(text, 2, index * rowH + rowH / 2 + 1));
    captionTexture?.dispose();
    captionTexture = new THREE.CanvasTexture(atlas);
    captionTexture.anisotropy = 4;
    const capFont = Math.max(8, band * .21);

    const length = right - left;
    const bandMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, Math.min(1400, Math.ceil(length / 22)), 1), bandMaterial);
    bandMesh.frustumCulled = false;
    bandMesh.renderOrder = 3;
    reelRig.add(bandMesh);
    const bu = bandMaterial.uniforms;
    bu.uMid.value = (left + right) / 2;
    bu.uLen.value = length;
    bu.uHalf.value = fh / 2 + band;
    bu.uLeft.value = left;
    bu.uRight.value = right;
    bu.uBand.value = band;
    bu.uFh.value = fh;
    bu.uFw.value = fw;
    bu.uStep.value = step;
    bu.uRows.value = captions.length;
    bu.uCapW.value = atlas.width * capFont / fontPx;
    bu.uCapH.value = rowH * capFont / fontPx;
    bu.uCaps.value = captionTexture;

    const frames = items.map((item, index) => {
      const material = makeFrameMaterial();
      const mesh = new THREE.Mesh(frameGeometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      const entry = mediaFor(item.el);
      material.uniforms.uS.value = centres[index];
      material.uniforms.uSize.value.set(fw, fh);
      const u = material.uniforms;
      if (entry.collage) {
        const n = entry.collage.length;
        u.uGrid.value.set(n > 1 ? 2 : 1, n > 2 ? 2 : 1);
        [u.uMap, u.uMap1, u.uMap2, u.uMap3].forEach((slot, k) => { slot.value = (entry.collage[k] || entry.collage[0]).texture; });
      } else {
        u.uMap.value = entry.texture;
      }
      u.uContain.value = item.contain ? 1 : 0;
      u.uDecode.value = entry.video || entry.collage ? 1 : 0;
      reelRig.add(mesh);
      return { mesh, entry, centre: centres[index] };
    });
    reel = { band: bandMesh, frames, fw, fh, step, R };
  };

  // The room takes its colour from whatever is in the gate.
  const tintCanvas = document.createElement("canvas");
  tintCanvas.width = tintCanvas.height = 6;
  const tintContext = tintCanvas.getContext("2d", { willReadFrequently: true });
  const tintNow = color(BLUE);
  const tintGoal = color(BLUE);
  const blue = color(BLUE);
  let tintTick = 0;
  const sampleTint = (entry) => {
    try {
      tintContext.drawImage(entry.video || entry.canvas, 0, 0, 6, 6);
      const data = tintContext.getImageData(0, 0, 6, 6).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
      const n = data.length / 4 * 255;
      r /= n; g /= n; b /= n;
      const top = Math.max(r, g, b, .05);
      tintGoal.setRGB(r / top, g / top, b / top, THREE.SRGBColorSpace).lerp(blue, .45);
    } catch {
      // A frame that can't be read just keeps the last colour.
    }
  };

  // ---- Side B: a crate of record sleeves (rides the camera) -----------------
  // Sleeves stand in a lacquered crate. The one being played is lifted out and
  // turned to face you, its record sliding out the side; the ones already
  // played lean forward against the front of the crate.
  const crateRig = new THREE.Group();
  crateRig.visible = false;
  camera.add(crateRig);
  const crateParts = new THREE.Group();
  crateRig.add(crateParts);
  const crateMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.035, .036, .045), metalness: .55, roughness: .32, envMap: env, envMapIntensity: 1.1, transparent: true });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(.8, .82, .9), metalness: 1, roughness: .3, envMap: env, envMapIntensity: .75, transparent: true });
  const plateMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .4, roughness: .4, envMap: env, envMapIntensity: .9, transparent: true });
  const edgeMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .05, .055), transparent: true });
  const backMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(.018, .018, .021), transparent: true });
  const crateMaterials = [crateMaterial, trimMaterial, plateMaterial, edgeMaterial, backMaterial];

  const makePlate = (fontFamily) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const g = canvas.getContext("2d");
    g.fillStyle = "#17181f";
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "#cfcdc6";
    g.textBaseline = "middle";
    g.font = `600 54px ${fontFamily}`;
    if ("letterSpacing" in g) g.letterSpacing = "10px";
    g.fillText("SIDE B", 64, 128);
    g.globalAlpha = .55;
    g.font = `500 34px ${fontFamily}`;
    if ("letterSpacing" in g) g.letterSpacing = "7px";
    g.textAlign = "right";
    g.fillText("SELECTED WORK · 05", 960, 130);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };

  const coverVertex = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `;
  const coverFragment = /* glsl */ `
    uniform sampler2D uMap;
    uniform float uA, uLight, uHas, uTime, uSheen;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    void main(){
      vec3 tex = mix(vec3(.03), texture2D(uMap, vUv).rgb, uHas);
      vec3 col = tex * mix(.18, .8, uLight);
      // Gloss on the sleeve's laminate: a soft band that travels as it turns.
      float facing = max(dot(normalize(vN), normalize(vV)), 0.);
      float sheenX = (vUv.x * .8 + vUv.y * .5 - uSheen) * 5.;
      float band = exp(-sheenX * sheenX);
      col += vec3(1., .88, .82) * band * .05 * uLight;
      col *= .55 + .45 * facing;
      // Worn edges.
      vec2 e = min(vUv, 1. - vUv);
      col *= .75 + .25 * smoothstep(0., .015, min(e.x, e.y));
      gl_FragColor = vec4(col, uA);
    }
  `;
  const discFragment = /* glsl */ `
    uniform float uA, uLight, uSpin;
    uniform vec3 uTone;
    varying vec2 vUv;
    void main(){
      vec2 q = vUv * 2. - 1.;
      float r = length(q);
      float a = atan(q.y, abs(q.x) < 1e-5 ? 1e-5 : q.x);
      float fwr = fwidth(r) * 380.;
      float fine = mix(.5, .5 + .5 * sin(r * 380.), 1. - smoothstep(.5, 2., fwr));
      float gaps = smoothstep(.008, 0., abs(r - .62)) + smoothstep(.008, 0., abs(r - .8));
      float s = abs(cos(a - .9));
      vec3 col = vec3(.006, .006, .008) + vec3(.008) * fine;
      col += vec3(1., .86, .8) * (pow(s, 60.) * .45 + pow(s, 8.) * .04) * smoothstep(.36, .5, r) * (.7 + .3 * fine) * (1. - gaps * .6);
      col += vec3(.12, .125, .15) * smoothstep(.975, .995, r);
      // Label, turning.
      float t = fract((a + uSpin) / 6.28318);
      vec3 label = uTone * (.45 + .55 * smoothstep(0., 1., abs(t - .5) * 2.));
      label = mix(label, vec3(.9, .9, .88), step(abs(t - .25), .006) * step(.2, r) * step(r, .3));
      col = mix(col, label, 1. - smoothstep(.335, .34, r));
      col = mix(col, vec3(.85, .85, .82), 1. - smoothstep(.04, .045, r));
      col = mix(col, vec3(.02), 1. - smoothstep(.022, .026, r));
      col *= mix(.35, 1., uLight);
      gl_FragColor = vec4(col, uA * (1. - smoothstep(.995, 1., r)));
    }
  `;
  const discGeometry = new THREE.PlaneGeometry(1, 1);
  const sleeveGeometry = new THREE.BoxGeometry(1, 1, 1);

  const coverFor = (img) => {
    const canvas = document.createElement("canvas");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { img, canvas, texture, ready: false };
  };
  const refreshCover = (cover) => {
    if (cover.ready || !cover.img.complete || !cover.img.naturalWidth) return;
    cover.canvas.width = cover.canvas.height = 1024;
    const g = cover.canvas.getContext("2d");
    // object-fit: cover into a square.
    const { naturalWidth: w, naturalHeight: h } = cover.img;
    const side = Math.min(w, h);
    g.drawImage(cover.img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 1024, 1024);
    cover.texture.needsUpdate = true;
    cover.ready = true;
  };
  const coverCache = new Map();

  let crate = null;
  let plateFont = "";
  const setWork = ({ covers, tones, S }) => {
    crateParts.children.forEach((part) => { if (part.geometry !== sleeveGeometry) part.geometry.dispose(); });
    crateParts.clear();
    crate?.sleeves.forEach((sleeve) => {
      crateRig.remove(sleeve.group);
      sleeve.coverMaterial.dispose();
      sleeve.disc.material.dispose();
    });

    const n = covers.length;
    const thick = Math.max(3, S * .014);
    const gap = S * .13;
    const wall = S * .028;
    const inner = S * 1.18;
    const front = S * .1;
    const back = -(n + .6) * gap - S * .02;
    const depth = front - back;
    const floorY = -S / 2 - S * .02;
    const box = (material, w, h, d, x, y, z) => {
      const mesh = new THREE.Mesh(sleeveGeometry, material);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      mesh.renderOrder = 5;
      crateParts.add(mesh);
      return mesh;
    };
    const lip = S * .34;
    const rear = S * .62;
    // Floor, front, back, sides (the sides slope from the back down to the lip).
    box(crateMaterial, inner + wall * 2, wall, depth + wall * 2, 0, floorY - wall / 2, (front + back) / 2);
    box(crateMaterial, inner + wall * 2, lip, wall, 0, floorY + lip / 2, front + wall / 2);
    box(crateMaterial, inner + wall * 2, rear, wall, 0, floorY + rear / 2, back - wall / 2);
    [-1, 1].forEach((side) => {
      const panel = box(crateMaterial, wall, (lip + rear) / 2, depth, side * (inner / 2 + wall / 2), floorY + (lip + rear) / 4, (front + back) / 2);
      panel.userData.side = side;
      box(trimMaterial, wall * 1.3, wall * .5, depth + wall, side * (inner / 2 + wall / 2), floorY + (lip + rear) / 2, (front + back) / 2);
    });
    box(trimMaterial, inner + wall * 2.6, wall * .5, wall * 1.4, 0, floorY + lip, front + wall / 2);
    box(trimMaterial, inner + wall * 2.6, wall * .5, wall * 1.4, 0, floorY + rear, back - wall / 2);
    // Name plate on the front.
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    if (family !== plateFont || !plateMaterial.map) {
      plateFont = family;
      plateMaterial.map?.dispose();
      plateMaterial.map = makePlate(family);
      plateMaterial.needsUpdate = true;
    }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(inner * .62, inner * .62 / 4), plateMaterial);
    plate.position.set(0, floorY + lip * .5, front + wall + .5);
    plate.renderOrder = 6;
    crateParts.add(plate);

    const sleeves = covers.map((img, index) => {
      if (!coverCache.has(img)) coverCache.set(img, coverFor(img));
      const coverTex = coverCache.get(img);
      const group = new THREE.Group();
      const coverMaterial = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { ...shared, uMap: { value: coverTex.texture }, uA: { value: 1 }, uLight: { value: 0 }, uHas: { value: 0 }, uSheen: { value: 0 } },
        vertexShader: coverVertex,
        fragmentShader: coverFragment
      });
      // Box faces: +x, −x, +y, −y, +z (cover), −z.
      const cover = new THREE.Mesh(sleeveGeometry, [edgeMaterial, edgeMaterial, edgeMaterial, edgeMaterial, coverMaterial, backMaterial]);
      cover.scale.set(S, S, thick);
      cover.position.y = S / 2;
      cover.renderOrder = 7;
      const discMaterial = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { ...shared, uA: { value: 1 }, uLight: { value: 0 }, uSpin: { value: 0 }, uTone: { value: color(tones[index]) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: discFragment
      });
      const disc = new THREE.Mesh(discGeometry, discMaterial);
      disc.scale.set(S * .94, S * .94, 1);
      disc.position.set(0, S / 2, -thick * .6);
      disc.renderOrder = 6;
      group.add(disc, cover);
      crateRig.add(group);
      return { group, cover, coverMaterial, disc, coverTex, spin: Math.random() * 6 };
    });
    crate = { sleeves, S, gap, front, floorY, thick };
  };

  const lerp = THREE.MathUtils.lerp;
  const ease = (x) => x * x * (3 - 2 * x);
  const placeCrate = (W, H, D, px, py, dt, time) => {
    const { sleeves, S, gap, front, floorY } = crate;
    const tilt = .4;
    const yaw = -.46;
    // On phones the record needs room to slide out, and the caption sits below.
    crateRig.position.set(p.workX - (view.narrow ? S * .24 : 0), view.narrow ? -H * .02 : -H * .13, -D - S * .1);
    crateRig.rotation.set(tilt + py * .04, yaw - px * .07, 0);
    const sway = p.reelVel * .04;
    const clamp01 = (v) => THREE.MathUtils.clamp(v, 0, 1);
    const phase = (v, a, b) => ease(clamp01((v - a) / (b - a)));

    // Poses, all hinged at the sleeve's bottom edge.
    // In the crate: slot s from the front, leaning back a touch.
    const restY = floorY + S * .02;
    const slotZ = (slot) => -slot * gap - gap * .4;
    const slotRx = (slot) => -.1 - slot * .015 + sway;
    // Held up to play: clear of the lip, just in front of the crate, turned
    // only partly towards you so the record's far edge stays in front of the
    // stack instead of swinging back through it.
    const showY = floorY + S * .5;
    const showZ = front + S * .2;
    const showRx = -tilt * .8;
    const showRy = -yaw * .45;
    // Carried back: high enough to clear the tops of the stack.
    const carryY = floorY + S * 1.06;

    sleeves.forEach((sleeve, index) => {
      const d = index - p.workF;
      let x, y, z, rx, ry, held, lift;
      if (d >= 0) {
        // Next up: lift straight up out of the crate, then come forward over
        // the lip and turn to face you. Starts once the last one has cleared.
        const u = 1 - Math.min(1, d);
        const up = phase(u, .45, .78);
        const forward = phase(u, .68, 1);
        x = lerp(0, -S * .05, forward);
        y = lerp(restY, showY, up);
        z = lerp(slotZ(d), showZ, forward);
        rx = lerp(slotRx(d), showRx, forward);
        ry = lerp(0, showRy, forward);
        held = phase(u, .9, 1);
        lift = phase(u, .5, 1);
      } else {
        // Played: record in, rise over the stack, carry to the back, drop in.
        const t = Math.min(1, -d);
        const slot = sleeves.length + Math.max(d, -sleeves.length + 1);
        const rise = phase(t, .08, .22);
        const back = phase(t, .2, .4);
        const drop = phase(t, .38, .5);
        x = lerp(-S * .05, 0, back);
        y = lerp(lerp(showY, carryY, rise), restY, drop);
        z = lerp(showZ, slotZ(slot), back);
        rx = lerp(showRx, slotRx(slot), back);
        ry = lerp(showRy, 0, back);
        held = 1 - phase(t, 0, .1);
        lift = 1 - phase(t, .05, .4);
      }
      sleeve.group.position.set(x, y, z);
      sleeve.group.rotation.set(rx, ry, 0, "YXZ");
      sleeve.group.scale.setScalar(1 + held * .04);

      // The record slides out only once the sleeve is clear of the crate.
      const out = held;
      sleeve.disc.visible = out > .002;
      sleeve.disc.position.x = S * .5 * out;
      sleeve.spin += dt * (calm ? .3 : 1.6) * out;
      const cu = sleeve.coverMaterial.uniforms;
      refreshCover(sleeve.coverTex);
      cu.uHas.value = sleeve.coverTex.ready ? 1 : 0;
      cu.uLight.value = .3 + .7 * lift;
      cu.uA.value = p.workA;
      cu.uSheen.value = 1.6 - lift * 1.2 + Math.sin(time * .4 + index) * .05;
      const du = sleeve.disc.material.uniforms;
      du.uLight.value = .4 + .6 * out;
      du.uA.value = p.workA;
      du.uSpin.value = sleeve.spin;
    });
    crateMaterials.forEach((material) => { material.opacity = p.workA; });
  };

  // Draw and upload the still images (portrait frame, record sleeves) ahead of
  // time, one per idle moment, so the reel and crate don't hitch on arrival.
  let disposed = false;
  const prewarm = async () => {
    // three.js compiles a shader the first time something draws with it, which
    // stalls that frame (the beams, the reel, the crate). Compile them all now:
    // show everything for the synchronous part of compileAsync, then restore.
    const hidden = [];
    scene.traverse((object) => { if (!object.visible) { hidden.push(object); object.visible = true; } });
    const compiling = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
    hidden.forEach((object) => { object.visible = false; });
    try { await compiling; } catch { /* compiled on first draw instead */ }
    if (disposed) return;

    const jobs = [];
    reel?.frames.forEach((item) => { if (item.entry.img) jobs.push([item.entry, () => refreshMedia(item.entry)]); });
    crate?.sleeves.forEach((sleeve) => jobs.push([sleeve.coverTex, () => refreshCover(sleeve.coverTex)]));
    for (const [entry, draw] of jobs) {
      try { await entry.img.decode(); } catch { /* drawn later instead */ }
      if (disposed) return;
      draw();
      if (entry.ready) renderer.initTexture(entry.texture);
      await new Promise((resolve) => (window.requestIdleCallback ? window.requestIdleCallback(() => resolve(), { timeout: 400 }) : setTimeout(resolve, 60)));
    }
  };

  // A light that follows the cursor, for highlights on the ball.
  const cursorLight = new THREE.PointLight(0xffe2d0, .45, 0, 0);
  camera.add(cursorLight);
  scene.add(new THREE.AmbientLight(0xffffff, .05));

  // ---- Post ------------------------------------------------------------------
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: coarse || maxRatio > 1.2 ? 2 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .9, .42, .9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- The wash: the giant rolling over the name --------------------------------
  // The page draws the name over this whole canvas, so the water can't pass
  // in front of it here. When a giant reaches it, a second, see-through
  // canvas over the name draws just the water nearer than the name (and
  // what it throws off the letters): Shore.js picks those out, on layer 1.
  let wash = null;
  if (shore && !calm) {
    const washCanvas = document.createElement("canvas");
    washCanvas.className = "st-wash";
    washCanvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(washCanvas);
    try {
      const washRenderer = new THREE.WebGLRenderer({ canvas: washCanvas, antialias: false, alpha: true, premultipliedAlpha: true });
      washRenderer.setPixelRatio(maxRatio);
      washRenderer.toneMapping = THREE.NoToneMapping;
      washRenderer.setClearColor(0x000000, 0);
      const washTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      const washComposer = new EffectComposer(washRenderer, washTarget);
      const washCamera = new THREE.PerspectiveCamera();
      washCamera.matrixAutoUpdate = false;
      washCamera.matrixWorldAutoUpdate = false;
      washCamera.layers.set(1);
      washComposer.addPass(new RenderPass(scene, washCamera));
      washComposer.addPass(new OutputPass());
      wash = { canvas: washCanvas, renderer: washRenderer, composer: washComposer, camera: washCamera, shown: false };
    } catch {
      washCanvas.remove();
    }
  }
  const drawWash = () => {
    if (!wash) return;
    const on = p.sea > .5 && p.pitch < .5 && shore.washOn();
    if (on !== wash.shown) {
      wash.shown = on;
      wash.canvas.classList.toggle("is-on", on);
      if (!on) wash.renderer.clear();
    }
    if (!on) return;
    const c = wash.camera;
    c.matrixWorld.copy(camera.matrixWorld);
    c.matrixWorldInverse.copy(camera.matrixWorldInverse);
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    shore.setOverlay(true, wash.renderer.domElement.height);
    wash.composer.render();
    shore.setOverlay(false);
  };

  // ---- Layout ----------------------------------------------------------------
  const view = { W: 1, H: 1, D: 1, vs: 1, ball: 80, narrow: false };
  const pointer = { x: .5, y: .5, sx: .5, sy: .5 };

  // Points are sized in drawn pixels, so they follow the drawing resolution.
  const pointSizes = () => {
    glintMaterial.uniforms.uSize.value = view.ball * .34 * ratio;
    dustMaterial.uniforms.uPx.value = ratio;
    glitterMaterial.uniforms.uPx.value = ratio;
    shore?.setPixelRatio(ratio);
  };

  const layout = ({ W, H, vs, narrow }) => {
    view.W = W; view.H = H; view.vs = vs; view.narrow = narrow;
    view.D = (H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    view.ball = Math.min(Math.max(70, W * .064), 116) * (narrow ? 1.05 : 1.15);
    camera.aspect = W / H;
    camera.near = view.D * .05;
    camera.far = view.D * 30;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    if (wash) {
      wash.renderer.setSize(W, H, false);
      wash.composer.setSize(W, H);
    }
    bloom.resolution.set(W, H);
    bgMaterial.uniforms.uRes.value.set(W, H);
    floor.scale.set(H * 60, H * 60, 1);
    floorMaterial.uniforms.uCell.value = Math.max(56, H * .085);
    floorMaterial.uniforms.uFar.value = view.D * 22;
    pointSizes();
    dustMaterial.uniforms.uBox.value.set(W * 1.4, H * 1.6, view.D * 1.2);
    journey.layout({ W, H, D: view.D, vs });
    if (peekView) {
      peekView.camera.aspect = W / H;
      peekView.camera.near = view.D * .05;
      peekView.camera.far = view.D * 3;
      peekView.camera.updateProjectionMatrix();
      peekView.renderer.setSize(W, H, false);
    }
    shore?.layout({ W, H, px: ratio });

    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    if (family !== deckPlateFont) {
      deckPlateFont = family;
      deckPlateMaterial.map?.dispose();
      deckPlateMaterial.map = makeDeckPlate(family);
      deckPlateMaterial.needsUpdate = true;
    }
    if (family !== ringFont) {
      ringFont = family;
      ringMaterial.uniforms.uMap.value?.dispose();
      ringMaterial.uniforms.uMap.value = makeRingTexture(family);
    }
    if (family !== labelFont) {
      labelFont = family;
      labelMaterial.map?.dispose();
      labelMaterial.map = makeLabelTexture(family);
      labelMaterial.needsUpdate = true;
    }
  };

  const setPointer = (x, y) => {
    pointer.x = x;
    pointer.y = y;
  };

  // ---- Frame -----------------------------------------------------------------
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  let spin = 0;
  let ballTurn = 0;
  let beamClock = 0;
  let partyClock = 0;
  let beatTicks = 0;
  let kicking = false;

  // Music from the contact turntable. The bass drives a pulse (kicks flash the
  // spots and beams), the overall level a slower swell; the room takes the
  // colour of the record on the platter.
  // bright: how much treble the song has (0 dark … 1 bright), highs: the
  // treble right now. Both shape the mirror ball's light (see songLight).
  const music = { analyser: null, data: null, playing: false, on: 0, tone: color(BLUE), hasTone: false, avg: 0, pulse: 0, level: 0, bright: .4, highs: 0 };
  const setMusic = ({ analyser, tone, playing }) => {
    music.analyser = analyser || null;
    music.data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    music.playing = !!playing;
    if (tone) { music.tone.set(tone); music.hasTone = true; }
  };
  const listen = (dt) => {
    music.on += ((music.playing ? 1 : 0) - music.on) * Math.min(1, dt * 2.2);
    if (!music.analyser || music.on < .01 || p.encore < .01) {
      music.pulse *= Math.exp(-dt * 6);
      music.level *= Math.exp(-dt * 3);
      return music.on * p.encore * (calm ? .3 : 1);
    }
    const data = music.data;
    music.analyser.getByteFrequencyData(data);
    let bass = 0;
    for (let i = 1; i <= 4; i++) bass += data[i];
    bass /= 4 * 255;
    let level = 0;
    for (let i = 1; i < 64; i++) level += data[i];
    level /= 63 * 255;
    music.avg += (bass - music.avg) * Math.min(1, dt * 1.6);
    const kick = THREE.MathUtils.clamp((bass - music.avg * 1.04) * 5, 0, 1);
    music.pulse = Math.max(music.pulse * Math.exp(-dt * 7), kick);
    music.level += (level - music.level) * Math.min(1, dt * 4);
    let highs = 0;
    let weight = 0;
    let sum = 0;
    for (let i = 1; i < 160; i++) { sum += data[i]; weight += data[i] * i; if (i > 40) highs += data[i]; }
    highs /= 119 * 255;
    const centroid = sum > 0 ? weight / sum : 20;
    music.bright += (THREE.MathUtils.clamp((centroid - 8) / 30, 0, 1) - music.bright) * Math.min(1, dt * .8);
    music.highs += (Math.min(1, highs * 3) - music.highs) * Math.min(1, dt * 8);
    return music.on * p.encore * (calm ? .3 : 1);
  };

  // The song's light: three colours from its record (its own, and two
  // neighbours round the colour wheel that sit further apart the brighter the
  // song is), slowly drifting, plus white. The mirror ball, its glints, its
  // beams and the spots it throws take them, changing over on the beat.
  const songHSL = { h: 0, s: 0, l: 0 };
  const songCols = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color(1, 1, 1)];
  let songDrift = 0;
  let songK = 0;
  const roomA = new THREE.Color(), roomB = new THREE.Color(), roomC = new THREE.Color(), roomInk = new THREE.Color();
  const baseBlue = color(BLUE), baseRed = color(RED), baseInk = color(INK);
  let glintClock = 0;
  const spotBase = spotT.map((v) => v.clone());
  const songLight = (dt, dance, pulse) => {
    music.tone.getHSL(songHSL);
    songDrift += dt * (.15 + music.bright * .5) * dance;
    const h = songHSL.h + Math.sin(songDrift) * .05;
    const spread = .08 + music.bright * .12;
    songCols[0].setHSL(h, Math.max(.6, songHSL.s), .58);
    songCols[1].setHSL(h + spread, .85, .6);
    songCols[2].setHSL(h - spread * 1.4, .8, .56);
    const step = Math.floor(beatTicks * 2);
    const k = music.hasTone ? dance : 0;
    // The mirrors take the song's colour, and flash on the kicks.
    tileMaterial.color.setRGB(1, 1, 1).lerp(songCols[0], k * .5);
    tileMaterial.emissive.copy(songCols[step % 3]).multiplyScalar(k * (.05 + pulse * .45));
    // Glints: coloured, and sparkling faster with the treble.
    glintClock += dt * (1 + k * (1.2 + music.highs * 5));
    glintMaterial.uniforms.uClock.value = glintClock;
    glintMaterial.uniforms.uColor.value.copy(songCols[(step + 1) % 3]);
    glintMaterial.uniforms.uTintA.value = k * .9;
    // The whole room: the sky, horizon glow, floor grid and tiles, all built
    // from the shared pink and orange, take the song's colours instead.
    songK += ((music.hasTone ? dance : 0) - songK) * Math.min(1, dt * 1.6);
    roomA.setHSL(h, .92, .5);
    roomB.setHSL(h - spread * 1.6, .95, .46);
    roomC.setHSL(h + spread * 1.3, .9, .52);
    shared.uBlue.value.copy(baseBlue).lerp(roomA, songK);
    shared.uRed.value.copy(baseRed).lerp(roomB, songK);
    shared.uInk.value.copy(baseInk).lerp(roomInk.copy(roomA).multiplyScalar(.012), songK * .8);
    shared.uSongC.value.copy(roomC);
    shared.uSongK.value = songK;
    // Spots on the walls and floor.
    spotT.forEach((v, i) => {
      const c = songCols[(i + step) % 4];
      v.copy(spotBase[i]).lerp(tmpSpot.set(c.r, c.g, c.b), k * .75);
    });
    return step;
  };
  const tmpSpot = new THREE.Vector3();
  let raf = 0;
  let running = true;

  // If frames stay slow for a while (weak GPU, big screen), render fewer
  // pixels. Only ever steps down, so it can't flicker between sizes.
  let slow = 0;
  const watchSpeed = (raw, dt) => {
    if (ratio <= 1) return;
    slow = raw > 1 / 42 ? slow + dt : Math.max(0, slow - dt * .5);
    if (slow < 1.2) return;
    slow = 0;
    ratio = Math.max(1, ratio - .25);
    // Only the effects pipeline (scene, bloom) drops resolution; the output is
    // stretched to the canvas. Resizing the canvas itself would wipe it, and in
    // Chrome on Windows that wiped frame reaches the screen as a black flash.
    composer.setPixelRatio(ratio);
    pointSizes();
  };
  let frameNo = 0;

  // The deck as the dancer needs it: what's loaded, whether a record's mid
  // flight, and whether he may start the music himself (sound on, and the
  // visitor has interacted with the page, so the browser will let it play).
  const deckState = () => {
    const api = deckApi?.current;
    if (!api) return null;
    const active = typeof navigator !== "undefined" && navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    const sound = soundOn();
    return { count: api.count, loaded: api.loaded(), busy: api.busy(), volume: api.volume(), soundOn: sound, canPlay: sound && active };
  };
  // His speech bubble, over his head.
  const headPoint = new THREE.Vector3();
  let shoutText = "", shoutOn = false;
  const placeShout = (alpha) => {
    if (!shoutEl) return;
    const line = alpha > .5 ? dancer.saying() : null;
    if (line) {
      dancer.headWorld(headPoint).project(camera);
      const { W, H } = view;
      // (On the right half of the screen it opens to the left, so it stays on it.)
      const sx = THREE.MathUtils.clamp((headPoint.x + 1) / 2 * W, 24, W - 24);
      shoutEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${((1 - headPoint.y) / 2 * H).toFixed(1)}px, 0)`;
      shoutEl.classList.toggle("is-left", sx > W * .55);
      if (line.text !== shoutText) {
        shoutText = line.text;
        shoutEl.firstElementChild.textContent = line.text;
        shoutEl.classList.remove("is-loud");
        if (line.loud) { void shoutEl.offsetWidth; shoutEl.classList.add("is-loud"); }
      }
    }
    if (!!line !== shoutOn) {
      shoutOn = !!line;
      shoutEl.classList.toggle("is-on", shoutOn);
    }
  };

  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (!running || document.hidden) return;
    const raw = clock.getDelta();
    const dt = Math.min(raw, .05);
    frameNo++;
    watchSpeed(raw, dt);
    const time = clock.elapsedTime;
    const { W, H, D } = view;
    shared.uTime.value = time;
    const dance = listen(dt);
    const pulse = music.pulse * dance;
    const swell = music.level * dance;
    const songStep = songLight(dt, dance, pulse);

    // The dancer: loose on the floor, anywhere from the far back to right up
    // at the lens, on the music's kicks when it's playing. (His group sits on
    // the floor under the camera; he moves about in front of it.)
    const dancerA = p.party * (1 - p.paper);
    dancer.setOpacity(dancerA);
    if (dancerA > .002) {
      const size = H * (view.narrow ? .36 : .45);
      dancer.group.position.set(0, -p.floorH * H, 0);
      dancer.group.scale.setScalar(size);
      const kick = music.pulse > .7 && !dancerKick;
      if (music.pulse > .7) dancerKick = true;
      else if (music.pulse < .35) dancerKick = false;
      if (dance > .6) djOn = true;
      else if (dance < .25) djOn = false;
      dancer.update(dt, {
        on: dance,
        kick,
        // Party gear, the shades in the room's colour (the song's, when one plays).
        outfit: djOn ? "partyDJ" : "party",
        accent: shared.uBlue.value,
        floor: { k: W / (2 * D), camY: p.floorH * H / size, near: D * .75 / size, far: D * 4.8 / size, lift: view.narrow ? .5 : 0 },
        kit: kitInfo,
        playing: music.playing,
        deck: deckState()
      });
    }
    placeShout(dancerA);
    if (peeker) {
      // (In the intro, not until the photo's been revealed.)
      const on = !!PEEK_DRESS[peekChapter] && (peekChapter !== "intro" || p.jFull > .99);
      const over = peeker.update(dt, { W, H, D, on, dress: PEEK_DRESS[peekChapter], px: pointer.x * W, py: pointer.y * H });
      if (over !== peekHover) {
        peekHover = over;
        document.documentElement.classList.toggle("is-peek-hover", over);
      }
      const shown = peeker.root.visible;
      if (shown !== peekView.shown) {
        peekView.shown = shown;
        peekView.canvas.classList.toggle("is-on", shown);
      }
      if (shown) peekView.renderer.render(peekView.scene, peekView.camera);
    }
    const spots = p.spots * (1 + dance * .45 + pulse * 1.9);
    if (spots > .001) updateSpots(time);

    pointer.sx += (pointer.x - pointer.sx) * .06;
    pointer.sy += (pointer.y - pointer.sy) * .06;
    const px = (pointer.sx - .5) * 2;
    const py = (pointer.sy - .5) * 2;

    // Camera: real pitch for the floor, a breath of pointer parallax.
    camera.position.set(0, 0, 0);
    camera.rotation.set(p.pitch - py * .012 * p.parallax, -px * .02 * p.parallax, 0, "YXZ");

    // Background.
    const bgU = bgMaterial.uniforms;
    bgU.uPaper.value = p.paper;
    bgU.uGlow.value = p.glow * (1 + swell * .7 + pulse * .35);
    bgU.uSpots.value = spots;
    bgU.uPointerA.value = p.pointer;
    bgU.uPointer.value.set(pointer.sx, 1 - pointer.sy);
    bgU.uHorizon.value = .5 - (D * Math.tan(p.pitch)) / H;
    if (sky !== skyTarget) sky = skyTarget > sky ? Math.min(skyTarget, sky + dt / SKY_TIME) : Math.max(skyTarget, sky - dt / SKY_TIME);
    // The sky darkens (and the stars come out) as the sun goes down, before the moon is up.
    bgU.uNight.value = shore ? Math.min(1, p.sea) * THREE.MathUtils.smoothstep(sky, .15, .7) : 0;

    // Floor.
    const floorVisible = p.floorA > .002 && p.pitch < .5;
    floor.visible = floorVisible;
    floor.position.set(0, -p.floorH * H, -H * 28);
    floorMaterial.uniforms.uA.value = p.floorA;
    floorMaterial.uniforms.uSpots.value = spots;
    floorMaterial.uniforms.uPool.value.set(0, -p.recDepth * D, p.recA);
    shore?.update(p.pitch < 1 ? p.sea : 0, dt, -p.floorH * H, sky);
    const weather = shore?.weather();
    bgU.uStorm.value = weather ? weather.rain * Math.min(1, p.sea) : 0;
    bgU.uFlash.value = weather ? weather.flash * Math.min(1, p.sea) : 0;

    // Record: screen-space placement at any depth.
    const depth = p.recDepth * D;
    const k = depth / D;
    recordRig.visible = p.recA > .002;
    recordRig.position.set(0, -p.recY * H * k, -depth);
    recordRig.scale.setScalar(view.vs * p.recScale * k);
    recordRig.rotation.set(p.recTilt + py * .06 * p.parallax, px * .1 * p.parallax, 0);
    spin -= dt * (calm ? .15 : .55);
    recordSpin.rotation.z = spin;
    grooveMaterial.uniforms.uOpacity.value = p.recA;
    sideMaterial.opacity = p.recA;
    labelMaterial.opacity = p.recA;
    // A fading record must not hide what is behind it (the falling mirror ball).
    const recSolid = p.recA > .98;
    grooveMaterial.depthWrite = recSolid;
    sideMaterial.depthWrite = recSolid;
    labelMaterial.depthWrite = recSolid;
    grooveMaterial.uniforms.uSheen.value = p.recSheen;
    grooveMaterial.uniforms.uLight.value = -.75 + px * .55 + Math.sin(time * .35) * .12;
    recordRig.updateWorldMatrix(true, false);
    recordRig.getWorldPosition(grooveMaterial.uniforms.uCenter.value);
    grooveMaterial.uniforms.uAxisX.value.setFromMatrixColumn(recordRig.matrixWorld, 0).normalize();
    grooveMaterial.uniforms.uAxisY.value.setFromMatrixColumn(recordRig.matrixWorld, 1).normalize();

    // Mirror ball: hangs from the top, behind the record.
    const ballDepth = D * 1.25;
    const kb = ballDepth / D;
    const radius = view.ball / 2;
    const ballR = radius * p.discoS;
    const restY = H / 2 - (H * .09 + ballR);
    discoRig.visible = p.discoA > .002;
    discoRig.position.set(0, (restY - p.discoY * H) * kb, -ballDepth);
    discoRig.scale.setScalar(kb);
    ball.scale.setScalar(ballR);
    discoInfo.pos.copy(discoRig.position);
    discoInfo.r = ballR * kb;
    ballTurn += dt * (calm ? .08 : .32) * (1 + dance * 1.4 + pulse * .8);
    beamClock += dt * (1 + dance * 1.3 + pulse * .6);
    ball.rotation.set(.18, ballTurn, 0);
    discoInfo.turn = ballTurn;
    wire.scale.set(radius, H * 2, radius);
    wire.position.y = ballR + H;
    tileMaterial.opacity = p.discoA;
    coreMaterial.opacity = p.discoA;
    wireMaterial.opacity = p.discoA;
    glintMaterial.uniforms.uA.value = p.discoA;
    beams.forEach((pivot) => {
      const { cone, material, angle, seed, base } = pivot.userData;
      const lengthPx = H * 1.25;
      // With a song on, the beams take its colours, swapping round on the beat.
      material.uniforms.uColor.value.copy(base);
      if (music.hasTone && dance > .01) material.uniforms.uColor.value.lerp(songCols[(beams.indexOf(pivot) + songStep) % 4], dance * .85);
      cone.scale.set(H * .2, lengthPx, H * .2);
      cone.position.y = -lengthPx / 2;
      pivot.rotation.set(Math.sin(beamClock * .27 + seed) * .25, 0, angle + Math.sin(beamClock * .35 + seed) * (.14 + dance * .06));
      material.uniforms.uA.value = p.rays * p.discoA * (1 + dance * .25 + pulse * 1.1);
      pivot.visible = p.rays > .002;
    });

    // ---- The party: dance floor, text ring, lasers, glitter.
    const party = p.party;
    const partyOn = party > .002;
    glintMaterial.uniforms.uSize.value = view.ball * .34 * ratio * p.discoS;
    if (music.pulse > .7 && !kicking) { kicking = true; beatTicks += .5; }
    else if (music.pulse < .35) kicking = false;
    partyClock += dt * (1 + dance * .6);
    const fu = floorMaterial.uniforms;
    fu.uTiles.value = p.tiles * (1 - p.paper);
    fu.uBeat.value = pulse;
    fu.uPartyT.value = partyClock + beatTicks;
    fu.uTone.value.copy(tintNow);

    ring.visible = partyOn && p.discoA > .002;
    if (ring.visible) {
      ringTurn += dt * (calm ? .06 : .22 + dance * .3 + pulse * .45);
      const ringR = ballR * (view.narrow ? 2.75 : 3.3);
      ring.scale.set(ringR, ballR * .6, ringR);
      ring.rotation.set(.2 - py * .04, ringTurn, -.05 + px * .03);
      ringMaterial.uniforms.uA.value = party * p.discoA;
      ringMaterial.uniforms.uBeat.value = pulse;
      ringMaterial.uniforms.uTone.value.copy(tintNow);
    }

    laserClock += dt * (calm ? .3 : 1 + dance * 1.5 + pulse * 1.4);
    const laserDepth = D * 1.6;
    const lk = laserDepth / D;
    lasers.forEach((mesh) => {
      mesh.visible = partyOn;
      if (!partyOn) return;
      const { side, index, material, seed } = mesh.userData;
      const spread = index / (laserColors.length - 1);
      const sweep = Math.sin(laserClock * .6 + seed) * (.16 + dance * .22) + Math.sin(laserClock * 1.7 + seed * 2.3) * .05 * dance;
      mesh.position.set(side * W * .09 * lk, -H * .07 * lk, -laserDepth);
      mesh.rotation.set(.32, 0, -side * (.12 + spread * 1.05) + sweep);
      mesh.scale.set(12 * lk, H * 1.7 * lk, 1);
      // With music, a different set of beams fires on each beat.
      const fire = dance > .01 ? (Math.sin((Math.floor(beatTicks * 2) + 1) * 12.9898 + index * 4.1 + side * 7.7) * 43758.5453 % 1 + 1) % 1 > .35 ? 1 : .18 : 1;
      material.uniforms.uA.value = party * (.5 + dance * .35 + pulse * .9) * (1 - dance + dance * fire);
      material.uniforms.uColor.value.copy(material.uniforms.uBase.value);
      if (dance > .01 && music.hasTone) material.uniforms.uColor.value.lerp(songCols[(index + side + songStep + 4) % 3], .85 * dance);
    });

    updateGlitter(dt, partyOn ? dance * (.6 + music.pulse) : 0, discoRig.position);
    placeDeck(W, H, D, px, py, dt, pulse, dance);
    placeRecords(W, H, D, px, py, dt, pulse, dance);

    dustMaterial.uniforms.uA.value = p.dust * (1 - p.paper);
    dust.visible = dustMaterial.uniforms.uA.value > .002;

    // Reel: roll the strip round the drum, light the clip in the gate.
    const reelOn = !!reel && p.reelA > .002;
    reelRig.visible = reelOn;
    if (reelOn) {
      const v = p.reelVel;
      const k = p.reelBend * (1 + Math.abs(v) * .4) / reel.R;
      reelU.uOffset.value = p.reelX;
      reelU.uBend.value = k;
      reelU.uA.value = p.reelA;
      reelU.uPaper.value = p.paper;
      reelRig.position.set(0, 0, -D);
      reelRig.rotation.set(p.reelBend * .07 - py * .02 * p.reelBend, -v * .08 + px * .03 * p.reelBend, -p.reelBend * .014);
      let lit = null;
      let litFocus = .4;
      reel.frames.forEach((item) => {
        const x = Math.abs(item.centre - p.reelX);
        const visible = x - reel.fw / 2 < W * .8 && x * k - reel.fw / 2 * k < 1.55;
        item.mesh.visible = visible;
        if (!visible) return;
        const u = item.mesh.material.uniforms;
        const focus = 1 - THREE.MathUtils.smoothstep(x / reel.step, .1, .75);
        // Clips turned away are dim; refreshing them every other frame is plenty.
        if (focus > .5 || frameNo % 2 === 0) refreshMedia(item.entry);
        u.uFocus.value = focus;
        u.uHas.value = item.entry.ready ? 1 : 0;
        if (item.entry.collage) {
          const cells = item.entry.collage;
          const of = (k, get) => (cells[k] ? get(cells[k]) : 0);
          u.uCells.value.set(...[0, 1, 2, 3].map((k) => of(k, (clip) => mediaAspect(clip, 16 / 9)) || 16 / 9));
          u.uCellHas.value.set(...[0, 1, 2, 3].map((k) => of(k, (clip) => (clip.ready ? 1 : 0))));
        } else {
          u.uMedia.value = mediaAspect(item.entry, reel.fw / reel.fh);
        }
        // (A collage's colour is its first clip's.)
        const tintFrom = item.entry.collage ? item.entry.collage.find((clip) => clip.ready) : item.entry;
        if (tintFrom?.ready && focus > litFocus) { lit = tintFrom; litFocus = focus; }
      });
      if (lit && ++tintTick % 15 === 0) sampleTint(lit);
    }
    // Crate: placed every frame; the room takes the colour of the record's label.
    const crateOn = !!crate && p.workA > .002;
    crateRig.visible = crateOn;
    if (crateOn) {
      placeCrate(W, H, D, px, py, dt, time);
      const playing = crate.sleeves[THREE.MathUtils.clamp(Math.round(p.workF), 0, crate.sleeves.length - 1)];
      tintGoal.copy(playing.disc.material.uniforms.uTone.value);
      floorMaterial.uniforms.uPool.value.set(p.workX, -D * 1.15, p.workA * .9);
    }

    if (dance > .01 && music.hasTone) tintGoal.copy(music.tone);
    tintNow.lerp(tintGoal, .045);
    const tintA = Math.max(p.tint, dance * (.55 + swell * .6 + pulse * .5)) * (1 - p.paper);
    bgU.uTint.value.copy(tintNow);
    bgU.uTintA.value = tintA;
    floorMaterial.uniforms.uTint.value.copy(tintNow);
    floorMaterial.uniforms.uTintA.value = tintA;
    floorMaterial.uniforms.uTintZ.value = D;

    tmp.set((pointer.sx - .5) * W * 1.4 - W * .3, (.5 - pointer.sy) * H * 1.4 + H * .4, -D * .3);
    cursorLight.position.copy(tmp);

    journey.update(p, dt, time, discoInfo);

    bloom.strength = p.bloom + pulse * .3;
    bloom.enabled = bloom.strength > .01;
    composer.render(dt);
    drawWash();
  };
  raf = requestAnimationFrame(frame);

  const visibility = () => { if (!document.hidden) clock.getDelta(); };
  document.addEventListener("visibilitychange", visibility);

  return {
    p,
    layout,
    setReel,
    setWork,
    setMusic,
    dancer,
    peeker,
    // Which chapter is on screen (the peeker only comes out between the hero and contact).
    setChapter: (id) => { peekChapter = id; },
    // A click or tap at (clientX, clientY): true if it hit the peeker.
    poke: (x, y) => peeker?.poke(x, y) ?? false,
    setDeck,
    setRecords,
    burst,
    prewarm,
    setPointer,
    // Calls a breaker in on the hero ocean; false if there is none to call.
    surf: () => (shore && p.sea > .5 ? shore.summon() : false),
    bigWave: () => (shore && p.sea > .5 ? shore.giant() : false),
    rain: () => (shore ? shore.rainNow() : false),
    strike: () => shore?.strike(),
    // Day or night over the hero sea; instant skips the sunset (or moonrise).
    setSky: (night, instant = false) => { skyTarget = night ? 1 : 0; if (instant) sky = skyTarget; },
    setJourney: (img) => journey.setImage(img),
    journeyStops: journey.stops,
    journeyColors: journey.colors,
    journeyStyle: intro === "trace" ? "trace" : "maze",
    scenery,
    journeyBall: journey.screen,
    pause: (value) => { running = !value; },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visibility);
      scene.traverse((child) => {
        child.geometry?.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => {
          material?.map?.dispose();
          material?.dispose();
        });
      });
      mediaTextures.forEach((entry) => entry.texture?.dispose());
      captionTexture?.dispose();
      ringMaterial.uniforms.uMap.value?.dispose();
      coverCache.forEach((cover) => cover.texture.dispose());
      labelCache.forEach((texture) => texture.dispose());
      stripMaterial.dispose();
      recordGlowMaterial.dispose();
    flyerEdgeGeometry.dispose();
    flyerEdgeMaterial.dispose();
    displayTexture.dispose();
      journey.dispose();
      shore?.dispose();
      dancer.dispose();
      peeker?.dispose();
      if (peekView) {
        peekView.renderer.dispose();
        peekView.canvas.remove();
      }
      document.documentElement.classList.remove("is-peek-hover");
      envTarget.dispose();
      target.dispose();
      composer.dispose();
      if (wash) {
        wash.composer.dispose();
        wash.renderer.dispose();
        wash.canvas.remove();
      }
      renderer.dispose();
    }
  };
}
