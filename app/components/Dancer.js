import * as THREE from "three";
import { createSurferRig, makePose } from "./Surfer";

/*
  The surfer from the hero, off duty: loose on the dance floor of the contact
  section. He's the same neon stick figure (Surfer.js), in his units (about 1
  tall, feet at y = 0, facing the camera along +z, x across). The group sits
  on the floor right under the camera; he roams the floor in front of it.

  Everything is random: he picks a move, does it for a few beats, picks
  another. Grooving, fist pumps, the disco point, the running man, the robot,
  spins, the wave, kicks, a slide, the twist. Between moves he goes where he
  likes: strolls to another spot, wanders way off to the back, runs off the
  side of the screen and comes back in somewhere else, dances right up
  close, big in the frame, or walks right up to the camera, crouches and
  pulls faces into the lens (sometimes so close his face fills the screen). And every so often he
  trips, goes flat on his back, lies there a moment kicking his legs, sits
  up, gets up on one knee, stands and dusts himself off.

  He's in party gear: shades (in the room's colour) and a gold chain, and
  DJ headphones while a record plays.

  His face goes with it: grins and winks while he dances, a "wow" as he
  trips, dizzy X eyes on the floor, a wince getting up.

  He dances on the beat: his own tempo when nothing's playing (a lazy groove),
  locked to the kicks of the song when the turntable is on, and with more
  energy.
*/

const MOVES = [
  ["groove", 5], ["pump", 3], ["disco", 3], ["running", 3], ["robot", 2.5],
  ["spin", 2], ["wave", 2.5], ["kick", 2], ["slide", 2], ["twist", 2.5]
];
const MOVE_SUM = MOVES.reduce((a, [, w]) => a + w, 0);
const pickMove = (not) => {
  for (let tries = 0; tries < 6; tries++) {
    let r = Math.random() * MOVE_SUM;
    for (const [name, w] of MOVES) { r -= w; if (r <= 0) { if (name !== not) return name; break; } }
  }
  return "groove";
};
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

// ---- Poses (all in place, facing us) ------------------------------------------
export const stand = (p, hipY = .48) => {
  p.pelvis.set(0, hipY, 0);
  p.chest.set(0, hipY + .3, .02);
  p.footL.set(-.11, 0, 0);
  p.footR.set(.11, 0, 0);
  p.handL.set(-.19, hipY + .04, .05);
  p.handR.set(.19, hipY + .04, .05);
  p.look.set(.2, 0, 1);
  p.kneeHint.set(0, 0, 1);
  p.kneeHintL.set(-.35, 0, 1);
  p.kneeHintR.set(.35, 0, 1);
  p.elbowHint.set(0, -1, 0);
  p.elbowHintL.set(-1, -.4, -.2);
  p.elbowHintR.set(1, -.4, -.2);
  return p;
};

