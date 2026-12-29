import * as THREE from "three";
import { boxes, PX } from "./art";

/*
  Player 1: the orange guy, rebuilt out of cubes.

  There's only ever one of him. Seen side-on through the 8-bit lens his cubes
  line up with the pixels and he reads as a sprite; when the camera swings
  round, he was solid all along. In 8-bit he moves in steps, like a sprite with
  a handful of frames, and he smooths out as the bits go up.
*/

const SKIN = "#ff8a2a";
const SKIN_DARK = "#e06a14";
const CAP = "#37e0ee";
const CAP_DARK = "#189fc0";
const JACKET = "#ff4f8f";
const JACKET_DARK = "#c92a6d";
const TROUSERS = "#5a35c4";
const SHOE = "#fff3dc";
const INK = "#1b1440";

export function createPlayer() {
  const root = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const geometries = [];
  const part = (parent, x, y, z, list) => {
    const pivot = new THREE.Group();
    pivot.position.set(x * PX, y * PX, z * PX);
    const geometry = boxes(list);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    pivot.add(mesh);
    parent.add(pivot);
    return pivot;
  };

  // Everything above the feet squashes and stretches together.
  const body = new THREE.Group();
  root.add(body);
  const leg = (z) => part(body, 0, 8, z, [
    [-2, -6, -2, 4, 6, 4, TROUSERS],
    [-2, -8, -2, 6, 2, 4, SHOE],
    [-2, -8, -2, 6, 1, 4, "#d9b98e"]
  ]);
  const legBack = leg(-2.5);
  const legFront = leg(2.5);
  const torso = part(body, 0, 8, 0, [
    [-4, 0, -4, 8, 8, 8, JACKET],
    [-4, 0, -4, 8, 1, 8, JACKET_DARK],
    [3.4, 1, -1, 1, 7, 2, "#fff3dc"],
    [-4.4, 5, -4.4, 8.8, 1, 8.8, "#ffd84d"]
  ]);
  const arm = (z) => part(torso, 0, 7, z, [
    [-1.5, -6, -1.5, 3, 7, 3, JACKET_DARK],
    [-1.5, -8, -1.5, 3, 2, 3, SKIN]
  ]);
  const armBack = arm(-5.4);
  const armFront = arm(5.4);
  const head = part(torso, 0, 8, 0, [
    [-5, 0, -5, 10, 9, 10, SKIN],
    [-5, 0, -5, 10, 1, 10, SKIN_DARK],
    // Eyes that wrap the front corners, so he has a face from the side too.
    [2.2, 3, -5.3, 3.1, 4, 2.6, "#fff6e6"],
    [2.2, 3, 2.7, 3.1, 4, 2.6, "#fff6e6"],
    [3.6, 3, -5.5, 2, 3, 2, INK],
    [3.6, 3, 3.5, 2, 3, 2, INK],
    [4.4, 1, -2, .9, 1, 4, INK]
  ]);
  const cap = part(head, 0, 8, 0, [
    [-5.6, 0, -5.6, 11.2, 3, 11.2, CAP],
    [-4, 3, -4, 8, 1, 8, CAP],
    [4, 0, -5, 6, 1, 10, CAP_DARK],
    [-5.7, 0, -5.7, 11.4, 1, 11.4, CAP_DARK]
  ]);

  const swing = (value, smooth) => smooth ? value : Math.round(value / .45) * .45;

  let facing = 0;
  let stride = 0;
  let still = 0;
  let squash = 0;
  /*
    state: vx (tiles/s), air (bool), vy (sign only), face (yaw to turn to),
    cheer (bool), smooth (0 in 8-bit … 1), time
  */
  const update = (dt, { vx, air, face, cheer, smooth, time }) => {
    const speed = Math.abs(vx);
    const fluid = smooth > .5;
    stride += Math.min(speed, 15) * dt * 1.45;
    still = speed > .4 || air ? 0 : still + dt;
    // Turning round: a flip in 8-bit, a turn in 3D.
    if (fluid) {
      const gap = Math.atan2(Math.sin(face - facing), Math.cos(face - facing));
      facing += gap * (1 - Math.exp(-dt * 9));
    } else facing = face;
    root.rotation.y = facing;

    const t = fluid ? time : Math.floor(time * 8) / 8;
    const s = fluid ? stride : Math.floor(stride * 2) / 2;
    let legA = 0;
    let armA = 0;
    let armB = 0;
    let lean = 0;
    let lift = 0;
    let nod = 0;
    if (cheer) {
      armA = armB = Math.PI * .94 + Math.sin(t * 14) * .18;
      lift = Math.abs(Math.sin(t * 7)) * 2.6;
      nod = Math.sin(t * 7) * .12;
    } else if (air) {
      legA = .85;
      armA = 2.5;
      armB = -.7;
      lean = -.06;
    } else if (speed > .4) {
      const reach = Math.min(1, speed / 6);
      legA = Math.sin(s) * .95 * reach;
      armA = -Math.sin(s) * 1.05 * reach;
      armB = -armA;
      lift = Math.abs(Math.cos(s)) * 1.6 * reach;
      lean = -.13 * reach;
    } else {
      // Standing about: breathing, then a foot tap and a wave if left alone.
      lift = Math.sin(t * 3.2) > 0 ? .6 : 0;
      if (still > 3.5) {
        const wave = Math.sin(t * 9);
        armA = 2.55 + wave * .35;
        nod = .1;
      }
    }
    legFront.rotation.z = swing(legA, fluid);
    legBack.rotation.z = swing(-legA, fluid);
    armFront.rotation.z = swing(armA, fluid);
    armBack.rotation.z = swing(armB, fluid);
    torso.rotation.z = fluid ? lean : 0;
    head.rotation.z = fluid ? nod - lean * .6 : 0;
    cap.rotation.z = air && fluid ? .14 : 0;
    cap.position.y = (8 + (air ? 1 : 0)) * PX;
    torso.position.y = (8 + (fluid ? lift : Math.round(lift))) * PX;
    squash *= Math.exp(-dt * 11);
    const flat = fluid ? squash : Math.round(squash * 4) / 4;
    body.scale.set(1 + flat * .28, 1 - flat * .3, 1 + flat * .28);
  };

  return {
    root,
    update,
    land: (k = 1) => { squash = Math.min(1, k); },
    dispose: () => { geometries.forEach((g) => g.dispose()); material.dispose(); }
  };
}
