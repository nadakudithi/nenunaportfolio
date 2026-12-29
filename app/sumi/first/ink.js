/*
  The paper and everything painted on it.

  One canvas sits behind the page. Any element handed to add() becomes a plate:
  its picture is drawn where the element is, with a torn brush edge, lines that
  shiver the way redrawn frames do, and a way of arriving as ink soaking into
  paper. The elements stay in the page, so the words, the layout and the alt text
  are ordinary HTML, and if there's no WebGL the pictures are simply there.
*/

const NOISE = 256;

const QUAD = `attribute vec2 a; uniform vec2 uRes; uniform vec4 uRect; uniform float uPad; varying vec2 p;
void main(){ p = a * (uRect.zw + 2. * uPad) - uPad; vec2 s = (uRect.xy + p) / uRes; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`;

const HEAD = `precision highp float; varying vec2 p; uniform sampler2D uNoise; uniform vec2 uRes; uniform vec4 uRect; uniform float uTime, uPage, uDpr;
vec4 N(vec2 q){ return texture2D(uNoise, q / ${NOISE}.); }
float fbm(vec2 q){ return N(q).r * .5 + N(q * 2.1 + 17.).g * .28 + N(q * 4.3 + 51.).b * .15 + N(q * 9.1).a * .07; }
float grain(vec2 s){ return N(s * .55).a * .6 + N(s * 1.31 + 9.).b * .4; }`;

// The page itself: pale paper in some chapters, wet black in others, with a torn wash where they meet.
const PAPER = HEAD + `uniform float uEdge[9]; uniform float uTone[9];
void main(){
  vec2 s = p, g = vec2(p.x, p.y + uPage);
  float w = (fbm(g * .16) - .5) * 210. + (N(g * vec2(.05, 1.4)).g - .5) * 70.;
  float t = uTone[0], near = 1e4;
  for (int i = 1; i < 9; i++) { float d = s.y + w - uEdge[i]; t = mix(t, uTone[i], smoothstep(-2., 5., d)); near = min(near, abs(d)); }
  float wash = fbm(g * .075 + 4.), pool = fbm(g * .21 + 40.);
  float ring = smoothstep(.022, .0, abs(wash - .52)) * .5 + smoothstep(.016, .0, abs(pool - .56)) * .3;
  float light = .815 + (wash - .5) * .17 - ring * .035, dark = .062 + max(0., wash - .42) * .2 + ring * .016;
  float v = mix(dark, light, t);
  v *= 1. - .35 * smoothstep(16., 0., near) * t;
  v += (grain(g) - .5) * mix(.05, .075, t);
  gl_FragColor = vec4(v * 1.006, v, v * .985, 1.);
}`;

