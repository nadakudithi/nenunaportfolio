import * as THREE from "three";
import { NOISE, T, col, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";
import { MIRROR, throws } from "./surface";
import { screen } from "./tv";

/*
  A city with the power off, and what turns it back on. It's a thousand towers
  drawn in one go, along a dry canal. Each of its five districts comes on
  outwards from where its delivery lands: power(i, radius). flood(z) is how far
  the water's got, paint(radius) how far the colour has, haze and glow are the air.
  Everything here is lit by its own shader; only the ship and the roof it lands
  on use the scene's lamps.
*/
export const F = -190, WATER = F - 2.4, DECK = -66, BANK = 19;     // the street, the canal, the clouds, half the canal's width
export const SOURCE = [[0, -384], [33, -486], [-48, -622], [30, -704], [0, -800]], BURST = [-48, F + 46, -622];
export const HUE = ["#38c8ff", "#ffc04a", "#ff3fa6", "#ffe2b0", "#ff7a3c"], SPLIT = [-445, -565, -664, -755];
const districtAt = (z) => { let i = 0; while (i < 4 && z < SPLIT[i]) i++; return i; };
const list = (a) => a.map((v) => (v % 1 ? v.toFixed(3) : v + ".")).join(", "), tints = HUE.map((h) => "vec3(" + list(col(h).toArray()) + ")");

// What every bit of the city knows: whose power it's on, and the air between us and it.
const shared = { uT: T, uPow: { value: [0, 0, 0, 0, 0] }, uPaint: { value: 0 }, uGlow: { value: 0 }, uWhite: { value: 0 }, uFront: { value: 0 }, uBack: { value: 0 }, uTide: { value: 0 }, uFlow: { value: 0 } };
const AIR = NOISE + `
  uniform float uT, uPow[5], uPaint, uGlow, uWhite, uFront, uBack, uTide, uFlow;
  vec3 hue(float d) { return d < .5 ? ${tints[0]} : d < 1.5 ? ${tints[1]} : d < 2.5 ? ${tints[2]} : d < 3.5 ? ${tints[3]} : ${tints[4]}; }
  vec2 from(float d) { return d < .5 ? vec2(${list(SOURCE[0])}) : d < 1.5 ? vec2(${list(SOURCE[1])}) : d < 2.5 ? vec2(${list(SOURCE[2])}) : d < 3.5 ? vec2(${list(SOURCE[3])}) : vec2(${list(SOURCE[4])}); }
  float radius(float d) { return d < .5 ? uPow[0] : d < 1.5 ? uPow[1] : d < 2.5 ? uPow[2] : d < 3.5 ? uPow[3] : uPow[4]; }
  float district(float z) { return step(z, ${list([SPLIT[0]])}) + step(z, ${list([SPLIT[1]])}) + step(z, ${list([SPLIT[2]])}) + step(z, ${list([SPLIT[3]])}); }
  // How on it is, and x: the bright edge as the power gets there.
  vec2 power(float d, vec2 p, float n) { float k = radius(d) - distance(p, from(d)) - n * 26.; return vec2(smoothstep(0., 7., k), exp(-k * k * .004) * step(1., radius(d))); }
  vec3 air(vec3 c, vec3 w) {
    float far = distance(w, cameraPosition), y = max(0., w.y - ${list([F])}), low = exp(-y / 62.), f = 1. - exp(-far * mix(.0011, .0033, low));
    float d = district(w.z); vec3 lit = mix(vec3(.05, .07, .13), hue(d) * .32, smoothstep(0., 160., radius(d))) * uGlow, a = mix(vec3(.007, .012, .028), vec3(.013, .024, .054), low) + lit * (.1 + low * .62);
    return mix(mix(c, a, f), vec3(.16, .2, .3) + vec3(.2, .12, .08) * uGlow, uWhite);
  }`;
const mat = (vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...shared, ...more.uniforms }, vertexShader, fragmentShader: AIR + fragmentShader, ...Object.fromEntries(Object.entries(more).filter(([k]) => k !== "uniforms")) });
const PLACE = `attribute vec4 aA; varying vec3 vW, vN, vL, vD; varying vec4 vA; void main() { vA = aA; mat4 m = modelMatrix * instanceMatrix; vD = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)); vL = position * vD; vN = normal; vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/*
  Walls. aA is its number, its district, its kind (0 windows, 1 bands, 2 fins,
  3 blank concrete for painting, 4 stone, 5 money) and nothing.
*/
const walls = () => mat(PLACE, `varying vec3 vW, vN, vL, vD; varying vec4 vA;
  vec3 ink(float k) { return k < .2 ? vec3(1., .16, .42) : k < .4 ? vec3(.05, .72, .8) : k < .6 ? vec3(1., .72, .06) : k < .8 ? vec3(.45, .2, .95) : vec3(.96, .9, .8); }
  void main() {
    vec3 n = normalize(vN); float seed = vA.x, d = vA.y, kind = vA.z, up = step(.5, abs(n.y)); bool sideX = abs(n.x) > .5; vec2 uv = sideX ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y), in_ = sideX ? vec2(vL.z, vD.z) : vec2(vL.x, vD.x);
    vec2 on = power(d, vW.xz, h31(vec3(seed, 1., 2.))); float y = vW.y - ${list([F])}, top = vD.y * .5 - vL.y;
    vec3 moon = normalize(vec3(-.45, .62, .5)); float light = .3 + 1.1 * max(0., dot(n, moon)); vec3 base = mix(vec3(.10, .12, .17), vec3(.2, .2, .23), h31(vec3(seed, 5., 1.))); if (kind > 2.5 && kind < 4.5) base = vec3(.27, .28, .31);
    base *= .75 + .5 * noise(vec3(uv * vec2(.5, .07), seed)); vec3 c = base * vec3(.3, .46, .86) * light * .36;
    if (up < .5) {
      vec2 cell = kind < .5 ? vec2(2.4, 3.3) : kind < 1.5 ? vec2(7.5, 3.1) : kind < 2.5 ? vec2(1.7, 4.4) : vec2(5.2, 4.6), size = kind < .5 ? vec2(.32, .3) : kind < 1.5 ? vec2(.475, .25) : kind < 2.5 ? vec2(.24, .43) : vec2(.13, .17);
      vec2 q = uv / cell + seed * 7.3, id = floor(q), f = abs(fract(q) - .5), w = fwidth(q) + 1e-4; float soft = smoothstep(.3, 1., max(w.x, w.y));
      vec2 b = smoothstep(size + w * .6, size - w * .6, f); float win = mix(b.x * b.y, size.x * size.y * 4., soft) * step(abs(in_.x), in_.y * .5 - .7) * step(1.1, top) * step(kind, 3.5);
      float dice = h31(vec3(id, seed)), many = .36 + .3 * h31(vec3(seed, 9., 4.)), lit = mix(step(dice, many), many, soft), tone = h31(vec3(id.yx, seed + 3.));
      vec3 warm = mix(vec3(1., .74, .42), mix(vec3(.75, .88, 1.), hue(d), .55), step(.42, tone)); warm *= .35 + 1.25 * h31(vec3(id, seed + 8.));
      // A few have candles.
      float wait = step(dice, .012) * (1. - soft); c += win * (warm * lit * on.x * 1.15 + vec3(1., .5, .16) * wait * .55 * (1. - on.x) + vec3(.012, .02, .04) * (1. - lit * on.x));
      if (kind > 4.5) { float bands = smoothstep(.36, .3, abs(fract(uv.y / 3.) - .5)); c = mix(c, vec3(.14, .09, .02), .6) + vec3(1., .66, .16) * on.x * (bands * (.3 + .7 * pow(.5 + .5 * sin(uv.y * .16 - uT * 2.2), 6.)) + smoothstep(1.4, 1., top) * 3.4 + smoothstep(.5, .3, in_.y * .5 - abs(in_.x)) * 1.1); }
      if (kind > 2.5 && kind < 3.5) {
        float reach = uPaint - distance(vW, vec3(${list(BURST)})) - (fbm3(vW * .13 + seed) - .5) * 26., wet = smoothstep(0., 1.2, reach), way = h31(vec3(seed, 3., 7.)); vec2 p = uv / (4. + way * 5.);
        float shape = way < .25 ? step(.5, fract(p.x + p.y)) : way < .5 ? step(.5, fract((step(.5, fract(p.x * .5)) + step(.5, fract(p.y * .5))) * .5)) : way < .72 ? step(length(fract(p) - .5), .33) : step(fbm3(vec3(p * .7, seed)), .5);
        vec3 one = ink(h31(vec3(seed, 1., 1.))), two = ink(fract(h31(vec3(seed, 1., 1.)) + .4)); vec3 coat = mix(one, two, shape) * (.34 + light * .3) + mix(one, two, shape) * exp(-reach * reach * .02) * 1.6; c = mix(c, coat, wet) + win * wet * warm * lit * .9;
      }
      if (kind > 3.5 && kind < 4.5) { float lamp = smoothstep(.5, .1, length(vec2(mod(vW.z, 12.) - 6., (top - .8) * 1.3))); c += hue(d) * lamp * on.x * 1.6; }
      // The street's light on the lower floors, and a line round some of the roofs.
      c += hue(d) * on.x * exp(-y / 15.) * .13 * (.5 + noise(vec3(uv * .3, seed))); c += hue(d) * step(.62, h31(vec3(seed, 2., 6.))) * smoothstep(.5, .3, top) * on.x * 1.7 * step(kind, 2.5);
    } else { vec2 rimd = vD.xz * .5 - abs(vL.xz); c *= (.55 + .6 * fbm3(vec3(vW.xz * .4, seed))) * (1. + .7 * smoothstep(.7, .5, min(rimd.x, rimd.y))); c += hue(d) * on.x * .025; }
    c += hue(d) * on.y * .32; gl_FragColor = vec4(air(c, vW), 1.);
  }`);

// Signs down the sides of things: strokes that nearly say something.
const signage = () => mat(`attribute vec4 aA; varying vec2 v; varying vec3 vW; varying vec4 vA; void main() { vA = aA; v = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec2 v; varying vec3 vW; varying vec4 vA;
  void main() { float rows = vA.z, d = vA.y; vec2 on = power(d, vW.xz, .2); vec2 p = vec2(v.x, v.y * rows), id = vec2(0., floor(p.y)), f = vec2(p.x, fract(p.y)); vec3 a = vA.w < .33 ? vec3(1., .2, .5) : vA.w < .66 ? vec3(.2, .85, 1.) : vec3(1., .62, .15); a = mix(a, hue(d), .35);
    float s = 0.; for (int i = 0; i < 5; i++) { float k = float(i); vec3 r = vec3(h31(vec3(id.y, k, vA.x)), h31(vec3(id.y, k + 9., vA.x)), h31(vec3(id.y, k + 17., vA.x))); vec2 c = vec2(.28 + r.x * .44, .22 + r.y * .56), q = abs(f - c) - (r.z > .5 ? vec2(.22, .022) : vec2(.03, .2)); s = max(s, smoothstep(.03, 0., max(q.x, q.y))); }
    float edge = smoothstep(.07, .03, min(min(v.x, 1. - v.x), min(v.y, 1. - v.y) * rows)); float buzz = step(.04, h31(vec3(floor(uT * 9.), vA.x, 2.))) * .85 + .15; vec3 c = vec3(.012, .014, .024) + a * (s * 2.1 + edge * 1.2 + .1) * on.x * buzz; gl_FragColor = vec4(air(c, vW), 1.); }`, { side: THREE.DoubleSide });

const ground = () => mat(`varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vW;
  void main() { if (abs(vW.x) < ${list([BANK])}) discard; float d = district(vW.z + (h31(floor(vec3(vW.xz * 2.4, 1.))) - .5) * 44.); vec2 on = power(d, vW.xz, .5); vec2 g = abs(fract(vW.xz / vec2(28., 26.) + vec2(0., .5)) - .5); float road = smoothstep(.36, .4, max(g.x, g.y)); float wet = noise(vec3(vW.xz * .6, 2.)); vec3 c = vec3(.012, .016, .028) * (.6 + wet); c += hue(d) * on.x * (road * (.16 + .5 * pow(noise(vec3(vW.xz * .22, 4.)), 3.)) + .02) + hue(d) * on.y * .5; gl_FragColor = vec4(air(c, vW), 1.); }`);

// The canal: its bed, and the water when it comes.
const bed = () => mat(`varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vW;
  void main() { vec2 p = vW.xz * .34, i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); float r = length(o + vec2(h21(i + o), h21(i + o + 31.)) - f); if (r < a) { b = a; a = r; } else if (r < b) b = r; } float crack = smoothstep(.02, .12, b - a); vec3 c = mix(vec3(.008, .009, .012), vec3(.055, .062, .082), crack) * (.6 + .8 * noise(vec3(vW.xz * .1, 1.))); gl_FragColor = vec4(air(c, vW), 1.); }`);
const water = () => mat(`uniform float uFront, uBack, uTide; uniform mat4 uMirrorM; varying vec3 vW; varying vec4 vM; varying float vF; void main() { vec4 w = modelMatrix * vec4(position, 1.); float k = min(w.z - uFront, uBack - w.z) + sin(w.x * .22) * 3. + sin(w.x * .61 + 2.) * 1.2; vF = k; w.y += (smoothstep(0., 9., k) - 1.) * 4.4 + exp(-pow((k - 7.) / 6., 2.)) * 3.1 * uTide; vW = w.xyz; vec4 flat_ = w; flat_.y = ${list([WATER])}; vM = uMirrorM * flat_; gl_Position = projectionMatrix * viewMatrix * w; }`, `uniform sampler2D uMirror; uniform float uMirrorK; varying vec3 vW; varying vec4 vM; varying float vF;
  void main() {
    if (vF < 0.) discard; vec3 e = normalize(cameraPosition - vW); float far = distance(cameraPosition, vW), run = uT * 1.3; vec2 p = vW.xz;
    vec2 r = vec2(noise(vec3(p * .5 + vec2(0., run), uT * .5)) - .5, noise(vec3(p * .5 + 40. + vec2(0., run), uT * .5)) - .5) + .6 * vec2(noise(vec3(p * 1.7 + vec2(0., run * 2.), uT)) - .5, noise(vec3(p * 1.7 + 70., uT)) - .5); r *= 1. / (1. + far * .012);
    float d = district(vW.z + (noise(vec3(p * .9, uT * .4)) - .5) * 74.), f = .16 + .84 * pow(1. - clamp(e.y, 0., 1.), 2.6); vec2 on = power(d, vW.xz, .2);
    vec3 back = mix(vec3(.02, .035, .07) + hue(d) * on.x * .12 * pow(noise(vec3(p.x * .5, p.y * .03, 1.)), 2.), textureLod(uMirror, vM.xy / vM.w + r * vec2(.035, .075), 1.).rgb, uMirrorK); vec3 c = vec3(.004, .02, .034) + hue(d) * on.x * .02 + ${tints[0]} * .02 + min(back, vec3(3.)) * f;
    // The front of it: white water, and light in the wave.
    float foam = smoothstep(16., 2., vF) * uTide, lace = smoothstep(.42, .72, noise(vec3(p * vec2(1.1, .8) + vec2(0., run * 3.), uT * 2.)) * .6 + noise(vec3(p * 3.4, uT * 3.)) * .5); c += (vec3(.55, .8, 1.) * lace * .75 + ${tints[0]} * .45) * foam; float wake = smoothstep(${list([BANK])} - 2.4, ${list([BANK])}, abs(vW.x) + r.x * 2.); c += vec3(.2, .3, .4) * wake * .25; gl_FragColor = vec4(air(c, vW), 1.);
  }`, { uniforms: MIRROR });

// Up there: from under the clouds a lid with the city's light on it, and from over them a white floor to the edge of the world.
const lid = () => mat(`varying vec3 v; void main() { v = position; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 v; uniform float uUnder; void main() { vec3 d = normalize(v); vec2 p = d.xz / max(.08, d.y + .09); float n = fbm3(vec3(p * 1.5 + uT * .012, uT * .02)); vec3 glow = mix(vec3(.05, .07, .13), vec3(.5, .22, .2), .5 + .5 * sin(p.x * .8 + 1.)); vec3 c = mix(vec3(.008, .014, .03), vec3(.055, .08, .14), n * n * 1.5) + glow * uGlow * n * .55 * exp(-max(d.y, 0.) * 2.); float rim = exp(-abs(d.y) * 9.); c += (vec3(.018, .03, .06) + glow * uGlow * .5) * rim; c = mix(c, vec3(.16, .2, .3) + vec3(.2, .12, .08) * uGlow, uWhite); gl_FragColor = vec4(c, uUnder); }`, { transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uUnder: { value: 0 } } });
const cloud = () => mat(`varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vW; uniform float uMoon;
  float deep(vec2 p) { return fbm(vec3(p * .012 + uT * .002, uT * .004)) * 1.1 + fbm3(vec3(p * .05, 4. + uT * .01)) * .28; }
  void main() {
    // Walk down into it a little, so the tops stand up.
    vec3 e = normalize(vW - cameraPosition); vec2 p = vW.xz; float h = 0.; for (int i = 0; i < 5; i++) { h = deep(p); p = vW.xz + e.xz / max(.12, -e.y) * (1. - h) * 9.; }
    float a = deep(p + vec2(-7., 8.)), sun = clamp((h - a) * 4.5 + .5, 0., 1.), body = smoothstep(.28, .95, h); vec3 c = mix(vec3(.018, .026, .06), vec3(.42, .5, .72), body * (.25 + .75 * sun)) * uMoon;
    float d = district(vW.z); vec2 on = power(d, vW.xz, 0.); vec3 lit = hue(d) * smoothstep(0., 90., radius(d)) * exp(-pow(vW.x / 190., 2.)) * exp(-pow((vW.z + 620.) / 330., 4.)); c += lit * (1. - body * .75) * 1.15;
    float far = length(vW.xz - cameraPosition.xz), edge = smoothstep(830., 560., far); c = mix(vec3(.1, .2, .42), c, exp(-far * .0021)); c += vec3(.12, .3, .62) * smoothstep(420., 800., far) * .6; c = mix(c, vec3(.16, .2, .3), uWhite); gl_FragColor = vec4(c, edge * (1. - uWhite * .4));
  }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uMoon: { value: 1 } } });

