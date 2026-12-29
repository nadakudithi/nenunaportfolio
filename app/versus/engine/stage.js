import * as THREE from "three";
import { G } from "./toon";
import { blank, sample } from "./rig";
import { buildHarsha } from "./cast";
import { buildRounds } from "./rounds";
import { clamp, createComposer, smooth } from "./fx";
import { rounds as SCRIPT } from "../content";

/*
  The stage: turns how far the page has scrolled into which round (or pair of
  rounds, during a cut) to draw, and draws it. Nothing here keeps its own time
  except the small idle movement, so scrolling up rewinds the fight.
*/

// How long the cut between two rounds lasts, in screens of scroll.
export const OVERLAP = 1;
export const starts = (() => {
  let y = 0;
  return SCRIPT.map((r) => { const at = y; y += r.len - OVERLAP; return at; });
})();
export const TOTAL = starts[starts.length - 1] + SCRIPT[SCRIPT.length - 1].len;
export const roundAt = (y) => {
  let i = SCRIPT.length - 1;
  while (i > 0 && y < starts[i] + OVERLAP * .5) i--;
  return i;
};

const camAt = (keys, t, out) => {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)];
  const u = clamp((t - b[0]) / (c[0] - b[0]));
  const span = c[0] - b[0];
  for (let n = 1; n < 8; n++) {
    // Hermite, with slopes that respect the uneven key times.
    const m0 = ((c[n] - a[n]) / Math.max(.001, c[0] - a[0])) * span * .7;
    const m1 = ((d[n] - b[n]) / Math.max(.001, d[0] - b[0])) * span * .7;
    const u2 = u * u, u3 = u2 * u;
    out[n] = (2 * u3 - 3 * u2 + 1) * b[n] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[n] + (u3 - u2) * m1;
  }
  return out;
};

