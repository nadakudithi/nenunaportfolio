import * as THREE from "three";
import { solid, toonSet } from "./toon";

/*
  A fighter: fifteen bones placed each frame from a pose. A pose says where the
  hips, chest, hands and feet are (in metres, facing +z, his right is -x);
  elbows and knees are solved. Poses blend, so a fight is a list of keys.
*/

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const L = { hip: .1, thigh: .46, shin: .44, shoulder: .215, upper: .3, fore: .28 };

// p hips, c chest (between the shoulders), t chest turn, w hip turn, hands,
// feet (ankles), k head [turn, tilt], a foot pitch [l, r], o open hands,
// e elbows out [l, r].
const BASE = { p: [0, .9, 0], c: [0, 1.37, .09], t: -.55, w: -.25, l: [.1, 1.42, .4], r: [-.13, 1.35, .27], fl: [.13, .08, .3], fr: [-.17, .08, -.28], k: [0, 0], a: [0, .25], o: 0, e: [.2, .25] };
const pose = (over) => ({ ...BASE, ...over });
export const POSES = {
  guard: BASE,
  stand: pose({ p: [0, .975, 0], c: [0, 1.455, .01], t: 0, w: 0, l: [.27, .93, .06], r: [-.27, .93, .06], fl: [.12, .08, .02], fr: [-.12, .08, 0], a: [0, 0], e: [.4, .4] }),
  lapels: pose({ p: [0, .97, 0], c: [0, 1.45, .02], t: 0, w: 0, l: [.085, 1.26, .23], r: [-.085, 1.26, .23], fl: [.17, .08, .02], fr: [-.17, .08, 0], k: [0, -.1], a: [0, 0], e: [.95, .95] }),
  walkL: pose({ p: [0, .95, 0], c: [0, 1.43, .05], t: .2, w: -.15, l: [.25, .98, -.16], r: [-.25, 1.02, .24], fl: [.09, .1, .3], fr: [-.09, .16, -.32], a: [-.2, .7], e: [.4, .4] }),
  walkR: pose({ p: [0, .95, 0], c: [0, 1.43, .05], t: -.2, w: .15, l: [.25, 1.02, .24], r: [-.25, .98, -.16], fl: [.09, .16, -.32], fr: [-.09, .1, .3], a: [.7, -.2], e: [.4, .4] }),
  jab: pose({ p: [0, .88, .06], c: [.02, 1.36, .2], t: -.95, w: -.45, l: [.03, 1.45, .8], r: [-.1, 1.38, .3], a: [0, .5] }),
  windup: pose({ p: [0, .86, -.1], c: [-.02, 1.33, -.05], t: -1.15, w: -.7, l: [.14, 1.4, .42], r: [-.36, 1.3, -.34], a: [0, 0], e: [.2, .8] }),
  cross: pose({ p: [0, .86, .14], c: [0, 1.33, .32], t: .8, w: .55, l: [.2, 1.38, .3], r: [-.02, 1.45, .92], fl: [.13, .08, .38], fr: [-.15, .12, -.34], a: [0, .85], e: [.2, .7] }),
  dip: pose({ p: [0, .7, .02], c: [-.05, 1.12, .2], t: -.9, w: -.4, l: [.12, 1.28, .45], r: [-.28, .82, .12], k: [0, -.2], e: [.2, .4] }),
  upper: pose({ p: [0, .97, .1], c: [0, 1.45, .12], t: .75, w: .5, l: [.26, 1.15, .1], r: [-.02, 1.98, .42], k: [0, -.35], a: [.2, .9], e: [.4, .3] }),
  chamber: pose({ p: [0, .92, 0], c: [.02, 1.36, -.12], t: -.9, w: .3, l: [.16, 1.42, .34], r: [-.18, 1.3, .2], fr: [-.12, .78, .34], fl: [.1, .08, .02], a: [0, .3] }),
  kick: pose({ p: [0, .93, .04], c: [.04, 1.24, -.3], t: -1.2, w: 1.1, l: [.24, 1.4, .1], r: [-.34, 1.05, -.42], fr: [-.02, 1.34, .88], fl: [.08, .1, 0], k: [.3, 0], a: [.2, -.5], e: [.4, .6] }),
  flykick: pose({ p: [0, .95, 0], c: [0, 1.3, -.28], t: -.8, w: .4, l: [.3, 1.36, .1], r: [-.42, 1.2, -.3], fr: [-.04, .98, .9], fl: [.1, .66, .1], k: [.2, -.1], a: [.9, -.4], e: [.6, .6] }),
  block: pose({ p: [0, .82, -.06], c: [0, 1.27, .04], t: -.15, w: -.1, l: [-.07, 1.5, .3], r: [.07, 1.42, .33], k: [0, .25], e: [.55, .55] }),
  duck: pose({ p: [0, .6, -.08], c: [0, 1, .2], t: -.4, l: [.12, 1.2, .42], r: [-.12, 1.14, .36], k: [0, -.25] }),
  headhit: pose({ p: [0, .9, -.08], c: [0, 1.33, -.24], t: .4, w: .1, l: [.34, 1.3, .2], r: [-.36, 1.2, .12], k: [.5, -.6], a: [0, .1], e: [.6, .6] }),
  guthit: pose({ p: [0, .88, -.24], c: [0, 1.25, .14], t: 0, w: 0, l: [.2, 1.08, .5], r: [-.2, 1.04, .48], k: [0, .55], a: [0, 0], e: [.5, .5] }),
  fly: pose({ p: [0, .95, 0], c: [0, 1.4, -.12], t: .1, w: 0, l: [.3, 1.62, .46], r: [-.32, 1.5, .5], fl: [.13, .5, .62], fr: [-.13, .36, .5], k: [0, .3], a: [.3, .4], o: 1, e: [.6, .6] }),
  dive: pose({ p: [0, .95, 0], c: [0, 1.43, .1], t: .5, w: .2, l: [.28, 1.1, -.15], r: [-.08, 1.98, .28], fl: [.1, .16, -.1], fr: [-.1, .3, -.3], k: [0, -.7], a: [1.1, 1.1] }),
  lie: pose({ p: [0, .95, 0], c: [0, 1.41, -.02], t: 0, w: 0, l: [.5, 1.16, -.06], r: [-.52, 1.3, -.06], fl: [.17, .1, .02], fr: [-.2, .2, .24], k: [.5, 0], a: [.6, .3], o: 1, e: [1, 1] }),
  crouch: pose({ p: [0, .46, -.02], c: [0, .83, .27], t: .3, w: .1, l: [.5, .92, -.22], r: [-.14, .1, .5], fl: [.17, .08, .34], fr: [-.24, .08, -.22], k: [0, -.4], a: [0, .7], e: [1, .5] }),
  raise: pose({ p: [0, .97, -.03], c: [0, 1.46, -.09], t: 0, w: 0, l: [.1, 1.98, -.06], r: [-.1, 1.98, -.06], fl: [.2, .08, .16], fr: [-.2, .08, -.16], k: [0, -.25], e: [.9, .9] }),
  slam: pose({ p: [0, .7, .1], c: [0, 1.05, .42], t: 0, w: 0, l: [.08, .52, .82], r: [-.08, .52, .82], fl: [.22, .08, .34], fr: [-.22, .08, -.28], k: [0, -.2], a: [0, .5], e: [.8, .8] }),
  sweep: pose({ p: [0, .88, .06], c: [0, 1.33, .15], t: 1, w: .5, l: [.3, 1.3, .2], r: [.34, 1.3, .62], a: [0, .6], e: [.4, .9] }),
  cast: pose({ p: [0, .88, .02], c: [0, 1.36, .06], t: .2, w: 0, l: [.13, 1.42, .66], r: [-.13, 1.42, .66], o: 1, e: [.6, .6] }),
  power: pose({ p: [0, .9, 0], c: [0, 1.4, -.05], t: 0, w: 0, l: [.36, 1.02, .02], r: [-.36, 1.02, .02], fl: [.25, .08, .06], fr: [-.25, .08, -.04], k: [0, -.35], a: [0, 0], e: [.9, .9] }),
  tired: pose({ p: [0, .84, -.1], c: [0, 1.18, .2], t: 0, w: 0, l: [.17, .6, .3], r: [-.17, .6, .22], fl: [.17, .08, .16], fr: [-.17, .08, -.08], k: [0, .3], a: [0, 0], e: [.8, .8] }),
  offer: pose({ p: [0, .96, .02], c: [0, 1.44, .07], t: .3, w: .1, l: [.27, .94, .04], r: [-.05, 1.16, .56], fl: [.12, .08, -.06], fr: [-.12, .08, .16], k: [0, 0], a: [.1, 0], o: 1, e: [.4, .2] }),
  slump: pose({ p: [0, .42, -.05], c: [0, .82, .12], t: 0, w: 0, l: [.28, .3, .26], r: [-.28, .28, .22], fl: [.16, .08, -.34], fr: [-.16, .08, -.34], k: [0, .7], a: [1.2, 1.2], o: 1, e: [.6, .6] })
};
const FIELDS = [["p", 3], ["c", 3], ["t", 1], ["w", 1], ["l", 3], ["r", 3], ["fl", 3], ["fr", 3], ["k", 2], ["a", 2], ["o", 1], ["e", 2]];
const pack = (q) => Float32Array.from(FIELDS.flatMap(([f, n]) => (n === 1 ? [q[f]] : q[f])));
const PACKED = Object.fromEntries(Object.entries(POSES).map(([name, q]) => [name, pack(q)]));
const AT = {};
FIELDS.reduce((o, [f, n]) => { AT[f] = o; return o + n; }, 0);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const EASE = {
  io: (u) => u * u * (3 - 2 * u),
  in: (u) => u * u * u,
  out: (u) => 1 - (1 - u) ** 3,
  snap: (u) => (u < .55 ? .1 * (u / .55) ** 2 : 1 - .9 * (1 - (u - .55) / .45) ** 3),
  lin: (u) => u
};