// b: the beat (a running count), e: energy 0…1. Returns how far to travel
// (body units a second, + to the right) for moves that move him.
const movePose = (p, name, b, e, t, seed) => {
  const i = Math.floor(b);
  const ph = b - i;
  const dip = Math.exp(-ph * 6);                  // down on the beat, back up
  const hipY = .48 - .055 * dip * (.5 + .5 * e);
  const sway = Math.sin(b * Math.PI);             // across, over two beats
  stand(p, hipY);
  if (name === "groove") {
    p.pelvis.x = .05 * sway;
    p.chest.x = .025 * sway;
    p.footL.y = .05 * Math.max(0, sway) * e;
    p.footR.y = .05 * Math.max(0, -sway) * e;
    p.handL.set(-.21, hipY + .24 + .05 * sway, .14 + .06 * sway);
    p.handR.set(.21, hipY + .24 - .05 * sway, .14 - .06 * sway);
    p.look.set(sway > 0 ? -.4 : .4, .05 * dip, 1);
  } else if (name === "pump") {
    const up = Math.exp(-ph * 5);
    const hand = seed > .5 ? p.handR : p.handL;
    const other = seed > .5 ? p.handL : p.handR;
    const s = seed > .5 ? 1 : -1;
    hand.set(s * .14, hipY + .5 + .24 * up, .08);
    other.set(-s * .16, hipY + .03, -.02);
    (seed > .5 ? p.elbowHintL : p.elbowHintR).set(-s, 0, 0);
    p.chest.x = s * .03 * up;
    p.look.set(s * .3, .3 * up, 1);
  } else if (name === "disco") {
    const s = seed > .5 ? 1 : -1;
    const up = Math.floor(b) % 2 === 0;
    const hand = s > 0 ? p.handR : p.handL;
    const other = s > 0 ? p.handL : p.handR;
    if (up) hand.set(s * .4, hipY + .68, .12);
    else hand.set(-s * .18, hipY - .06, .16);
    other.set(-s * .15, hipY + .04, -.02);
    p.pelvis.x = (up ? -.04 : .04) * s;
    p.chest.x = (up ? .04 : -.03) * s;
    p.look.set(up ? s : -s, up ? .4 : -.2, .7);
  } else if (name === "running") {
    const a = i % 2 === 0 ? p.footL : p.footR;
    const back = i % 2 === 0 ? p.footR : p.footL;
    const lift = Math.sin(ph * Math.PI);
    a.set(a.x, .2 * lift, .1 * lift);
    back.set(back.x, 0, -.16 * ph);
    const swing = i % 2 === 0 ? 1 : -1;
    p.handL.set(-.2, hipY + .2, .16 * swing);
    p.handR.set(.2, hipY + .2, -.16 * swing);
    p.pelvis.y = hipY - .02 * lift;
    p.kneeHintL.set(-.1, 0, 1);
    p.kneeHintR.set(.1, 0, 1);
  } else if (name === "robot") {
    // A new stiff pose on every beat.
    const k = Math.floor(hash(i + seed * 50) * 5);
    p.pelvis.y = .47;
    p.chest.y = .78;
    if (k === 0) { p.handL.set(-.3, .78, .04); p.handR.set(.3, .98, .04); p.elbowHintR.set(1, 0, 0); }
    else if (k === 1) { p.handL.set(-.14, .66, .26); p.handR.set(.32, .64, .04); }
    else if (k === 2) { p.handL.set(-.32, .98, .04); p.handR.set(.14, .66, .26); p.elbowHintL.set(-1, 0, 0); }
    else if (k === 3) { p.handL.set(-.25, .5, .2); p.handR.set(.25, .5, .2); }
    else { p.handL.set(-.4, .78, 0); p.handR.set(.4, .78, 0); }
    p.look.set(k % 2 ? 1 : -1, 0, .4);
  } else if (name === "spin") {
    p.handL.set(-.38, hipY + .34, 0);
    p.handR.set(.38, hipY + .34, 0);
    p.footR.set(.06, .1, .04);
    p.elbowHintL.set(0, -1, 0);
    p.elbowHintR.set(0, -1, 0);
  } else if (name === "wave") {
    const o = .14 * Math.sin(b * Math.PI);
    p.handL.set(-.2 + o, hipY + .72, .04);
    p.handR.set(.2 + o, hipY + .72, .04);
    p.pelvis.x = -.05 * Math.sin(b * Math.PI);
    p.chest.x = .03 * Math.sin(b * Math.PI);
    p.elbowHintL.set(-1, .3, 0);
    p.elbowHintR.set(1, .3, 0);
    p.look.set(o > 0 ? 1 : -1, .2, 1);
  } else if (name === "kick") {
    const a = i % 2 === 0 ? p.footL : p.footR;
    const k = Math.sin(Math.min(1, ph * 1.6) * Math.PI);
    a.set(a.x * .6, .26 * k, .34 * k);
    p.pelvis.z = -.04 * k;
    p.chest.z = -.04 * k;
    p.handL.set(-.36, hipY + .3, -.02);
    p.handR.set(.36, hipY + .3, -.02);
    p.kneeHintL.set(0, -.2, 1);
    p.kneeHintR.set(0, -.2, 1);
  } else if (name === "slide") {
    // Gliding sideways, one foot sliding, leaning into it.
    const s = seed > .5 ? 1 : -1;
    const g = ph;
    p.footL.set(-.11 + s * .1 * (i % 2 ? g : 1 - g), i % 2 ? 0 : .03, 0);
    p.footR.set(.11 + s * .1 * (i % 2 ? 1 - g : g), i % 2 ? .03 : 0, 0);
    p.chest.x = -s * .05;
    p.handL.set(-.24, hipY + .14, .1);
    p.handR.set(.24, hipY + .14, .1);
    p.look.set(s, 0, .5);
    return s * .35 * e;
  } else if (name === "twist") {
    const tw = Math.sin(b * Math.PI);
    p.pelvis.set(.05 * tw, .4 + .02 * dip, 0);
    p.chest.set(-.04 * tw, .7, .04);
    p.footL.set(-.08, 0, .04 * tw);
    p.footR.set(.08, 0, -.04 * tw);
    p.kneeHintL.set(-.2 + .6 * tw, 0, 1);
    p.kneeHintR.set(.2 + .6 * tw, 0, 1);
    p.handL.set(-.26, .62 - .08 * tw, .1 + .1 * tw);
    p.handR.set(.26, .62 + .08 * tw, .1 - .1 * tw);
  }
  return 0;
};

