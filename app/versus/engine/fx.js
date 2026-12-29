import * as THREE from "three";
import { G, HALFTONE, NOISE, Shape, crowd, letters, picture, toonSet } from "./toon";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

// How one round gives way to the next. Each is something the fight itself does.
export const CUT = { none: 0, tear: 1, clock: 2, screen: 3, shatter: 4, burn: 5 };

/*
  The last pass: two rounds in, one frame out. uMix runs 0…1 with the scroll,
  uC is the point on screen the change comes from.
*/
export function createComposer(renderer) {
  const target = () => new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: true, stencilBuffer: false });
  const a = target(), b = target();
  const uniforms = {
    uA: { value: a.texture }, uB: { value: b.texture }, uMix: { value: 0 }, uKind: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) }, uAspect: { value: 1.6 },
    uTime: G.uTime, uDpr: G.uDpr, uRes: { value: new THREE.Vector2(1, 1) }, uHit: { value: 0 }, uHitC: { value: new THREE.Vector2(.5, .5) }, uSeed: { value: 0 }, uLines: { value: new THREE.Color("#14141c") },
    uEdge: { value: new THREE.Color("#fffdf6") }, uInk: { value: new THREE.Color("#14141c") }
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: NOISE + HALFTONE + `
      varying vec2 vUv; uniform sampler2D uA, uB; uniform float uMix, uAspect, uTime, uHit, uSeed, uDpr; uniform int uKind; uniform vec2 uC, uHitC, uRes; uniform vec3 uLines, uEdge, uInk;
      vec3 A(vec2 p) { return texture2D(uA, clamp(p, .001, .999)).rgb; }
      vec3 B(vec2 p) { return texture2D(uB, clamp(p, .001, .999)).rgb; }
      vec2 cell(vec2 i) { return i + .5 + (hash2(i) - .5) * .8; }
      vec2 nearest(vec2 p) { vec2 i = floor(p), best = i; float d = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y); float e = distance(p, cell(c)); if (e < d) { d = e; best = c; } } return best; }

      vec3 tear(vec2 uv) {
        vec2 p = (uv - uC) * vec2(uAspect, 1.);
        float s = sin(-.32), c = cos(-.32);
        vec2 q = mat2(c, -s, s, c) * p;            // q.y runs along the tear
        float open = pow(uMix, 1.7) * 1.9;
        float reach = smoothstep(0., .34, uMix) * 2.4;
        float w = open * (1. - .25 * abs(q.y)) - max(0., abs(q.y) - reach) * .6;
        float jag = (fbm(vec2(q.y * 5., 3.)) - .5) * .24 + (vnoise(vec2(q.y * 34., 9.)) - .5) * .028;
        float d = q.x + jag;
        float side = sign(d);
        float fibre = .022 + .03 * vnoise(vec2(q.y * 16., side * 5.));
        vec2 pull = vec2(c, -s) * side * max(w, 0.) * .55 / vec2(uAspect, 1.);
        vec3 page = A(uv - pull);
        if (w <= 0.) return page;
        if (abs(d) < w) { float shade = smoothstep(w, w - .09, abs(d)); return B(uv) * mix(.55, 1., shade); }
        float e = abs(d) - w;
        if (e < fibre) return uEdge * (.9 + .1 * vnoise(q * 90.));
        return page * mix(.72, 1., smoothstep(fibre, fibre + .05, e));
      }
      vec3 clock(vec2 uv) {
        vec2 p = (uv - uC) * vec2(uAspect, 1.);
        float r = length(p);
        float a = fract(atan(p.x, p.y) / 6.28318 + 1.);
        float m = smoothstep(.06, .96, uMix);
        float turn = uMix * uMix * 1.4 * exp(-r * 1.2);
        vec2 sp = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p / vec2(uAspect, 1.) + uC;
        vec3 col = a < m ? B(uv) : A(sp);
        float show = smoothstep(0., .06, uMix) * (1. - smoothstep(.94, 1., uMix));
        // The two hands that do the wiping, and the ticks they pass.
        for (int i = 0; i < 2; i++) {
          float h = (i == 0 ? m : 0.) * 6.28318;
          vec2 dirn = vec2(sin(h), cos(h));
          float along = dot(p, dirn), off = abs(dot(p, vec2(dirn.y, -dirn.x)));
          float w = mix(.03, .012, clamp(along * .8, 0., 1.));
          if (along > -.08 && off < w * show) col = uInk;
          else if (along > -.08 && off < (w + .007) * show) col = uEdge;
        }
        float tick = abs(fract(a * 12. + .5) - .5) / 12. * 6.28318 * r;
        float ring = smoothstep(.0, .5, uMix) * 1.1;
        if (tick < .008 && r > ring - .07 && r < ring && uMix < .97) col = uInk;
        if (abs(r - ring) < .006 && uMix < .97) col = uInk;
        if (r < .05 * show) col = uInk;
        if (r < .026 * show) col = uEdge;
        return col;
      }
      vec3 screen(vec2 uv) {
        // Falling into the set: everything rushes at us and the picture takes over.
        float z = exp(uMix * uMix * 5.2);
        vec2 h = vec2(.036 * 1.35 / uAspect * 1.6, .036 * 1.6) * z;
        vec2 c = mix(uC, vec2(.5), smoothstep(.2, 1., uMix));
        vec2 d = (uv - c);
        vec2 box = abs(d) - h;
        float out_ = max(box.x * uAspect, box.y);
        vec3 col;
        if (out_ < 0.) {
          vec2 s = d / (2. * h) + .5;
          vec2 k = s - .5; s += k * dot(k, k) * .18 * (1. - uMix);
          vec2 sb = mix(s, uv, smoothstep(.72, 1., uMix));
          float snow = (1. - smoothstep(.3, .86, uMix));
          col = B(sb);
          col = mix(col, vec3(hash1(floor(s * vec2(180., 120.)) + floor(uTime * 24.))) * vec3(.8, .95, 1.1), snow * .7);
          col *= 1. - .16 * (1. - smoothstep(.7, 1., uMix)) * (.5 + .5 * sin(s.y * 520.));
        } else if (out_ < .05 * z * .5) {
          col = mix(vec3(.11, .06, .27), vec3(1., .18, .53), step(.036 * z * .5, out_));
        } else {
          vec2 s = c + (uv - c) / z + (uC - c) * (1. - 1. / z);
          vec2 sh = (uv - c) * .012 * uMix;
          col = vec3(A(s + sh).r, A(s).g, A(s - sh).b);
        }
        return col;
      }
      vec3 shatter(vec2 uv) {
        vec2 asp = vec2(uAspect, 1.);
        vec2 p = uv * asp * 6.5, o = uC * asp * 6.5;
        vec2 i0 = floor(p);
        vec3 col = B(uv);
        float shade = 0.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 id = i0 + vec2(x, y);
          vec2 c = cell(id);
          float when = distance(c, o) * .052 + hash1(id + 4.) * .12;
          float k = clamp((uMix - .16 - when) / .3, 0., 1.);
          float sc = 1. - k * k;
          if (sc < .02) continue;
          float an = (hash1(id + 9.) - .5) * 3.4 * k * k;
          vec2 q = p - c + vec2(0., k * k * .7);
          q = mat2(cos(an), -sin(an), sin(an), cos(an)) * q / sc + c;
          if (distance(nearest(q), id) < .1) {
            col = A(q / 6.5 / asp) * (1. - .35 * k);
            // The crack lines run out from the blow before anything falls.
            vec2 n = nearest(q); float e = 9.;
            for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { vec2 j = n + vec2(a, b); if (distance(j, n) < .1) continue; vec2 m = cell(j) - cell(n); e = min(e, abs(dot(q - (cell(j) + cell(n)) * .5, normalize(m)))); }
            float crack = smoothstep(when - .02, when + .04, uMix) * step(.001, uMix);
            col = mix(col, uInk, crack * (1. - smoothstep(.02, .045, e)));
            col = mix(col, uEdge, crack * smoothstep(.045, .055, e) * (1. - smoothstep(.07, .085, e)) * .8);
          }
        }
        return col;
      }
      vec3 burn(vec2 uv) {
        vec2 p = (uv - uC) * vec2(uAspect, 1.);
        float v = length(p) * .62 + (fbm(p * 3.4 + vec2(0., -uTime * .06)) - .5) * .55 + (vnoise(p * 22.) - .5) * .05;
        float e = v - (uMix * 1.75 - .28);
        if (e < 0.) return B(uv) * mix(.3, 1., smoothstep(0., -.12, e));
        vec3 col = A(uv + p * .04 * (1. - smoothstep(0., .3, e)));
        col = mix(vec3(.09, .03, .04), col, smoothstep(.05, .17, e));
        if (e < .055) col = vec3(1., .33, .05);
        if (e < .032) col = vec3(1., .74, .12);
        if (e < .013) col = vec3(1., .97, .75);
        return col;
      }
      void main() {
        vec2 uv = vUv;
        vec2 hp = (uv - uHitC) * vec2(uAspect, 1.);
        float hr = length(hp);
        vec3 col;
        if (uKind == 0 || uMix <= 0.) {
          vec2 o = (uv - uHitC) * uHit * .005;
          col = vec3(A(uv - o).r, A(uv).g, A(uv + o).b);
        }
        else if (uMix >= 1.) col = B(uv);
        else if (uKind == 1) col = tear(uv);
        else if (uKind == 2) col = clock(uv);
        else if (uKind == 3) col = screen(uv);
        else if (uKind == 4) col = shatter(uv);
        else col = burn(uv);
        // Focus lines at the moment a blow lands.
        if (uHit > .01) {
          float an = atan(hp.y, hp.x);
          float n = vnoise(vec2(an * 26., uSeed)) * .65 + vnoise(vec2(an * 71., uSeed + 5.)) * .35;
          float start = mix(1.5, .66, uHit) + n * .5;
          float spoke = smoothstep(.52, .56, n) * smoothstep(start, start + .02, hr + .42);
          col = mix(col, uLines, spoke * smoothstep(0., .25, uHit));
        }
        float g = hash1(floor(gl_FragCoord.xy / uDpr) + floor(uTime * 12.));
        col += (g - .5) * .028;
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const camera = new THREE.Camera();
  return {
    a, b, uniforms,
    resize: (w, h, dpr) => { a.setSize(w * dpr, h * dpr); b.setSize(w * dpr, h * dpr); uniforms.uAspect.value = w / h; uniforms.uRes.value.set(w, h); },
    render: () => { renderer.setRenderTarget(null); renderer.render(scene, camera); },
    dispose: () => { a.dispose(); b.dispose(); material.dispose(); quad.geometry.dispose(); }
  };
}

/*
  Blows: a starburst behind the fighters, a word, and bits of whatever was hit.
  All of it is worked out from how far the scroll is past the blow, so it plays
  backwards on the way up and holds, frozen, if you stop on it.
*/
const starGeometry = (points, inner, seed) => {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2;
    const j = Math.sin(i * 12.9 + seed) * .5 + .5;
    const r = i % 2 ? inner * (.85 + j * .3) : .72 + j * .5;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s);
};
const flat = (color) => new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(color) } }, side: THREE.DoubleSide, vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform vec3 uCol; void main() { gl_FragColor = vec4(uCol, 1.); }` });

