import * as THREE from "three";
import { createSurferRig, makePose } from "./Surfer";
import { stand, walkPose, stumble, lying, sitUp, kneel } from "./Dancer";
import { play } from "./sfx";

/*
  The orange guy (the surfer from the hero, the dancer from contact) sneaking
  about the chapters in between. Every so often he peeks in from an edge of
  the screen, more often near a corner: leaning in round the left or right
  side, eyes over the bottom edge with his hands on it, or hanging upside
  down from the top. He looks about, does a double take, waves, shushes you
  or giggles, then ducks back out. If the pointer comes near he gets
  nervous, and if it stays he bolts.

  He dresses for the chapter: top hat and bow tie for the intro (once the
  photo's revealed; not before), 3D glasses at the reel, DJ headphones at
  the record crate, a bucket hat and camera off duty.

  Click (or tap) him and he takes a tumble out onto the screen: his hat
  (cap, top hat, headphones…) pops off, he lands flat on his back seeing
  stars, sits up, gets up, spots it, walks over, picks it up, puts it back
  on, winks, and runs off the nearest side.

  Lives in camera space, on the screen plane (z = −D): 1 unit = 1 CSS pixel,
  origin mid-screen, y up. Drawn over everything else in the room.
*/

const rand = (a, b) => a + Math.random() * (b - a);
const any = (list) => list[Math.floor(Math.random() * list.length)];
const TAU = Math.PI * 2;
const ACTS = ["look", "look", "double", "wave", "shh", "giggle"];
const LOOK_FACES = ["focus", "wow", "grin", "cool", "smile"];