// Walking (in his own frame: forward is +z; the spinner turns him side on).
// run: 0 walking … 1 running (longer strides, leaning in, arms pumping).
export const walkPose = (p, phase, run) => {
  const a = phase;
  const stride = .14 + .12 * run;
  stand(p, .47 - (.015 + .05 * run) * Math.abs(Math.sin(a)));
  p.chest.z += .07 * run;
  p.footL.set(-.07, (.05 + .14 * run) * Math.max(0, Math.sin(a)), stride * Math.cos(a));
  p.footR.set(.07, (.05 + .14 * run) * Math.max(0, -Math.sin(a)), -stride * Math.cos(a));
  p.handL.set(-.18, .52 + .14 * run, -(.12 + .08 * run) * Math.cos(a) + .06 * run);
  p.handR.set(.18, .52 + .14 * run, (.12 + .08 * run) * Math.cos(a) + .06 * run);
  p.elbowHintL.set(-.3, -.5, -1);
  p.elbowHintR.set(.3, -.5, -1);
  p.kneeHintL.set(0, 0, 1);
  p.kneeHintR.set(0, 0, 1);
  p.look.set(0, 0, 1);
};
// Crouched right in front of the lens, face at its height (camY), leaning
// in, hands on knees; or (mode 1) waving with both hands, (2) both hands
// up by his face.
const peekPose = (p, camY, t, mode) => {
  // (Hips low and the chest pitched forward, so his head comes out at
  // camY, about a third of his height in front of his feet.)
  const hipY = THREE.MathUtils.clamp(camY - .2, .16, .46);
  const chestY = THREE.MathUtils.clamp(camY - .08, hipY + .1, hipY + .3);
  stand(p, hipY);
  p.footL.set(-.17, 0, -.02);
  p.footR.set(.17, 0, -.02);
  p.pelvis.set(0, hipY, -.12);
  p.chest.set(.02 * Math.sin(t * 2.3), chestY, .2);
  p.kneeHintL.set(-.7, 0, 1);
  p.kneeHintR.set(.7, 0, 1);
  if (mode === 1) {
    const w = Math.sin(t * 13);
    p.handL.set(-.24 + .05 * w, chestY + .2, .3);
    p.handR.set(.24 + .05 * w, chestY + .2, .3);
    p.elbowHintL.set(-1, -.3, 0);
    p.elbowHintR.set(1, -.3, 0);
  } else if (mode === 2) {
    p.handL.set(-.13, chestY + .07, .38);
    p.handR.set(.13, chestY + .07, .38);
    p.elbowHintL.set(-1, -1, 0);
    p.elbowHintR.set(1, -1, 0);
  } else {
    p.handL.set(-.17, hipY + .04, .14);
    p.handR.set(.17, hipY + .04, .14);
  }
  p.look.set(.15 * Math.sin(t * 1.7), 0, 1);
};

