import * as THREE from "three";
import { createSurferRig, makePose } from "./Surfer";
import { play } from "./sfx";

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

  He's in party gear: a pink jacket, violet trousers and
  cream sneakers, shades (in the room's colour) and a silver chain, and DJ
  headphones while a record plays.

  His face goes with it: grins and winks while he dances, a "wow" as he
  trips, dizzy X eyes on the floor, a wince getting up.

  The kit is on the floor with him: the record cabinet and a speaker on a
  stand either side (StageGL places them from the DOM and passes their
  footprints in his units). He walks round them, mostly. Now and then he
  walks straight into one: the cabinet rocks and he bounces off it onto his
  back; a speaker topples over and he goes down with it. Back up, he goes and
  heaves the speaker upright, pats it, and gives us a fist: all good. And
  now and then he hangs out by a speaker on purpose, leaning an elbow on it
  or slapping its top to the beat.

  He only dances to music, locked to the kicks of the song. With nothing
  playing he hangs about: arms folded tapping a foot, hands on hips looking
  round, checking his watch, a big yawn, hands in his pockets; strolls about,
  leans on a speaker. After a minute and a half of silence he runs over and
  shouts for some (hands round his mouth, pointing at the deck, waving his
  arms), with what he says in a bubble over his head. Fifteen seconds of that
  and he does it himself: goes to the records, runs a finger along them,
  pulls one out and sends it up onto the deck, jumps up and swings the
  needle over (with the volume right down, so nobody's blasted), then
  turns the knob up, slowly, to a comfortable level, and off he goes. (If the browser won't let the music start,
  no click on the page yet, or the sound's off, he leaves the needle to us.)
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
// phase: through the stride (2π for a step with each foot); run: 0 walking,
// 1 running; reach: how far each foot gets out in front (matched to the
// speed, the planted foot moves back under him as fast as he goes, so his
// feet don't skate).
export const walkPose = (p, phase, run, reach = .15 + .1 * run) => {
  const s = Math.sin(phase), c = Math.cos(phase);
  // Hips highest as his legs pass each other, lowest with a foot out in
  // front and one behind; a run sits lower and springs off each stride.
  const pass = 1 - Math.abs(c);
  stand(p, .462 - .045 * run + (.012 + .022 * run) * pass);
  p.pelvis.x = .01 * c;                       // over the foot he's on
  p.chest.set(.005 * c, p.pelvis.y + .3, .025 + .09 * run);
  // Each foot sweeps back along the floor while it carries him, then lifts
  // and swings through to the front.
  const lift = .05 + .13 * run;
  p.footL.set(-.075, lift * Math.max(0, -s), reach * c);
  p.footR.set(.075, lift * Math.max(0, s), -reach * c);
  // Arms against the legs: hanging loose walking, bent and pumping running.
  const swing = (.09 + .13 * run) * c;
  const handY = .4 + .2 * run;
  p.handL.set(-.165 - .02 * run, handY + .025 * Math.abs(c), -swing + .04 * run);
  p.handR.set(.165 + .02 * run, handY + .025 * Math.abs(c), swing + .04 * run);
  p.elbowHintL.set(-.15, -.3, -1);
  p.elbowHintR.set(.15, -.3, -1);
  p.kneeHint.set(0, 0, 1);
  p.kneeHintL.set(0, 0, 1);
  p.kneeHintR.set(0, 0, 1);
  p.look.set(0, -.04, 1);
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

// ---- With the kit (hand: where a hand goes, in his frame) ---------------------------
// Heaving something up off the floor in front of him: crouched and leaning in
// while it's low, straightening as it comes up.
const liftPose = (p, hand) => {
  const hy = hand.y;
  const hipY = THREE.MathUtils.clamp(.18 + hy * .5, .24, .47);
  stand(p, hipY);
  const lean = THREE.MathUtils.clamp(.5 - hy, 0, .5);
  p.chest.set(0, hipY + .3 - lean * .12, .04 + lean * .32);
  p.footL.set(-.12, 0, .1);
  p.footR.set(.12, 0, -.12);
  p.handL.set(hand.x - .07, hy, hand.z);
  p.handR.set(hand.x + .07, hy, hand.z);
  p.elbowHintL.set(-1, -.5, 0);
  p.elbowHintR.set(1, -.5, 0);
  p.kneeHintL.set(-.4, 0, 1);
  p.kneeHintR.set(.4, 0, 1);
  p.look.set(hand.x, hy - .7, Math.max(.3, hand.z));
};
// Patting something in front of him with the nearer hand, the other on his hip.
const checkPose = (p, hand) => {
  stand(p, .47);
  const right = hand.x >= 0;
  (right ? p.handR : p.handL).copy(hand);
  (right ? p.handL : p.handR).set(right ? -.17 : .17, .5, .04);
  p.chest.z = .05;
  p.look.set(hand.x, -.4, 1);
};

// ---- Waiting for some music -----------------------------------------------------
const IDLES = ["tap", "hips", "watch", "stretch", "pockets"];
// t: seconds into it; seed picks a side.
const idlePose = (p, kind, t, seed) => {
  stand(p, .48);
  const s = seed > .5 ? 1 : -1;
  if (kind === "tap") {
    // Arms folded, a foot tapping, looking about.
    p.handL.set(.1, .69, .14);
    p.handR.set(-.1, .67, .16);
    p.elbowHintL.set(-1, -.7, .3);
    p.elbowHintR.set(1, -.7, .3);
    const foot = s > 0 ? p.footR : p.footL;
    foot.set(foot.x + s * .03, .035 * Math.max(0, Math.sin(t * 8)), .05);
    p.look.set(.5 * Math.sin(t * .8), -.05, 1);
  } else if (kind === "hips") {
    // Hands on hips, feet apart, looking one way then the other.
    p.handL.set(-.17, .5, -.02);
    p.handR.set(.17, .5, -.02);
    p.elbowHintL.set(-1, .2, -.3);
    p.elbowHintR.set(1, .2, -.3);
    p.footL.x = -.15;
    p.footR.x = .15;
    p.pelvis.x = s * .02;
    p.look.set(.8 * Math.tanh(Math.sin(t * .9 + seed * 6) * 3), .05, 1);
  } else if (kind === "watch") {
    // Checks his wrist, taps it, looks up at us.
    const at = t % 3.4 < 2.2;
    p.handL.set(-.04, .74, .21);
    p.elbowHintL.set(-1, -.5, 0);
    if (at) p.handR.set(-.02 + .012 * Math.sin(t * 15), .77, .23);
    else p.handR.set(.17, .49, .03);
    p.chest.z = .05;
    p.look.set(at ? -.12 : 0, at ? -.6 : 0, 1);
  } else if (kind === "stretch") {
    // A big stretch and a yawn.
    const u = ease(t / 1.1) * (1 - ease((t - 3.2) / .8));
    p.handL.set(-.17 - .05 * u, .48 + .68 * u, .03);
    p.handR.set(.17 + .05 * u, .48 + .68 * u, .03);
    p.elbowHintL.set(-1, 0, 0);
    p.elbowHintR.set(1, 0, 0);
    p.chest.set(0, .78 + .02 * u, .02 - .03 * u);
    p.look.set(0, .45 * u, 1);
  } else {
    // Hands in his pockets, shifting his weight now and then.
    const sw = Math.tanh(Math.sin(t * .7 + seed * 6) * 2.5);
    p.pelvis.x = .022 * sw;
    p.chest.x = .008 * sw;
    p.handL.set(-.14 + .02 * sw, .44, .03);
    p.handR.set(.14 + .02 * sw, .44, .03);
    p.elbowHintL.set(-1, .2, -.4);
    p.elbowHintR.set(1, .2, -.4);
    p.look.set(.3 * sw, -.1, 1);
  }
};
// Shouting for it: hands round his mouth ("cup"), pointing at the deck
// ("point", aim: which side it's on), waving both arms ("wave"), or a shrug.
const shoutPose = (p, kind, t, aim) => {
  const bob = Math.exp(-(t % 1.25) * 6);
  stand(p, .47 - .02 * bob);
  if (kind === "cup") {
    p.handL.set(-.07, .9, .13);
    p.handR.set(.07, .9, .13);
    p.elbowHintL.set(-1, -.3, 0);
    p.elbowHintR.set(1, -.3, 0);
    p.chest.set(0, .77 + .01 * bob, .05 + .04 * bob);
    p.look.set(0, .15, 1);
  } else if (kind === "point") {
    const s = aim >= 0 ? 1 : -1;
    const jab = Math.max(0, Math.sin(t * 9)) * .03;
    (s > 0 ? p.handR : p.handL).set(s * (.42 + jab), .84, .14);
    (s > 0 ? p.elbowHintR : p.elbowHintL).set(s, 0, 0);
    (s > 0 ? p.handL : p.handR).set(-s * .17, .5, -.02);
    (s > 0 ? p.elbowHintL : p.elbowHintR).set(-s, .2, -.3);
    p.chest.x = s * .03;
    p.look.set(s * .25, .05, 1);
  } else if (kind === "wave") {
    const w = Math.sin(t * 9);
    p.handL.set(-.24 + .1 * w, 1.1, .05);
    p.handR.set(.24 + .1 * w, 1.1, .05);
    p.elbowHintL.set(-1, 0, 0);
    p.elbowHintR.set(1, 0, 0);
    p.footL.y = .03 * Math.max(0, w);
    p.footR.y = .03 * Math.max(0, -w);
    p.look.set(0, .2, 1);
  } else {
    p.handL.set(-.3, .62, .14);
    p.handR.set(.3, .62, .14);
    p.elbowHintL.set(-1, -1, 0);
    p.elbowHintR.set(1, -1, 0);
    p.chest.y = .8;
    p.look.set(0, -.05, 1);
  }
};
// [what he says, pose, shouted?], 2.5 s each.
const SHOUT_LINES = [
  ["Hey!", "cup", true],
  ["It's way too quiet in here.", "shrug", false],
  ["Play something!", "point", true],
  ["Pick a record. Any record!", "point", true],
  ["Hello? Anybody?", "wave", true],
  ["Fine. I'll do it myself.", "shrug", false]
];
const WAIT = 90;           // seconds of silence before he shouts…
const SHOUT_FOR = 15;      // …and how long he shouts before he does it himself

// Crouched at the record shelf, one hand on a sleeve (hand, in his frame),
// the other on his knee.
const shelfPose = (p, hand) => {
  const hipY = THREE.MathUtils.clamp(.16 + hand.y * .55, .22, .46);
  stand(p, hipY);
  p.chest.set(0, hipY + .27, .05 + THREE.MathUtils.clamp(.45 - hand.y, 0, .4) * .4);
  const right = hand.x >= 0;
  (right ? p.handR : p.handL).copy(hand);
  (right ? p.handL : p.handR).set(right ? -.13 : .13, hipY - .02, .16);
  p.footL.set(-.14, 0, .06);
  p.footR.set(.14, 0, -.06);
  p.kneeHintL.set(-.5, 0, 1);
  p.kneeHintR.set(.5, 0, 1);
  p.elbowHintL.set(-1, -.4, 0);
  p.elbowHintR.set(1, -.4, 0);
  p.look.set(hand.x, hand.y - .75, Math.max(.3, hand.z));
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


// onDeck(action, index): working the turntable ("load" record index, "drop"
// the needle).
export function createDancer({ calm = false, onDeck = () => {} } = {}) {
  const rig = createSurferRig();
  rig.setClothes(true);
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
  // ---- The kit ------------------------------------------------------------------
  // kit: { floor, cab: { x0, x1, z0, z1, h }, speakers: [{ x, z, hw, hd, pw, h,
  // inward, restIn } | null] }, in his units: footprints on the floor (boxes,
  // x across, z depth), the kit's floor height, the speakers' half widths at
  // their feet (pw, where they tip over) and heights, which way is in towards
  // the cabinet and how far a speaker can lean in before it rests on it.
  let kit = null;
  let ground = 0;            // his floor's height (the kit's floor, near the kit)
  let cabBump = 0;           // the cabinet rocking, 1 … 0
  // Each speaker's tilt (radians, + leans its top towards +x).
  const tilts = [0, 1].map(() => ({ a: 0, v: 0, state: "up", rest: Math.PI / 2, landed: false, wob: 0, wt: 0, wd: 1 }));
  // ---- Waiting for music, shouting for it, putting it on himself ----------------
  let live = false;          // a record's playing
  let quiet = 0;             // seconds without music, with him at the deck
  let deck = null;           // { count, loaded, busy, canPlay, soundOn }
  let idle = null;           // { kind, t, left, seed }
  let shout = null;          // { t, line, again }
  let dj = null;             // { phase, t, i, side, dropped }
  let speech = null;         // { text, loud, left }
  const say = (text, left = 2.2, loud = false) => { speech = { text, loud, left }; };
  let hop = 0;               // off the floor, jumping
  let fix = null;            // { i, dir, A, floor, phase, t }: standing a speaker back up
  let prop = null;           // { i, side, kind, left }: hanging out by a speaker
  const PAD = .08;           // (his own half width, round each box)
  const obstacles = () => {
    if (!kit) return [];
    const c = kit.cab;
    const list = [{ i: -1, x0: c.x0 - PAD, x1: c.x1 + PAD, z0: c.z0 - PAD, z1: c.z1 + PAD }];
    kit.speakers.forEach((sp, i) => {
      if (sp && tilts[i].state === "up") list.push({ i, x0: sp.x - sp.hw - PAD, x1: sp.x + sp.hw + PAD, z0: sp.z - sp.hd - PAD, z1: sp.z + sp.hd + PAD });
    });
    return list;
  };
  const inBox = (b, px, pz) => px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1;
  // Does the straight line from a to b go through box b?
  const crosses = (box, ax, az, bx, bz) => {
    let t0 = 0, t1 = 1;
    for (const [from, d, lo, hi] of [[ax, bx - ax, box.x0, box.x1], [az, bz - az, box.z0, box.z1]]) {
      if (Math.abs(d) < 1e-9) { if (from <= lo || from >= hi) return false; continue; }
      let u0 = (lo - from) / d, u1 = (hi - from) / d;
      if (u0 > u1) [u0, u1] = [u1, u0];
      t0 = Math.max(t0, u0);
      t1 = Math.min(t1, u1);
      if (t0 >= t1) return false;
    }
    return true;
  };
  // A way round the kit: waypoints along its front or back, or round its end.
  const wayRound = (ax, az, bx, bz) => {
    const list = obstacles();
    if (!list.some((box) => crosses(box, ax, az, bx, bz))) return [];
    const K = list.reduce((k, b) => ({ x0: Math.min(k.x0, b.x0), x1: Math.max(k.x1, b.x1), z0: Math.min(k.z0, b.z0), z1: Math.max(k.z1, b.z1) }),
      { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity });
    const front = K.z1 + .1, back = K.z0 - .1;
    if (az >= K.z0 && bz >= K.z0) return [{ x: ax, z: Math.max(az, front) }, { x: bx, z: Math.max(bz, front) }];
    if (az <= K.z1 && bz <= K.z1) return [{ x: ax, z: Math.min(az, back) }, { x: bx, z: Math.min(bz, back) }];
    const mid = (ax + bx) / 2;
    const sx = Math.abs(mid - K.x0) < Math.abs(mid - K.x1) ? K.x0 - .1 : K.x1 + .1;
    return [{ x: sx, z: az }, { x: sx, z: bz }];
  };
  // A point on speaker sp (offset lx across, ly up, from its foot) with it
  // tipped over by angle a towards dir (±1), about its bottom edge on that side.
  const onSpeaker = (sp, dir, a, lx, ly) => {
    const rx = lx - dir * sp.pw;
    return { x: sp.x + dir * sp.pw + rx * Math.cos(a) + dir * ly * Math.sin(a), y: -dir * rx * Math.sin(a) + ly * Math.cos(a) };
  };
  const panAt = (px, pz) => THREE.MathUtils.clamp(px / halfW(pz), -1, 1) * .8;
  // A world spot (x, height above his feet, z) in his own frame, for the poses.
  const toLocal = (wx, wy, wz, out) => {
    const dx = wx - x, dz = wz - z, c = Math.cos(yaw), s = Math.sin(yaw);
    return out.set(dx * c - dz * s, wy, dx * s + dz * c);
  };
  const reach = new THREE.Vector3();
  const reachA = new THREE.Vector3(), reachB = new THREE.Vector3();
  // Hanging out by a speaker: a hand on its top, leaning on it, ankles
  // crossed, nodding along; or slapping its top on the beat, the other fist
  // going.
  const hangPose = (p, sp, hang, b, e) => {
    const dip = Math.exp(-(b - Math.floor(b)) * 6);
    stand(p, .47 - .03 * dip * e);
    toLocal(sp.x + hang.side * sp.hw * .35, sp.h + .015, sp.z, reach);
    const right = reach.x >= 0;
    const s = right ? 1 : -1;
    const near = right ? p.handR : p.handL;
    const far = right ? p.handL : p.handR;
    if (hang.kind === "lean") {
      near.copy(reach);
      (right ? p.elbowHintR : p.elbowHintL).set(s, .6, 0);
      p.pelvis.x += s * .03;
      p.chest.set(s * .09, p.chest.y - .02 - .015 * dip, .02);
      far.set(-s * .16, .5, .06);
      p.footL.set(.04, 0, .03);
      p.footR.set(-.03, 0, -.04);
      p.kneeHintL.set(.5, 0, 1);
      p.kneeHintR.set(-.5, 0, 1);
      p.look.set(-s * .4, -.15 * dip, 1);
    } else {
      near.set(reach.x, reach.y + .1 * (1 - dip), reach.z);
      far.set(-s * .15, Math.floor(b) % 2 === 0 ? .98 : .66, .1);
      p.chest.x = s * .04;
      p.look.set(s * .3, .1 * dip, 1);
    }
  };

  // careful: always the way round (and no walking into anything).
  const goTo = (to, run, then = "dance", careful = false) => {
    // Never to a spot inside the kit.
    for (const box of obstacles()) if (inBox(box, to.x, to.z)) to = { x: to.x, z: box.z1 + .06 };
    const via = kit && (careful || calm || Math.random() < .62) ? wayRound(x, z, to.x, to.z).filter((w) => Math.hypot(w.x - x, w.z - z) > .05) : [];
    walk = { x: to.x, z: to.z, run, then, careful, via };
    mode = "walk";
  };
  const startMove = (name) => {
    move = name;
    moveSeed = Math.random();
    moveLeft = move === "spin" ? 2 : 4 + Math.floor(Math.random() * 3) * 2;
    if (move === "spin") { spinFrom = yaw; spinBeat = beat; }
    face = any(FACES[move]);
    mode = "dance";
  };
  const trip = (d = Math.random() < .5 ? 1 : -1) => {
    if (fall) return;
    walk = null;
    peek = null;
    prop = null;
    fix = null;
    fall = { t: 0, d, keys: FALL(d, .8 + Math.random() * 1.6) };
    mode = "fall";
  };
  // Walked into the kit (box b, heading ux across).
  const bump = (box, ux) => {
    const out = box.i === 1 ? 1 : -1;
    const dir = Math.abs(ux) > .3 ? Math.sign(ux) : box.i < 0 ? (Math.random() < .5 ? 1 : -1) : out;
    play("bonk", { pan: panAt(x, z), level: .7 });
    if (box.i < 0) {
      // The cabinet: it rocks, he bounces off it.
      cabBump = 1;
      trip(-dir);
      return;
    }
    // A speaker: over it goes, and him with it.
    const sp = kit.speakers[box.i];
    const t = tilts[box.i];
    Object.assign(t, { state: "falling", a: dir * .03, v: dir * 1.5, landed: false, rest: dir === sp.inward ? sp.restIn : Math.PI / 2 });
    trip(dir);
  };
  const startFix = (i) => {
    const sp = kit.speakers[i];
    const t = tilts[i];
    const dir = Math.sign(t.a) || 1;
    const A = Math.abs(t.a);
    // Flat on the floor: from beyond its top, heaving it up and walking it
    // in. Leaning on the cabinet: from its outside, pulling it back.
    const floor = A > 1;
    const top = onSpeaker(sp, dir, A, 0, sp.h);
    fix = { i, dir, A, floor, phase: "walk", t: 0 };
    prop = null;
    goTo(floor ? { x: top.x + dir * .2, z: sp.z + .06 } : { x: sp.x - dir * (sp.pw + .2), z: sp.z + .06 }, false, "fix", true);
  };
  const startHang = (i, kind = Math.random() < .55 ? "lean" : "hype") => {
    const sp = kit.speakers[i];
    const side = i === 1 ? 1 : -1;     // its outside (the cabinet's on the other)
    fix = null;
    prop = { i, side, kind, left: 8 + Math.floor(Math.random() * 3) * 2 };
    goTo({ x: sp.x + side * (sp.hw + .16), z: sp.z + .05 }, false, "hang", true);
  };
  const startIdle = (kind = any(calm ? ["tap", "hips", "pockets"] : IDLES)) => {
    idle = { kind, t: 0, left: kind === "stretch" ? 4.2 : 3.5 + Math.random() * 3.5, seed: Math.random() };
    mode = "idle";
  };
  const cabMid = () => ({ x: (kit.cab.x0 + kit.cab.x1) / 2, z: (kit.cab.z0 + kit.cab.z1) / 2 });
  const canShout = () => !calm && !!kit?.sleeves && !!deck && !live && quiet >= WAIT && !shout && !dj;
  // Over to the side of the kit, out in front, to shout for some music.
  const startShout = () => {
    idle = null;
    prop = null;
    shout = { t: 0, line: -1, again: 0 };
    const zz = kit.front + .55;
    const xx = Math.min(kit.cab.x1 + .8, halfW(zz) * .72);
    goTo({ x: xx, z: zz }, true, "shout", true);
  };
  // Nobody did: he does. To the records (or, one already on the deck,
  // straight to the needle).
  const armSpot = () => ({ x: kit.arm.x - .1, z: kit.front });
  const startPick = () => {
    shout = null;
    if (!kit?.sleeves?.length || !kit.arm || !deck) { quiet = 0; startIdle(); return; }
    if (deck.loaded !== null) {
      dj = { phase: "arm", t: 0, i: deck.loaded, side: 1 };
      goTo(armSpot(), false, "dj", true);
      return;
    }
    const i = Math.floor(Math.random() * Math.min(deck.count, kit.sleeves.length));
    const sl = kit.sleeves[i];
    const side = sl.x < cabMid().x ? -1 : 1;    // (stands off to its outer side)
    dj = { phase: "browse", t: 0, i, side };
    goTo({ x: sl.x + side * .2, z: kit.front }, false, "dj", true);
  };
  const quietMove = () => {
    if (canShout()) { startShout(); return; }
    if (calm) { startIdle(); return; }
    if (kit) {
      const down = tilts.findIndex((t) => t.state === "down");
      if (down >= 0 && kit.speakers[down]) { startFix(down); return; }
      if (Math.random() < .1) {
        const up = [0, 1].filter((i) => kit.speakers[i] && tilts[i].state === "up");
        if (up.length) { startHang(any(up), "lean"); return; }
      }
    }
    const roll = Math.random();
    if (roll < .55) startIdle();
    else if (roll < .78) goTo(spot(), false);
    else if (roll < .86) goTo(peekSpot((Math.random() - .5) * .25), false, "peek");
    else if (roll < .92) goTo(closeSpot(), false);
    else startIdle();
  };
  const nextMove = () => {
    if (!live) { quietMove(); return; }
    if (calm) { startMove("groove"); face = "smile"; moveLeft = 8; return; }
    if (kit) {
      const down = tilts.findIndex((t) => t.state === "down");
      if (down >= 0 && kit.speakers[down]) { startFix(down); return; }
      if (Math.random() < .14) {
        const up = [0, 1].filter((i) => kit.speakers[i] && tilts[i].state === "up");
        if (up.length) { startHang(any(up)); return; }
      }
    }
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
  const update = (dt, { on = 0, kick = false, floor, outfit = "party", accent, kit: kitNow = null, playing = false, deck: deckNow = null } = {}) => {
    rig.setOutfit(outfit, accent);
    if (floor) Object.assign(view, floor);
    clock += dt;
    kit = kitNow;
    deck = deckNow;
    if (speech && (speech.left -= dt) <= 0) speech = null;
    // The music: on, he dances (and stops shouting for it); off, he stops.
    const wasLive = live;
    live = !!playing;
    if (live) quiet = 0;
    else if (kit && deck && !shout && !dj && mode !== "fall" && mode !== "fix") quiet += dt;
    if (live && !wasLive) {
      if (dj && (dj.phase === "jump" || dj.phase === "wait")) {
        if (kit?.knob && dj.vol !== undefined && dj.vol < dj.target) {
          // Over to the volume knob.
          hop = 0;
          dj.phase = "knob";
          say("Easy does it…", 1.8);
          goTo({ x: kit.knob.x - .1, z: kit.front }, false, "dj", true);
        } else { dj.phase = "yeah"; dj.t = 0; say("Let's go!", 1.8, true); }
      }
      else {
        const waiting = mode === "idle" || mode === "shout" || mode === "dj" || (mode === "walk" && walk && (walk.then === "shout" || walk.then === "dj"));
        if (shout || dj) say(any(["Finally!", "Yesss!", "Now we're talking!"]), 1.8, true);
        shout = null;
        dj = null;
        idle = null;
        if (waiting) { walk = null; startMove(pickMove()); face = "wow"; }
      }
    }
    if (!kit && (shout || dj || mode === "shout" || mode === "dj")) {
      // (Left the contact section: never mind.)
      shout = null;
      dj = null;
      speech = null;
      if (walk && (walk.then === "shout" || walk.then === "dj")) walk.then = "dance";
      if (mode === "shout" || mode === "dj") startIdle();
    }
    if (!kit) {
      // No kit (out of the contact section): everything back as it was.
      tilts.forEach((t) => Object.assign(t, { a: 0, v: 0, state: "up", wob: 0 }));
      cabBump = 0;
      if (mode === "fix" || mode === "hang") startMove("groove");
      if (walk && (walk.then === "fix" || walk.then === "hang")) walk.then = "dance";
      fix = null;
      prop = null;
    }
    cabBump = Math.max(0, cabBump - dt * 2.2);
    // The speakers: toppling over (falling faster as they go, a bounce or two
    // on the floor), or wobbling after being set back down.
    tilts.forEach((t, i) => {
      if (t.state === "falling") {
        const d = Math.sign(t.a) || 1;
        t.v += d * (9 * Math.sin(Math.abs(t.a)) + 1) * dt;
        t.a += t.v * dt;
        if (Math.abs(t.a) >= t.rest) {
          t.a = d * t.rest;
          if (!t.landed && kit?.speakers[i]) { t.landed = true; play("topple", { pan: panAt(kit.speakers[i].x, kit.speakers[i].z) }); }
          t.v = -t.v * .3;
          if (Math.abs(t.v) < .6) { t.v = 0; t.state = "down"; }
        }
      } else if (t.state === "up" && t.wob > 0) {
        t.wob = Math.max(0, t.wob - dt * 1.4);
        t.wt += dt;
        t.a = t.wd * .05 * Math.sin(t.wt * 17) * t.wob;
      }
    });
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
    if (mode === "walk" && !walk) startMove("groove");
    if (mode === "fall" && !fall) startMove("groove");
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
        // Knocked a speaker over? Go and stand it back up.
        const down = kit ? tilts.findIndex((t) => t.state !== "up") : -1;
        if (down >= 0 && kit.speakers[down]) startFix(down);
      } else {
        const [t0, a] = keys[k];
        const [t1, b] = keys[k + 1];
        a(keyA, fall.t);
        b(keyB, fall.t);
        blend(target, keyA, keyB, ease((fall.t - t0) / (t1 - t0)));
      }
      yawGoal = 0;
    } else if (mode === "walk") {
      const goal = walk.via?.length ? walk.via[0] : walk;
      const dx = goal.x - x, dz = goal.z - z;
      const dist = Math.hypot(dx, dz);
      // (A pair of steps covers speed × 2π / cadence; each foot reaches a
      // quarter of that out in front.)
      const speed = walk.run ? 2.5 : .95;
      const cadence = walk.run ? 14 : 8.6;
      const reachOut = speed * Math.PI / (2 * cadence);
      face = walk.run ? (walk.then === "peek" ? "laugh" : "grin") : walk.then === "peek" ? "wow" : "smile";
      yawGoal = Math.atan2(dx, dz);
      // Turn first (small steps on the spot), then go.
      const turned = Math.abs(Math.atan2(Math.sin(yaw - yawGoal), Math.cos(yaw - yawGoal))) < .35;
      stride += dt * (turned ? cadence : 7);
      walkPose(target, stride, turned && walk.run ? 1 : 0, turned ? reachOut : .035);
      let hit = null;
      if (turned) {
        const step = Math.min(dist, speed * dt);
        const px = x, pz = z;
        x += dx / Math.max(dist, 1e-5) * step;
        z += dz / Math.max(dist, 1e-5) * step;
        // Straight into the kit?
        if (kit && !walk.careful && !calm) {
          hit = obstacles().find((box) => inBox(box, x, z) && !inBox(box, px, pz));
          if (hit) { x = px; z = pz; }
        }
      }
      if (hit) {
        bump(hit, dx / Math.max(dist, 1e-5));
        // (Never left pushing against it.)
        if (mode === "walk") { walk = null; nextMove(); }
      }
      else if (dist < .05 && walk.via?.length) walk.via.shift();
      else if (dist < .05) {
        const then = walk.then;
        walk = null;
        if (then === "away") { mode = "away"; away = 1 + Math.random() * 2.5; }
        else if (then === "peek") { mode = "peek"; peek = { t: 0, dur: 2.6 + Math.random() * 2.4, next: 0, mode: 0 }; }
        else if (then === "fix" && fix && kit?.speakers[fix.i]) { mode = "fix"; fix.phase = "lift"; fix.t = 0; play("grunt", { pan: panAt(x, z), level: .7 }); }
        else if (then === "hang" && prop) mode = "hang";
        else if (then === "shout" && shout) mode = "shout";
        else if (then === "dj" && dj && kit?.sleeves) { mode = "dj"; dj.t = 0; }
        else nextMove();
      } else if (!calm && !walk.careful && Math.random() < dt * .02) trip();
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
      peekPose(target, view.camY + view.lift - ground, clock, peek.mode);
      yawGoal = 0;
      if (peek.t > peek.dur) {
        peek = null;
        goTo(spot(), Math.random() < .4);
      }
    } else if (mode === "fix") {
      const sp = kit?.speakers[fix?.i];
      if (!sp) { fix = null; startMove("groove"); }
      else {
        fix.t += dt;
        const t = tilts[fix.i];
        const dir = fix.dir;
        if (fix.phase === "lift") {
          // Heave… heave… and up, with a wobble near the top.
          const u = Math.min(1, fix.t / 2.6);
          const up = THREE.MathUtils.clamp(ease(u) + Math.sin(u * Math.PI * 4) * .05 * (1 - u), 0, 1);
          const a = fix.A * (1 - up);
          t.a = dir * a;
          t.v = 0;
          const hold = fix.floor ? onSpeaker(sp, dir, a, 0, sp.h) : onSpeaker(sp, dir, a, -dir * sp.pw, sp.h * .78);
          if (fix.floor) {
            const tx = hold.x + dir * .2;
            x = dir > 0 ? Math.max(tx, sp.x + sp.pw + .12) : Math.min(tx, sp.x - sp.pw - .12);
          } else x = sp.x - dir * (sp.pw + .2);
          z = sp.z + .06;
          yawGoal = Math.atan2(fix.floor ? -dir : dir, 0);
          liftPose(target, toLocal(hold.x, hold.y, sp.z, reach));
          face = u > .92 ? "smile" : Math.sin(fix.t * 4.5) > 0 ? "focus" : "ouch";
          if (u >= 1) {
            Object.assign(t, { state: "up", a: 0, v: 0, wob: 1, wt: 0, wd: -dir });
            play("topple", { pan: panAt(sp.x, sp.z), level: .3 });
            fix.phase = "check";
            fix.t = 0;
          }
        } else {
          // Checks it: pats its top, then turns to us, fist up. All good.
          const facing = Math.atan2(fix.floor ? -dir : dir, 0);
          if (fix.t < 1.6) {
            yawGoal = facing;
            const pat = Math.abs(Math.sin(fix.t * Math.PI * 2.5));
            checkPose(target, toLocal(sp.x, sp.h + .03 + .07 * pat, sp.z, reach), fix.t);
            face = fix.t < .8 ? "focus" : "smile";
          } else {
            yawGoal = 0;
            stand(target, .47);
            target.handR.set(.13, 1.02 + .03 * Math.sin(fix.t * 9), .1);
            target.elbowHintR.set(1, 0, 0);
            target.handL.set(-.17, .5, .04);
            target.look.set(0, .1, 1);
            face = fix.t < 2.4 ? "wink" : "grin";
          }
          if (fix.t > 3.1) { fix = null; startMove(pickMove()); }
        }
      }
    } else if (mode === "idle") {
      idle.t += dt;
      idlePose(target, idle.kind, idle.t, idle.seed);
      const k = idle.kind;
      face = k === "stretch" ? (idle.t > 1 && idle.t < 3 ? "yawn" : "bored")
        : k === "pockets" ? "smile" : k === "hips" ? (idle.t % 4 < 2 ? "focus" : "sad") : "focus";
      yawGoal = .15 * Math.sin(clock * .3 + idle.seed * 5);
      if (canShout()) startShout();
      else if ((idle.left -= dt) <= 0) { idle = null; nextMove(); }
    } else if (mode === "shout") {
      shout.t += dt;
      const n = Math.min(SHOUT_LINES.length - 1, Math.floor(shout.t / 2.5));
      const [text, kind, loud] = SHOUT_LINES[n];
      if (n !== shout.line) {
        shout.line = n;
        shout.again = kind === "wave" ? .45 : 0;
        say(text, 2.35, loud);
        play(loud ? "shout" : "huff", { pan: panAt(x, z), level: .8 });
      }
      if (shout.again && (shout.t - n * 2.5) > shout.again) { shout.again = 0; play("shout", { pan: panAt(x, z), level: .7 }); }
      const m = kit ? cabMid() : { x: 0, z: z - 1 };
      shoutPose(target, kind, shout.t - n * 2.5, toLocal(m.x, .5, m.z, reach).x);
      face = kind === "shrug" ? "sad" : "shout";
      yawGoal = kind === "point" ? Math.atan2(m.x - x, m.z - z) * .3 : 0;
      if (shout.t >= SHOUT_FOR) startPick();
    } else if (mode === "dj") {
      dj.t += dt;
      const sl = kit.sleeves[dj.i];
      const m = cabMid();
      if (dj.phase === "browse" || dj.phase === "pull") {
        // A finger along the sleeves, settling on one; then out it comes.
        yawGoal = Math.atan2(sl.x - x, sl.z - z);
        const front = kit.cab.z1 + .02;
        if (dj.phase === "browse") {
          const sweep = Math.sin(dj.t * 2.6) * .16 * (1 - ease(dj.t / 2));
          shelfPose(target, toLocal(sl.x + sweep, sl.y, Math.max(sl.z, front), reach));
          face = "focus";
          if (dj.t === dt) say(any(["Hmm…", "Let's see…"]), 1.6);
          if (dj.t > 2.2) { dj.phase = "pull"; dj.t = 0; say("This one.", 1.3); }
        } else {
          const back = ease(dj.t / .7) * .1;
          shelfPose(target, toLocal(sl.x, sl.y + back * .4, Math.max(sl.z, front) + back, reach));
          face = "grin";
          if (dj.t > .8) {
            if (deck?.loaded === null && !deck?.busy) onDeck("load", dj.i);
            play("grab", { pan: panAt(x, z), level: .5 });
            dj.phase = "toss";
            dj.t = 0;
          }
        }
      } else if (dj.phase === "toss") {
        // He carries it: both hands on its rim as it comes up out of the
        // sleeve, lifting it along its arc (stepping along under it, up on
        // his toes at the top), and setting it down on the platter.
        const fly = kit.flyer;
        if (fly) { dj.fly = { x: fly.x, y: fly.y, r: fly.r }; dj.flew = true; }
        // (Until it shows up, his hands stay on its sleeve.)
        const at = fly || dj.fly || (dj.t < .4 && sl ? { x: sl.x, y: sl.y } : null);
        if (at) {
          const tx = THREE.MathUtils.clamp(at.x + .04, kit.cab.x0 + .05, kit.cab.x1 - .05);
          const vx = THREE.MathUtils.clamp((tx - x) * 6, -1.3, 1.3);
          x += vx * dt;
          z += (kit.front - z) * Math.min(1, dt * 6);
          dj.step = (dj.step || 0) + Math.abs(vx) * dt * 22;
          const reachTop = 1.1;
          hop = 0;
          const toes = THREE.MathUtils.clamp((at.y - .95) * .4, 0, .05);
          const hy = Math.min(at.y, reachTop + toes) - toes;
          // (Set down: a little press once it's on.)
          const press = fly || dj.landT === undefined ? 0 : .025 * Math.sin(Math.min(1, (dj.t - dj.landT) * 3) * Math.PI);
          const hand = toLocal(at.x, hy - press, kit.front - .03, reach);
          const low = THREE.MathUtils.clamp(.45 - hy, 0, .3);
          stand(target, .47 - low * .55);
          target.pelvis.y += toes;
          target.chest.z += .05 + low * .4;
          target.footL.y = toes + .035 * Math.max(0, Math.sin(dj.step)) * Math.min(1, Math.abs(vx));
          target.footR.y = toes + .035 * Math.max(0, -Math.sin(dj.step)) * Math.min(1, Math.abs(vx));
          // (Holding it by the rim, either side as we see it.)
          const grip = THREE.MathUtils.clamp((at.r || .1) * .92, .06, .2);
          const a = toLocal(at.x - grip, hy - press, kit.front - .03, reachA);
          const b = toLocal(at.x + grip, hy - press, kit.front - .03, reachB);
          (a.x < b.x ? target.handL : target.handR).copy(a);
          (a.x < b.x ? target.handR : target.handL).copy(b);
          target.elbowHintL.set(-1, -.4, 0);
          target.elbowHintR.set(1, -.4, 0);
          target.look.set(hand.x, hand.y - .8, Math.max(.3, hand.z));
          yawGoal = Math.atan2(at.x - x, m.z - z) * .8;
          face = fly ? (fly.t < .8 ? "focus" : "wow") : "grin";
          if (!fly && dj.flew && dj.landT === undefined) { dj.landT = dj.t; play("grab", { pan: panAt(x, z), level: .4 }); }
        } else {
          // (No flight to follow, e.g. reduced motion: arms up after it.)
          stand(target, .47);
          const u = ease(dj.t / .5);
          target.handL.set(-.12, .5 + .58 * u, .1 + .1 * u);
          target.handR.set(.12, .5 + .58 * u, .1 + .1 * u);
          target.elbowHintL.set(-1, 0, 0);
          target.elbowHintR.set(1, 0, 0);
          target.look.set(0, .6, 1);
          yawGoal = Math.atan2(m.x - x, m.z - z);
          face = "grin";
        }
        const settled = dj.flew ? dj.landT !== undefined && dj.t - dj.landT > .6 : dj.t > 1.2;
        if (settled && ((!deck?.busy && deck?.loaded !== null) || dj.t > 5)) {
          if (deck?.canPlay) { dj.phase = "arm"; dj.t = 0; goTo(armSpot(), false, "dj", true); }
          else {
            dj.phase = "yours";
            dj.t = 0;
            say(deck?.soundOn === false ? "Sound's off. Your call!" : "Your turn: drop the needle!", 3.4, true);
            play("shout", { pan: panAt(x, z), level: .6 });
          }
        }
      } else if (dj.phase === "arm") {
        // (Arrived under the tonearm.)
        dj.phase = "jump";
        dj.t = 0;
        dj.dropped = false;
      }
      if (dj && dj.phase === "jump") {
        // Crouch, jump, swing the needle over at the top, land.
        const T = dj.t;
        const need = THREE.MathUtils.clamp(kit.arm.y - 1, .12, .5);
        const air = T > .3 && T < .8 ? Math.sin((T - .3) / .5 * Math.PI) : 0;
        hop = need * air;
        const crouch = T < .3 ? ease(T / .3) : T > .8 ? 1 - ease((T - .8) / .3) : 0;
        stand(target, .47 - .13 * crouch);
        const goal = toLocal(kit.arm.x, kit.arm.y - hop, kit.front - .05, reach);
        const up = T < .3 ? .4 : T < 1 ? 1 : 1 - ease((T - 1) / .3);
        target.handR.set(THREE.MathUtils.lerp(.15, goal.x, up), THREE.MathUtils.lerp(.55, Math.min(goal.y, 1.12), up), THREE.MathUtils.lerp(.05, goal.z, up));
        target.elbowHintR.set(1, 0, 0);
        target.handL.set(-.2, .62 + .3 * air, .08);
        target.look.set(goal.x, .6, 1);
        yawGoal = Math.atan2(kit.arm.x - x, m.z - z);
        face = T < .8 ? "focus" : "grin";
        if (!dj.dropped && T > .52) {
          dj.dropped = true;
          // Quiet to start with; he'll turn it up to (at most) where it was.
          dj.target = Math.min(deck?.volume ?? .55, .55);
          dj.vol = Math.min(.1, dj.target);
          onDeck("drop", dj.vol);
        }
        if (T > 1.3) { hop = 0; dj.phase = "wait"; dj.t = 0; }
      } else if (dj.phase === "knob") {
        // Turning it up, a notch at a time, nodding along; (if someone takes
        // the knob off him, he lets them).
        const goal = toLocal(kit.knob.x, Math.min(kit.knob.y, 1.06), kit.front - .04, reach);
        stand(target, .47 - .02 * Math.exp(-(beat % 1) * 6));
        const twist = dj.t * 7;
        target.handR.set(goal.x + .012 * Math.cos(twist), goal.y + .012 * Math.sin(twist), goal.z);
        target.elbowHintR.set(1, -.3, 0);
        target.handL.set(-.17, .5, .04);
        target.look.set(goal.x, .3, 1);
        yawGoal = Math.atan2(kit.knob.x - x, m.z - z) * .6;
        face = dj.t < 1.5 ? "focus" : "grin";
        const taken = deck && Math.abs(deck.volume - dj.vol) > .05;
        if (!taken && dj.t > .4) {
          dj.vol = Math.min(dj.target, dj.vol + dt * .11);
          onDeck("volume", dj.vol);
        }
        if (taken || dj.vol >= dj.target) { dj.phase = "yeah"; dj.t = 0; say("Let's go!", 1.8, true); }
      } else if (dj.phase === "wait") {
        // Waiting for it to start; a shrug if it doesn't.
        stand(target, .47);
        yawGoal = 0;
        face = "focus";
        if (dj.t > 3.5) { dj = null; quiet = 0; say("Huh.", 1.4); startIdle("hips"); }
      } else if (dj.phase === "yours") {
        // Points at the needle: over to you.
        const goal = toLocal(kit.arm.x, Math.min(kit.arm.y, 1.05), kit.front, reach);
        shoutPose(target, "point", dj.t, goal.x);
        yawGoal = 0;
        face = "grin";
        if (dj.t > 3.6) { dj = null; quiet = 0; startIdle("hips"); }
      } else if (dj.phase === "yeah") {
        // Turns to us, fist pumping.
        stand(target, .47);
        const up = Math.exp(-(dj.t % .5) * 6);
        target.handR.set(.13, .98 + .12 * up, .1);
        target.elbowHintR.set(1, 0, 0);
        target.handL.set(-.17, .5, .04);
        target.look.set(0, .2, 1);
        yawGoal = 0;
        face = "laugh";
        if (dj.t > 1.6) { dj = null; startMove("pump"); }
      }
    } else if (mode === "hang") {
      const sp = kit?.speakers[prop?.i];
      if (!sp || tilts[prop.i].state !== "up") { prop = null; startMove("groove"); }
      else {
        // Stays by it, turned a little towards it.
        x += (sp.x + prop.side * (sp.hw + .16) - x) * Math.min(1, dt * 4);
        z += (sp.z + .05 - z) * Math.min(1, dt * 4);
        yawGoal = -prop.side * .4;
        hangPose(target, sp, prop, live ? beat : 0, live ? e : 0);
        face = prop.kind === "lean" ? "cool" : Math.floor(beat) % 4 === 0 ? "laugh" : "grin";
        if (canShout()) { prop = null; startShout(); }
        else if (newBeat && --prop.left <= 0) { prop = null; nextMove(); }
      }
    } else {
      if (newBeat) {
        moveLeft--;
        if (moveLeft <= 0) nextMove();
        else if (Math.random() < .08) face = any(["wink", "laugh", "cool"]);
      }
      if (mode === "dance" && !live) startIdle();
      else if (mode === "dance") {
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
      const nx = THREE.MathUtils.clamp(x + travel * dt, -edge, edge);
      const hit = kit && !calm ? obstacles().find((box) => inBox(box, nx, z) && !inBox(box, x, z)) : null;
      if (hit) bump(hit, Math.sign(travel));
      else {
        x = nx;
        if (Math.abs(x) >= edge) startMove(pickMove("slide"));
      }
    }
    // Dancing inside the kit (it just arrived round him)? Step out in front.
    if ((mode === "dance" || mode === "idle") && kit) {
      const box = obstacles().find((b) => inBox(b, x, z));
      if (box) goTo({ x, z: box.z1 + .08 }, false, "dance", true);
    }
    // His floor: the kit's (lower) floor near the kit, the dance floor away from it.
    const kz = kit ? (kit.cab.z0 + kit.cab.z1) / 2 : 0;
    const groundGoal = kit ? kit.floor * (1 - THREE.MathUtils.smoothstep(Math.abs(z - kz), 1, 2.5)) : 0;
    ground += (groundGoal - ground) * Math.min(1, dt * 5);

    // Ease into each pose (snappier for the robot and falls).
    if (first) { Object.keys(cur).forEach((key) => cur[key].copy(target[key])); first = false; }
    // (Holding the record in flight, his hands keep right with it.)
    const carrying = mode === "dj" && dj?.phase === "toss" && !!kit?.flyer;
    const rate = carrying ? 34 : mode === "fall" ? 18 : move === "robot" && mode === "dance" ? 26 : 13;
    const k = 1 - Math.exp(-dt * rate);
    Object.keys(cur).forEach((key) => cur[key].lerp(target[key], k));

    if (mode !== "dj") hop = 0;
    spinner.position.set(x, ground + hop, z);
    spinner.rotation.y = yaw;
    spinner.visible = mode !== "away";
    rig.setFace(face, clock);
    rig.pose(cur, spinner.quaternion);
  };

  return {
    group,
    update,
    trip,
    // For StageGL: speaker i's tilt (+ leans its top towards +x) and how hard
    // the cabinet is rocking (0 … 1).
    speakerTilt: (i) => tilts[i].a,
    cabBump: () => cabBump,
    // What he's saying (for his speech bubble), and where his head is; which
    // record he's pulling out of the shelf (−1: none).
    saying: () => speech,
    headWorld: (out) => { rig.head.updateWorldMatrix(true, false); return rig.head.localToWorld(out.set(.05, .17, 0)); },
    pulling: () => (dj && (dj.phase === "pull" || (dj.phase === "browse" && dj.t > 1.5)) ? dj.i : -1),
    peek: () => { if (!fall) goTo(peekSpot(), true, "peek"); },
    setOpacity: (a) => { rig.setOpacity(a, 0); group.visible = a > .002; },
    dispose: rig.dispose
  };
}
