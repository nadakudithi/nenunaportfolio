/* Light, air and the lens. Every place has its own colour of nothing around it, and falling is that nothing changing. */
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { THREE, clamp, glow, lerp } from "./kit";

const NUM = ["near", "far", "hemi", "key", "env", "bloom"], COL = ["sky", "fog", "deep", "up", "down", "sun"];
export function createStage(canvas, airs, small) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 900); scene.fog = new THREE.Fog("#000", 10, 100);
  const hemi = new THREE.HemisphereLight("#fff", "#888", 1), key = new THREE.DirectionalLight("#fff", 3); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 120 }); key.shadow.bias = -.0004; key.shadow.normalBias = .05; key.shadow.radius = 5; scene.add(hemi, key, key.target);
  const S = { uSky: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: S, vertexShader: "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position * 10., 1.); }", fragmentShader: "varying vec3 d; uniform vec3 uSky, uFog, uDeep; void main() { float y = normalize(d).y; vec3 c = mix(uFog, uSky, smoothstep(.0, .55, y)); c = mix(c, uDeep, smoothstep(.02, -.6, y)); gl_FragColor = vec4(c, 1.); }" })); sky.renderOrder = -100; sky.frustumCulled = false; scene.add(sky);

  // What shiny things see: the colour of the place, a big soft window above and two strips at the sides.
  const pm = new THREE.PMREMGenerator(renderer), envs = airs.map((a) => { const s = new THREE.Scene(), room = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(a.sky) }, b: { value: new THREE.Color(a.deep) } }, vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec3 d; uniform vec3 a, b; void main() { gl_FragColor = vec4(mix(b, a, smoothstep(-.5, .6, d.y)) * .8, 1.); }" })); s.add(room); const panel = (w, h, p, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(c, k)); m.material.side = THREE.DoubleSide; m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }; panel(13, 9, [-9, 17, 9], a.sun, 9); panel(3, 17, [18, 5, 5], "#ffffff", 5); panel(2.4, 15, [-19, 1, -3], a.sun, 4); panel(16, 2.5, [0, 8, -20], "#ffffff", 3); const t = pm.fromScene(s, .02, .1, 100); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t; }); pm.dispose();

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .6, 1); composer.addPass(bloom);
  const lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uRush: { value: 0 }, uAt: { value: new THREE.Vector2(.5, .5) }, uSize: { value: new THREE.Vector2(1, 1) }, uFlash: { value: 0 } }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT, uRush, uFlash; uniform vec2 uAt, uSize;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    // Khronos neutral: keeps strong colours strong.
    vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), g); }
    void main() { vec2 q = vUv - uAt; float r = length(q * vec2(uSize.x / uSize.y, 1.)); vec3 c = vec3(0.); float rush = uRush * smoothstep(.16, .9, r); if (rush < .002) c = texture2D(tDiffuse, vUv).rgb; else { float j = hash(gl_FragCoord.xy + uT); for (int i = 0; i < 9; i++) c += texture2D(tDiffuse, uAt + q * (1. - rush * (float(i) + j) / 9.)).rgb; c /= 9.; }
      c = neutral(max(c, 0.)); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); c *= 1. - .2 * smoothstep(.45, 1.15, length((vUv - .5) * vec2(1.25, 1.15))); c += (hash(gl_FragCoord.xy + fract(uT) * 91.) - .5) * .022; c = mix(c, vec3(1., .97, .92), uFlash); gl_FragColor = vec4(c, 1.); }` }); composer.addPass(lens);

  const now = {}; for (const c of COL) now[c] = new THREE.Color(); const a_ = new THREE.Color(), b_ = new THREE.Color();
  const hue = airs.map((a) => Object.fromEntries(COL.map((c) => [c, new THREE.Color(a[c])])));
  let px = 1, w = 0, h = 0, slow = 0, quick = 0, checks = 0;
  const api = {
    renderer, scene, camera, key, now, lens: lens.uniforms, size: { w: 1, h: 1, tall: false }, focus: new THREE.Vector3(),
    // i and j: two places; t: how far from one to the other; shut: how far the fog has closed in.
    air(i, j, t, shut) { for (const c of COL) now[c].lerpColors(hue[i][c], hue[j][c], t); for (const n of NUM) now[n] = lerp(airs[i][n], airs[j][n], t); const A = airs[i].dir, B = airs[j].dir; now.dir = A.map((x, k) => lerp(x, B[k], t)); now.near = lerp(now.near, 7, shut); now.far = lerp(now.far, 26, shut); scene.environment = envs[t < .5 ? i : j].texture; },
    resize() { w = window.innerWidth; h = canvas.clientHeight || window.innerHeight; api.size = { w, h, tall: w / h < .85 }; px = px || 1; renderer.setPixelRatio(1); const k = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 1.6) * px; renderer.setSize(Math.round(w * k), Math.round(h * k), false); composer.setPixelRatio(1); composer.setSize(Math.round(w * k), Math.round(h * k)); bloom.setSize(Math.round(w * k / 2), Math.round(h * k / 2)); lens.uniforms.uSize.value.set(w, h); camera.aspect = w / h; },
    render(t, dt) {
      S.uSky.value.copy(now.sky); S.uFog.value.copy(now.fog); S.uDeep.value.copy(now.deep); scene.fog.color.copy(now.fog); scene.fog.near = now.near; scene.fog.far = now.far; sky.position.copy(camera.position);
      hemi.color.copy(now.up); hemi.groundColor.copy(now.down); hemi.intensity = now.hemi; key.color.copy(now.sun); key.intensity = now.key; scene.environmentIntensity = now.env; bloom.strength = now.bloom; bloom.enabled = now.bloom > .02;
      const f = api.focus; key.target.position.set(Math.round(f.x * 8) / 8, Math.round(f.y * 8) / 8, Math.round(f.z * 8) / 8); key.position.copy(key.target.position).add(a_v.set(...now.dir).setLength(50)); lens.uniforms.uT.value = t % 100; composer.render(dt);
      // Keep it smooth: give up some sharpness on slow machines, take it back if there's room.
      if (document.hidden || dt > .2) return; if (dt > .026) { slow += dt; quick = 0; } else { quick += dt; slow = Math.max(0, slow - dt * .5); } if (slow > 1.2 && px > .55) { slow = 0; if (checks++ < 12 && api.cost() > 13) { px = Math.max(.55, px * .82); api.resize(); } }
    },
    cost() { const gl = renderer.getContext(), b = new Uint8Array(4); const t = performance.now(); composer.render(.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return performance.now() - t; },
    dispose() { scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { for (const k in m) m[k]?.isTexture && m[k].dispose(); m.dispose(); }); o.dispose?.(); }); envs.forEach((e) => e.dispose()); target.dispose(); composer.dispose(); renderer.dispose(); }
  };
  const a_v = new THREE.Vector3();
  api.resize(); return api;
}