// ---- The fall: keyframes (d: the side his head goes, ±1) -------------------------
export const stumble = (p, t, d) => {
  stand(p, .45);
  const a = t * 14;
  p.pelvis.x = -d * .05;
  p.chest.set(d * .16, .72, -.04);
  p.handL.set(-.3 + .12 * Math.cos(a), .82 + .14 * Math.sin(a), .1);
  p.handR.set(.3 + .12 * Math.cos(a + 2), .82 + .14 * Math.sin(a + 2), .1);
  (d > 0 ? p.footL : p.footR).set(-d * .22, .14, .08);
  p.look.set(d, .5, .6);
};
const sitFall = (p, d) => {
  p.pelvis.set(d * .05, .16, 0);
  p.chest.set(d * .26, .36, 0);
  p.footL.set(-d * .34, .14, -.08);
  p.footR.set(-d * .3, .2, .08);
  p.handL.set(d * .2, .5, -.2);
  p.handR.set(d * .3, .56, .2);
  p.look.set(d, .8, .4);
  p.kneeHint.set(0, 1, 0); p.kneeHintL.set(0, 1, 0); p.kneeHintR.set(0, 1, 0);
  p.elbowHint.set(0, -1, 0); p.elbowHintL.set(0, -1, 0); p.elbowHintR.set(0, -1, 0);
};
export const lying = (p, d, t, kick) => {
  p.pelvis.set(0, .06, 0);
  p.chest.set(d * .3, .07, 0);
  const k1 = kick * Math.max(0, Math.sin(t * 9));
  const k2 = kick * Math.max(0, Math.sin(t * 9 + 2.4));
  p.footL.set(-d * (.42 - .12 * k1), .03 + .16 * k1, -.07);
  p.footR.set(-d * (.42 - .12 * k2), .03 + .16 * k2, .07);
  p.handL.set(d * .42, .03 + .06 * kick * Math.max(0, Math.sin(t * 7)), -.24);
  p.handR.set(d * .36, .03, .26);
  p.look.set(d, 1, 0);
  p.kneeHint.set(0, 1, 0); p.kneeHintL.set(0, 1, 0); p.kneeHintR.set(0, 1, 0);
  p.elbowHint.set(0, 1, 0); p.elbowHintL.set(0, 1, 0); p.elbowHintR.set(0, 1, 0);
};
export const sitUp = (p, d) => {
  p.pelvis.set(0, .08, 0);
  p.chest.set(d * .1, .37, .02);
  p.footL.set(-d * .36, .02, -.1);
  p.footR.set(-d * .3, .02, .1);
  p.handL.set(d * .18, .02, -.17);
  p.handR.set(d * .18, .02, .17);
  p.look.set(-d, 0, 1);
  p.kneeHint.set(0, 1, 0); p.kneeHintL.set(0, 1, 0); p.kneeHintR.set(0, 1, 0);
  p.elbowHint.set(d, 0, 0); p.elbowHintL.set(d, 0, 0); p.elbowHintR.set(d, 0, 0);
};
export const kneel = (p, d) => {
  stand(p, .3);
  p.pelvis.set(0, .3, -.04);
  p.chest.set(-d * .04, .58, .06);
  p.footL.set(-.12, 0, .2);
  p.footR.set(.1, .02, -.26);
  p.handL.set(-.12, .36, .22);
  p.handR.set(.24, .3, .02);
  p.kneeHintL.set(0, .3, 1);
  p.kneeHintR.set(0, -1, .3);
  p.look.set(0, -.2, 1);
};
export const dust = (p, t) => {
  stand(p, .47);
  const a = t * 16;
  p.handL.set(-.14 + .05 * Math.sin(a), .38 + .06 * Math.cos(a), .12);
  p.handR.set(.14 - .05 * Math.sin(a + 1), .4 + .06 * Math.cos(a + 1), .12);
  p.chest.set(0, .76, .06);
  p.look.set(Math.sin(t * 9) > 0 ? 1 : -1, -.1, 1);
};
// [start time, pose builder]: blends between consecutive keys.
const FALL = (d, lie) => [
  [0, (p, t) => stumble(p, t, d)],
  [.42, (p) => sitFall(p, d)],
  [.62, (p, t) => lying(p, d, t, 0)],
  [.9, (p, t) => lying(p, d, t, 1)],
  [.9 + lie, (p, t) => lying(p, d, t, 0)],
  [1.3 + lie, (p) => sitUp(p, d)],
  [1.95 + lie, (p) => kneel(p, d)],
  [2.55 + lie, (p, t) => dust(p, t)],
  [3.3 + lie, (p) => stand(p)]
];


