import * as THREE from "three";

// Water drops, drawn in three.js on their own layer over the hero (under the
// menu): the drops on the lens and the ones running down the name (see
// NameSplash.js, which moves them; this only draws them).
//
// Two passes. First every drop, and every point of the wet trail behind a
// running one, is drawn into a height field as a little dome, added up, so
// drops that touch run together and a trail reads as one streak of water
// thinning out behind its drop. Then one pass over the screen turns the field
// into water: where it's high enough there's water, its slope gives the
// surface's normal, and that lights it like a small glass lens: the scene
// seen through it upside down (sunset sky at the bottom, the sea at the top),
// darker at the rim where it bends the light away, a sharp highlight, and the
// light it focuses glowing low inside it. It thins and dries away as its
// height drops.
//
// Callers hand over their drops in screen pixels (set(key, blobs)), each blob
// { x, y, rx, ry, h }: a centre, radii, and height (1 for a drop, less for
// a film of water). It only draws while there's water.

const MAX = 4000;

export function createDropLayer({ coarse = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "st-drops";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  } catch {
    canvas.remove();
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const ratio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  renderer.setPixelRatio(ratio);

  // ---- The height field ---------------------------------------------------------
  // (Kept at one texel a CSS pixel.)
  const field = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const quad = new THREE.PlaneGeometry(2, 2);
  const blobGeometry = new THREE.InstancedBufferGeometry();
  blobGeometry.setIndex(quad.index);
  blobGeometry.setAttribute("position", quad.getAttribute("position"));
  const blobData = new Float32Array(MAX * 4);
  const blobHeight = new Float32Array(MAX);
  const aBlob = new THREE.InstancedBufferAttribute(blobData, 4).setUsage(THREE.DynamicDrawUsage);
  const aH = new THREE.InstancedBufferAttribute(blobHeight, 1).setUsage(THREE.DynamicDrawUsage);
  blobGeometry.setAttribute("aBlob", aBlob);
  blobGeometry.setAttribute("aH", aH);
  const uRes = { value: new THREE.Vector2(1, 1) };
  const blobMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    // (Screen y runs down, which turns the quads over.)
    side: THREE.DoubleSide,
    uniforms: { uRes },
    vertexShader: /* glsl */ `
      attribute vec4 aBlob;
      attribute float aH;
      uniform vec2 uRes;
      varying vec2 vQ;
      varying float vH, vDrop;
      void main(){
        vQ = position.xy;
        // (A trail comes in with its height negative.)
        vH = abs(aH);
        vDrop = step(0., aH);
        vec2 p = aBlob.xy + position.xy * aBlob.zw;
        gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      varying float vH, vDrop;
      void main(){
        float d2 = dot(vQ, vQ);
        if (d2 >= 1.) discard;
        // A dome: round on top, steep at its edge. Its height in r, and
        // which way its surface faces (weighted by height, so where drops
        // run together the normals blend) in g and b (b up the screen); and
        // in a, how much of it is a drop rather than a trail.
        float h = sqrt(1. - d2) * vH;
        gl_FragColor = vec4(h, vQ.x * h, -vQ.y * h, h * vDrop);
      }
    `
  });
  const blobs = new THREE.Mesh(blobGeometry, blobMaterial);
  blobs.frustumCulled = false;
  const blobScene = new THREE.Scene();
  blobScene.add(blobs);

  // ---- The water ------------------------------------------------------------------
  const uNight = { value: 0 };
  const waterMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: { tField: { value: field.texture }, uRes, uNight },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tField;
      uniform vec2 uRes;
      uniform float uNight;
      varying vec2 vUv;
      // What the drop sees: the hero's world (u across, v up, horizon at .45).
      vec3 world(vec2 w){
        vec3 skyTop = mix(vec3(.16, .06, .22), vec3(.05, .06, .19), uNight);
        vec3 glow = mix(vec3(1., .42, .5), vec3(.5, .4, 1.), uNight);
        vec3 sun = mix(vec3(1., .78, .42), vec3(.9, .94, 1.), uNight);
        vec3 sea = mix(vec3(.03, .13, .19), vec3(.02, .06, .14), uNight);
        vec3 grid = mix(vec3(.13, .83, .77), vec3(.18, .56, .9), uNight);
        float v = w.y, u = w.x;
        vec3 c;
        if (v > .45) {
          c = mix(glow, skyTop, smoothstep(.45, .85, v));
          float s = length(vec2((u - .5) * 1.6, v - .5));
          c = mix(c, sun, smoothstep(.2, .12, s));
          c += sun * .35 * exp(-s * 7.);
        } else {
          c = sea;
          // The grid on the water, crowding towards the horizon.
          float rows = abs(fract(.6 / max(.46 - v, .02)) - .5);
          float cols = abs(fract((u - .5) * 9. / max(.46 - v, .05) * .1) - .5);
          c += grid * (smoothstep(.1, 0., rows) + smoothstep(.06, 0., cols)) * .5;
          c += glow * .4 * smoothstep(.3, .45, v);
        }
        return c;
      }
      void main(){
        float h = texture2D(tField, vUv).r;
        const float T = .16;
        if (h < T) { gl_FragColor = vec4(0.); return; }
        // Which way the surface faces: from the field, the same whatever the
        // drop's size.
        vec4 F = texture2D(tField, vUv);
        vec2 nxy = F.gb / max(h, 1e-3);
        float nl = length(nxy);
        if (nl > .97) nxy *= .97 / nl;
        vec3 n = vec3(nxy, sqrt(max(1. - dot(nxy, nxy), 0.)));
        float tilt = length(n.xy);
        // A drop, or only the wet trail one left behind?
        float drop = smoothstep(.03, .2, F.a);
        // Clear water: the world shows through it, upside down and back to
        // front, more so towards the rim; looking through more water at an
        // angle there, it's a touch more solid.
        vec3 col = world(vec2(.5) - n.xy * .8);
        float a = .42 + .22 * tilt;
        // A thin dark outline where the edge bends the light away.
        float rim = max(1. - smoothstep(T + .01, T + .08, h), smoothstep(.8, .97, tilt));
        col = mix(col, vec3(.02, .03, .07), rim * .7);
        a = mix(a, .75, rim);
        // The light it gathers, a bright crescent low inside it.
        float caustic = smoothstep(.15, .7, -n.y) * (1. - rim) * smoothstep(.3, .7, h);
        col += mix(vec3(1., .82, .62), vec3(.78, .86, 1.), uNight) * caustic * .9 * drop;
        a = max(a, caustic * .55 * drop);
        // A sharp highlight up to the left.
        vec3 L = normalize(vec3(-.45, .6, .75));
        float spec = max(dot(reflect(-L, n), vec3(0., 0., 1.)), 0.);
        spec = spec * spec; spec = spec * spec; spec = spec * spec; spec = spec * spec; spec *= spec;
        col += vec3(1.) * spec * 1.5;
        a = max(a, min(1., spec * 1.5));
        // A trail is just a thin wet film: clear, with no colour of its own,
        // only a faint sheen, and a darker line at its edges. And a soft edge.
        float sheen = dot(col, vec3(.3, .5, .2));
        col = mix(vec3(mix(.55, .8, sheen)) * (1. - rim * .5), col, drop);
        a *= mix(.16 + .1 * rim, 1., drop);
        a *= mix(.45, 1., smoothstep(T, .5, h)) * smoothstep(T, T + .03, h);
        col = clamp(col, 0., 1.);
        gl_FragColor = vec4(col * a, a);
      }
    `
  });
  const water = new THREE.Mesh(quad, waterMaterial);
  water.frustumCulled = false;
  const waterScene = new THREE.Scene();
  waterScene.add(water);
  const camera = new THREE.Camera();

  // ---- Running --------------------------------------------------------------------
  let W = 0, H = 0;
  const size = () => {
    if (W === window.innerWidth && H === window.innerHeight) return;
    W = window.innerWidth;
    H = window.innerHeight;
    renderer.setSize(W, H, false);
    field.setSize(W, H);
    uRes.value.set(W, H);
  };
  const sets = new Map();
  let raf = 0;
  let shown = false;
  const set = (key, list) => {
    if (list && list.length) sets.set(key, list);
    else sets.delete(key);
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const frame = () => {
    raf = 0;
    let n = 0;
    for (const list of sets.values()) {
      for (const b of list) {
        if (n >= MAX) break;
        if (b.h <= .01 || b.rx < .3) continue;
        blobData[n * 4] = b.x;
        blobData[n * 4 + 1] = b.y;
        blobData[n * 4 + 2] = b.rx;
        blobData[n * 4 + 3] = b.ry;
        blobHeight[n] = b.trail ? -b.h : b.h;
        n++;
      }
    }
    if (!n) {
      if (shown) { renderer.setRenderTarget(null); renderer.clear(); shown = false; canvas.classList.remove("is-on"); }
      return;
    }
    size();
    uNight.value = document.querySelector(".studio")?.getAttribute("data-sky") === "night" ? 1 : 0;
    aBlob.needsUpdate = true;
    aH.needsUpdate = true;
    aBlob.clearUpdateRanges?.();
    aH.clearUpdateRanges?.();
    aBlob.addUpdateRange?.(0, n * 4);
    aH.addUpdateRange?.(0, n);
    blobGeometry.instanceCount = n;
    renderer.setRenderTarget(field);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(blobScene, camera);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(waterScene, camera);
    if (!shown) { shown = true; canvas.classList.add("is-on"); }
  };

  const dispose = () => {
    cancelAnimationFrame(raf);
    field.dispose();
    quad.dispose();
    blobGeometry.dispose();
    blobMaterial.dispose();
    waterMaterial.dispose();
    renderer.dispose();
    canvas.remove();
  };
  return { set, dispose };
}

// Drops (as NameSplash.js keeps them) to blobs: each drop, smaller and lower
// as it dries, stretched as it hangs or falls, and the wet trail behind it.
// map(x, y) takes a point to the screen; s is the scale to go with it.
export function dropBlobs(drips, map, s = 1, trailLife = 3.2, out = []) {
  for (const d of drips) {
    const a = Math.max(0, Math.min(1, d.a));
    for (const p of d.trail) {
      const f = Math.max(0, 1 - p.t / trailLife) * a;
      if (f <= .02) continue;
      const [x, y] = map(p.x, p.y);
      const r = d.r0 * s * (.32 + .22 * f);
      out.push({ x, y, rx: r, ry: r * 1.6, h: .55 * f, trail: true });
    }
    if (d.gone) continue;
    const ry = d.r * d.stretch;
    const [x, y] = map(d.x, d.y + (ry - d.r) * .5);
    const k = .55 + .45 * a;
    out.push({ x, y, rx: d.r * s * k, ry: ry * s * k, h: a });
  }
  return out;
}
