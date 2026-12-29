/*
  The sheet of paper, and everything that paints on it.

  One WebGL canvas, one camera. Pictures sit at their own depth, so the far ones slide past
  slowly and the near ones whip by; when the camera pulls back, the depths close up and it's
  all one painting. The black line he walks on isn't a picture: it's worked out for every
  pixel (INK), so it's sharp close up and still a brush stroke from a mile away.
*/
import { ROW, hook } from "./road";

const HEAD = `#version 300 es
precision highp float;`;
const CAMERA = `
uniform vec4 uCam; uniform vec2 uRoll;
vec4 toScreen(vec2 p) { p = vec2(p.x * uRoll.x - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.x); return vec4(p * uCam.zw, 0., 1.); }`;

const FULL_VS = HEAD + `
in vec2 a; uniform vec4 uCam; uniform vec2 uRoll; out vec2 w; out vec2 q;
void main() { vec2 c = a * 2. - 1.; gl_Position = vec4(c, 0., 1.); q = a; c /= uCam.zw; w = vec2(c.x * uRoll.x + c.y * uRoll.y, -c.x * uRoll.y + c.y * uRoll.x) + uCam.xy; }`;

const PAPER_FS = HEAD + `
in vec2 w; in vec2 q; uniform sampler2D uNoise; uniform float uPx; out vec4 o;
void main() {
  float a = texture(uNoise, w * .013).r, b = texture(uNoise, w * .11).r, g = texture(uNoise, w * .9).g, f = texture(uNoise, vec2(w.x * .16, w.y * 1.5)).b;
  vec3 c = vec3(.872, .859, .831) + (a - .5) * .07 + (b - .5) * .03 + (g - .5) * .05 + (f - .5) * .018;
  vec2 e = q - .5; c *= 1. - dot(e, e) * .16; o = vec4(c, 1.);
}`;

const INK_FS = HEAD + `
in vec2 w; in vec2 q; uniform sampler2D uNoise; uniform float uPx, uFront, uTime; out vec4 o;
float N(vec2 p) { return texture(uNoise, p).r; }
float rough;
// One pull of the brush: d is how far outside it we are, along is how far down the line, over runs 0 to 1 across it.
float pull(float d, float along, float over, float solid) {
  float hair = texture(uNoise, vec2(along * .0042, over * 1.7)).b, fine = texture(uNoise, vec2(along * .011 + .3, over * 5.3)).b;
  float wet = uFront - along - hair * 11. - fine * 3.;
  float dry = smoothstep(.50, .93, over + (N(vec2(along, over * 9.) * .02) - .5) * .55) * (1. - solid);
  float gap = smoothstep(.60 - dry * .26, .66 - dry * .22, mix(hair, fine, .42)) * dry;
  return clamp(.5 - d / uPx, 0., 1.) * clamp(wet * 1.4, 0., 1.) * (1. - gap);
}
float box(vec2 p, vec4 r) { vec2 c = (r.xy + r.zw) * .5, h = (r.zw - r.xy) * .5, d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
void main() {
  float big = (N(w * .0105) - .5) * 5. + (N(w * .05 + .4) - .5) * 1.7, small = (N(w * .4) - .5) * .5; rough = big + small;
  float lip = (N(vec2(w.x * .7, .3)) - .5) * .09, k = 0., d, sea = smoothstep(112., 146., w.x) * step(-20., w.y);
  float y1 = lip + sea * (.30 * sin(w.x * .8 - uTime * 1.5) + .17 * sin(w.x * 1.9 + uTime * 2.1) + .07 * sin(w.x * 4.3 - uTime * 3.4)) - .05;
  if (w.y > -26. && w.y < 6.) { d = max(max(w.y - y1, -13.5 - w.y + rough * .8), max(-15. - w.x + rough * 1.3 + abs(w.y + 6.) * .35, w.x - 172.)); k = max(k, pull(d, w.x + 7. - 14., -w.y / 13.5, smoothstep(-4.5, -3., w.y))); }
  if (w.x > 140. && w.y < 2. && w.y > -98.) { d = max(max(149.5 - w.x + rough * .8, w.x - 172.5 + rough * .9), max(w.y - y1, -93. - w.y + rough)); float over = abs(w.x - 161.) / 11.5; k = max(k, pull(d, 168. - w.y, over * .8, smoothstep(10.2, 8.6, abs(w.x - 161.)))); }
  if (w.y > -100. && w.y < -74.) { d = max(max(w.y - (${ROW[1]}. + lip), -91.5 - w.y + rough * .8), max(-1.5 - w.x + rough * .3, w.x - 172.)); k = max(k, pull(d, 246. + 172. - w.x, (${ROW[1]}. - w.y) / 13.5, smoothstep(-82.5, -81., w.y) + smoothstep(128., 134., w.x))); }
  if (w.x < 34. && w.y < -76. && w.y > -178.) { float t = (-78. - w.y) / 78.; d = max(max(t * 4.5 - w.x + (N(w * .16) - .5) * 1.6 + (N(w * .9) - .5) * .3, w.x - 21. - t * 1.5 + rough * .9), max(w.y + 78. - lip, -170. - w.y + rough)); k = max(k, pull(d, 418. - 78. - w.y, max(0., (w.x - 3.) / 19.) * .95, 0.)); }
  if (w.y < -118.) {
    float h = clamp((w.x - 146.) / 34., 0., 1.), top = ${ROW[2]}. + 26. * h * h + lip * (1. - h);
    float right = 183.5 - 3.5 * smoothstep(-162., -130., w.y) + rough * .6 * smoothstep(-131., -140., w.y);
    d = max(max(w.y - top, -170. - w.y + rough * .8 + smoothstep(150., 184., w.x) * 1.5), max(-9. - w.x + rough * .8, w.x - right));
    float up = max(0., w.x - 150.) * .8 + max(0., w.y + 156.);
    k = max(k, pull(d, 498. + w.x + up, mix((${ROW[2]}. - w.y) / 13.5, (183.5 - w.x) / 26., smoothstep(150., 172., w.x) * smoothstep(-158., -150., w.y)), smoothstep(-160.5, -159., w.y) * (1. - smoothstep(168., 176., w.x) * .6)));
  }
  if (k < .004) discard;
  float s = texture(uNoise, vec2(w.x * .02, w.y * .5)).b, foam = sea * smoothstep(.0, .2, y1 - w.y) * smoothstep(1.5, .3, y1 - w.y) * smoothstep(.62, .7, texture(uNoise, vec2(w.x * .05 - uTime * .02, (y1 - w.y) * .5)).b);
  vec3 c = vec3(.052, .049, .048) + s * .03 + (N(w * .03) - .5) * .02; c = mix(c, vec3(.86, .85, .82), foam);
  o = vec4(c * k, k);
}`;

