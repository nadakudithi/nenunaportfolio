import * as THREE from "three";
import { T, lerp, mesh } from "./kit";

/*
  The clips, on screens that start out dead: black, then a white slit that
  opens, snow, and the picture. Videos are only fetched when we're close.
*/
// alpha 0 tells the occlusion pass to leave it alone: a lit screen has no shade in it.
const material = (alpha) => new THREE.ShaderMaterial({
  uniforms: { uT: T, uMap: { value: null }, uFit: { value: new THREE.Vector2(16 / 9, 16 / 9) }, uSnow: { value: 1 }, uOn: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 v; uniform sampler2D uMap; uniform vec2 uFit; uniform float uSnow, uT, uOn; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
    void main() { vec2 s = uFit.x > uFit.y ? vec2(uFit.y / uFit.x, 1.) : vec2(1., uFit.x / uFit.y);
      // Dead: black, a hairline of life. Struck: a white line that opens. On: the picture.
      float open = smoothstep(.0, .5, uOn), y = abs(v.y - .5) * 2.; float roll = (1. - smoothstep(.4, 1., uOn)) * sin(v.y * 30. + uT * 50.) * .03;
      vec3 c = pow(texture2D(uMap, (v + vec2(roll, 0.) - .5) * s + .5).rgb, vec3(2.2)); float n = h(floor(v * vec2(130., 74.)) + floor(mod(uT, 60.) * 16.));
      vec3 snow = vec3(.35, .28, .6) * n * .55 + vec3(1., .4, .7) * smoothstep(.02, .0, abs(fract(v.y - uT * .9) - .5)) * .5; vec3 lit = mix(c * 1.12, snow, max(uSnow, 1. - smoothstep(.45, .95, uOn)));
      vec3 dead = vec3(.012, .008, .024) + vec3(.09, .06, .16) * step(.985, h(vec2(floor(uT * 5.), 3.))) * n; float slit = step(y, open); vec3 o = mix(dead, lit, slit * step(.001, uOn)); o += vec3(.9, .95, 1.) * smoothstep(.07, .0, abs(y - open)) * (1. - smoothstep(.45, .7, uOn)) * step(.001, uOn) * 3.; gl_FragColor = vec4(o, ${alpha.toFixed(1)}); }`
});

// One clip fills the screen; two or four share it.
export function pictures(item, W, H, to, alpha = 1) {
  const n = item.src.length, cells = n === 1 ? [[0, 0, W, H]] : item.tall ? [[-.2685 * H, 0, .4667 * H, H], [.2685 * H, 0, .4667 * H, H]] : n === 2 ? [[-W / 4, 0, W / 2 - .08, H * .5], [W / 4, 0, W / 2 - .08, H * .5]] : [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * W / 4, y * H / 4, W / 2 - .08, H / 2 - .08]);
  return item.src.map((src, k) => { const [x, y, w, hh] = cells[k], m = material(alpha); m.uniforms.uFit.value.y = w / hh; to.add(mesh(new THREE.PlaneGeometry(w, hh), m, [x, y, 0])); return { src, m, video: null, texture: null }; });
}
// Load what's near, play what's lit, leave the rest alone.
export const roll = (media, near, on, calm) => media.forEach((m) => {
  if (near && !m.video) {
    const v = m.video = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", src: m.src });
    v.addEventListener("loadeddata", () => { m.texture = new THREE.VideoTexture(v); m.texture.needsUpdate = true; m.m.uniforms.uMap.value = m.texture; m.m.uniforms.uFit.value.x = v.videoWidth / v.videoHeight; }, { once: true });
  }
  if (m.video) { if (near && on > .3 && m.video.paused && !calm) m.video.play().catch(() => {}); if (!near && !m.video.paused) m.video.pause(); }
  m.m.uniforms.uSnow.value = lerp(m.m.uniforms.uSnow.value, m.texture ? 0 : 1, calm ? 1 : .15); m.m.uniforms.uOn.value = on;
});

export const halt = (media) => media.forEach((m) => m.video?.pause());
export const drop = (media) => media.forEach((m) => { if (m.video) { m.video.pause(); m.video.removeAttribute("src"); m.video.load(); } m.texture?.dispose(); });