export function createStage(canvas, { calm = false, onBlow } = {}) {
  const managed = THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const composer = createComposer(renderer);
  const hero = buildHarsha();
  const rounds = buildRounds({ calm });
  const scenes = rounds.map((r) => { const s = new THREE.Scene(); s.add(r.group, r.rival.root, r.blows.group); return s; });
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
  const cam = new Float32Array(8);
  const heroState = blank(), foeState = blank();
  const look = new THREE.Vector3(), v = new THREE.Vector3(), pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let W = 1, H = 1, dpr = 1, lastY = 0, slow = 0, quality = 1, disposed = false;

  const resize = () => {
    W = window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    composer.resize(W, H, dpr);
    G.uDpr.value = dpr;
    camera.aspect = W / H;
  };
  resize();

  const project = (point, out) => { v.copy(point).project(camera); return out.set(v.x * .5 + .5, v.y * .5 + .5); };

  const draw = (index, t, time, into, live) => {
    const r = rounds[index];
    const e = r.env;
    camAt(r.cam, t, cam);
    const narrow = clamp((1.45 - camera.aspect) / .95);
    look.set(cam[4], cam[5], cam[6]);
    camera.position.set(cam[1], cam[2], cam[3]);
    // On a tall screen, step back so both fighters stay in frame.
    camera.position.sub(look).multiplyScalar(1 + narrow * .62).add(look);
    camera.position.x += pointer.sx * .22; camera.position.y += pointer.sy * .1;
    camera.position.y = Math.max(.35, camera.position.y);
    camera.fov = cam[7] + narrow * 9;
    // The last frame shares the screen with the contact details.
    if (r.mirror) { const over = -1.3 * smooth(.76, .87, t) * (1 - narrow); camera.position.x += over; look.x += over; }
    const { k, hit, u } = r.blows.force(t);
    if (k && !calm) {
      camera.position.x += Math.sin(u * 38) * .05 * k; camera.position.y += Math.cos(u * 31) * .04 * k;
      camera.fov -= k * 2.2;
    }
    camera.lookAt(look);
    camera.clearViewOffset();
    // Leave room for the words: beside the fight on wide screens, under it on tall ones.
    if (narrow > .5) camera.setViewOffset(W, H, 0, H * .13, W, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    sample(r.hero, t, heroState); sample(r.foe, t, foeState);
    if (hero.home !== index) { scenes[index].add(hero.root); }
    // Switching between two rounds mid-cut must not read as movement.
    if (into === composer.b || hero.home !== index) hero.settle();
    hero.home = index;
    hero.place(heroState, time, calm);
    r.rival.place(foeState, time, calm);
    r.rival.tick?.(time, t);
    // Light gathers in the gloves just before a blow lands.
    let charge = 0;
    r.blows.hits.forEach((h) => { const d = h.t - t; if (d > -.012) charge = Math.max(charge, smooth(.05, .004, d)); });
    hero.charge?.(charge * .95 + .1);

    G.uTint.value.copy(e.tint); G.uRim.value.copy(e.rim); G.uInk.value.copy(e.ink); G.uCast.value.copy(e.cast); G.uKey.value.copy(e.key); G.uFogR.value.copy(e.fogR);
    r.update(t, time, camera, live);
    G.uTint.value.copy(e.tint); G.uRim.value.copy(e.rim); G.uCast.value.copy(e.cast); G.uFog.value.copy(e.fog);
    r.blows.update(t, camera);
    renderer.setRenderTarget(into);
    renderer.render(scenes[index], camera);
    return { k, hit, u };
  };

  let lastHit = null;
  const frame = (y, now) => {
    if (disposed) return;
    const time = calm ? 0 : now / 1000;
    G.uTime.value = time % 600;
    pointer.sx += (pointer.x - pointer.sx) * .05; pointer.sy += (pointer.y - pointer.sy) * .05;
    let i = SCRIPT.length - 1;
    while (i > 0 && y < starts[i]) i--;
    // The round we're cutting from is still on while the next one comes in.
    const cutting = i > 0 && y < starts[i] + OVERLAP;
    const from = cutting ? i - 1 : i;
    const t = (y - starts[from]) / SCRIPT[from].len;
    const U = composer.uniforms;
    const force = draw(from, t, time, composer.a, true);
    if (force.hit && !calm) { project(v.set(...force.hit.at), U.uHitC.value); U.uHit.value = clamp(force.k); U.uSeed.value = force.hit.t * 97; U.uLines.value.copy(rounds[from].env.ink); }
    else U.uHit.value = 0;
    if (force.hit !== lastHit) { if (force.hit && y > lastY) onBlow?.(force.hit, from); lastHit = force.hit; }
    if (cutting) {
      const mix = clamp((y - starts[i]) / OVERLAP);
      project(rounds[from].cutFrom(), U.uC.value);
      U.uC.value.clampScalar(.08, .92);
      U.uKind.value = rounds[from].cut; U.uMix.value = mix;
      U.uEdge.value.set(rounds[from].edge); U.uInk.value.copy(rounds[from].env.ink);
      draw(i, (y - starts[i]) / SCRIPT[i].len, time, composer.b, mix > .2);
    } else { U.uKind.value = 0; U.uMix.value = 0; }
    rounds.forEach((r, n) => { if (n !== from && !(cutting && n === i)) r.stop?.(); });
    composer.render();
    lastY = y;
  };

  // Drop the resolution a notch if this machine can't keep up.
  const pace = (ms) => {
    // (A tab in the background is throttled, not slow.)
    if (document.hidden || ms > 110) return;
    slow = ms > 26 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 70 && quality > .65) { quality -= .2; slow = 0; resize(); }
  };

  return {
    frame, resize, pace,
    setPointer: (x, y) => { pointer.x = x; pointer.y = y; },
    clipAt: (y) => { const t = (y - starts[2]) / SCRIPT[2].len; return rounds[2].clipAt(t); },
    // Compile every shader up front, so no cut stutters.
    warm: () => rounds.forEach((r, i) => { scenes[i].add(hero.root); hero.home = i; renderer.compile(scenes[i], camera); }),
    info: () => ({ calls: renderer.info.render.calls, dpr }),
    dispose: () => {
      disposed = true;
      rounds.forEach((r) => { r.dispose?.(); r.rival.dispose(); });
      scenes.forEach((s) => s.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.uniforms?.uMap?.value?.dispose?.(); o.material.dispose(); } }));
      hero.dispose(); composer.dispose(); renderer.dispose();
      THREE.ColorManagement.enabled = managed;
    }
  };
}
