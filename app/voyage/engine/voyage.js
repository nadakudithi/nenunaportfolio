import * as THREE from "three";
import { T, clamp, disposeAll, flare, lerp, smooth } from "./kit";
import { PX, bakeNebula, streaks } from "./sky";
import { buildShip } from "./ship";
import { buildPilot } from "./pilot";
import { HOME, createFlight, turning } from "./flight";
import { buildSectors } from "./stories";
import { tunnel } from "./wormhole";
import { EYE } from "./stone";
import { MIRROR, shadows } from "./surface";
import { bayOnly, chaseOnly, fightLater, giantOnly, parryOnly, ringOnly, seaOnly, worldsOnly, sectors as PLAN } from "../content";

/*
  The flight itself. Each frame is told where we are (course.js works that out)
  and draws it: a galaxy with the ship on its path, or the inside of a wormhole.
  One camera, one ship and one pilot get handed from scene to scene.

  Each scene is lit the way a game would: a key light that throws shadows and
  stays with the ship, darkness gathered where surfaces meet (ambient
  occlusion), floors that mirror what's on them, reflections taken from the
  room we're in rather than the sky outside, and a grade of its own.
*/

const FOV = 55;
const RIDES = [[0, "#5a3cff", "#3fd0ff", "#ff8fd0"], [1, "#ff3d8f", "#7a4bff", "#52e6ff"], [2, "#0466c8", "#35e0ff", "#ffffff"], [3, "#ff5a6e", "#ffb35c", "#8a5cff"], [4, "#ff5a1f", "#ffc46b", "#ffffff"]];

/*
  Ambient occlusion, worked out from the depth of the picture: from each point,
  look along a few directions for the highest thing in the way, and see how much
  of the sky is left (after Jimenez et al., "GTAO"). Half size, then blurred
  without crossing edges.
*/
const OCCLUDE = `varying vec2 v; uniform sampler2D uD; uniform vec2 uPx; uniform vec4 uP; uniform vec2 uNF; uniform float uR;
  float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
  vec3 at(vec2 c) { float z = lin(texture2D(uD, c).r); return vec3((c * 2. - 1. + uP.zw) * z / uP.xy, -z); }
  void main() {
    vec3 P = at(v); float z = -P.z; if (z > 70.) { gl_FragColor = vec4(1., z, 0., 1.); return; }
    vec3 r = at(v + vec2(uPx.x, 0.)) - P, l = P - at(v - vec2(uPx.x, 0.)), t = at(v + vec2(0., uPx.y)) - P, b = P - at(v - vec2(0., uPx.y));
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b)), V = normalize(-P);
    float reach = min(uR * uP.y * .5 / z, .16), noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), jump = fract(noise * 7.13), sum = 0.;
    if (reach < uPx.y * 1.5) { gl_FragColor = vec4(1., z, 0., 1.); return; }
    for (int s = 0; s < 2; s++) {
      float a = 3.14159 * (float(s) + noise) * .5; vec2 w = vec2(cos(a), sin(a)); vec3 D = vec3(w, 0.), oD = D - dot(D, V) * V, ax = normalize(cross(D, V)), pN = N - ax * dot(N, ax);
      float len = length(pN) + 1e-5, cN = clamp(dot(pN, V) / len, 0., 1.), n = sign(dot(oD, pN)) * acos(cN); vec2 h;
      for (int k = 0; k < 2; k++) {
        float side = k == 0 ? -1. : 1., low = cos(n + side * 1.5708), hc = low;
        for (int j = 0; j < 5; j++) { float q = (float(j) + jump) / 5.; vec2 c = v + side * w * vec2(uPx.x / uPx.y, 1.) * (q * q * reach + uPx.y * 1.2); vec3 d = at(c) - P; float m = length(d) + 1e-5; hc = max(hc, mix(low, dot(d / m, V), clamp(1.6 - m / uR * 1.6, 0., 1.))); }
        h[k] = side * acos(clamp(hc, -1., 1.));
      }
      float h0 = n + clamp(h.x - n, -1.5708, 1.5708), h1 = n + clamp(h.y - n, -1.5708, 1.5708);
      sum += len * (cN + 2. * h0 * sin(n) - cos(2. * h0 - n) + cN + 2. * h1 * sin(n) - cos(2. * h1 - n)) * .25;
    }
    gl_FragColor = vec4(mix(clamp(sum * .5, 0., 1.), 1., smoothstep(35., 70., z)), z, 0., 1.);
  }`;
const SOFTEN = `varying vec2 v; uniform sampler2D uI; uniform vec2 uPx; void main() { vec2 c = texture2D(uI, v).rg; float s = 0., w = 0.; for (int i = -2; i <= 1; i++) for (int j = -2; j <= 1; j++) { vec2 q = texture2D(uI, v + (vec2(float(i), float(j)) + .5) * uPx).rg; float k = max(.0001, 1. - abs(q.g - c.g) / (c.g * .04 + .02)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }`;

/*
  Things that spin fast smear. Each point is put back where it is in the world,
  swung to and fro about the axle by as much as it turns while the shutter's
  open, and averaged: the station by its own turn, the sky and all that's in it
  by theirs. The ship is never smeared.
*/
const SMEAR = `varying vec2 v; uniform sampler2D uI, uD; uniform mat4 uInv, uVP; uniform vec3 uAxle, uEye; uniform float uSky, uRing, uT;
  vec3 where(vec2 c) { vec4 p = uInv * vec4(vec3(c, texture2D(uD, c).r) * 2. - 1., 1.); return p.xyz / p.w - uAxle; }
  float kind(vec3 p) { float r = length(p.xy); return r < 4.5 && p.z > 3.75 && p.z < 60. ? 2. : r < 14. && abs(p.z) < 22. ? 1. : 0.; }
  vec2 swing(vec3 p, float a) { float c = cos(a), s = sin(a); vec4 q = uVP * vec4(mat2(c, s, -s, c) * p.xy + uAxle.xy, p.z + uAxle.z, 1.); return q.w > 0. ? q.xy / q.w * .5 + .5 : vec2(-1.); }
  void main() {
    vec4 own = texture2D(uI, v); vec3 p = where(v), sum = vec3(0.); float k = kind(p);
    if (k > 1.5) { gl_FragColor = own; return; }
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uT * 7.) - .5;
    if (uRing != 0.) {
      // The gaps between the spokes get some of the spokes.
      if (k < .5) { vec3 d = p + uAxle - uEye; float s = (uAxle.z - uEye.z) / d.z; vec3 h = uEye + d * s - uAxle; if (s < 0. || length(h.xy) > 13.) { gl_FragColor = own; return; } p = h; }
      for (int i = 0; i < 12; i++) { vec2 c = swing(p, uRing * ((float(i) + .5 + j) / 12. - .5)); vec4 q = texture2D(uI, clamp(c, .001, .999)); float n = c.x < 0. ? 2. : kind(where(c)); sum += min(n > 1.5 || (n < .5 && k < .5) ? own.rgb : q.rgb, vec3(24.)); }
    } else {
      if (k > .5) { gl_FragColor = own; return; }
      for (int i = 0; i < 12; i++) { vec2 c = swing(p, uSky * ((float(i) + .5 + j) / 12. - .5)); bool in_ = c.x > 0. && c.x < 1. && c.y > 0. && c.y < 1.; sum += min(in_ && kind(where(c)) < .5 ? texture2D(uI, c).rgb : own.rgb, vec3(24.)); }
    }
    gl_FragColor = vec4(sum / 12., own.a);
  }`;