export function createDancer({ calm = false } = {}) {
  const rig = createSurferRig();
  const group = new THREE.Group();
  const spinner = new THREE.Group();   // yaw (spins, walking in profile)
  spinner.add(rig.body);
  group.add(spinner);


  const fresh = () => {
    const p = makePose();
    ["kneeHintL", "kneeHintR", "elbowHintL", "elbowHintR"].forEach((k) => { p[k] = new THREE.Vector3(); });
    return p;
  };
  const cur = fresh();
  const target = fresh();
  const keyA = fresh();
  const keyB = fresh();
  const blend = (out, a, b, k) => { Object.keys(out).forEach((key) => out[key].lerpVectors(a[key], b[key], k)); return out; };

  // ---- State -------------------------------------------------------------------
  // His faces, per move (one picked at random each time).
  const FACES = {
    groove: ["smile", "grin", "cool"], pump: ["grin", "laugh"], disco: ["cool", "wink"],
    running: ["grin", "focus"], robot: ["focus", "wow"], spin: ["laugh", "wow"],
    wave: ["grin", "smile"], kick: ["grin", "laugh"], slide: ["cool", "wink"], twist: ["laugh", "grin"]
  };
  const PEEK_FACES = ["wow", "grin", "wink", "laugh", "cool", "smile", "ouch"];
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  // Fall keys → faces: a "wow" as he goes, dizzy on the floor, wincing up.
  const FALL_FACES = ["wow", "dizzy", "dizzy", "dizzy", "dizzy", "ouch", "sad", "cool", "smile"];

  let beat = 0;
  let bpm = 104;
  let lastKick = -1;
  let clock = 0;
  let mode = "dance";      // dance | walk | away | peek | fall
  let move = "groove";
  let moveLeft = 4;        // beats
  let moveSeed = .3;
  let face = "smile";
  let fall = null;         // { t, keys, d }
  let walk = null;         // { x, z, run, then }
  let away = 0;            // seconds left off screen
  let peek = null;         // { t, dur, next, mode }
  let stride = 0;
  let x = 0;               // where he is on the floor (body units; z < 0 is in front of the camera)
  let z = -8;
  let yaw = 0;
  let yawGoal = 0;
  let spinFrom = 0;
  let spinBeat = 0;
  let first = true;
  // The camera's view of the floor, in his units (set by update).
  // (lift: on a tall phone screen the deck fills the middle, so he comes
  // up close standing taller, his face above it.)
  const view = { k: .7, camY: .35, near: 2.5, far: 14, lift: 0 };
  // (Right in his face: anywhere from a head-and-shoulders close-up to his
  // face filling the screen.)
  const peekSpot = (dx = 0) => ({ x: dx, z: view.lift ? -2.2 : -(.85 + Math.random() * .4) });
  // Dancing up close: his whole body, big, just inside the frame.
  const closeSpot = () => {
    const zz = -view.near * (.85 + Math.random() * .3);
    return { x: (Math.random() * 2 - 1) * halfW(zz) * .55, z: zz };
  };
  const halfW = (atZ) => Math.max(.4, -atZ * view.k);

  const spot = (deep = false) => {
    const zz = deep
      ? -view.far * (.75 + .25 * Math.random())
      : -(view.near + Math.pow(Math.random(), 2) * (view.far * .8 - view.near));
    return { x: (Math.random() * 2 - 1) * halfW(zz) * .8, z: zz };
  };
  const goTo = (to, run, then = "dance") => { walk = { x: to.x, z: to.z, run, then }; mode = "walk"; };
  const startMove = (name) => {
    move = name;
    moveSeed = Math.random();
    moveLeft = move === "spin" ? 2 : 4 + Math.floor(Math.random() * 3) * 2;
    if (move === "spin") { spinFrom = yaw; spinBeat = beat; }
    face = any(FACES[move]);
    mode = "dance";
  };
  const trip = () => {
    if (fall) return;
    walk = null;
    peek = null;
    const d = Math.random() < .5 ? 1 : -1;
    fall = { t: 0, d, keys: FALL(d, .8 + Math.random() * 1.6) };
    mode = "fall";
  };
  const nextMove = () => {
    if (calm) { startMove("groove"); face = "smile"; moveLeft = 8; return; }
    const roll = Math.random();
    if (roll < .08) trip();
    else if (roll < .2) goTo(spot(), Math.random() < .3);
    else if (roll < .24) goTo(spot(true), false);
    else if (roll < .3) {
      // Off the side of the screen, at a run.
      const side = Math.random() < .5 ? -1 : 1;
      goTo({ x: side * (halfW(z) + 1), z: z + (Math.random() - .5) * 2 }, true, "away");
    } else if (roll < .44) {
      // Right up to the lens.
      goTo(peekSpot((Math.random() - .5) * .25), Math.random() < .5, "peek");
    } else if (roll < .6) goTo(closeSpot(), Math.random() < .5);
    else startMove(pickMove(move));
  };

  // on: how much the music is on (0…1); kick: true on a kick drum; floor: the
  // camera's view in his units: { k: half the view's width per unit of depth,
  // camY: the camera's height, near, far: how close and far he may dance }.
  const update = (dt, { on = 0, kick = false, floor, outfit = "party", accent } = {}) => {
    rig.setOutfit(outfit, accent);
    if (floor) Object.assign(view, floor);
    clock += dt;
    if (first) { x = -halfW(-view.far * .55) * .3; z = -view.far * .55; }
    // The tempo: his own, or the song's (from the gaps between its kicks).
    if (kick && on > .3) {
      if (lastKick >= 0) {
        const gap = clock - lastKick;
        if (gap > .3 && gap < 1) bpm += (60 / gap - bpm) * .25;
      }
      lastKick = clock;
      // Lock to it: pull the beat towards the nearest whole one.
      const ph = beat - Math.floor(beat);
      beat += (ph > .5 ? 1 - ph : -ph) * .5;
    }
    const tempo = on > .3 ? THREE.MathUtils.clamp(bpm, 80, 140) : 96;
    const prevBeat = beat;
    beat += dt * tempo / 60 * (calm ? .6 : 1);
    const newBeat = Math.floor(beat) > Math.floor(prevBeat);
    const e = calm ? .3 : .55 + .45 * on;

    let travel = 0;
    if (mode === "fall") {
      fall.t += dt;
      const keys = fall.keys;
      let k = 0;
      while (k < keys.length - 1 && fall.t >= keys[k + 1][0]) k++;
      face = FALL_FACES[Math.min(k, FALL_FACES.length - 1)];
      if (k >= keys.length - 1) {
        fall = null;
        startMove("groove");
        moveLeft = 2;
        face = "grin";
        movePose(target, move, beat, e, clock, 0);
      } else {
        const [t0, a] = keys[k];
        const [t1, b] = keys[k + 1];
        a(keyA, fall.t);
        b(keyB, fall.t);
        blend(target, keyA, keyB, ease((fall.t - t0) / (t1 - t0)));
      }
      yawGoal = 0;
    } else if (mode === "walk") {
      const dx = walk.x - x, dz = walk.z - z;
      const dist = Math.hypot(dx, dz);
      const speed = walk.run ? 2.6 : 1.15;
      stride += dt * (walk.run ? 12 : 7.5);
      walkPose(target, stride, walk.run ? 1 : 0);
      face = walk.run ? (walk.then === "peek" ? "laugh" : "grin") : walk.then === "peek" ? "wow" : "smile";
      yawGoal = Math.atan2(dx, dz);
      // Turn first, then go.
      const turned = Math.abs(Math.atan2(Math.sin(yaw - yawGoal), Math.cos(yaw - yawGoal))) < .35;
      if (turned) {
        const step = Math.min(dist, speed * dt);
        x += dx / Math.max(dist, 1e-5) * step;
        z += dz / Math.max(dist, 1e-5) * step;
      }
      if (dist < .05) {
        const then = walk.then;
        walk = null;
        if (then === "away") { mode = "away"; away = 1 + Math.random() * 2.5; }
        else if (then === "peek") { mode = "peek"; peek = { t: 0, dur: 2.6 + Math.random() * 2.4, next: 0, mode: 0 }; }
        else nextMove();
      } else if (!calm && Math.random() < dt * .02) trip();
    } else if (mode === "away") {
      away -= dt;
      if (away <= 0) {
        // Back in from either side, at some other depth.
        const to = spot();
        const side = Math.random() < .5 ? -1 : 1;
        z = to.z;
        x = side * (halfW(z) + 1);
        yaw = Math.atan2(-side, 0);
        goTo(to, Math.random() < .6);
      }
    } else if (mode === "peek") {
      peek.t += dt;
      if (peek.t >= peek.next) {
        face = any(PEEK_FACES.filter((n) => n !== face));
        peek.mode = Math.random() < .55 ? 0 : 1 + Math.floor(Math.random() * 2);
        peek.next = peek.t + .55 + Math.random() * .6;
      }
      peekPose(target, view.camY + view.lift, clock, peek.mode);
      yawGoal = 0;
      if (peek.t > peek.dur) {
        peek = null;
        goTo(spot(), Math.random() < .4);
      }
    } else {
      if (newBeat) {
        moveLeft--;
        if (moveLeft <= 0) nextMove();
        else if (Math.random() < .08) face = any(["wink", "laugh", "cool"]);
      }
      if (mode === "dance") {
        travel = movePose(target, move, beat, e, clock, moveSeed);
        if (move === "spin") yaw = spinFrom + ease((beat - spinBeat) / 2) * Math.PI * 2 * (moveSeed > .5 ? 1 : -1);
        else yawGoal = Math.sin(clock * .4 + moveSeed * 6) * .25;
      }
    }
    if (move !== "spin" || mode !== "dance") {
      // Unwind any full turns, then ease round to where he should face.
      while (yaw - yawGoal > Math.PI) yaw -= Math.PI * 2;
      while (yawGoal - yaw > Math.PI) yaw += Math.PI * 2;
      yaw += (yawGoal - yaw) * Math.min(1, dt * 7);
    }
    if (travel) {
      const edge = halfW(z) * .9;
      x = THREE.MathUtils.clamp(x + travel * dt, -edge, edge);
      if (Math.abs(x) >= edge) startMove(pickMove("slide"));
    }

    // Ease into each pose (snappier for the robot and falls).
    if (first) { Object.keys(cur).forEach((key) => cur[key].copy(target[key])); first = false; }
    const rate = mode === "fall" ? 18 : move === "robot" && mode === "dance" ? 26 : 13;
    const k = 1 - Math.exp(-dt * rate);
    Object.keys(cur).forEach((key) => cur[key].lerp(target[key], k));

    spinner.position.set(x, 0, z);
    spinner.rotation.y = yaw;
    spinner.visible = mode !== "away";
    rig.setFace(face, clock);
    rig.pose(cur, spinner.quaternion);
  };

  return {
    group,
    update,
    trip,
    peek: () => { if (!fall) goTo(peekSpot(), true, "peek"); },
    setOpacity: (a) => { rig.setOpacity(a, 0); group.visible = a > .002; },
    dispose: rig.dispose
  };
}