// Fill a track in: each key keeps whatever it doesn't mention from the last.
const ROOT = { x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, s: 1 };
export function track(keys) {
  let last = { ...ROOT, pose: "guard" };
  return keys.map(([t, name, over = {}]) => {
    const { h = 0, e = "io", run = 0, ...rest } = over;
    last = { ...last, ...rest, pose: name || last.pose };
    return { ...last, t, h, e, run };
  });
}

// Where a fighter is at time t: his place, and a blended pose.
export function sample(keys, t, out) {
  let i = 0;
  while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t)) : 0;
  const k = EASE[b.e](u);
  for (const f in ROOT) out[f] = a[f] + (b[f] - a[f]) * k;
  out.y += 4 * b.h * u * (1 - u);
  const pa = PACKED[a.pose], pb = PACKED[b.pose];
  for (let n = 0; n < pa.length; n++) out.pose[n] = pa[n] + (pb[n] - pa[n]) * k;
  if (b.run) {
    const step = .5 + .5 * Math.sin(u * b.run * Math.PI * 2);
    const w = clamp(Math.min(u, 1 - u) * 8);
    const lift = Math.abs(Math.cos(u * b.run * Math.PI * 2)) * .05;
    for (let n = 0; n < pa.length; n++) out.pose[n] += (PACKED.walkL[n] + (PACKED.walkR[n] - PACKED.walkL[n]) * step - out.pose[n]) * w;
    out.pose[AT.p + 1] += lift * w;
  }
  return out;
}
export const blank = () => ({ ...ROOT, pose: new Float32Array(PACKED.guard) });