const tagged = (m, tags) => { m.geometry = m.geometry.clone(); m.geometry.setAttribute("aA", new THREE.InstancedBufferAttribute(new Float32Array(tags.flat()), 4)); return throws(m, false); };
const unit = new THREE.BoxGeometry(1, 1, 1);

/*
  clear(x, z, half) says how tall anything standing there may be, so nothing's
  ever in the way of the ship, the camera, or what the camera's looking at.
*/
export function buildCity(clear, extra = []) {
  const g = new THREE.Group(), under = new THREE.Group(), boxes = [], tags = [], signs = [], signTags = [], wall = walls(); g.add(under);
  const put = (x, y, z, w, h, d, seed, kind, district = districtAt(z)) => { boxes.push([x, y + h / 2, z, w, h, d]); tags.push([seed, district, kind, 0]); };
  // Blocks, on a grid of streets, taller the further back from the water.
  for (let j = 0; j < 27; j++) for (let i = -17; i < 17; i++) {
    const n = (i + 40) * 131 + j * 17, x = (i + .5) * 28 + (rand(n) - .5) * 4 + (i < 0 ? -2 : 2), z = -262 - j * 26 + (rand(n + 1) - .5) * 4, off = Math.abs(x); if (off < BANK + 5) continue;
    const di = districtAt(z), blank = di === 2 && x < 0 && off < 150 || di === 2 && rand(n + 9) > .5, w = lerp(13, 21, rand(n + 2)), d = lerp(13, 20, rand(n + 3)), room = clear(x, z, Math.max(w, d) / 2); let h = (off < 50 ? lerp(20, 50, rand(n + 4)) : off < 110 ? lerp(38, 86, rand(n + 4)) : lerp(44, 104, rand(n + 4) ** 1.3)) * (blank ? .85 : 1);
    h = Math.min(h, room); if (h < 6) continue; const kind = blank ? 3 : Math.floor(rand(n + 5) * 3), s = rand(n + 6) * 60; put(x, F, z, w, h, d, s, kind);
    // Shoulders, setbacks and masts.
    if (rand(n + 7) > .35) put(x + (rand(n + 8) - .5) * 5, F, z + (rand(n + 10) - .5) * 5, w * 1.18, h * lerp(.25, .6, rand(n + 11)), d * 1.15, s + 1, blank ? 3 : Math.floor(rand(n + 12) * 3)); if (h > 34 && rand(n + 13) > .3 && room > h * 1.25) { put(x, F + h, z, w * .62, h * .2, d * .62, s + 2, kind); if (rand(n + 14) > .5) put(x, F + h * 1.2, z, .5, 9, .5, s, 4); } put(x + (rand(n + 15) - .5) * w * .5, F + h, z + (rand(n + 16) - .5) * d * .5, 3.4, 2.2, 3, s + 3, 4);
    if (off < 90 && rand(n + 17) > .3 && h > 18 && !blank) { const face = x > 0 ? -1 : 1, tall = lerp(8, Math.min(26, h * .7), rand(n + 18)); signs.push([x + face * (w / 2 + 1.5), F + h * lerp(.45, .7, rand(n + 19)), z + d * .5 * (rand(n + 20) - .3), 2.8, tall, 0]); signTags.push([rand(n + 21) * 90, di, Math.max(3, Math.round(tall / 2.8)), rand(n + 22)]); }
    if (off < 60 && rand(n + 23) > .55 && h > 16) { signs.push([x + (x > 0 ? -1 : 1) * (w / 2 + .2), F + h * .55, z, d * .7, 3, Math.PI / 2]); signTags.push([rand(n + 24) * 90, di, 1, rand(n + 25)]); }
  }
  extra.forEach((q) => put(...q));
  // The canal's walls, and bridges over it.
  for (let k = 0; k < 34; k++) [-1, 1].forEach((s) => put(s * (BANK + 1.6), F - 9, -266 - k * 20, 3.2, 10.2, 20, k, 4)); [[-338, 32], [-420, 34], [-575, 25], [-688, 22], [-862, 30]].forEach(([z, y]) => { put(0, F + y, z, 66, 2.2, 8, z, 4); [-1, 1].forEach((s) => { put(s * 26, F, z, 4, y, 6, z + 1, 4); put(s * 26, F + y, z, 1.4, 9, 1.4, z, 4); }); });
  const towers = tagged(swarm(unit, wall, boxes.length, (i, o) => { const [x, y, z, w, h, d] = boxes[i]; o.position.set(x, y, z); o.scale.set(w, h, d); }), tags);
  const neon = tagged(swarm(new THREE.PlaneGeometry(1, 1), signage(), signs.length, (i, o) => { const [x, y, z, w, h, r] = signs[i]; o.position.set(x, y, z); o.rotation.y = r; o.scale.set(w, h, 1); }), signTags); under.add(towers, neon);
  const flatly = (w, d, m, y, z, a = 1, b = 1) => { const q = mesh(new THREE.PlaneGeometry(w, d, a, b).rotateX(-Math.PI / 2), m, [0, y, z]); q.frustumCulled = false; under.add(throws(q, false)); return q; };
  flatly(1500, 1500, ground(), F, -640); flatly(BANK * 2 + 2, 700, bed(), F - 7, -600); const pool = flatly(BANK * 2 + 2, 700, water(), WATER, -600, 14, 420);

  // The money: nine towers that go up when it comes in.
  const COLUMNS = 9, columns = tagged(swarm(unit, wall, COLUMNS), Array.from({ length: COLUMNS }, (_, i) => [i, 1, 5, 0])); under.add(columns);
  const grow = (k) => columns.arrange((i, o) => { const u = i / (COLUMNS - 1), h = 7 + smooth(i * .075, i * .075 + .4, k) * (8 + u ** 1.25 * 74 + (i === 4 ? -9 : 0)); o.position.set(lerp(33, 78, u), F + h / 2, lerp(-572, -512, u)); o.scale.set(6.4, h, 6.4); });

  // The traffic: eighty of them that matter, and everybody else.
  const CARS = 230, body = mat(`attribute vec4 aA; varying vec3 vL, vW, vN; varying vec4 vA; void main() { vA = aA; vL = position; vN = normalize(mat3(instanceMatrix) * normal); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vL, vW, vN; varying vec4 vA; void main() { vec3 c = vec3(.05, .06, .09) * (.4 + max(0., vN.y)); float end = smoothstep(.36, .49, abs(vL.z)); vec3 lamp = vL.z < 0. ? vec3(1., .93, .75) * 3.4 : vec3(1., .1, .06) * 2.6; float blink = step(.0, sin(uT * 5. + vA.x)) * step(.6, vA.w); c += mix(vec3(1., .45, .05) * blink * .7 * end, lamp * end + (vA.y > .5 ? vec3(1., .72, .25) : vec3(.3, .7, 1.)) * smoothstep(.1, .0, abs(vL.y + .2)) * .9, uFlow); gl_FragColor = vec4(air(c, vW), 1.); }`);
  const cars = tagged(swarm(new THREE.BoxGeometry(1.5, .9, 3.6), body, CARS), Array.from({ length: CARS }, (_, i) => [rand(i) * 6, i < 80 ? 1 : 0, 0, rand(i + 2)])); under.add(cars); let gone = 0, before = null;
  const lane = (i, k, o) => { const q = i % 6, s = q % 2 ? 1 : -1; if (q < 4) { const x = s * (22.5 + (q > 1 ? 4 : 0)), z = lerp(-270, -900, k); o.position.set(x + Math.sin(z * .02 + q) * 1.5, F + 6 + (q > 1 ? 13 : 0) + (i % 5) * 3.2 + Math.sin(z * .013 + i) * 1.5, s > 0 ? z : -1170 - z); o.rotation.y = s > 0 ? 0 : Math.PI; } else { const z = -301 - (i % 11) * 52, x = lerp(-230, 230, k) * s; o.position.set(x, F + 40 + (i % 7) * 4.6, z); o.rotation.y = -s * Math.PI / 2; } };

  const dome = mesh(new THREE.SphereGeometry(840, 32, 24), lid()), deck = mesh(new THREE.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), cloud(), [0, DECK, 0]); [dome, deck].forEach((m) => { m.frustumCulled = false; throws(m, false); }); dome.renderOrder = -4; deck.renderOrder = -3; g.add(dome, deck);
  const seen = new THREE.Vector3();
  g.under = under; g.shared = shared;
  /*
    pow: five radii; front: how far down the canal the water is; paint, money,
    flow (0 stuck … 1 moving) and glow are how the rest of it's getting on.
  */
  g.update = (time, camera, { pow, front, back, tide, paint, money, flow, glow: warmth }) => {
    shared.uPow.value = pow; shared.uFront.value = front; shared.uBack.value = back; shared.uTide.value = tide; shared.uPaint.value = paint; shared.uFlow.value = flow; shared.uGlow.value = warmth; pool.visible = tide > 0;
    camera.getWorldPosition(seen); const y = seen.y - DECK; shared.uWhite.value = Math.exp(-((y / 8.5) ** 2)); const below = smooth(4, -4, y); dome.material.uniforms.uUnder.value = below; dome.visible = below > .001; dome.position.copy(seen); deck.position.set(seen.x, DECK, seen.z); deck.visible = y > -6; under.visible = y < 6; grow(money);
    if (before !== null) gone += Math.min(.1, Math.max(0, time - before)) * flow; before = time; if (under.visible) cars.arrange((i, o) => { lane(i, (rand(i + 5) + gone * (.016 + (i % 5) * .0016)) % 1, o); if (flow < 1) o.position.y += Math.sin(time * .6 + i) * .2 * (1 - flow); });
    return below;
  };
  return g;
}