const PIC_VS = HEAD + CAMERA + `
in vec2 a; uniform vec4 uBox, uGeo, uBend; uniform vec4 uDeep; uniform float uTime; out vec2 v; out vec2 w;
void main() {
  vec2 o = (a - uGeo.zw) * uBox.zw; float up = uBend.w > 1.5 ? 1. - a.y : a.y;
  if (uBend.w > 2.5) o.y += sin(a.x * uBend.y - uTime * uBend.z) * uBend.x * (1.1 - a.x) * uBox.w;
  else if (uBend.w > .5) { o.x += sin(uTime * uBend.z + uBox.x * .7 + up * uBend.y) * uBend.x * up * up * uBox.w; }
  vec2 p = uBox.xy + vec2(o.x * uGeo.x - o.y * uGeo.y, o.x * uGeo.y + o.y * uGeo.x); w = p; v = a;
  // Sideways, everything has depth. Up and down it's pinned to the ground it stands on.
  gl_Position = toScreen(vec2((p.x - uCam.x) * uDeep.x, uDeep.y - uCam.y + (p.y - uDeep.y) * uDeep.x));
}`;

const PIC_FS = HEAD + `
in vec2 v; in vec2 w; uniform sampler2D uTex, uNoise; uniform vec4 uCrop, uTint, uLook, uLook2; uniform float uTime, uGone; out vec4 o;
// uLook: how much is painted, ragged edge, turned to a negative, colour. uLook2: kind, softness, ratio, seed
float N(vec2 p) { return texture(uNoise, p).r; }
void main() {
  vec4 t; float seed = uLook2.w; vec2 r = vec2(uLook2.z, 1.);
  if (uLook2.x > .5) {
    // A wash: no picture, just wet ink spreading. 1 is cloud, 2 is a night sky.
    vec2 c = v - .5; vec2 n = vec2(N(w * .018 + seed), N(w * .021 + seed + .5)) - .5; float f = N(w * .034 + n * .13 + vec2(uTime * .0021, 0.)) * .62 + N(w * .11 + n * .3 - vec2(uTime * .004, 0.)) * .38;
    float e = length(c * vec2(2., 2.)); float m = uLook2.x > 1.5 ? (1. - smoothstep(.62, 1.02, e + (f - .5) * 1.1)) * (.82 + .3 * f) * (1. - smoothstep(.78, .99, max(abs(c.x), abs(c.y)) * 2.)) : smoothstep(.0, .55, (1. - e * 1.15) * .8 + (f - .5) * 1.5 + (texture(uNoise, vec2(w.x * .012 + seed, w.y * .16)).b - .5) * .4 - .12) * (1. - smoothstep(.55, 1., e));
    float grain = texture(uNoise, w * .8).g; m *= .93 + .14 * grain; float a = clamp(m, 0., 1.) * uTint.a; vec3 col = uTint.rgb;
    if (uLook2.x > 1.5) { col += (f - .5) * .11; vec2 g = floor(w * 1.35), u = fract(w * 1.35) - .5; float h = fract(sin(dot(g, vec2(12.99, 78.2))) * 43758.5); vec2 j = vec2(fract(h * 71.3), fract(h * 193.7)) - .5; col += step(.82, h) * smoothstep(.05 + .05 * fract(h * 37.), 0., length(u - j * .8)) * (.55 + .45 * sin(uTime * (1. + h * 2.) + h * 40.)); }
    t = vec4(col * a, a);
  } else {
    t = texture(uTex, mix(uCrop.xy, uCrop.zw, vec2(v.x, 1. - v.y)));
    float grey = dot(t.rgb, vec3(.3, .59, .11)); vec3 full = t.rgb;
    float bloom = clamp(uLook.w * 1.5 - length((v - .5) * r) * .7 - (N(v * r * .35 + seed) - .5) * .7, 0., .25) * 4.; t.rgb = mix(vec3(grey) * vec3(1., .985, .955), full, uLook.w > .999 ? 1. : smoothstep(0., 1., bloom));
    t.rgb = mix(t.rgb, (vec3(.9, .885, .855) * t.a - t.rgb), uLook.z); t *= uTint.a; t.rgb = mix(t.rgb, uTint.rgb * t.a, uGone);
  }
  if (uLook.y > 0.) { vec2 d = min(v, 1. - v) * r; float e = min(d.x, d.y), n = N(v * r * .42 + seed) * .7 + N(v * r * 1.9 + seed) * .3, h = texture(uNoise, vec2(v.x * .5, v.y * 3.7) + seed).b; t *= smoothstep(0., uLook2.y, e - uLook.y * (n * 1.25 + h * .35 - .22)); }
  if (uLook.x < 1.) { float n = N(v * r * .5 + seed) * .75 + N(v * r * 2.3 + seed) * .25, d = length((v - vec2(.5, .15)) * vec2(1., .8)); t *= smoothstep(0., .09, uLook.x * 1.55 - d * .75 - n * .7); }
  if (t.a < .003) discard; o = t;
}`;