const basisM = new THREE.Matrix4();
const X = V(), Y = V(), Z = V();
// Aim a bone: its +y along `y`, its +z as near `z` as that allows.
const aim = (bone, at, y, z) => {
  Y.copy(y).normalize();
  X.crossVectors(Y, z);
  if (X.lengthSq() < 1e-6) X.set(1, 0, 0);
  X.normalize();
  Z.crossVectors(X, Y);
  bone.position.copy(at);
  bone.quaternion.setFromRotationMatrix(basisM.makeBasis(X, Y, Z));
};
const dir = V(), bendV = V();
const solve = (a, target, l1, l2, hint, mid) => {
  dir.subVectors(target, a);
  let d = dir.length();
  const max = (l1 + l2) * .999;
  if (d > max) { target.copy(a).addScaledVector(dir, max / d); d = max; }
  dir.normalize();
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d || 1);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  bendV.copy(hint).addScaledVector(dir, -hint.dot(dir));
  if (bendV.lengthSq() < 1e-6) bendV.set(0, 0, 1);
  bendV.normalize();
  mid.copy(a).addScaledVector(dir, along).addScaledVector(bendV, off);
};

export const BONES = ["pelvis", "belly", "chest", "head", "upperL", "upperR", "foreL", "foreR", "handL", "handR", "openL", "openR", "thighL", "thighR", "shinL", "shinR", "footL", "footR"];