/*
  A screen the size of a building, on a mast that goes all the way down. It's
  hung in the city wherever a held shot (its middle: from, look) wants it: up
  and to the left, or straight overhead on a phone.
*/
export function billboard(url, accent) {
  const g = new THREE.Group(), m = screen(url, 1.1), dark = new THREE.MeshStandardMaterial({ color: "#141a2a", metalness: .7, roughness: .5 }), neon = glow(accent, 2.4), face = mesh(new THREE.PlaneGeometry(4, 4), m, [0, 0, .16]);
  g.add(face, mesh(unit, dark, [0, 0, 0], [0, 0, 0], [4.34, 4.34, .26])); [-1, 1].forEach((k) => g.add(mesh(unit, neon, [k * 2.16, 0, .14], [0, 0, 0], [.05, 4.37, .05]), mesh(unit, neon, [0, k * 2.16, .14], [0, 0, 0], [4.37, .05, .05]), mesh(unit, dark, [k * 1.1, -14.2, -.3], [0, 0, 0], [.17, 24, .17]))); for (let i = 0; i < 13; i++) g.add(mesh(unit, dark, [0, -3.2 - i * 1.7, -.3], [0, 0, i % 2 ? .66 : -.66], [2.7, .1, .1])); [-1.2, 0, 1.2].forEach((x) => g.add(mesh(unit, dark, [x, 2.5, .5], [0, 0, 0], [.4, .1, .22]), mesh(unit, glow("#fff2d8", 3), [x, 2.44, .5], [0, 0, 0], [.34, .03, .16])));
  const halo = flare(accent, 9, 0, .1); halo.position.z = -.4; g.add(halo); g.traverse((o) => throws(o, false));
  const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), M = new THREE.Matrix4();
  return { group: g, face, on: 0,
    hang(from, look, n, d) { f.subVectors(look, from).normalize(); r.crossVectors(f, u.set(0, 1, 0)).normalize(); u.crossVectors(r, f); g.position.copy(from).addScaledVector(f, d).addScaledVector(r, lerp(-.485, 0, n) * d).addScaledVector(u, lerp(.15, .27, n) * d); M.lookAt(from, g.position, u.set(0, 1, 0)); g.quaternion.setFromRotationMatrix(M); g.rotateY(lerp(.12, 0, n)); g.scale.setScalar(lerp(.088, .06, n) * d); },
    set(on, time) { this.on = on; m.uniforms.uOn.value = on; neon.color.set(accent).multiplyScalar(.12 + on * 2.3); halo.material.uniforms.uP.value = on * .35; }
  };
}
