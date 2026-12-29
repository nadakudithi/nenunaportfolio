import * as THREE from "three";
import { T, flare, glow, mesh, smooth } from "./kit";
import { block, gloss, metal } from "./props";

/*
  Televisions. One screen, two boxes: the tall panel in the hangar with the
  portrait on it, and the little flying set that shows each case study. on goes
  from 0 (dead) through static to 1 (the picture).
*/
export const screen = (url, gain, [x0, x1] = [0, 1]) => {
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: T, uMap: { value: null }, uCrop: { value: new THREE.Vector2(x0, x1 - x0) }, uOn: { value: 0 }, uGot: { value: 0 }, uGain: { value: gain } },
    vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 v; uniform sampler2D uMap; uniform vec2 uCrop; uniform float uT, uOn, uGot, uGain;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
      void main() {
        float open = smoothstep(0., .3, uOn), clear = smoothstep(.4, .95, uOn) * uGot, y = abs(v.y - .5) * 2.;
        // The picture slips and splits a little until it's tuned in.
        float slip = (1. - clear) * (sin(v.y * 26. + uT * 40.) * .02 + step(.93, h(vec2(floor(v.y * 24.), floor(uT * 14.)))) * .08);
        vec2 p = vec2(uCrop.x + (v.x + slip) * uCrop.y, v.y); float s = (1. - clear) * .012;
        vec3 c = vec3(texture2D(uMap, p + vec2(s, 0.)).r, texture2D(uMap, p).g, texture2D(uMap, p - vec2(s, 0.)).b) * uGain;
        vec3 snow = vec3(.4, .5, .66) * h(floor(v * vec2(170., 170.)) + floor(mod(uT, 60.) * 18.)) * .6;
        vec3 o = mix(snow, c, clear); o *= .965 + .035 * sin(v.y * 620.);
        o = mix(vec3(.008, .01, .018), o, step(y, open) * step(.001, uOn));
        o += vec3(.8, .92, 1.) * smoothstep(.06, 0., abs(y - open)) * (1. - smoothstep(.3, .5, uOn)) * step(.001, uOn) * 2.6;
        // Glass.
        vec2 q = v - .5; o *= 1. - dot(q, q) * .35; o += vec3(.5, .65, .9) * smoothstep(.16, 0., abs(v.x + v.y * .55 - 1.18)) * .035;
        gl_FragColor = vec4(o, 0.); // alpha 0: it gives off light, so corners don't darken it
      }`
  });
  const map = new THREE.TextureLoader().load(url, () => { m.uniforms.uGot.value = 1; }); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; m.uniforms.uMap.value = map;
  return m;
};

const rounded = (w, h, r, d, bevel) => {
  const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 10 });
};

// The little flying set. Four across, facing +z, floating on its own jets.
export function flyingSet(url, accent) {
  const g = new THREE.Group(), shell = gloss("#e9eefb", { roughness: .28 }), dark = metal("#0d1120", .5, .35), chrome = metal("#dfe7f5", 1, .14), tint = glow(accent, 2.2), m = screen(url, 1.12);
  const face = mesh(new THREE.PlaneGeometry(3.5, 3.5), m, [0, .12, .62]);
  g.add(mesh(rounded(4, 4.3, .5, .9, .12), shell, [0, 0, -.5]), mesh(rounded(3.62, 3.62, .2, .02, .05), dark, [0, .12, .52]), face);
  // Dials, a grille, and the ears.
  [1.42, 1.02].forEach((x, i) => g.add(mesh(new THREE.CylinderGeometry(.12, .13, .12, 24), chrome, [x, -1.95, .56], [Math.PI / 2, 0, 0]), block(tint, [x + (i ? -.03 : .04), -1.92, .63], [.02, .09, .02], [0, 0, i ? .7 : -.5])));
  for (let i = 0; i < 9; i++) g.add(block(dark, [-1.5 + i * .16, -1.95, .53], [.06, .2, .03])); g.add(mesh(new THREE.SphereGeometry(.05, 14, 10), tint, [.62, -1.95, .55]));
  g.add(mesh(new THREE.SphereGeometry(.3, 24, 14, 0, 6.2832, 0, 1.57), dark, [0, 2.24, 0])); [-1, 1].forEach((k) => g.add(mesh(new THREE.CylinderGeometry(.022, .034, 1.7, 10).translate(0, .85, 0), chrome, [k * .1, 2.38, 0], [0, 0, k * -.62]), mesh(new THREE.SphereGeometry(.085, 18, 12), glow(accent, 3), [k * (.1 + Math.sin(.62) * 1.72), 2.38 + Math.cos(.62) * 1.72, 0])));
  const jets = [-1, 1].map((k) => { g.add(mesh(new THREE.CylinderGeometry(.2, .3, .34, 24), dark, [k * 1.25, -2.38, 0]), mesh(new THREE.TorusGeometry(.29, .03, 8, 30), chrome, [k * 1.25, -2.54, 0], [Math.PI / 2, 0, 0])); const f = flare("#8fdcff", 1.6, 1.2, .3); f.position.set(k * 1.25, -2.72, 0); g.add(f); return f; });
  return { group: g, face, set(on, time, gain) { m.uniforms.uOn.value = on; m.uniforms.uGain.value = gain; jets.forEach((f, i) => { f.material.uniforms.uP.value = 1.1 + Math.sin(time * 34 + i * 2) * .25; }); } };
}

// The tall panel, standing on the hangar deck and facing the way in.
export function portrait(url, w = 4.05, h = 5.6) {
  const g = new THREE.Group(), steel = metal("#39425c", .8, .4), dark = metal("#0c101c", .6, .4), cool = glow("#8fdcff", 2.6), m = screen(url, 1.05, [.3, .7]), y = h / 2 + .34;
  g.add(mesh(new THREE.PlaneGeometry(w, h), m, [0, y, .13]), block(dark, [0, y, 0], [w + .3, h + .3, .22]));
  [-1, 1].forEach((k) => g.add(block(cool, [k * (w / 2 + .08), y, .14], [.05, h, .03]), block(cool, [0, y + k * (h / 2 + .08), .14], [w + .2, .05, .03]), block(steel, [k * (w / 2 + .32), y, -.05], [.26, h + .9, .4]), block(steel, [k * (w / 2 - .3), .16, 0], [.9, .32, 1.5])));
  const spill = new THREE.PointLight("#8fc4ff", 0, 12, 1.7); spill.position.set(0, y, 2.2); g.add(spill);
  return { group: g, set(on) { m.uniforms.uOn.value = on; spill.intensity = smooth(.2, .8, on) * 46; } };
}