/*
  Focus. Anything nearer or further than what we're looking at spreads into a
  soft disc, but never over something sharp in front of it.
*/
const FOCUS = `varying vec2 v; uniform sampler2D uI, uD; uniform vec2 uNF, uPx; uniform float uF, uSoft;
  float lin(vec2 c) { float d = texture2D(uD, c).r; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
  float size(float z) { return min(uSoft * abs(1. / z - uF), .03); }
  void main() {
    vec4 own = texture2D(uI, v); float z = lin(v), c = size(z), reach = max(c, min(uSoft * .3, .012)); vec3 sum = min(own.rgb, vec3(2.6)); float all = 1.;
    float spin = 6.283 * fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 43758.5453);
    for (int i = 0; i < 64; i++) {
      float r = sqrt((float(i) + .5) / 64.) * reach, a = float(i) * 2.399963 + spin; vec2 q = v + vec2(cos(a) * uPx.x / uPx.y, sin(a)) * r;
      float zq = lin(q), cq = size(zq); if (zq > z + .15) cq = min(cq, c);
      float w = smoothstep(r - uPx.y, r + uPx.y, cq); sum += min(texture2D(uI, q).rgb, vec3(2.6)) * w; all += w;
    }
    gl_FragColor = vec4(sum / all, own.a);
  }`;

/*
  Fast bodies. A plain smear only blurs what's inside an outline, so whoever's
  running keeps a hard edge. Here the fastest thing in each square of the screen
  is found, then the fastest of its neighbours, so a still wall knows somebody's
  just gone past it: he streaks out over it, and it shows through his edges.
*/
const TILE = `varying vec2 v; uniform sampler2D uV; uniform vec2 uTile; uniform float uAsp, uNear; void main() {
    vec2 best = vec2(0.); float most = 0.; int n = uNear > .5 ? 3 : 8; float f = float(n);
    for (int i = 0; i < 64; i++) { if (i >= n * n) break; vec2 o = (vec2(float(i % n), float(i / n)) + .5) / f - .5; vec2 m = texture2D(uV, clamp(v + o * uTile * (uNear > .5 ? 3. : 1.), .001, .999)).xy; float l = length(m * vec2(uAsp, 1.)); if (l > most) { most = l; best = m; } }
    gl_FragColor = vec4(best, 0., 1.); }`;
const STREAK = `varying vec2 v; uniform sampler2D uI, uV, uN, uD; uniform vec2 uPx, uTile, uNF; uniform float uT, uAsp;
  float lin(vec2 c) { float d = texture2D(uD, c).r; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec4 own = texture2D(uI, v); vec2 a = vec2(uAsp, 1.); float j = fract(grain(gl_FragCoord.xy) + uT * 7.), j2 = fract(grain(gl_FragCoord.yx + 31.) + uT * 5.);
    vec2 big = texture2D(uN, clamp(v + (vec2(j, j2) - .5) * uTile * .6, .001, .999)).xy; float far = length(big * a); if (far < uPx.y * 1.2) { gl_FragColor = own; return; }
    vec2 m = texture2D(uV, v).xy; float l = length(m * a), z = lin(v), soft = .012 * z + .01; vec3 me = min(own.rgb, vec3(24.)), sum = vec3(0.); bool two = l > uPx.y * 1.2 && length((m - big) * a) > uPx.y * 3.;
    for (int i = 0; i < 24; i++) {
      bool odd = two && i % 2 == 1; float k = (two ? (float(i / 2) + (odd ? j2 : j)) / 12. : (float(i) + j) / 24.) - .5; vec2 way = odd ? m : big, c = v + way * k; vec3 mine = two && !odd ? min(texture2D(uI, clamp(v + m * k, .001, .999)).rgb, vec3(24.)) : me; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) { sum += mine; continue; }
      vec2 mc = texture2D(uV, c).xy; float d = length(way * k * a), lc = length(mc * a), zc = lin(c), e = uPx.y * 1.5;
      float nearer = clamp((z - zc) / soft, 0., 1.), same = max(0., 1. - abs(z - zc) / soft), along = abs(dot(normalize(mc * a + 1e-7), normalize(way * a + 1e-7)));
      float covers = 1. - smoothstep(lc * .5 - e, lc * .5 + e, d), opens = 1. - smoothstep(l * .5 - e, l * .5 + e, d);
      sum += mix(mine, min(texture2D(uI, c).rgb, vec3(24.)), clamp(nearer * covers * along + (1. - nearer) * (same > 0. ? max(covers * along, opens) : opens), 0., 1.));
    }
    gl_FragColor = vec4(sum / 24., own.a);
  }`;

/*
  Speed. First, how far each point on screen has come since the last frame: put
  it back where it is in the world and ask where the last camera saw it. Things
  that fly along with us (movers: a ball round each, and how it moved) are asked
  about by where they were themselves, so the ship stays sharp and it's the
  world that streaks. Then every point is averaged along its own way, taking
  only from what was moving fast enough to have been there.
*/
const DRIFT = `varying vec2 v; uniform sampler2D uD; uniform mat4 uInv, uWas, uM[5]; uniform vec4 uBall[5]; uniform vec3 uStep; uniform float uGain, uAsp, uMost; void main() {
    float d = texture2D(uD, v).r; vec4 p = uInv * vec4(vec3(v, d) * 2. - 1., 1.); vec3 w = p.xyz / p.w; float still = 0.;
    if (d > .99999) w += uStep; else for (int i = 0; i < 5; i++) if (distance(w, uBall[i].xyz) < abs(uBall[i].w)) { if (uBall[i].w < 0.) still = 1.; else w = (uM[i] * vec4(w, 1.)).xyz; break; }
    vec4 q = uWas * vec4(w, 1.); vec2 m = q.w > .02 && still < .5 ? (v - (q.xy / q.w * .5 + .5)) * uGain : vec2(0.); float l = length(m * vec2(uAsp, 1.)); m *= min(1., uMost / max(l, 1e-5)); gl_FragColor = vec4(m, 0., 1.); }`;
const STREAM = `varying vec2 v; uniform sampler2D uI, uV; uniform vec2 uPx; uniform float uT, uAsp; void main() {
    vec4 own = texture2D(uI, v); vec2 m = texture2D(uV, v).xy; vec2 a = vec2(uAsp, 1.); float l = length(m * a); if (l < uPx.y * 1.2) { gl_FragColor = own; return; }
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uT * 7.); vec3 sum = min(own.rgb, vec3(24.)); float all = 1.;
    for (int i = 0; i < 13; i++) { float k = (float(i) + j) / 13. - .5; vec2 c = v + m * k; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) continue; float w = smoothstep(-uPx.y * 3., uPx.y, length(texture2D(uV, c).xy * a) * .6 - abs(k) * l); sum += min(texture2D(uI, c).rgb, vec3(24.)) * w; all += w; }
    gl_FragColor = vec4(sum / all, own.a); }`;