// Rain: worked out entirely on the graphics card. It falls through the world, so running into it makes it slant.
const RAIN_VS = HEAD + CAMERA + `
in vec2 a; uniform vec4 uRain; uniform float uTime; uniform vec2 uView; out float f; out float y;
float h(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float i = float(gl_InstanceID), z = .55 + h(i) * 1.1, v = 15. * z; vec2 box = uView * 1.25;
  vec2 dir = normalize(vec2(uRain.y, -1.)), p = vec2(h(i + 7.) * box.x + dir.x * v * uTime * 1.6, h(i + 13.) * box.y + dir.y * v * uTime * 1.6) - uCam.xy * z;
  p = mod(p, box) - box * .5; f = a.y * (.16 + .34 * h(i + 3.)) * uRain.x; vec2 s = normalize(dir * v + vec2(-uRain.z * z, 0.)), n = vec2(-s.y, s.x);
  p += -s * a.y * (.35 + .6 * h(i + 5.)) * z * uRain.w + n * (a.x - .5) * .017 * z * uRain.w; y = p.y + uCam.y; gl_Position = toScreen(p);
}`;
const RAIN_FS = HEAD + `in float f; in float y; uniform float uGround; uniform vec3 uTone; out vec4 o; void main() { if (y < uGround) discard; o = vec4(uTone * f, f); }`;