/*
  shapes: a geometry for any of the bones above. Limbs are modelled hanging
  from the joint along -y; the chest hangs from the shoulder line; the head
  sits up from the neck.
*/
export function createFighter(shapes, { line = .0085, headTurn = 0 } = {}) {
  const set = toonSet({ line });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const bones = {};
  BONES.forEach((name) => {
    const bone = bones[name] = new THREE.Group();
    if (shapes[name]) bone.add(solid(shapes[name], set));
    body.add(bone);
  });
  const now = blank();
  const pelvis = V(), chest = V(), spine = V(), neck = V(), a = V(), b = V(), mid = V(), hint = V(), fwd = V(), side = V(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const lastPos = V(), wind = V(), want = V();
  let fresh = true;

  const place = (state, time, calm = false) => {
    const P = state.pose;
    const get = (v, f) => v.set(P[AT[f]], P[AT[f] + 1], P[AT[f] + 2]);
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(0, state.ry, 0);
    root.scale.setScalar(state.s);
    // Tumble about the hips.
    body.rotation.set(state.rx, 0, state.rz);
    body.position.set(0, .95, 0).sub(a.set(0, .95, 0).applyEuler(body.rotation));

    const breathe = calm ? 0 : Math.sin(time * 2.6) * .009;
    get(pelvis, "p"); pelvis.y += breathe;
    get(chest, "c"); chest.y += breathe * 1.8;
    const turn = P[AT.t], hips = P[AT.w];
    spine.subVectors(chest, pelvis);

    fwd.set(Math.sin(hips), 0, Math.cos(hips));
    aim(bones.pelvis, pelvis, a.copy(spine).normalize().lerp(UP, .6), fwd);
    fwd.set(Math.sin((hips + turn) / 2), 0, Math.cos((hips + turn) / 2));
    aim(bones.belly, pelvis, spine, fwd);
    fwd.set(Math.sin(turn), 0, Math.cos(turn));
    aim(bones.chest, chest, spine, fwd);

    neck.set(0, .05, 0).applyQuaternion(bones.chest.quaternion).add(chest);
    bones.head.position.copy(neck);
    bones.head.quaternion.copy(bones.chest.quaternion).slerp(q.identity(), .75);
    bones.head.quaternion.multiply(q.setFromEuler(e.set(P[AT.k + 1], P[AT.k] + headTurn, 0, "YXZ")));

    ["L", "R"].forEach((sideName, i) => {
      const s = i ? -1 : 1;
      // Arm
      a.set(s * L.shoulder, 0, 0).applyQuaternion(bones.chest.quaternion).add(chest);
      get(b, i ? "r" : "l"); b.y += breathe * 1.5;
      const out = P[AT.e + i];
      hint.set(s * (.35 + out), -1 + out * .75, -.35).applyQuaternion(bones.chest.quaternion);
      solve(a, b, L.upper, L.fore, hint, mid);
      const upper = bones["upper" + sideName], fore = bones["fore" + sideName];
      side.subVectors(a, mid);
      aim(upper, a, side, fwd);
      side.subVectors(mid, b);
      aim(fore, mid, side, fwd);
      const open = P[AT.o] > .5;
      const hand = bones["hand" + sideName], palm = bones["open" + sideName];
      const showOpen = open && !!shapes["open" + sideName];
      hand.visible = !showOpen; palm.visible = showOpen;
      hand.position.copy(b); hand.quaternion.copy(fore.quaternion);
      palm.position.copy(b); palm.quaternion.copy(fore.quaternion);
      // Leg
      a.set(s * L.hip, -.04, 0).applyQuaternion(bones.pelvis.quaternion).add(pelvis);
      get(b, i ? "fr" : "fl");
      hint.set(s * .22 + Math.sin(hips) * .6, .12, 1);
      solve(a, b, L.thigh, L.shin, hint, mid);
      side.subVectors(a, mid);
      aim(bones["thigh" + sideName], a, side, hint);
      side.subVectors(mid, b);
      aim(bones["shin" + sideName], mid, side, hint);
      const foot = bones["foot" + sideName];
      foot.position.copy(b);
      foot.quaternion.setFromEuler(e.set(P[AT.a + i], s * .22 + hips * .5, 0, "YXZ"));
    });

    // Cloth trails the way he came. (Measured in the body's own space.)
    want.copy(root.position).sub(lastPos);
    lastPos.copy(root.position);
    if (fresh || want.length() > 2) { want.set(0, 0, 0); fresh = false; }
    want.multiplyScalar(-3.4).clampLength(0, .34);
    want.y = Math.max(-.05, want.y * 1.2);
    want.applyAxisAngle(UP, -state.ry);
    wind.lerp(want, .16);
    set.own.uWind.value.copy(wind);
    set.own.uFlap.value = calm ? 0 : 1;
  };

  const point = V();
  return {
    root, body, bones, set, now, place,
    // A bone's place in the world (offset in the bone's own space).
    at: (name, x = 0, y = 0, z = 0) => { root.updateMatrixWorld(true); return bones[name].localToWorld(point.set(x, y, z)).clone(); },
    settle: () => { fresh = true; wind.set(0, 0, 0); },
    dispose: () => { Object.values(shapes).forEach((g) => g.dispose()); set.fill.dispose(); set.line.dispose(); set.cast.dispose(); }
  };
}
