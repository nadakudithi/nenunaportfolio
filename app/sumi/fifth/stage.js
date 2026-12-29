/*
  The ink. Everything solid is drawn twice at once: what it looks like, and which way it
  faces and how far off it is. From the second one the contour lines are found and pulled
  over the first with a wobbling hand, eight drawings a second, on paper that soaks.

  t0: rgb what you see; a = 1 leaves a picture alone (videos, photographs)
  t1: r g facing, b how far (log), a how strongly it's outlined; over .9 also bleeds
*/
import * as THREE from "three";

export const NOISE = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return v; }
float fbm3(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return v / .875; }
`;
// Shared by everything: the clock, the light, the air (what far things fade into), the lamp of a lightning flash.
export const air = {
  uTime: { value: 0 }, uNight: { value: 0 }, uAir: { value: new THREE.Color(.87, .857, .83) }, uFog: { value: new THREE.Vector2(30, 190) }, uFlash: { value: 0 },
  uLight: { value: new THREE.Vector3(.45, .8, .4).normalize() }, uFloor: { value: new THREE.Vector2(-200, 10) }
};
const HEAD = /* glsl */`
precision highp float;
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oInfo;
uniform float uTime, uNight, uFlash; uniform vec3 uAir, uLight; uniform vec2 uFog, uFloor;
${NOISE}
// Far things fade to the air, and low things sink in the mist.
vec3 fade(vec3 c, float d, float y) { float m = smoothstep(uFog.x, uFog.y, d); m = max(m, (1. - smoothstep(uFloor.x, uFloor.x + uFloor.y, y)) * .96); return mix(c, uAir, m); }
float thin(float d) { return 1. - smoothstep(uFog.x * .8, uFog.y * .75, d); }
void info(vec3 n, float d, float line) { oInfo = vec4(normalize(n).xy, log2(max(d, .1)) * .1, line); }
`;
export function inkMaterial({ vertex, fragment, uniforms = {}, clear = false, side = THREE.FrontSide, depthWrite = !clear, ...rest }) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: "precision highp float; uniform float uTime;\n" + NOISE + vertex, fragmentShader: HEAD + fragment, uniforms: { ...air, ...uniforms }, side, depthWrite, transparent: clear,
    blending: clear ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, ...rest
  });
}
const FULL = "out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export function createStage(canvas) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 560, renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false });
  renderer.info.autoReset = false; renderer.setClearColor(0, 0); renderer.autoClear = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .3, 900), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.PlaneGeometry(2, 2);
  const target = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: small ? 2 : 4, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); target.textures[0].type = THREE.UnsignedByteType;
  let wet = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));

  // Wet paper: what the dragon leaves behind it in the air, and what your hand stirs up.
  const soak = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: FULL, uniforms: { ...air, uWas: { value: null }, uInfo: { value: null }, uSize: { value: new THREE.Vector2() }, uHand: { value: new THREE.Vector4(-9, -9, 0, 0) }, uPen: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uKeep: { value: .95 } },
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uWas, uInfo; uniform vec2 uSize, uDrift; uniform vec4 uHand; uniform float uTime, uPen, uKeep; ${NOISE}
    void main() {
      vec2 asp = vec2(uSize.x / uSize.y, 1.), p = vUv * asp; vec4 was = texture(uWas, vUv);
      vec2 curl = vec2(noise(p * 5. + vec2(0., uTime * .23)) - noise(p * 5. + vec2(31., uTime * .2)), noise(p * 5. + vec2(17., -uTime * .2)) - noise(p * 5. + vec2(47., uTime * .26)));
      vec2 back = vUv - (curl * .0042 + was.zw * .016) / asp + uDrift; vec4 s = texture(uWas, back), e = vec4(1.6 / uSize, 0., 0.);
      vec4 blur = (texture(uWas, back + e.xw) + texture(uWas, back - e.xw) + texture(uWas, back + e.wy) + texture(uWas, back - e.wy)) * .25; s = mix(s, blur, .3);
      float body = smoothstep(.9, 1., texture(uInfo, vUv).a); vec2 d = p - uHand.xy * asp; float hand = exp(-dot(d, d) * 900.) * uPen;
      float ink = max(s.x * uKeep - .0012, body * (.42 + .3 * noise(p * 14. + uTime)));
      o = vec4(min(1., ink), min(1.4, max(s.y * .972 - .001, hand)), s.zw * .955 + uHand.zw * exp(-dot(d, d) * 260.));
    }` });

  const last = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: FULL, uniforms: { ...air, uSee: { value: target.textures[0] }, uInfo: { value: target.textures[1] }, uWet: { value: null }, uSize: { value: new THREE.Vector2() }, uPx: { value: 1 }, uSpeed: { value: 0 }, uBleed: { value: 1 }, uCut: { value: 0 }, uUnder: { value: 0 } },
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uSee, uInfo, uWet; uniform vec2 uSize; uniform vec3 uAir; uniform float uTime, uPx, uSpeed, uBleed, uNight, uFlash, uCut, uUnder; ${NOISE}
    void main() {
      vec2 px = 1. / uSize, at = vUv * uSize / uPx; float beat = floor(uTime * 8.);
      vec4 wet = texture(uWet, vUv);
      // The hand isn't steady, and stirred ink bends what's behind it.
      vec2 shake = vec2(noise(at * .045 + beat * 7.3), noise(at * .045 + 40. + beat * 3.1)) - .5, fine = vec2(noise(at * .3), noise(at * .3 + 9.)) - .5;
      vec2 uv = vUv + (shake * 2.6 + fine * 1.5) * uPx * px - wet.zw * .06; uv += vec2(sin(vUv.y * 22. + uTime * 1.6), cos(vUv.x * 17. + uTime * 1.3)) * .0016 * uUnder;
      vec4 raw = texture(uSee, vUv), see = texture(uSee, uv), I = texture(uInfo, uv); vec3 c = see.rgb;
      // Smears at the edge of the sheet when he's flying hard.
      vec2 mid = vUv - .5; float rush = uSpeed * smoothstep(.12, .8, dot(mid, mid) * 2.6); if (rush > .01) { vec3 s = c; for (int k = 1; k < 7; k++) s += texture(uSee, uv - mid * rush * .034 * float(k)).rgb; c = s / 7.; }
      // Contours. A brush: thick, thin, and lifting off here and there.
      float thick = (.75 + 1.5 * noise(at * .016 + 3.) ) * uPx * 1.05; vec2 e = px * thick;
      vec4 l = texture(uInfo, uv - vec2(e.x, 0.)), r = texture(uInfo, uv + vec2(e.x, 0.)), u = texture(uInfo, uv + vec2(0., e.y)), d = texture(uInfo, uv - vec2(0., e.y));
      float turn = length(l.xy - r.xy) + length(u.xy - d.xy), far = max(max(abs(l.b - I.b), abs(r.b - I.b)), max(abs(u.b - I.b), abs(d.b - I.b))), who = max(I.a, max(max(l.a, r.a), max(u.a, d.a)));
      float line = max(smoothstep(.55, 1.1, turn) * .8, smoothstep(.012, .04, far)) * who; line *= smoothstep(.16, .36, noise(at * .03 + 60.) + .16);
      float lum = dot(c, vec3(.3, .6, .1)), hot = smoothstep(.12, .3, c.r - c.g);
      c = mix(c, lum < .34 ? mix(c, vec3(.9, .885, .85), .86) : vec3(.055), line * (1. - raw.a) * (hot > .5 && lum < .34 ? .55 : 1.));
      // What's soaked in: dark on paper, pale on black.
      float trail = smoothstep(.03, .75, wet.x + (fbm3(at * .02 + 5.) - .5) * .35 * wet.x) * .62 * uBleed * (1. - smoothstep(.88, 1., I.a)) * (1. - raw.a);
      c = mix(c, uNight > .5 ? min(vec3(1.), c + .34) : c * .22, trail);
      float grain = fbm3(at * vec2(.035, .05)), stir = smoothstep(.12, .62, wet.y * (.55 + grain * .9)) * .82; c = mix(c, uNight > .5 ? vec3(.88, .87, .84) : vec3(.07), stir * (1. - raw.a * .55));
      c = mix(c, raw.rgb, raw.a);
      // Paper: fibre, a tide mark, and grain that shows in the greys.
      float fibre = noise(at * vec2(.9, .12)) * .5 + noise(at * vec2(.1, 1.1) + 7.) * .5, g = hash(at + beat); float keep = 1. - raw.a * .85;
      c += ((fibre - .5) * .055 + (g - .5) * .035 + (grain - .5) * .05) * keep; vec2 q = vUv - .5; c *= 1. - dot(q, q) * .34 * keep;
      c = mix(c, 1. - c, clamp(uFlash, 0., 1.) * keep);
      o = vec4(mix(c, uAir, uCut), 1.);
    }` });
  const quad = new THREE.Mesh(sheet, last), one = new THREE.Scene(); quad.frustumCulled = false; one.add(quad);
  let w = 1, h = 1, px = 1, quality = 1;
  const api = {
    renderer, scene, camera, small, last: last.uniforms, soak: soak.uniforms, get size() { return { w, h, px }; },
    resize() { w = canvas.clientWidth || window.innerWidth; h = canvas.clientHeight || window.innerHeight; const top = small ? 1.9e6 : 3.7e6; px = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(top / (w * h))) * quality; renderer.setPixelRatio(px); renderer.setSize(w, h, false); const W = Math.round(w * px), H = Math.round(h * px); target.setSize(W, H); const k = Math.min(1, 760 / Math.max(w, h)); wet.forEach((t) => t.setSize(Math.round(w * k), Math.round(h * k))); last.uniforms.uSize.value.set(W, H); last.uniforms.uPx.value = Math.max(.8, px * Math.min(1.35, Math.max(.8, h / 860))); soak.uniforms.uSize.value.set(wet[0].width, wet[0].height); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    // How long the last frame really took to draw, in ms. (A window can be slow for other reasons: a tab that's half asleep, say.)
    cost() { const gl = renderer.getContext(), px = new Uint8Array(4), read = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); read(); const t = performance.now(); api.render(); read(); return performance.now() - t; },
    // Drops to a lighter drawing if the machine can't keep up.
    lighter() { if (quality < .55) return false; quality *= .82; api.resize(); return true; },
    clear() { wet.forEach((t) => { renderer.setRenderTarget(t); renderer.clear(); }); renderer.setRenderTarget(null); },
    render() {
      renderer.info.reset(); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
      soak.uniforms.uWas.value = wet[0].texture; soak.uniforms.uInfo.value = target.textures[1]; quad.material = soak; renderer.setRenderTarget(wet[1]); renderer.render(one, flat); wet = [wet[1], wet[0]];
      last.uniforms.uWet.value = wet[0].texture; quad.material = last; renderer.setRenderTarget(null); renderer.render(one, flat);
    },
    dispose() { target.dispose(); wet.forEach((t) => t.dispose()); scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { for (const k in m.uniforms) m.uniforms[k].value?.isTexture && m.uniforms[k].value.dispose(); m.dispose(); }); }); soak.dispose(); last.dispose(); sheet.dispose(); renderer.dispose(); }
  };
  return api;
}

// The baked shapes (scripts/sumi-dragon.mjs).
export async function loadParts(url) {
  const buf = await fetch(url).then((r) => { if (!r.ok) throw new Error("dragon " + r.status); return r.arrayBuffer(); }), len = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), base = 4 + len, parts = {};
  for (const q of list) {
    const g = new THREE.BufferGeometry(), raw = new Uint16Array(buf, base + q.p, q.n * 3), pos = new Float32Array(q.n * 3); for (let i = 0; i < pos.length; i++) pos[i] = q.lo[i % 3] + raw[i] / 65535 * q.size[i % 3];
    const m = new Int8Array(buf, base + q.m, q.n * 4), N = new Float32Array(q.n * 3), K = new Float32Array(q.n); for (let i = 0; i < q.n; i++) { for (let a = 0; a < 3; a++) N[i * 3 + a] = m[i * 4 + a] / 127; K[i] = m[i * 4 + 3]; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("kind", new THREE.BufferAttribute(K, 1)); g.setIndex(new THREE.BufferAttribute(q.wide ? new Uint32Array(buf, base + q.i, q.count) : new Uint16Array(buf, base + q.i, q.count), 1)); parts[q.name] = g;
  }
  return parts;
}