const PLATE = HEAD + `uniform sampler2D uTex; uniform vec2 uSize, uFocus, uPan, uOrigin, uShake; uniform vec4 uCut; uniform vec3 uLine;
uniform float uZoom, uInk, uBloom, uLit, uAlpha, uBorder, uRough, uBoil, uFlow, uWater, uBlur, uSplit, uInvert, uKind, uSeed;
float field(vec2 q, vec2 size, vec2 from, float seed){ vec2 k = (q / size - from) * vec2(size.x / size.y, 1.); vec2 far = max(from, 1. - from) * vec2(size.x / size.y, 1.); return length(k) / length(far) * .62 + (fbm(q * .19 + seed) - .5) * .95 + .19; }
vec3 look(vec2 uv){ return texture2D(uTex, uv).rgb; }
void main(){
  vec2 size = uRect.zw;
  if (uKind > .5) {
    // One pull of a wide dry brush, left to right.
    float x = p.x / size.x, bristle = N(vec2(p.x * .035 + uSeed, p.y * 1.7)).g * .6 + N(vec2(p.x * .02, p.y * .62 + uSeed)).r * .4;
    float top = size.y * (.11 + .1 * (N(vec2(p.x * .13, uSeed)).r - .5)) + (bristle - .5) * 16., low = size.y * (.9 + .1 * (N(vec2(p.x * .11, uSeed + 60.)).g - .5)) + (bristle - .5) * 20.;
    float dry = smoothstep(.52, 1.05, x) * .62 + smoothstep(.03, -.02, x) * .5, edge = min(p.y - top, low - p.y);
    float a = smoothstep(0., 1.5, edge) * smoothstep(dry - .05, dry + .07, bristle + smoothstep(0., size.y * .35, edge) * .16);
    a *= smoothstep(0., .03, uInk * 1.12 - x - (bristle - .5) * .16);
    vec3 c = uLine * (1. + (fbm(p * .4) - .5) * .3) + (bristle - .5) * .05;
    gl_FragColor = vec4(c, 1.) * a * uAlpha; return;
  }
  // The torn edge, and the line round it. uCut leans the top and bottom edges.
  float beat = floor(uTime * 6.);
  float across = p.x / size.x, wob = (N(p * .33 + beat * 3.7 * step(.01, uBoil)).r - .5) * uRough + (N(p * .07).g - .5) * uRough * 1.6;
  float d = min(min(p.x, size.x - p.x), min(p.y - mix(uCut.x, uCut.y, across), size.y - p.y - mix(uCut.z, uCut.w, across))) + wob;
  float a = uRough > 0. ? smoothstep(-.6, .9, d) : step(0., d);
  if (a < .003) discard;
  // Fill the frame, whatever its shape, without ever showing past the picture.
  float s = max(size.x / uSize.x, size.y / uSize.y) * uZoom; vec2 span = uSize * s, half_ = size * .5 / span;
  vec2 mid = clamp(uFocus + uPan, half_, 1. - half_), q = p - size * .5 + uShake;
  // A cut runs through it and the two halves slide.
  float gap = 0.;
  if (uSplit > 0.) { vec2 n = normalize(vec2(.93, -.36)), al = vec2(-n.y, n.x); float k = dot(q - vec2(size.x * .035, 0.), n) + (N(vec2(dot(q, al) * .5, 3.)).r - .5) * 26.; float side = sign(k); gap = smoothstep(uSplit * .42, uSplit * .42 - 2., abs(k)); q -= al * side * uSplit * .8 + n * side * uSplit * .42; }
  vec2 uv = mid + q / span;
  uv += (vec2(N(p * .3 + beat * 7.3).r, N(p * .3 + beat * 5.1 + 80.).g) - .5) * uBoil * 2. / span;
  if (uWater > 0. && uv.y > uWater) { float deep = (uv.y - uWater) / (1. - uWater); uv.x += (N(vec2(uv.y * 900. + uTime * 9., uTime * 3.)).r - .5) * .012 * (1. - deep * .7); }
  vec3 c;
  if (uFlow > 0.) {
    float sky = smoothstep(.62, .12, uv.y) * uFlow; vec2 dir = (vec2(.75, .12) + (N(uv * 190.).rg - .5) * .9) * .05 * sky;
    float a0 = fract(uTime * .045), a1 = fract(a0 + .5); c = mix(look(uv - dir * a0), look(uv - dir * a1), abs(2. * a0 - 1.));
    float fog = smoothstep(.45, .7, fbm(uv * vec2(110., 230.) + vec2(uTime * 2.4, 0.))) * smoothstep(.36, .56, uv.y) * smoothstep(1.02, .7, uv.y); c = mix(c, vec3(.79), fog * .5 * uFlow);
  } else if (uBlur > .5) { c = vec3(0.); float sum = 0.; for (int i = 0; i < 11; i++) { float k = float(i) / 10. - .5, w = 1. - abs(k); c += look(uv + vec2(k * uBlur / span.x, 0.)) * w; sum += w; } c /= sum; }
  else c = look(uv);
  float grey = dot(c, vec3(.3, .59, .11));
  // A photograph starts as a wash drawing of itself, and its colours soak in after.
  if (uBloom < 1.) {
    float f = field(p, size, uOrigin, uSeed + 90.), r = uBloom * 1.55 - .2, in_ = smoothstep(0., .03, r - f);
    float step_ = mix(grey, floor(grey * 5. + N(p * .5).r) / 5., .55); vec3 wash = vec3(step_ * .8 + .06);
    c = mix(wash, c, in_); c *= 1. - .5 * smoothstep(.028, 0., abs(r - f)) * step(.001, uBloom);
  }
  c = mix(vec3(grey) * .5, c, uLit);
  if (uInk < 1.) {
    float f = field(p, size, uOrigin, uSeed), r = uInk * 1.6 - .2, k = r - f;
    a *= smoothstep(0., .012, k); c = mix(vec3(.3 + .28 * N(p * .4).g), c, smoothstep(.0, .3, k)); c *= 1. - .55 * smoothstep(.035, 0., k);
  }
  c = mix(c, vec3(1.) - vec3(dot(c, vec3(.33))), uInvert); c = mix(c, vec3(.95), gap);
  c *= 1. + (grain(p + uSeed) - .5) * .2;
  if (uBorder > 0.) { float bw = uBorder * (.5 + 1.1 * N(p * .21 + 31.).b), line = 1. - smoothstep(bw - .8, bw + .8, d); line *= smoothstep(.2, .34, N(p * vec2(.23, .23) + 77.).r + .12); c = mix(c, uLine, line); }
  gl_FragColor = vec4(c, 1.) * a * uAlpha;
}`;

const START = { zoom: 1, ink: 1, bloom: 1, lit: 1, alpha: 1, border: 0, rough: 0, boil: .55, flow: 0, water: 0, blur: 0, split: 0, invert: 0, kind: 0, seed: 0 };