// Bloom and the finish: a small pyramid of blurs, then lens, film and tone.
function createLens(renderer) {
  const type = THREE.HalfFloatType, L = 6;
  const main = new THREE.WebGLRenderTarget(4, 4, { type, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }), mirror = new THREE.WebGLRenderTarget(4, 4, { type, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), shade = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false })), through = new THREE.WebGLRenderTarget(4, 4, { type, samples: 2 }), smeared = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }), moved = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }), way = new THREE.WebGLRenderTarget(4, 4, { type, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mips = Array.from({ length: L }, () => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }));
  const vertexShader = `varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  const down = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uI: { value: null }, uD: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, vertexShader, fragmentShader: `varying vec2 v; uniform sampler2D uI; uniform vec2 uD; uniform float uFirst; vec3 s(vec2 o) { vec3 c = min(texture2D(uI, v + o * uD).rgb, vec3(30.)); if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.5, l) / (1. + l * .06); } return c; } void main() { gl_FragColor = vec4((s(vec2(0.)) * 4. + s(vec2(1., 1.)) + s(vec2(-1., 1.)) + s(vec2(1., -1.)) + s(vec2(-1., -1.))) / 8., 1.); }` });
  const up = new THREE.ShaderMaterial({ depthTest: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { uI: { value: null }, uD: { value: new THREE.Vector2() } }, vertexShader, fragmentShader: `varying vec2 v; uniform sampler2D uI; uniform vec2 uD; vec3 s(vec2 o) { return texture2D(uI, v + o * uD).rgb; } void main() { gl_FragColor = vec4((s(vec2(-1., 0.)) + s(vec2(1., 0.)) + s(vec2(0., 1.)) + s(vec2(0., -1.))) / 12. + (s(vec2(-.7, .7)) + s(vec2(.7, .7)) + s(vec2(.7, -.7)) + s(vec2(-.7, -.7))) / 6., 1.); }` });
  const occlude = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uD: { value: main.depthTexture }, uPx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2() }, uR: { value: .8 } }, vertexShader, fragmentShader: OCCLUDE });
  const soften = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uI: { value: shade[0].texture }, uPx: { value: new THREE.Vector2() } }, vertexShader, fragmentShader: SOFTEN });
  const smear = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uI: { value: main.texture }, uD: { value: main.depthTexture }, uInv: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uAxle: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uSky: { value: 0 }, uRing: { value: 0 }, uT: T }, vertexShader, fragmentShader: SMEAR }); let picture = main, spun = false;
  const drift = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uMost: { value: .075 }, uD: { value: main.depthTexture }, uInv: { value: new THREE.Matrix4() }, uWas: { value: new THREE.Matrix4() }, uM: { value: Array.from({ length: 5 }, () => new THREE.Matrix4()) }, uBall: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uStep: { value: new THREE.Vector3() }, uGain: { value: 1 }, uAsp: { value: 1 } }, vertexShader, fragmentShader: DRIFT });
  const streaming = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uI: { value: null }, uV: { value: way.texture }, uPx: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uT: T }, vertexShader, fragmentShader: STREAM }), last_ = { vp: new THREE.Matrix4(), eye: new THREE.Vector3(), of: null, by: new Map() }, vpNow = new THREE.Matrix4();
  const small = () => new THREE.WebGLRenderTarget(4, 4, { type, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), tiles = small(), around = small(), ROWS = 18;
  const tiling = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uV: { value: null }, uTile: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uNear: { value: 0 } }, vertexShader, fragmentShader: TILE });
  const streaking = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uI: { value: null }, uV: { value: way.texture }, uN: { value: around.texture }, uD: { value: main.depthTexture }, uPx: { value: new THREE.Vector2() }, uTile: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uT: T }, vertexShader, fragmentShader: STREAK });
  const focusing = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uI: { value: main.texture }, uD: { value: main.depthTexture }, uNF: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uF: { value: 1 }, uSoft: { value: 0 } }, vertexShader, fragmentShader: FOCUS });
  const uniforms = { uA: { value: shade[1].texture }, uAK: { value: 0 }, uBK: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uSC: { value: new THREE.Vector2(1, 1) }, uI: { value: main.texture }, uB: { value: mips[0].texture }, uT: T, uWarp: { value: 0 }, uAsp: { value: 1 }, uFade: { value: 0 }, uFlash: { value: 0 }, uShock: { value: new THREE.Vector4() }, uBlast: { value: new THREE.Vector4() }, uHot: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uInk: { value: 0 } };
  const last = new THREE.ShaderMaterial({
    depthTest: false, uniforms, vertexShader,
    fragmentShader: `varying vec2 v; uniform sampler2D uI, uB, uA; uniform vec4 uShock, uBlast, uHot[6]; uniform float uInk, uT, uWarp, uAsp, uFade, uFlash, uAK, uBK; uniform vec3 uLift, uGain; uniform vec2 uSC;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 tone(vec3 x) { x *= .82; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main() {
        vec2 d = v - .5; float r = dot(d * vec2(uAsp, 1.), d * vec2(uAsp, 1.));
        float amt = (.0016 + uWarp * .02) * smoothstep(.04, .9, r);
        vec3 c = vec3(0.); float j = h(gl_FragCoord.xy + fract(uT));
        // A wave going past bends what's behind it, blue more than red; and as it hits, everything's dragged away from where it came from.
        vec2 w = v, from = v - uShock.xy, drag = vec2(0.); float split = 0.; if (uShock.w > 0. || uBlast.x > 0.) { float R = length(from * vec2(uAsp, 1.)) + 1e-4, b = (R - uShock.z) / (.018 + uShock.z * .07), g = exp(-b * b); split = g * uShock.w * 2.; w -= from / R * b * g * uShock.w * 1.6; drag = from * uBlast.x; }
        // Hot air over a fire: it doesn't show, but what's behind it won't keep still.
        for (int i = 0; i < 6; i++) { if (uHot[i].w <= 0.) break; vec2 q = (v - uHot[i].xy) * vec2(uAsp, 1.) / uHot[i].z; float g = exp(-q.x * q.x * 1.6 - q.y * q.y * .55); if (g < .02) continue; float y = q.y * 5. - uT * 7. + float(i) * 9.; w += vec2(sin(y + sin(q.x * 6. + uT * 2.3) * 1.4) + .5 * sin(y * 2.3 + q.x * 9.), .6 * sin(y * 1.4 + q.x * 5.)) * g * uHot[i].w * uHot[i].z / vec2(uAsp, 1.); }
        // Speed smears the edges outwards; colour splits as it goes.
        for (int i = 0; i < 8; i++) { float k = (float(i) + j) / 8.; vec2 o = d * amt * (1. + k * 5.) + drag * (k + .1), e = from * split * (.4 + k); c += vec3(texture2D(uI, w - o * 1.25 - e * .5).r, texture2D(uI, w - o).g, texture2D(uI, w - o * .75 + e * .5).b); }
        c /= 8.;
        // Light from the middle of it, and the shadows of whatever's in the way.
        if (uBlast.y > 0.) { vec3 s = vec3(0.); float f = 1.; for (int i = 0; i < 22; i++) { float k = (float(i) + j) / 22.; s += max(min(texture2D(uI, mix(w, uShock.xy, k * .82)).rgb, vec3(7.)) - .85, vec3(0.)) * f; f *= .915; } float R = length(from * vec2(uAsp, 1.)); c += s / 22. * uBlast.y * smoothstep(1.7, .1, R); }
        // Corners go dark, but nothing that's giving off light does; and what's left in them is warmed by what's around.
        if (uAK > 0.) { float a = mix(1., texture2D(uA, v).r, uAK * min(1., texture2D(uI, v).a) * (1. - smoothstep(.8, 2.4, max(c.r, max(c.g, c.b))))); c *= mix(vec3(a), vec3(1.), .35 * (1. - a) * c / (max(c.r, max(c.g, c.b)) + .001)); }
        c += texture2D(uB, v).rgb * .11 * uBK;
        c *= 1. - smoothstep(.12, 1.1, r) * .55;
        c = tone(c * uFade + vec3(.86, .95, 1.) * uFlash * uFlash * 9. * (1.3 - r));
        // The grade: tint for the shadows, tint for the lights, then contrast and colour. None of it on the white.
        vec3 g = c; float y = dot(g, vec3(.2126, .7152, .0722)); g = g * uGain + uLift * (1. - y) * (1. - y) * uFade; y = dot(g, vec3(.2126, .7152, .0722)); g = max(vec3(0.), mix(vec3(y), g, uSC.x)); g = mix(g, g * g * (3. - 2. * min(g, 1.)), uSC.y); c = mix(clamp(g, 0., 1.), c, uFlash);
        // Black and white, and lines drawn out from where it happened.
        if (uInk > 0.) { vec2 q = from * vec2(uAsp, 1.); float L = length(q), a = atan(q.y, q.x) * 34., id = floor(a), ray = step(.5, h(vec2(id, 7.))) * smoothstep(.2 + .35 * h(vec2(id, 3.)), .95, L) * smoothstep(.5, .1, abs(fract(a) - .5)); c = mix(c, mix(vec3(.008, .012, .03), vec3(.86, .94, 1.), max(ray, smoothstep(.16, .24, dot(c, vec3(.3, .6, .1))))), uInk); }
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
        c += (h(gl_FragCoord.xy + fract(uT * 1.7) * 91.) - .5) * .022;
        gl_FragColor = vec4(c, 1.);
      }`
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const camera = new THREE.Camera();
  const pass = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, camera); };
  return {
    main, through, mirror, uniforms,
    // How the corners fall, for whatever's just been drawn into main.
    occlusion(camera, radius) {
      const p = camera.projectionMatrix.elements, u = occlude.uniforms; u.uP.value.set(p[0], p[5], p[8], p[9]); u.uNF.value.set(camera.near, camera.far); u.uR.value = radius; u.uPx.value.set(1 / shade[0].width, 1 / shade[0].height); soften.uniforms.uPx.value.copy(u.uPx.value);
      pass(occlude, shade[0]); pass(soften, shade[1]);
    },
    // turn is { axle, sky, ring }: how far each goes round while the shutter's open.
    spin(camera, turn) {
      picture = main; spun = false; if (!turn || Math.abs(turn.sky) + Math.abs(turn.ring) < .004) return;
      const u = smear.uniforms; u.uAxle.value.set(...turn.axle); u.uEye.value.copy(camera.position); u.uSky.value = turn.sky; u.uRing.value = Math.abs(turn.ring) > .004 ? turn.ring : 0; u.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.uInv.value.copy(u.uVP.value).invert(); pass(smear, smeared); picture = smeared; spun = true;
    },
    // near is what's in focus, as one over its distance.
    focus(camera, near, soft) { if (soft < .002 || picture !== main) return; const u = focusing.uniforms; u.uNF.value.set(camera.near, camera.far); u.uPx.value.set(1 / main.width, 1 / main.height); u.uF.value = near; u.uSoft.value = soft; pass(focusing, smeared); picture = smeared; },
    /*
      gain is how long the shutter's open, as a share of the time since the last
      frame. of is the shot we're in: straight after a cut there's no last frame.
    */
    stream(camera, of, movers, gain, wide) {
      vpNow.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const u = drift.uniforms, go = gain > .02 && last_.of === of && !spun;
      for (let i = 0; i < 5; i++) {
        const [o, r] = movers[i] || []; if (!o || !o.visible) { u.uBall.value[i].set(0, 9e6, 0, 0); continue; } const p = last_.by.get(o), e = o.matrixWorld.elements, b = u.uBall.value[i].set(e[12], e[13], e[14], r);
        if (p?.of === of && Math.hypot(p.m.elements[12] - e[12], p.m.elements[13] - e[13], p.m.elements[14] - e[14]) < 12) u.uM.value[i].copy(o.matrixWorld).invert().premultiply(p.m); else b.w = -r; if (p) { p.m.copy(o.matrixWorld); p.of = of; } else last_.by.set(o, { m: o.matrixWorld.clone(), of });
      }
      if (go) {
        u.uInv.value.copy(vpNow).invert(); u.uWas.value.copy(last_.vp); u.uStep.value.copy(last_.eye).sub(camera.position); u.uGain.value = gain; u.uAsp.value = streaming.uniforms.uAsp.value = main.width / main.height; streaming.uniforms.uPx.value.set(1 / main.width, 1 / main.height); u.uMost.value = wide ? .105 : .075; pass(drift, way);
        const to = picture === moved ? smeared : moved;
        if (wide) {
          const q = tiling.uniforms, w = streaking.uniforms; q.uTile.value.set(1 / tiles.width, 1 / tiles.height); q.uAsp.value = w.uAsp.value = u.uAsp.value; q.uNear.value = 0; q.uV.value = way.texture; pass(tiling, tiles); q.uNear.value = 1; q.uV.value = tiles.texture; pass(tiling, around);
          w.uTile.value.copy(q.uTile.value); w.uPx.value.copy(streaming.uniforms.uPx.value); w.uNF.value.set(camera.near, camera.far); w.uI.value = picture.texture; pass(streaking, to);
        } else { streaming.uniforms.uI.value = picture.texture; pass(streaming, to); }
        picture = to;
      }
      last_.vp.copy(vpNow); last_.eye.copy(camera.position); last_.of = of;
    },
    resize(w, h) { main.setSize(w, h); smeared.setSize(w, h); moved.setSize(w, h); way.setSize(w, h); [tiles, around].forEach((t) => t.setSize(Math.max(2, Math.round(ROWS * w / h)), ROWS)); through.setSize(Math.round(w * .75), Math.round(h * .75)); mirror.setSize(w >> 1, h >> 1); shade.forEach((s) => s.setSize(w >> 1, h >> 1)); mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); uniforms.uAsp.value = w / h; },
    finish() {
      mips.forEach((m, i) => { const from = i ? mips[i - 1] : picture; down.uniforms.uI.value = from.texture; down.uniforms.uD.value.set(1 / from.width, 1 / from.height); down.uniforms.uFirst.value = i ? 0 : 1; pass(down, m); });
      renderer.autoClear = false;
      for (let i = L - 1; i > 0; i--) { up.uniforms.uI.value = mips[i].texture; up.uniforms.uD.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]); }
      renderer.autoClear = true;
      uniforms.uI.value = picture.texture; pass(last, null); picture = main;
    },
    dispose() { main.depthTexture.dispose(); [main, smeared, moved, way, tiles, around, through, mirror, ...shade, ...mips].forEach((t) => t.dispose()); [down, up, last, smear, drift, streaming, tiling, streaking, focusing, occlude, soften].forEach((m) => m.dispose()); quad.geometry.dispose(); }
  };
}

const UNDO = { clamp: "unclamp", unclamp: "clamp", hatch: "hatchShut", hatchShut: "hatch", ladder: "ladderUp", ladderUp: "ladder", launchOut: "whoosh", bladeOn: "bladeOff", bladeOff: "bladeOn", ...Object.fromEntries(["ignite", "startup", "liftoff", "gearUp", "touchdown", "splashdown", "place", "flood", "grow", "paint", "online", "harvest", "power", "beacon", "onair", "coins", "snap", "strap", "ask", "answer", "launch", "ledger", "tvOn", "derelict", "wheelOn", "land", "restart", "tumble", "burn", "bend", "breathe", "settle", "bikeOn", "leap", "slam", "skid", "stand", "shutter", "bolt", "rifle", "cannon", "deflect", "blow", "doom", "dart", "dodge", "scorch", "looming", "tractor", "bayIn", "drop", "blastDoor", "swing", "clash", "sever", "lock", "hop", "murmur", "charge", "coinDrop", "heartOn", "eyesOn", "munch", "toss", "alarm", "nova", "flash", "ting", "dash", "cleave", "leapUp", "shockwave", "scrape", "hush", "district", "traffic", "lanterns"].map((n) => [n, null])) };

export function createVoyage(canvas, { calm = false, play = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.info.autoReset = false; renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const small = window.matchMedia?.("(pointer: coarse)").matches;
  const lens = createLens(renderer);
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 900);
  const lamp = new THREE.PointLight("#dfeaff", 11, 14, 1.7); lamp.position.set(-2.6, 2.6, -2); camera.add(lamp);
  const ship = buildShip(), pilot = buildPilot(), flight = createFlight(), dust = streaks();
  // What holds it up when it hovers.
  const under = flare("#7fd4ff", 2.6, 0, .4); under.position.set(0, -.42, .1); ship.group.add(under);
  const sectors = buildSectors({ calm, ring: ringOnly, sea: seaOnly, bay: bayOnly, worlds: worldsOnly, giant: giantOnly, later: fightLater, chase: chaseOnly, parry: parryOnly }); sectors.forEach((s, i) => { s.len = PLAN[i].len; });
  const pmrem = new THREE.PMREMGenerator(renderer), cubes = [], envs = [], halls = (s) => s.rooms || (s.room ? [s.room] : []);
  const scenes = sectors.map((s) => { const scene = new THREE.Scene(); scene.add(s.group); return scene; });
  const rides = RIDES.map((r) => tunnel(...r)), cast = [camera, dust, ship.group, pilot.group], rooms = [], keys = [];
  [ship.group, pilot.group, ...sectors.map((s) => s.group)].forEach(shadows);
  scenes.forEach((scene, i) => scene.traverse((o) => { keys[i] ||= []; if (o.isSpotLight) keys[i].push(o); if (o.isLight && o.castShadow) { o.shadow.mapSize.setScalar(small ? 1024 : 2048); } }));
  const back = new THREE.PerspectiveCamera(), clip = new THREE.Plane(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), q4 = new THREE.Vector4(), corner = new THREE.Vector4(), grade = { lift: new THREE.Vector3(), gain: new THREE.Vector3(1, 1, 1), sc: new THREE.Vector2(1, 0) };
  // How much of all this to do: 2 everything, 1 no mirrors, 0 no occlusion either.
  let rich = small ? 1 : 2;
  const vel = new THREE.Vector3(), tmp = new THREE.Vector3(), nudge = new THREE.Vector3(), tilt = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, "YXZ"), ray = new THREE.Raycaster();
  const steer = { x: 0, y: 0, sx: 0, sy: 0 }, was = { i: -1, t: 0 }, door = new THREE.Vector3();
  let warmed = 0, step = 0, W = 1, H = 1, quality = 1, slow = 0, throttle = 0, flip = 0, about = false, swung = 0, base = 0, round = 0, turn = turning(0, 0), lastNow = 0, zRide = 0, home = null, fade = 0, dead = false, clock = 0, seen = null, settle = false, cutNow = null, gap = 0;
  const TURN = 4.4, lag = new THREE.Quaternion();   // seconds to come about; and a little weight in every change of heading

  // Paint one galaxy's sky (spread over several frames while loading).
  const paint = (i) => {
    const s = sectors[i], cube = bakeNebula(renderer, s.nebula), lit = bakeNebula(renderer, s.nebula, true);
    cubes[i] = cube; envs[i] = pmrem.fromCubemap(lit.texture); lit.dispose();
    scenes[i].background = cube.texture; scenes[i].environment = envs[i].texture; scenes[i].environmentIntensity = .62 * s.env;
    s.ready?.(cube.texture);
    // Somewhere indoors, reflections come from the room: look round it once, from where the ship stands.
    rooms[i] = halls(s).map((r) => {
      const target = new THREE.WebGLCubeRenderTarget(lit.width, { type: THREE.HalfFloatType }), probe = new THREE.CubeCamera(.4, 400, target); probe.position.set(...r.at); scenes[i].add(probe, ...cast); away(); dust.visible = false;
      s.update(r.t, 20, { camera, live: false, play: () => {} }); scenes[i].updateMatrixWorld(true); probe.update(renderer, scenes[i]); home = null;
      const lit_ = pmrem.fromCubemap(target.texture); target.dispose(); scenes[i].remove(probe); return lit_;
    });
  };
  const compile = (i) => {
    renderer.setRenderTarget(lens.main);   // shaders differ by where they draw to
    if (i < rides.length) { const r = rides[i]; r.scene.environment = envs[i + 1].texture; r.scene.environmentIntensity = .9; r.scene.add(...cast); renderer.compile(r.scene, camera); }
    // Everything counts, including what's hidden until its moment.
    const hidden = []; scenes[i].add(...cast); scenes[i].traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    renderer.compile(scenes[i], camera); hidden.forEach((o) => { o.visible = false; }); renderer.setRenderTarget(null); home = null;
  };
  const resize = () => {
    W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    lens.resize(Math.round(W * dpr), Math.round(H * dpr)); PX.value = H * dpr / 900; camera.aspect = W / H;
  };
  resize();

  const narrow = () => clamp((1.35 - camera.aspect) / .8);
  const frameLens = (cut, t) => {
    const n = narrow(); camera.fov = cut ? (typeof cut.fov === "function" ? cut.fov(t) : cut.fov) + n * 14 : FOV + n * 17 + (calm ? 0 : throttle * 9); camera.clearViewOffset();
    // On a tall screen the words sit underneath, so lift the view above them.
    if (n > .4) camera.setViewOffset(W, H, 0, H * .1 * n, W, H);
    camera.updateProjectionMatrix();
  };
  const fly = (i, t) => {
    const c = flight.camera(sectors[i], t, narrow()); cutNow = c.film || sectors[i]; const loose = smooth(0, .06, t) * smooth(1, .92, t) * (1 - c.shot * .6);
    camera.position.copy(c.position); camera.quaternion.copy(c.quaternion);
    camera.rotateY(-steer.sx * .055 * loose); camera.rotateX(steer.sy * .035 * loose);
    // A held shot is never quite still, and leans with the pointer.
    if (c.sway && !calm) { camera.translateX((steer.sx * .16 + Math.sin(clock * .23) * .025) * c.sway); camera.translateY((Math.max(-.4, steer.sy) * .07 + Math.sin(clock * .31) * .012) * c.sway); }
    // Something's gone off nearby.
    const jolt = calm ? 0 : sectors[i].shake?.(t) || 0; if (jolt) { const w = clock * 31; camera.rotateX((Math.sin(w) + Math.sin(w * 1.83 + 1)) * .011 * jolt); camera.rotateY((Math.sin(w * 1.13 + 2) + Math.sin(w * 2.1)) * .011 * jolt); camera.rotateZ(Math.sin(w * .87) * .012 * jolt); }
    camera.updateMatrixWorld(true); EYE.at.copy(camera.position); camera.getWorldDirection(EYE.way);
    return c.shot;
  };
  // The bits of movement that are nobody's plan: drift, the pointer, the shake.
  const loosen = (free, time, roll = 0) => {
    const b = calm ? 0 : free, g = ship.group;
    nudge.set(steer.sx * .5 * free + Math.sin(time * .7) * .04 * b, steer.sy * .24 * free + Math.sin(time * 1.1) * .035 * b, -throttle * .7 * free * (1 - 2 * flip));
    if (!calm && throttle > .4) { const k = (throttle - .4) * .016 * free; nudge.x += Math.sin(time * 71) * k; nudge.y += Math.sin(time * 83) * k; }
    g.position.add(nudge.applyQuaternion(camera.quaternion));
    const side = 1 - 2 * flip; euler.set((steer.sy * .16 * free + Math.sin(time * .9) * .012 * b) * side, -steer.sx * .22 * free, (-steer.sx * .5 * free + Math.sin(time * .6) * .03 * b) * side + roll);
    g.quaternion.multiply(tilt.setFromEuler(euler));
  };
  const within = (s, t, lead, tail, soft) => s.parks.reduce((m, [a, b]) => Math.max(m, Math.min(clamp((t - a + lead) / soft), clamp((b + tail - t) / soft))), 0);
  const away = () => { ship.group.position.set(0, 0, 5000); pilot.group.visible = false; };   // hidden, but its lights still count
  const reset = () => { ship.explode(0); ship.build(1); ship.hatch(0, clock); ship.steps(0); pilot.group.visible = false; pilot.sees(aim, 0); };
  const aboard = () => pilot.board(ship.group, 1, clock);   // at the controls
  const move = (scene) => { if (home !== scene) { scene.add(...cast); home = scene; } };
  const drawRide = (n, s, time, target, withShip) => {
    lamp.intensity = 11;
    const r = rides[n], u = r.uniforms, h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    u.uS.value = s; u.uZ.value = s * 260 + zRide; u.uRush.value = throttle; u.uTurn.value = s * 3.6 + time * .05; u.uTan.value.set(h * camera.aspect, h);
    move(r.scene); camera.position.set(0, 0, 0); camera.quaternion.identity(); camera.updateMatrixWorld(true);
    if (!withShip) away(); dust.visible = withShip;
    renderer.setRenderTarget(target); renderer.render(r.scene, camera);
  };
  /*
    The view from under the floor, for the floor to show: our camera, reflected
    in it, with everything below cut away.
  */
  const reflect = (scene, y) => {
    eye.copy(camera.position); eye.y = 2 * y - eye.y; camera.getWorldDirection(aim); aim.y = -aim.y; aim.add(eye); tmp.set(0, 1, 0).applyQuaternion(camera.quaternion); tmp.y = -tmp.y;
    back.position.copy(eye); back.up.copy(tmp); back.lookAt(aim); back.near = camera.near; back.far = camera.far; back.projectionMatrix.copy(camera.projectionMatrix); back.updateMatrixWorld(true);
    const m = MIRROR.uMirrorM.value; m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(back.projectionMatrix).multiply(back.matrixWorldInverse);
    // Slide the near plane onto the floor (Lengyel's oblique clip).
    clip.normal.set(0, 1, 0); clip.constant = -(y + .004); clip.applyMatrix4(back.matrixWorldInverse); corner.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant); const p = back.projectionMatrix.elements;
    q4.set((Math.sign(corner.x) + p[8]) / p[0], (Math.sign(corner.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); corner.multiplyScalar(2 / corner.dot(q4)); p[2] = corner.x; p[6] = corner.y; p[10] = corner.z + 1; p[14] = corner.w; back.projectionMatrixInverse.copy(back.projectionMatrix).invert();
    MIRROR.uMirrorK.value = 0; MIRROR.uMirror.value = null; renderer.setRenderTarget(lens.mirror); renderer.render(scene, back); MIRROR.uMirror.value = lens.mirror.texture; MIRROR.uMirrorY.value = y;
  };
  const drawSector = (i, t, time, target, withShip, live) => {
    const s = sectors[i]; fly(i, t); move(scenes[i]);
    reset();
    if (withShip) {
      const f = flight.ship(s, t, turn); ship.group.position.copy(f.position);
      if (settle) lag.copy(f.quaternion); else lag.slerp(f.quaternion, 1 - Math.exp(-step * 4)); ship.group.quaternion.copy(lag);
      loosen(1 - f.hover, time); const w = .5 / s.len; ship.gear(s.legs === false ? 0 : within(s, t, w, w, w)); under.material.uniforms.uP.value = f.hover * (1 - within(s, t, 0, 0, .12 / s.len)) * (1.1 + Math.sin(time * 37) * .15);
    } else away();
    s.update(t, time, { camera, live, play });
    if (withShip) { aboard(); s.act?.(t, time, { ship, pilot, play }); ship.hurt(s.hurt?.(t) || 0, throttle); }
    s.stars.position.copy(camera.position);
    if (s.door) s.door.face(camera);
    dust.visible = withShip;
    // The key light keeps its shadows round the ship, wherever that is.
    const dim = s.gloom?.(t) ?? 1, l = s.group.userData.sun, H_ = halls(s), at_ = Math.max(0, H_.findIndex((r) => r.inside(t) > 0)), hall = H_[at_], in_ = hall ? clamp(hall.inside(t)) : 0; if (l) { const span = s.span?.(t) ?? 7, c = l.shadow.camera; l.target.position.copy(!withShip ? tmp.set(0, 0, 0) : s.heart?.(t) || ship.group.position); const deep = s.deep ? Math.max(60, span * 1.5) : 60; l.position.copy(l.target.position).addScaledVector(l.userData.from, deep); l.target.updateMatrixWorld(); if (c.right !== span) { c.left = c.bottom = -span; c.right = c.top = span; c.near = 5; c.far = deep * 2 + 10; if (s.deep) l.shadow.normalBias = .018 * Math.max(1, span / 7); c.updateProjectionMatrix(); } l.intensity = l.userData.power * (1 - in_ * (hall?.dark ?? 0)); l.shadow.autoUpdate = l.intensity > 0; }
    keys[i].forEach((k, n) => { k.shadow.autoUpdate = in_ > 0 && (keys[i].length < 2 || n === at_); });
    scenes[i].environment = in_ > .5 && rooms[i][at_] ? rooms[i][at_].texture : envs[i].texture; scenes[i].environmentIntensity = in_ > .5 && rooms[i][at_] ? hall.env : .62 * s.env * dim; lamp.intensity = 11 * dim;
    renderer.shadowMap.needsUpdate = withShip; MIRROR.uMirrorK.value = 0;
    const y = withShip && rich > 1 ? s.mirror?.(t) : undefined;
    if (y !== undefined && camera.position.y > y + .05) { reflect(scenes[i], y); MIRROR.uMirrorK.value = 1; }
    renderer.setRenderTarget(target); renderer.render(scenes[i], camera); MIRROR.uMirrorK.value = 0;
    if (withShip) { const r = rich > 0 ? s.radius?.(t) ?? .7 : 0; lens.uniforms.uAK.value = r ? .92 : 0; lens.uniforms.uBK.value = .5 + .5 * Math.min(1, dim * 1.6); if (r) lens.occlusion(camera, r); lens.spin(camera, calm ? null : s.blur); const f = s.sharp?.(t); if (f) { const d = 1 / Math.max(.2, tmp.copy(f.point).applyMatrix4(camera.matrixWorldInverse).z * -1); lens.focus(camera, lerp(d, 1 / Math.max(1, f.far.distanceTo(camera.position)), f.rack), f.soft); }
      // A fiftieth of a second, and longer where it ought to feel fast.
      lens.stream(camera, settle ? null : cutNow, [[ship.group, 3.4], ...(s.movers?.(t) || [])], calm || rich < 1 || settle || gap <= .001 || gap > .12 ? 0 : .02 / gap * (s.rush?.(t) ?? .7 + throttle * .5), s.streaks?.(t));
    }
  };

  /*
    The speed limit. Fly every route once in the head, measure how fast the ship
    and the camera would really move and turn, and work out how quickly each bit
    of it can be taken: distance by how close the camera is to things, turning
    the same everywhere. Wherever it's tight, it slows down in good time.
  */
  const limits = sectors.map((s) => {
    const N = Math.ceil(s.len * 80), still = turning(0, 0), top = new Float32Array(N + 1).fill(9), P = [0, 1].map(() => new THREE.Vector3()), Q = [0, 1].map(() => new THREE.Quaternion()), p = new THREE.Vector3(), q = new THREE.Quaternion(), per = N / s.len; let cutWas = 0;
    for (let j = 0; j <= N; j++) {
      const t = j / N, f = flight.ship(s, t, still); p.copy(f.position); q.copy(f.quaternion); let v = 9;
      if (j) v = Math.min(v, 40 / (p.distanceTo(P[0]) * per + 1e-6), 1 / (q.angleTo(Q[0]) * per + 1e-6)); P[0].copy(p); Q[0].copy(q);
      const c = flight.camera(s, t, 0), spliced = c.cut !== cutWas; cutWas = c.cut; if (j && !spliced) v = Math.min(v, lerp(40, s.brisk?.(t) || clamp(c.reach * .75, 2, 34), c.shot) / (c.position.distanceTo(P[1]) * per + 1e-6), .5 / (c.quaternion.angleTo(Q[1]) * per + 1e-6)); P[1].copy(c.position); Q[1].copy(c.quaternion);
      (s.gentle || []).forEach(([a, b, sec]) => { if (t >= a && t <= b) v = Math.min(v, (b - a) * s.len / sec); }); top[j] = (s.takes || []).some(([a, b]) => t > a && t < b) ? 9 : Math.max(.05, v);   // (scenes that play themselves have their own pace)
    }
    const w = 7, low = top.map((_, j) => { let m = 9; for (let k = Math.max(0, j - w); k <= Math.min(N, j + w); k++) m = Math.min(m, top[k]); return m; });
    return low.map((_, j) => { let m = 0, n = 0; for (let k = Math.max(0, j - w); k <= Math.min(N, j + w); k++) { m += low[k]; n++; } return m / n; });
  });
  const limit = (i, t) => { const l = limits[i], x = clamp(t) * (l.length - 1), k = Math.min(l.length - 2, Math.floor(x)); return lerp(l[k], l[k + 1], x - k); };

  // where: { i, t } in a galaxy; with s from 0 to 1, down wormhole n towards galaxy `far`.
  const frame = (where, now) => {
    if (dead) return;
    const dt = clamp((now - (lastNow || now)) / 1000, 0, .05); gap = (now - (lastNow || now)) / 1000; lastNow = now;
    const time = clock = calm ? 20 : now / 1000; T.value = time % 2000; seen = where;
    const { i, t, s, n, far } = where, riding = s >= 0, S = sectors[i];
    // Speed, and which way: scroll back and it comes about to fly back.
    const same = was.i === i && !riding, moved = same ? (t - was.t) * S.len : 0, speed = dt > 0 ? moved / dt : 0;
    if (same && Math.abs(moved) > 1e-5 && Math.abs(t - was.t) < .07) S.cues.forEach((c) => {
      if (was.t < c.at && t >= c.at) return play(c.name, typeof c.n === "object" ? c.n : { n: c.n });
      // Running backwards, a hatch that opened is now closing, and a landing makes no sound.
      const edge = c.back ?? c.at; if (was.t >= edge && t < edge) { const swap = UNDO[c.name]; if (swap !== null) play(swap || c.name, { ...(typeof c.n === "object" ? c.n : { n: c.n }), back: !swap }); }
    });
    // It takes a real change of mind to turn a ship round, not a nudge.
    swung = clamp(swung + moved, -.3, .16);
    if (where.back) about = true; else if (where.riding) about = false; else if (swung <= -.3) about = true; else if (swung >= .16) about = false;
    settle = calm || was.i !== i || Math.abs(t - was.t) > .05; step = dt;
    const parked = !riding && flight.hovering(S, t) > .985;
    // Never still turning in a wormhole: hurry it on the way in, or straighten up behind the white of a jump.
    const jumping = where.riding && where.flash > 0 && !riding;
    if (riding && was.i !== -1) { round = 0; base = about ? 1 : 0; }
    else if (round > 0) { round += dt / TURN * (where.riding && !jumping ? 1.7 : 1); if (round >= 1) { round = 0; base = 1 - base; } }
    else if (!jumping && base !== (about ? 1 : 0)) { if (parked || calm || settle) base = 1 - base; else { round = 1e-4; play("turn", {}); } }
    turn = turning(base, round); flip = (1 - Math.cos(turn.yaw)) / 2; was.i = riding ? -1 : i; was.t = t;
    const off = riding ? 0 : Math.max(within(S, t, 0, -.5 / S.len, .15 / S.len), S.cold?.(t) || 0);
    // Is the engine running? Cut on landing; back on from the moment it's started again.
    const park = riding ? null : S.parks.find(([a, b]) => t >= a && t <= b), lit = !park || S.cues.some((c) => (c.name === "ignite" || c.name === "startup") && c.at > park[0] && c.at < park[1] + .01 && t >= c.at);
    const want = clamp(Math.abs(speed) * 1.1 + (riding ? .95 * smooth(0, .08, s) * smooth(1, .93, s) : where.riding ? .4 : .06) + (round > 0 ? .3 : 0)) * (1 - off) + (off > 0 && lit ? .16 : 0);
    const told = riding ? null : S.push?.(t) ?? null; throttle += ((told ?? want) - throttle) * (1 - Math.exp(-dt * (told === null ? 1.8 : 3)));
    steer.sx += (steer.x - steer.sx) * (1 - Math.exp(-dt * 3)); steer.sy += (steer.y - steer.sy) * (1 - Math.exp(-dt * 3));
    fade = Math.min(1, fade + dt * .7);
    if (!calm) zRide += dt * (4 + throttle * 16) * (1 - 2 * flip);
    ship.update(dt, throttle - (lit ? 0 : off * .13)); ship.fly(throttle, steer.sx, steer.sy);
    frameLens(riding ? null : S.film?.find((f) => t >= f.from && t < f.to), t); renderer.info.reset();
    if (riding) {
      const out = where.out ?? s, next = where.to ?? far;
      // Only light at the far end: where we're going is a surprise until we're through. Draw it out of sight, twice, so it's ready.
      const ready = out > .8 ? 2 : out > .4 ? 1 : 0; if (ready > warmed) drawSector(next, where.back ? 1 : 0, time, lens.through, false, ready > 1); warmed = ready;
      rides[n].uniforms.uHole.value = smooth(.6, .97, out) ** 3 * 1.5 * Math.max(1, camera.aspect * .75);
      // Down the tunnel the ship drifts, shows us its face, and goes right over once.
      const mid = smooth(.06, .24, s) * smooth(.92, .72, s), swing = Math.sin(s * Math.PI * 2), w = narrow();
      camera.position.set(0, 0, 0); camera.quaternion.identity(); reset(); ship.hurt(n === 0 && !fightLater ? 1 : 0, 1); ship.gear(0); under.material.uniforms.uP.value = 0;
      ship.group.position.set(swing * 1.05 * mid * (1 - w * .6), HOME[1] + w * .1 + (.3 + Math.cos(s * 9) * .28) * mid, HOME[2] - w * 1.9 + mid);
      ship.group.position.x += turn.x; ship.group.position.y += turn.y; ship.group.position.z += turn.z;
      euler.set(.08 * mid, Math.cos(s * Math.PI * 1.6) * .5 * mid + turn.yaw, turn.bank); ship.group.quaternion.setFromEuler(euler);
      loosen(1, time, -swing * .35 * mid + smooth(.3, .62, s) * Math.PI * 2);
      aboard();
      vel.set(0, 0, -(1.5 + throttle * 13) * (1 - 2 * flip)); dust.follow({ position: tmp.set(0, 0, -zRide * 3 - s * 520) }, vel, .8);
      drawRide(n, s, time, lens.main, true); lens.uniforms.uAK.value = 0; lens.uniforms.uBK.value = 1;
    } else {
      const shot = fly(i, t);
      if (S.door) {
        // What's inside the wormhole, once it's near enough to see.
        const near = S.door.getWorldPosition(door).distanceTo(camera.position) < (S.sees || 210); S.door.visible = near && t > .3;
        if (S.door.visible) { rides[i].uniforms.uHole.value = 0; drawRide(i, 0, time, lens.through, false); S.door.see(lens.through.texture, lens.main.width, lens.main.height); fly(i, t); }
      }
      camera.getWorldDirection(vel).multiplyScalar((.12 + throttle * 9) * (1 - 2 * flip)); dust.follow(camera, vel, .75 * (1 - shot * .6));
      drawSector(i, t, time, lens.main, true, true);
    }
    sectors.forEach((q, k) => { if ((k !== i || riding) && !(riding && k === (where.to ?? far))) q.stop?.(); });
    lens.uniforms.uWarp.value = calm ? 0 : throttle * (riding ? 1.35 : .45);
    lens.uniforms.uFade.value = fade * fade * (1 - where.dark); lens.uniforms.uFlash.value = Math.max(where.flash, riding || calm ? 0 : S.flash?.(t) || 0);
    { const H = riding || calm ? null : S.haze?.(t, camera.position); lens.uniforms.uHot.value.forEach((q, i) => { const h = H?.[i]; if (!h) { q.set(0, 0, 1, 0); return; } tmp.copy(h.at).applyMatrix4(camera.matrixWorldInverse); const z = -tmp.z; if (z < .2) { q.set(0, 0, 1, 1e-6); return; } const f = camera.projectionMatrix.elements[5] * .5; tmp.copy(h.at).project(camera); q.set(tmp.x * .5 + .5, tmp.y * .5 + .5, h.r / z * f, .014 * h.k); }); }
    { const B = riding || calm ? null : S.boom?.(t), a = lens.uniforms.uShock.value.set(0, 0, 0, 0), b = lens.uniforms.uBlast.value.set(0, 0, 0, 0); if (B) { const D = tmp.copy(B.at).distanceTo(camera.position); tmp.project(camera); if (tmp.z < 1) { const r = Math.min(.999, B.r / D), past = B.r >= D; a.set(tmp.x * .5 + .5, tmp.y * .5 + .5, r / Math.sqrt(1 - r * r) * camera.projectionMatrix.elements[5] * .5, past || a.z > 3 ? 0 : B.push); b.set(B.smear, B.rays, 0, 0); } } }
    lens.uniforms.uInk.value = riding || calm ? 0 : S.ink?.(t) || 0;
    // The grade drifts from one place's to the next.
    const G = riding ? null : S.grade, ease = settle ? 1 : 1 - Math.exp(-dt * 2); grade.lift.lerp(tmp.set(...(G?.lift || [0, 0, 0])), ease); grade.gain.lerp(tmp.set(...(G?.gain || [1, 1, 1])), ease); grade.sc.x += ((G?.sat ?? 1) - grade.sc.x) * ease; grade.sc.y += ((G?.con ?? 0) - grade.sc.y) * ease;
    lens.uniforms.uLift.value.copy(grade.lift); lens.uniforms.uGain.value.copy(grade.gain); lens.uniforms.uSC.value.copy(grade.sc);
    lens.finish();
    // How it sounds from here: which side it's on, and how close.
    tmp.copy(ship.group.position); const reach = tmp.distanceTo(camera.position); tmp.project(camera);
    return { motor: riding ? null : S.motor?.() ?? null, film: riding ? null : S.clock?.(t) ?? null, says: riding ? null : S.says?.(t) ?? null, blades: riding ? null : S.blades?.(t) ?? null, throttle, off, power: lit ? 1 : 0, pan: tmp.z < 1 ? clamp(tmp.x * .6, -1, 1) : 0, near: clamp(1.25 - reach * .028, .4, 1.1) };
  };
  /*
    Running slow? Give things up one at a time, dearest first, and see. If none
    of it helps, the drawing was never the problem (a screen or browser that only
    does 30 a second, say), so put it all back and leave it alone.
  */
  const STEPS = [[1, 2], [1, 1], [.8, 1], [.64, 0], [.5, 0]], base0 = small ? 1 : 0; let rung = base0, usual = 0, first = 0, wait = 0, fixed = false;
  const tune = (r) => { rung = r; [quality, rich] = STEPS[r]; slow = 0; wait = 45; resize(); };
  const pace = (ms) => {
    if (document.hidden || ms > 110 || fixed) return;
    usual += (ms - usual) * .06; if (wait > 0) { wait--; return; }
    slow = ms > 27 ? slow + 1 : Math.max(0, slow - .4);
    if (slow <= 60) return;
    if (rung === base0) first = usual;
    if (rung >= base0 + 2 && usual > first * .88) { fixed = true; return tune(base0); }
    if (rung < STEPS.length - 1) tune(rung + 1); else fixed = true;
  };
  return {
    paint, compile, frame, resize, pace, count: sectors.length, limit, turning: () => round > 0, catches: sectors.map((s) => s.catch), takes: sectors.map((s) => s.takes || []),
    steer: (x, y) => { steer.x = x; steer.y = y; },
    clipAt: (t) => sectors[2].clipAt(t), groove: (i, t) => !!sectors[i].groove?.(t),
    // Someone's pointed at something, -1…1 each way.
    tap(x, y) {
      if (!seen || seen.s >= 0 || !sectors[seen.i].tap) return false;
      fly(seen.i, seen.t); ray.setFromCamera({ x, y }, camera); return sectors[seen.i].tap(ray, seen.t, clock, play);
    },
    over(x, y) { if (!seen || seen.s >= 0 || !sectors[seen.i].over) return false; fly(seen.i, seen.t); ray.setFromCamera({ x, y }, camera); return sectors[seen.i].over(ray, seen.t); },
    tune: (r) => { fixed = true; tune(r); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs.length, quality, throttle, flip, ship: ship.group.position.toArray(), camera: camera.position.toArray() }),
    dispose() {
      dead = true; sectors.forEach((s) => s.dispose?.());
      scenes.forEach(disposeAll); rides.forEach((r) => disposeAll(r.scene)); cast.forEach(disposeAll);
      cubes.forEach((c) => c.dispose()); envs.forEach((e) => e.dispose()); rooms.flat().forEach((e) => e.dispose()); pmrem.dispose(); lens.dispose(); renderer.dispose();
    }
  };
}