export function createPeeker() {
  const rig = createSurferRig();
  rig.materials.forEach((m) => { m.depthTest = false; m.depthWrite = false; });
  const root = new THREE.Group();
  const stage = new THREE.Group();     // his middle (body y = .5): where he is, his lean
  const hub = new THREE.Group();       // his feet, half his height below
  const spinner = new THREE.Group();   // turning side on to walk
  hub.position.y = -.5;
  spinner.add(rig.body);
  hub.add(spinner);
  stage.add(hub);
  root.add(stage);
  root.traverse((o) => { o.renderOrder = 60; o.frustumCulled = false; });
  root.visible = false;

  const fresh = () => {
    const p = makePose();
    ["kneeHintL", "kneeHintR", "elbowHintL", "elbowHintR"].forEach((k) => { p[k] = new THREE.Vector3(); });
    return p;
  };
  const cur = fresh();
  const target = fresh();

  let W = 1600, H = 900, sz = 300, hw = 800, hh = 450, ground = -440;
  let mode = "wait";       // wait | peek | fall
  let wait = rand(2.5, 5);
  let clock = 0;
  let fade = 0;
  let face = "smile";
  let peek = null;
  let fall = null;
  let yaw = 0;
  let yawGoal = 0;
  let stride = 0;
  let snap = true;
  let hovering = false;
  let outfit = "plain";
  // His hat (the cap, or whatever he's wearing on his head), once it's off
  // his head (in screen px).
  const cap = { obj: null, free: false, held: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, w: 0, landed: false, scale: new THREE.Vector3() };

  const v = new THREE.Vector3();
  const local = (point) => root.worldToLocal(point);
  const headAt = () => { rig.head.getWorldPosition(v); return local(v); };
  const bodyAt = (point) => { spinner.updateWorldMatrix(true, false); return local(spinner.localToWorld(v.copy(point))); };

  // Feet at (fx, fy) on screen, leaning by theta (the stage turns about his middle).
  const placeFeet = (fx, fy, theta) => {
    stage.position.set(fx - .5 * sz * Math.sin(theta), fy + .5 * sz * Math.cos(theta), 0);
    stage.rotation.z = theta;
  };

  const capOn = () => {
    if (!cap.free) return;
    const hat = cap.obj;
    rig.head.add(hat);
    hat.position.set(0, 0, 0);
    hat.rotation.set(0, 0, 0);
    hat.scale.set(1, 1, 1);
    cap.free = cap.held = false;
  };
  const capOff = () => {
    root.updateMatrixWorld(true);
    const hat = cap.obj = rig.hat();
    root.attach(hat);
    cap.free = true;
    cap.held = false;
    cap.landed = false;
    cap.x = hat.position.x;
    cap.y = hat.position.y;
    cap.rot = hat.rotation.z;
    cap.scale.copy(hat.scale);
    // (Resting on the ground by its lowest point.)
    cap.rest = -(hat.userData.base ?? 0) * Math.abs(hat.scale.y);
    cap.vx = (Math.random() < .5 ? -1 : 1) * rand(.35, .85) * sz;
    cap.vy = rand(1.4, 1.9) * sz;
    cap.w = (Math.random() < .5 ? -1 : 1) * rand(7, 12);
  };
  const reset = () => {
    capOn();
    mode = "wait";
    peek = fall = null;
    wait = rand(5, 12);
    yaw = yawGoal = 0;
    snap = true;
  };

  // ---- Peeking -------------------------------------------------------------------
  const startPeek = (force = {}) => {
    const r = Math.random();
    const edge = r < .33 ? "L" : r < .66 ? "R" : r < .88 ? "B" : "T";
    // Near a corner more often than not.
    const u = Math.random() < .6 ? (Math.random() < .5 ? rand(0, .2) : rand(.8, 1)) : Math.random();
    peek = { edge, u, t: 0, k: 0, out: false, act: any(ACTS), reach: rand(.8, 1.15), dur: rand(2.6, 4.4), hover: 0, faceAt: 0, ...force };
    face = "focus";
    mode = "peek";
    snap = true;
    // Dressed for wherever he's turned up.
    rig.setOutfit(outfit);
    play("tiptoe", { pan: edge === "L" ? -.8 : edge === "R" ? .8 : 0, level: .8 });
  };

  // His pose while peeking (in his own frame; sd: the side he leans in from).
  const peekPose = (p, edge, t, k) => {
    const act = peek.act;
    stand(p, .47);
    p.look.set(0, 0, 1);
    if (edge === "L" || edge === "R") {
      const sd = edge === "R" ? 1 : -1;
      // The hand on the screen side up by his face, round the edge.
      const near = sd > 0 ? p.handL : p.handR;
      const far = sd > 0 ? p.handR : p.handL;
      p.chest.x = -sd * .04;
      near.set(-sd * .22, .86, .1);
      far.set(sd * .16, .5, .04);
      p.look.set(-sd * (.5 + .35 * Math.sin(t * 1.4)), .25 * Math.sin(t * 2.3), 1);
      if (act === "wave") {
        near.set(-sd * (.28 + .07 * Math.sin(t * 14)), 1.02, .1);
        (sd > 0 ? p.elbowHintL : p.elbowHintR).set(-sd, -.3, 0);
      } else if (act === "shh") {
        near.set(-sd * .03, .89, .2);
      } else if (act === "giggle") {
        p.chest.y += .015 * Math.sin(t * 42);
        far.set(sd * .08, .55, .16);
      }
    } else {
      // Over the bottom edge with his hands on it, or hanging from the top
      // (the same, upside down: arms dangling past his head).
      // (His fingers just over the edge once he's up, under it while he's down.)
      const ledge = 1.08 - .29 * k - .025 + .04 * Math.min(1, k * 1.5);
      const top = edge === "T";
      const y = top ? 1.04 : ledge;
      p.handL.set(-.14, y, .14);
      p.handR.set(.14, y, .14);
      p.elbowHintL.set(-1, top ? .3 : -.6, .2);
      p.elbowHintR.set(1, top ? .3 : -.6, .2);
      p.look.set(.8 * Math.sin(t * 1.5), .15, 1);
      if (act === "wave") p.handR.set(.26 + .06 * Math.sin(t * 14), top ? 1.12 : Math.max(ledge, .99), .12);
      else if (act === "shh") p.handR.set(.03, top ? .98 : .89, .2);
      else if (act === "giggle") p.chest.y += .015 * Math.sin(t * 42);
    }
  };

  const updatePeek = (dt, px, py, on) => {
    const pk = peek;
    pk.t += dt;
    // Nervous if the pointer hangs about near him; bolts if it stays.
    const head = headAt();
    const near = px !== null && pk.k > .4 && Math.hypot(px - head.x, py - head.y) < .55 * sz;
    pk.hover = near ? pk.hover + dt : Math.max(0, pk.hover - dt * 2);
    if (!on || pk.hover > 1.4 || pk.t > pk.dur + (pk.act === "double" ? 1 : 0)) {
      if (!pk.out) { pk.out = true; face = pk.hover > 1.4 ? "wow" : any(["wink", "grin", "wow"]); }
    }
    let goal = 1;
    if (pk.out) goal = 0;
    else if (pk.act === "double" && pk.t > 1 && pk.t < 1.55) goal = .04;
    else if (pk.hover > 0) goal = .8;
    const rate = pk.out ? 10 : goal < pk.k ? 12 : pk.act === "double" && pk.t > 1.5 ? 8 : 2.1;
    pk.k += (goal - pk.k) * Math.min(1, dt * rate);
    if (pk.out && pk.k < .02) { reset(); return; }

    // Faces.
    if (!pk.out) {
      if (pk.hover > 0) face = pk.hover < .7 ? "wow" : "ouch";
      else if (pk.act === "double") face = pk.t < 1 ? "focus" : "wow";
      else if (pk.act === "wave") face = pk.t < .9 ? "focus" : "grin";
      else if (pk.act === "shh") face = pk.t < .9 ? "focus" : "wink";
      else if (pk.act === "giggle") face = pk.t < .9 ? "focus" : "laugh";
      else if (pk.t > pk.faceAt) { face = any(LOOK_FACES.filter((n) => n !== face)); pk.faceAt = pk.t + rand(.6, 1.2); }
    }

    // Where he is.
    const k = pk.k;
    const ek = k * k * (3 - 2 * k);
    if (pk.edge === "L" || pk.edge === "R") {
      const sd = pk.edge === "R" ? 1 : -1;
      const theta = sd * ek * .5 * pk.reach;
      const headY = THREE.MathUtils.lerp(-hh + .18 * sz, hh - .28 * sz, pk.u);
      placeFeet(sd * (hw + .3 * sz), headY - .82 * sz, theta + (pk.act === "giggle" && !pk.out ? .02 * Math.sin(pk.t * 40) : 0));
    } else {
      const fx = THREE.MathUtils.lerp(-hw + .3 * sz, hw - .3 * sz, pk.u);
      const rise = (1.08 - .29 * ek * pk.reach) * sz;
      if (pk.edge === "B") placeFeet(fx, -hh - rise, .04 * Math.sin(pk.t * 1.3));
      else placeFeet(fx, hh + rise, Math.PI + .06 * Math.sin(pk.t * 1.7));
    }
    peekPose(target, pk.edge, pk.t, ek * pk.reach);
    yawGoal = 0;
  };

  // ---- Clicked: the fall, the cap, the getaway -----------------------------------
  const startFall = () => {
    const head = headAt().clone();
    const lx = THREE.MathUtils.clamp(head.x, -hw + .6 * sz, hw - .6 * sz);
    const dir = Math.sign(lx - stage.position.x) || (Math.random() < .5 ? -1 : 1);
    const from = { x: stage.position.x, y: stage.position.y, rot: stage.rotation.z };
    const endRot = Math.round(from.rot / TAU) * TAU - dir * TAU;
    fall = { t: 0, step: "fly", stepT: 0, from, endRot, lx, dir, d: dir, x: lx };
    mode = "fall";
    peek = null;
    face = "ouch";
    capOff();
    const pan = THREE.MathUtils.clamp(head.x / hw, -1, 1);
    play("bonk", { pan });
    play("boing", { pan });
  };

  const updateCap = (dt) => {
    if (!cap.free) return;
    if (cap.held) {
      // In his hands, between them.
      v.addVectors(cur.handL, cur.handR).multiplyScalar(.5);
      v.y -= .04;
      const at = bodyAt(v);
      cap.x = at.x;
      cap.y = at.y;
      cap.rot += (0 - cap.rot) * Math.min(1, dt * 10);
    } else {
      const g = 3.4 * sz;
      if (!cap.landed) {
        cap.vy -= g * dt;
        cap.x += cap.vx * dt;
        cap.y += cap.vy * dt;
        cap.rot += cap.w * dt;
        const wall = hw - .15 * sz;
        if (Math.abs(cap.x) > wall) { cap.x = Math.sign(cap.x) * wall; cap.vx *= -.5; }
        if (cap.y <= ground + cap.rest && cap.vy < 0) {
          cap.y = ground + cap.rest;
          if (cap.vy < -.6 * sz) { cap.vy *= -.32; cap.vx *= .6; cap.w *= .4; }
          else { cap.vy = 0; cap.landed = true; }
        }
      } else {
        cap.vx *= Math.exp(-dt * 6);
        cap.x += cap.vx * dt;
        const upright = Math.round(cap.rot / TAU) * TAU;
        cap.rot += (upright - cap.rot) * Math.min(1, dt * 12);
      }
    }
    cap.obj.position.set(cap.x, cap.y, 0);
    cap.obj.rotation.set(0, 0, cap.rot);
  };

  const updateFall = (dt) => {
    const f = fall;
    f.t += dt;
    f.stepT += dt;
    const step = (name) => { f.step = name; f.stepT = 0; };
    const groundY = ground + .5 * sz;
    const pan = THREE.MathUtils.clamp(f.x / hw, -1, 1);
    yawGoal = 0;
    if (f.step === "fly") {
      const T = .75;
      const u = Math.min(1, f.stepT / T);
      const e = u * u * (3 - 2 * u);
      stage.position.set(
        THREE.MathUtils.lerp(f.from.x, f.lx, u),
        THREE.MathUtils.lerp(f.from.y, groundY, u * u) + .45 * sz * 4 * u * (1 - u),
        0
      );
      stage.rotation.z = THREE.MathUtils.lerp(f.from.rot, f.endRot, e);
      stumble(target, f.t, f.d);
      face = f.stepT < .25 ? "ouch" : "wow";
      if (u >= 1) {
        stage.rotation.z = 0;
        play("thud", { power: .55 });
        step("lie");
      }
    } else {
      stage.position.set(f.x, groundY, 0);
      stage.rotation.z = 0;
      const toCap = cap.x - f.x;
      const side = Math.sign(toCap) || 1;
      if (f.step === "lie") {
        lying(target, f.d, f.t, f.stepT < .9 ? 1 : 0);
        face = "dizzy";
        if (f.stepT > 1.4) step("sit");
      } else if (f.step === "sit") {
        sitUp(target, f.d);
        face = f.stepT < .35 ? "dizzy" : "sad";
        if (f.stepT > .6) step("kneel");
      } else if (f.step === "kneel") {
        kneel(target, f.d);
        face = "sad";
        if (f.stepT > .5) step("spot");
      } else if (f.step === "spot") {
        // Where's my cap? There it is.
        stand(target);
        target.look.set(side, -.4, .8);
        face = f.stepT < .3 ? "sad" : "wow";
        if (f.stepT > .7 && cap.landed) step("walk");
      } else if (f.step === "walk") {
        yawGoal = side * Math.PI / 2;
        stride += dt * 7.5;
        walkPose(target, stride, 0);
        face = "focus";
        const turned = Math.abs(yaw - yawGoal) < .3;
        const gap = Math.abs(toCap) - .3 * sz;
        if (turned && gap > 0) f.x += side * Math.min(gap, 1.1 * sz * dt);
        if (gap <= 2) step("pick");
      } else if (f.step === "pick") {
        // Bend down for it.
        yawGoal = side * Math.PI / 2;
        stand(target, .3);
        target.pelvis.set(0, .3, -.1);
        target.chest.set(0, .52, .2);
        target.handL.set(-.06, .03, .31);
        target.handR.set(.06, .03, .31);
        target.look.set(0, -1, .6);
        face = "focus";
        if (f.stepT > .35 && !cap.held) cap.held = true;
        if (f.stepT > .55) step("lift");
      } else if (f.step === "lift") {
        // Up, and back on his head.
        yawGoal = side * Math.PI / 2;
        stand(target);
        target.handL.set(-.07, .99, .03);
        target.handR.set(.07, .99, .03);
        target.elbowHintL.set(-1, 0, 0);
        target.elbowHintR.set(1, 0, 0);
        face = "grin";
        if (f.stepT > .5) { capOn(); step("cheek"); }
      } else if (f.step === "cheek") {
        // A wink at you.
        stand(target);
        target.handR.set(.24, .8, .2);
        target.look.set(.2, .1, 1);
        face = "wink";
        if (f.stepT > .65) {
          f.runDir = f.x > 0 ? 1 : -1;
          play("zip", { pan });
          step("run");
        }
      } else if (f.step === "run") {
        yawGoal = f.runDir * Math.PI / 2;
        stride += dt * 12;
        walkPose(target, stride, 1);
        face = "laugh";
        if (Math.abs(yaw - yawGoal) < .5) f.x += f.runDir * 2.8 * sz * dt;
        if (Math.abs(f.x) > hw + .6 * sz) { reset(); return; }
      }
    }
  };

  // ---- Each frame ----------------------------------------------------------------
  // on: whether he's allowed out (the chapters between the hero and contact);
  // px, py: the pointer, in CSS px from the top left (null if unknown);
  // dress: the outfit for this chapter (put on as he next comes out).
  // Returns whether the pointer is over him (for the cursor).
  const update = (dt, { W: w, H: h, D, on, px = null, py = null, dress = "plain" }) => {
    outfit = dress;
    W = w; H = h; hw = W / 2; hh = H / 2;
    sz = Math.min(H * .34, W * .62);
    ground = -hh + .05 * sz;
    root.position.set(0, 0, -D);
    clock += dt;
    const sx = px === null ? null : px - hw;
    const sy = py === null ? null : hh - py;

    if (mode === "wait") {
      // (A few seconds after arriving in a chapter, then every so often.)
      if (on) {
        if (wait < 0) wait = rand(2.5, 6);
        wait -= dt;
        if (wait <= 0) startPeek();
      } else wait = -1;
    }
    if (mode === "peek") updatePeek(dt, sx, sy, on);
    if (mode === "fall") {
      // Leaving the chapter mid-tumble: fade him away.
      fade = on ? Math.min(1, fade + dt * 6) : fade - dt * 4;
      if (fade <= 0) reset();
      else updateFall(dt);
    } else fade = 1;
    if (mode === "wait") { root.visible = false; hovering = false; return false; }

    while (yaw - yawGoal > Math.PI) yaw -= TAU;
    while (yawGoal - yaw > Math.PI) yaw += TAU;
    yaw += (yawGoal - yaw) * Math.min(1, dt * 8);
    spinner.rotation.y = yaw;
    stage.scale.setScalar(sz);

    if (snap) { Object.keys(cur).forEach((key) => cur[key].copy(target[key])); snap = false; }
    const k = 1 - Math.exp(-dt * (mode === "fall" ? 14 : 12));
    Object.keys(cur).forEach((key) => cur[key].lerp(target[key], k));
    rig.setOpacity(Math.max(0, fade), 0);
    rig.setFace(face, clock);
    rig.pose(cur, spinner.quaternion);
    if (cap.free) cap.obj.scale.copy(cap.scale);
    updateCap(dt);
    root.visible = true;

    hovering = sx !== null && hit(sx, sy);
    return hovering;
  };

  // Is (x, y) (screen px from the middle, y up) on him while he's peeking?
  const hit = (x, y) => {
    if (mode !== "peek" || !peek || peek.k < .3 || peek.out) return false;
    const head = headAt();
    if (Math.hypot(x - head.x, y - head.y) < .19 * sz) return true;
    const chest = bodyAt(cur.chest);
    return Math.hypot(x - chest.x, y - chest.y) < .14 * sz;
  };

  // A click at (clientX, clientY): true if it hit him (he takes the fall).
  const poke = (cx, cy) => {
    if (!hit(cx - hw, hh - cy)) return false;
    startFall();
    return true;
  };

  return {
    root,
    update,
    poke,
    // (For testing: bring him out now, optionally pinned: { edge, u, act, reach, dur }.)
    peekNow: (force) => { if (mode === "wait") startPeek(force); },
    dispose: rig.dispose
  };
}