const seen = new THREE.Vector3();
export function createBlows(hits, { ink, tones, bit, span = .045 }) {
  const group = new THREE.Group();
  const set = toonSet({ line: .006 });
  const BITS = 12;
  const debris = crowd(bit || new Shape().add(new THREE.TetrahedronGeometry(.09), { color: "#ffffff", flat: true }).build(), set, BITS * hits.length);
  const stars = hits.map((hit, i) => {
    const holder = new THREE.Group();
    const size = hit.size || 1;
    [[1.18, ink, -.04], [1, hit.tone || tones[i % tones.length], -.02], [.6, "#ffffff", 0]].forEach(([k, color, z], n) => {
      const m = new THREE.Mesh(starGeometry(n === 2 ? 9 : 13, n === 2 ? .42 : .5, i * 3.7), flat(color));
      m.scale.setScalar(k * size * .92); m.position.z = z; holder.add(m);
    });
    group.add(holder);
    let word = null;
    if (hit.word) {
      const l = letters(hit.word, { size: 200, color: "#ffffff", stroke: ink, strokeWidth: 46 });
      word = new THREE.Mesh(new THREE.PlaneGeometry(l.aspect, 1), picture(l.texture, { transparent: true, crop: l.aspect, box: l.aspect, fog: false }));
      word.renderOrder = 9; word.material.depthTest = false;
      group.add(word);
    }
    return { hit, holder, word, size };
  });
  for (let i = 0; i < BITS * hits.length; i++) debris.tint(i, tones[i % tones.length]);
  group.add(debris);
  const h = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5; return x - Math.floor(x); };
  return {
    group, hits,
    update(t, camera) {
      stars.forEach(({ hit, holder, word, size }, i) => {
        const u = (t - hit.t) / span;
        const on = u >= 0 && u < 1;
        holder.visible = on;
        if (on) {
          holder.position.set(...hit.at); holder.position.z -= .55;
          holder.quaternion.copy(camera.quaternion);
          holder.rotateZ(i * 1.3 + u * .25);
          holder.scale.setScalar(Math.max(.001, (1 - (1 - clamp(u * 5)) ** 3) * (1 - smooth(.55, 1, u))));
        }
        if (word) {
          const w = u / 1.5;
          word.visible = w >= 0 && w < 1;
          if (word.visible) {
            const k = clamp(w * 7);
            const pop = 1 + .5 * (1 - k) - .12 * Math.sin(k * Math.PI);
            word.position.set(hit.at[0] + (hit.off?.[0] ?? .1), hit.at[1] + (hit.off?.[1] ?? .85) + w * .16, hit.at[2] + .4);
            // Keep the lettering on the page, clear of the bars along the top.
            seen.copy(word.position).project(camera);
            const half = (.46 * size * (hit.word.length * .42)) / (Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(word.position)) / camera.aspect;
            const room = Math.max(0, .95 - half);
            seen.x = clamp(seen.x, -room, room); seen.y = clamp(seen.y, -.5, .5);
            word.position.copy(seen.unproject(camera));
            word.quaternion.copy(camera.quaternion);
            word.rotateZ(hit.tilt ?? (i % 2 ? -.1 : .11));
            word.scale.setScalar(.46 * size * pop * (1 - smooth(.8, 1, w)) + .0001);
          }
        }
        for (let b = 0; b < BITS; b++) {
          const n = i * BITS + b;
          const life = u / 2.4;
          if (life <= 0 || life >= 1) { debris.set(n, 0, -50, 0, 0, 0, 0, .0001); continue; }
          const a = h(n) * 6.28, sp = (1 + h(n + 50) * 1.8) * size, rise = 1 + h(n + 90) * 2.4;
          const y = Math.max(.05, hit.at[1] + (rise * life - 4.2 * life * life) * size);
          debris.set(n, hit.at[0] + Math.cos(a) * sp * life * 1.5, y, hit.at[2] + Math.sin(a) * sp * life, life * 9 * h(n + 7), life * 11, a, (.5 + h(n + 3)) * size * (1 - smooth(.7, 1, life)) + .0001);
        }
      });
      debris.done();
    },
    // How hard the frame is being hit right now, and by which blow.
    force(t) {
      let best = { k: 0, hit: null };
      hits.forEach((hit) => {
        const u = (t - hit.t) / span;
        if (u >= 0 && u < 1) { const k = (1 - u) ** 1.6 * (hit.size || 1); if (k > best.k) best = { k, hit, u }; }
      });
      return best;
    }
  };
}
export { clamp, smooth };