const BIT_VS = HEAD + CAMERA + `
in vec2 a; in vec4 p; in vec4 q; in vec4 c; out vec2 v; out vec4 t;
void main() { vec2 o = (a - .5) * vec2(p.z * p.w, p.z); float s = sin(q.x), k = cos(q.x); o = vec2(o.x * k - o.y * s, o.x * s + o.y * k); v = vec2((a.x + q.y) / 8., 1. - a.y); t = c; gl_Position = toScreen(p.xy + o - uCam.xy); }`;
const BIT_FS = HEAD + `in vec2 v; in vec4 t; uniform sampler2D uTex; out vec4 o; void main() { vec4 s = texture(uTex, v); float a = s.a * t.a; o = vec4(mix(s.rgb / max(s.a, .01), t.rgb, step(0., t.r)) * a, a); }`;

const MAX = 900;

export function createCanvas(canvas, { soft }) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" }); if (!gl) throw new Error("No WebGL2");
  const build = (vs, fs) => {
    const p = gl.createProgram(), all = {}; [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, text]) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    ["a", "p", "q", "c"].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const u = gl.getActiveUniform(p, i); all[u.name] = gl.getUniformLocation(p, u.name); } return { p, u: all };
  };
  const paper = build(FULL_VS, PAPER_FS), ink = build(FULL_VS, INK_FS), pic = build(PIC_VS, PIC_FS), rain = build(RAIN_VS, RAIN_FS), bit = build(BIT_VS, BIT_FS);

  // A flat square, and one with enough folds in it to bend.
  const buffer = (data, type = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, use); return b; };
  const flat = gl.createVertexArray(); gl.bindVertexArray(flat); const corner = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const G = 12, cloth = gl.createVertexArray(); gl.bindVertexArray(cloth); const grid = [], tri = []; for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) grid.push(x / G, y / G); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = y * (G + 1) + x; tri.push(i, i + 1, i + G + 1, i + 1, i + G + 2, i + G + 1); }
  buffer(new Float32Array(grid)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buffer(new Uint16Array(tri), gl.ELEMENT_ARRAY_BUFFER);
  const bits = new Float32Array(MAX * 12), many = gl.createVertexArray(); gl.bindVertexArray(many); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const live = buffer(bits, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  [1, 2, 3].forEach((n, i) => { gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(n, 1); }); gl.bindVertexArray(null);

  const crisp = gl.getExtension("EXT_texture_filter_anisotropic"), most = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), soft ? 1400 : 4096);
  const upload = (tex, source, { mips = true, repeat = false, raw } = {}) => {
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !raw); if (raw) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, raw, raw, 0, gl.RGBA, gl.UNSIGNED_BYTE, source); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    if (mips) { gl.generateMipmap(gl.TEXTURE_2D); if (crisp) gl.texParameterf(gl.TEXTURE_2D, crisp.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return tex;
  };
  // Four kinds of noise in one tile: soft (r), grain (g), long hairs (b).
  const noise = (() => {
    const n = 512, out = new Uint8Array(n * n * 4), R = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    const layer = (gx, gy) => { const g = Float32Array.from({ length: gx * gy }, R); return (x, y) => { const u = x / n * gx, v = y / n * gy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (k, l) => g[(l % gy) * gx + (k % gx)]; return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; }; };
    const softs = [[4, .42], [8, .27], [16, .16], [32, .09], [64, .06]].map(([g, w]) => [layer(g, g), w]), hairs = [[2, 64, .38], [5, 128, .32], [11, 256, .3]].map(([x, y, w]) => [layer(x, y), w]);
    const stretch = (v) => Math.max(0, Math.min(1, (v - .5) * 1.75 + .5));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; let a = 0, b = 0; for (const [f, w] of softs) a += f(x, y) * w; for (const [f, w] of hairs) b += f(x, y) * w; out[i] = stretch(a) * 255; out[i + 1] = R() * 255; out[i + 2] = stretch(b) * 255; out[i + 3] = 255; }
    return upload(gl.createTexture(), out, { raw: n, repeat: true });
  })();
  const none = upload(gl.createTexture(), new Uint8Array([0, 0, 0, 0]), { raw: 1, mips: false });

  const store = new Map();
  const use = (program) => { gl.useProgram(program.p); if (program.u.uNoise) gl.uniform1i(program.u.uNoise, 1); if (program.u.uTex) gl.uniform1i(program.u.uTex, 0); const u = program.u; if (u.uCam) gl.uniform4f(u.uCam, view.x, view.y, 2 / view.w, 2 / view.h); if (u.uRoll) gl.uniform2f(u.uRoll, Math.cos(view.roll), Math.sin(view.roll)); if (u.uTime) gl.uniform1f(u.uTime, view.time); if (u.uPx) gl.uniform1f(u.uPx, view.h / canvas.height * 1.15); return u; };
  const view = { x: 0, y: 0, w: 16, h: 9, roll: 0, time: 0, far: 12.6 };
  let now = null, waiting = 0;

  const self = {
    gl, view, store,
    resize(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
    // Pictures: from a file, or from something already drawn.
    load(name, url) { if (store.has(name)) return store.get(name).done; const t = { tex: null, w: 1, h: 1, ready: false }; store.set(name, t); waiting++; t.done = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status + " " + url); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: "premultiply" })).then(async (b) => { if (Math.max(b.width, b.height) > most) { const k = most / Math.max(b.width, b.height), s = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: "medium" }); b.close(); b = s; } if (gl.isContextLost()) return; t.w = b.width; t.h = b.height; t.tex = upload(gl.createTexture(), b); t.ready = true; b.close(); }).catch((e) => { console.warn("Couldn’t load a picture:", e.message); }).finally(() => { waiting--; }); return t.done; },
    make(name, source, options) { let t = store.get(name); if (!t) { t = {}; store.set(name, t); } if (!t.tex) t.tex = gl.createTexture(); upload(t.tex, source, options); t.w = source.width; t.h = source.height; t.ready = true; return t; },
    get waiting() { return waiting; },
    deep: (z) => view.far / (view.far - z),
    begin(front) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noise); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(flat); use(paper); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); self.front = front; now = null;
    },
    line() { const u = use(ink); now = null; gl.uniform1f(u.uFront, self.front); gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    // One picture. x, y is where its pivot goes (bottom middle, unless it says).
    draw(d) {
      const t = d.tex ? store.get(d.tex) : null; if (d.tex && !t?.ready) return false; const u = now === pic ? pic.u : use(pic), bend = d.bend; if (now !== pic) { now = pic; }
      if (t) gl.bindTexture(gl.TEXTURE_2D, t.tex); else gl.bindTexture(gl.TEXTURE_2D, none);
      const k = self.deep(d.z || 0), c = d.crop, rot = d.rot || 0, tint = d.tint;
      gl.uniform4f(u.uBox, d.x, d.y, d.w * (d.flip ? -1 : 1), d.h); gl.uniform4f(u.uGeo, rot ? Math.cos(rot) : 1, rot ? Math.sin(rot) : 0, d.px ?? .5, d.py ?? 0); gl.uniform4f(u.uDeep, k, d.ground ?? view.y, 0, 0);
      if (bend) gl.uniform4f(u.uBend, bend[1], bend[2], bend[3], bend[0]); else gl.uniform4f(u.uBend, 0, 0, 0, 0);
      if (c) gl.uniform4f(u.uCrop, c[0], c[1], c[2], c[3]); else gl.uniform4f(u.uCrop, 0, 0, 1, 1);
      if (tint) gl.uniform4f(u.uTint, tint[0], tint[1], tint[2], d.alpha ?? 1); else gl.uniform4f(u.uTint, 0, 0, 0, d.alpha ?? 1);
      gl.uniform1f(u.uGone, d.flat || 0); gl.uniform4f(u.uLook, d.paint ?? 1, d.edge || 0, d.neg || 0, d.colour ?? 1); gl.uniform4f(u.uLook2, d.wash || 0, d.soft || .06, d.w / d.h, d.seed || 0);
      if (bend) { gl.bindVertexArray(cloth); gl.drawElements(gl.TRIANGLES, G * G * 6, gl.UNSIGNED_SHORT, 0); } else { gl.bindVertexArray(flat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } return true;
    },
    rain(amount, slant, drift, ground, tone) { if (amount < .01) return; const u = use(rain); now = null; gl.uniform4f(u.uRain, Math.min(1, .35 + amount * .75), slant, drift, view.h / 9); gl.uniform2f(u.uView, view.w, view.h); gl.uniform1f(u.uGround, ground); gl.uniform3f(u.uTone, ...tone); gl.bindVertexArray(flat); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(amount * 520)); },
    // list: x, y, size, stretch, turn, which one, 0, 0, r, g, b, a. A red of -1 means keep its own colours.
    bits(list, n) { if (!n) return; const t = store.get("bits"); if (!t) return; use(bit); now = null; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.bindVertexArray(many); gl.bindBuffer(gl.ARRAY_BUFFER, live); gl.bufferSubData(gl.ARRAY_BUFFER, 0, list, 0, Math.min(n, MAX) * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(n, MAX)); },
    MAX, hook,
    dispose() { gl.getExtension("WEBGL_lose_context")?.loseContext(); store.clear(); }
  };
  return self;
}