export function createInk(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("No WebGL");
  if (!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision) throw new Error("No highp");
  const build = (frag) => {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, "precision highp float;" + QUAD], [gl.FRAGMENT_SHADER, frag]].forEach(([type, text]) => {
      const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    });
    gl.bindAttribLocation(program, 0, "a"); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const at = {}, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(program, i).name; at[name.replace("[0]", "")] = gl.getUniformLocation(program, name); }
    return { program, at };
  };
  const paper = build(PAPER), plate = build(PLATE);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Soft noise that tiles, four different sheets of it in one.
  {
    const data = new Uint8Array(NOISE * NOISE * 4);
    for (let c = 0; c < 4; c++) {
      const cell = [32, 16, 8, 2][c], n = NOISE / cell, dots = Array.from({ length: n * n }, Math.random), at = (x, y) => dots[((y + n) % n) * n + ((x + n) % n)];
      for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) {
        const X = x / cell, Y = y / cell, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
        data[(y * NOISE + x) * 4 + c] = 255 * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE, NOISE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
  }
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

  const store = new Map(), plates = [];
  let W = 1, H = 1, dpr = 1, fine = 1, slow = 0, gone = false, busy = false;
  const queue = [];
  // One at a time, so a run of big pictures never lands in the same frame.
  const work = async () => {
    if (busy || gone || !queue.length) return; busy = true; const t = queue.shift();
    try {
      const blob = await (await fetch(t.src)).blob(), bitmap = await createImageBitmap(blob);
      if (gone) return bitmap.close();
      t.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      t.w = bitmap.width; t.h = bitmap.height; bitmap.close();
    } catch (error) { t.failed = true; console.warn("Couldn't load " + t.src, error); }
    busy = false; work();
  };
  const want = (src) => { let t = store.get(src); if (!t) { t = { src, w: 1, h: 1 }; store.set(src, t); queue.push(t); work(); } return t; };

  return {
    load: (src) => want(src),
    // How many of these pictures have arrived.
    ready: (list) => list.filter((src) => { const t = want(src); return t.tex || t.failed; }).length,
    add(el, src, options = {}) { const q = { el, src, cut: [0, 0, 0, 0], focus: [.5, .5], pan: [0, 0], shake: [0, 0], origin: [.5, .5], line: [.06, .06, .06], ...START, seed: plates.length * 13.7, ...options, on: true, rect: null }; plates.push(q); return q; },
    resize() {
      W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 1.5, 2300 / W) * fine;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    },
    // A machine that can't keep up gets a slightly softer picture instead of a slower one.
    pace(dt) { slow = dt > .021 && dt < .055 ? slow + 1 : Math.max(0, slow - 2); if (slow > 50 && fine > .55) { slow = 0; fine -= .2; this.resize(); } },
    // Where every plate is right now. Read all at once, before anything's moved.
    measure() { plates.forEach((q) => { const r = q.el.getBoundingClientRect(); q.rect = [r.left, r.top, r.width, r.height]; q.seen = r.bottom > -40 && r.top < H + 40 && r.right > -40 && r.left < W + 40 && r.width > 0; if (q.src && r.bottom > -H * 1.5 && r.top < H * 2.5) want(q.src); }); },
    draw(time, page, bands) {
      const common = ({ program, at }) => { gl.useProgram(program); gl.uniform1i(at.uNoise, 1); gl.uniform2f(at.uRes, W, H); gl.uniform1f(at.uTime, time); gl.uniform1f(at.uPage, page); };
      common(paper); gl.uniform4f(paper.at.uRect, 0, 0, W, H); gl.uniform1f(paper.at.uPad, 0);
      const edge = new Float32Array(9).fill(1e5), tone = new Float32Array(9).fill(bands.at(-1)[1]); bands.forEach(([y, t], i) => { edge[i] = y; tone[i] = t; });
      gl.uniform1fv(paper.at.uEdge, edge); gl.uniform1fv(paper.at.uTone, tone);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      common(plate); const u = plate.at; gl.uniform1i(u.uTex, 0);
      let drawn = 0;
      plates.forEach((q) => {
        if (!q.on || !q.seen || q.alpha <= .003 || q.ink <= 0) return;
        const t = q.src ? want(q.src) : null; if (t && !t.tex) return;
        if (t) gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.uniform4fv(u.uRect, q.rect); gl.uniform1f(u.uPad, q.rough ? q.rough * 1.4 : 0); gl.uniform2f(u.uSize, t ? t.w : 1, t ? t.h : 1);
        gl.uniform2fv(u.uFocus, q.focus); gl.uniform2fv(u.uPan, q.pan); gl.uniform2fv(u.uOrigin, q.origin); gl.uniform2fv(u.uShake, q.shake); gl.uniform4fv(u.uCut, q.cut); gl.uniform3fv(u.uLine, q.line);
        for (const k in START) gl.uniform1f(u["u" + k[0].toUpperCase() + k.slice(1)], q[k]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); drawn++;
      });
      return drawn;
    },
    plates,
    dispose() { gone = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  };
}
