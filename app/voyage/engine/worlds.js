import * as THREE from "three";
import { clamp, flare, glow, lerp, mesh, smooth } from "./kit";
import { HOME, along, key, plus } from "./flight";
import { WHEN, footOf } from "./pilot";
import { gloss, landingPad, metal } from "./props";
import { galaxy } from "./sky";
import { basketWorld, flexWorld, oceanWorld, resortWorld, yieldWorld } from "./planets";
import { mouth } from "./wormhole";
import { flyingSet } from "./tv";
import { raid } from "./raid";
import * as fight from "./raid";
import { after, projects } from "../content";

/*
  Work. Five small worlds, each missing one thing. We come down on each, climb
  out, leave it there, and watch what it does; then on to the next. But first
  we've got to get there: somebody else wants what we're carrying (raid.js).
*/

const R = 9, RISE = .42;
const SHIP = [1.75, .6, -1], YAW = 2.2, SOCKET = [-1.5, 0, 1.1];

// What we carry, about .3 across, standing on its base.
export const items = {
  drop: () => { const g = new THREE.Group(); g.add(mesh(new THREE.LatheGeometry([[0, 0], [.1, .02], [.155, .1], [.15, .19], [.09, .3], [.03, .4], [0, .46]].map(([x, y]) => new THREE.Vector2(x, y)), 32), new THREE.MeshPhysicalMaterial({ color: "#7fe4ff", roughness: .03, clearcoat: 1, envMapIntensity: 2, emissive: "#1f9fd8", emissiveIntensity: .8 }))); return g; },
  coin: () => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: "#ffcf62", metalness: 1, roughness: .2, emissive: "#a05a00", emissiveIntensity: .7, envMapIntensity: 1.6 }); g.add(mesh(new THREE.CylinderGeometry(.2, .2, .05, 40), m, [0, .2, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(.17, .014, 8, 40), glow("#fff0b8", 1.6), [0, .2, .026]), mesh(new THREE.TorusGeometry(.17, .014, 8, 40), glow("#fff0b8", 1.6), [0, .2, -.026])); return g; },
  paint: () => { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(.18, 32, 24), gloss("#ff1aa8", { emissive: "#ff1aa8", emissiveIntensity: .35 }), [0, .19, 0]), mesh(new THREE.TorusGeometry(.18, .025, 10, 40), gloss("#c6ff3d", { emissive: "#9be000", emissiveIntensity: .5 }), [0, .19, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(.05, .06, .08, 16), metal("#dfe7f5", 1, .15), [0, .39, 0]), mesh(new THREE.SphereGeometry(.03, 12, 8), glow("#14f0ff", 4), [0, .45, 0])); return g; },
  beacon: () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.03, .05, .5, 16), metal("#eef3ff", .3, .3), [0, .25, 0]), mesh(new THREE.CylinderGeometry(.1, .13, .06, 24), metal("#343c54"), [0, .03, 0]), mesh(new THREE.SphereGeometry(.09, 24, 16), glow("#ffb84a", 3.4), [0, .56, 0]), mesh(new THREE.TorusGeometry(.13, .012, 8, 32), glow("#ffffff", 2), [0, .56, 0], [Math.PI / 2, 0, 0])); return g; },
  basket: () => {
    const g = new THREE.Group(), cane = metal("#d9964a", .05, .6);
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.TorusGeometry(.13 + i * .014, .02, 8, 30), cane, [0, .03 + i * .037, 0], [Math.PI / 2, 0, i * .2]));
    g.add(mesh(new THREE.TorusGeometry(.18, .017, 8, 30, Math.PI), cane, [0, .18, 0]), mesh(new THREE.CylinderGeometry(.13, .12, .02, 24), cane, [0, .02, 0]));
    [["#e8322a", -.07, .03], ["#ff8a1f", .07, .02], ["#b6e03a", 0, -.07], ["#ffd83a", .0, .085]].forEach(([c, x, z]) => g.add(mesh(new THREE.SphereGeometry(.068, 20, 14), gloss(c, { roughness: .35 }), [x, .2, z])));
    return g;
  }
};

const STOPS = [
  { world: oceanWorld, item: "drop", accent: "#4fd8ff", at: [13, -3, -92], change: "flood", land: "bloop", carry: "drip" },
  { world: yieldWorld, item: "coin", accent: "#ffce5e", at: [-13, -1, -206], change: "grow", land: "coin", carry: "coin" },
  { world: flexWorld, item: "paint", accent: "#ff4fd0", at: [13, -4, -320], change: "paint", land: "boing", carry: "chirp" },
  { world: resortWorld, item: "beacon", accent: "#ffb84a", at: [-13, -2, -434], change: "online", land: "blip", carry: "chirp" },
  { world: basketWorld, item: "basket", accent: "#b6e03a", at: [13, -3, -548], change: "harvest", land: "thup", carry: "rustle" }
];
const BACK = -62;   // everything's this much further on than it was, to leave room for that
export const FROM = after(.012), TO = after(.945), STEP = (TO - FROM) / STOPS.length;

export function worlds(lights, exit) {
  const g = new THREE.Group(), sun = [-.55, .55, .62];
  const path = [key(0, HOME), key(fight.take[0], [0, HOME[1], -32]), key(fight.take[1], [0, HOME[1], -98])], shots = [], hold = [], parks = [], cues = [], gentle = [], takes = [];
  const stops = STOPS.map((s, i) => {
    const w = s.world(R, sun), o = [s.at[0], s.at[1], s.at[2] + BACK], a = FROM + i * STEP, at = (u) => a + u * STEP;
    w.position.set(o[0], o[1] - R - RISE, o[2]);
    const pad = landingPad(3.3, s.accent, SOCKET); pad.position.set(...o);
    // The case study, on a television that turns up once the planet's changed.
    const tv = flyingSet(projects[i].thumb, s.accent); tv.group.visible = false; g.add(tv.group);
    const item = items[s.item](); item.visible = false; g.add(w, pad, item);
    const p = (u, x, y, z, yaw, hover) => path.push(key(at(u), plus(o, [x, y, z]), yaw, hover));
    p(.1, 0, 6.6, 34, 0, 0); p(.17, 1.2, 4.6, 8, .5, .55); p(.23, SHIP[0], 2.4, SHIP[2], 1.7, 1); p(.283, ...SHIP, YAW, 1); p(.953, ...SHIP, YAW, 1); p(.99, SHIP[0] - .2, 2.9, SHIP[2] - .8, .9, 1); if (i < 4) p(1.035, 0, 5.4, -15, 0, .1); else path.push(key(after(.957), plus(o, [1, 5, -14]), 0, .1));
    const c = (u, x, y, z, lx, ly, lz) => shots.push([at(u), ...plus(o, [x, y, z]), ...plus(o, [lx, ly, lz])]);
    c(.18, -3.4, 3.6, 13, -2.4, 1.2, 0); c(.285, -2, 1.7, 6.6, -1.9, .75, 0); c(.355, -.55, 1.35, 2.9, .05, .66, 0); c(.45, -.7, 1.15, 2.9, .05, .5, 0); c(.54, -2, 1, 3.4, -1.75, .42, .5); c(.59, -2.1, 1, 3.4, -1.9, .44, .5); c(.69, -4, 6.4, 22, -7, -4.6, 0); c(.8, -5, 5.6, 20.5, -7, -4.4, 0); c(.885, -2.3, 2.1, 7.4, -1.9, .9, 0); c(.95, -2.2, 2.6, 9, -2, 1.3, -1); c(1.02, -1.4, 4.2, 9, -.5, 3.8, -14);
    hold.push([at(.115), at(.24), at(.975), at(1.06)]); parks.push([at(.283), at(.953)]); gentle.push([at(WHEN.walk[0]), at(WHEN.walk[1]), 4.6], [at(WHEN.back[0]), at(WHEN.back[1]), 4.4], [at(WHEN.set[0] - .01), at(WHEN.done + .02), 2], [at(.66), at(.79), 5]); takes.push([at(.289), at(.4585), 5.8], [at(.8285), at(.957), 5.6]);
    [[.16, "retro"], [.281, "touchdown"], [.293, "hatch", .336], [.31, "ladder", .331], [.4595, "locker"], [.47, s.carry], [.556, "lower"], [.583, "place"], [.592, s.change], [.655, "tvOn"], [.9255, "hatchShut", .953], [.931, "ladderUp", .949], [.955, "ignite"], [.985, "whoosh"]].forEach(([u, name, back]) => cues.push({ at: at(u), name, back: back && at(back) }));
    const ship = plus(o, SHIP), foot = footOf(ship, YAW), v = (x, y, z) => new THREE.Vector3(...plus(o, [x, y, z]));
    return { ...s, at: o, w, pad, item, tv, a, grow: 0, legs: { foot, a: v(.5, 0, 1), b: v(-1.02, 0, 1.16), socket: v(...SOCKET), rest: v(SOCKET[0], .17, SOCKET[2]), item } };
  });
  path.push(key(after(.978), [3, -1, -630 + BACK]), key(1, [HOME[0], HOME[1], -712 + HOME[2] + BACK]));
  const spot = new Float32Array(5), battle = raid((s) => { along(path, fight.at(s), spot); return new THREE.Vector3(spot[0], spot[1], spot[2]); }, sun); g.add(battle.group);
  takes.unshift(fight.take); cues.push(...battle.cues);
  const door = exit(-721.5 + BACK, "#ffb36b"); g.add(door);
  const far = galaxy({ radius: 80, count: 16000, inner: "#d9fff4", outer: "#4f8cff", spark: "#ffd36b", twist: 7 }); far.position.set(-150, 70, -850); far.rotation.set(1.1, 0, .5);
  const star = flare("#fff1d6", 110, 1.2, .5); star.position.set(-190, 150, 60); g.add(far, star);
  lights(g, sun, "#fff2df", 3.4, "#7fc4ff", "#3a2a5a", .8);
  const ray = new THREE.Ray(), ball = new THREE.Sphere(), hit = new THREE.Vector3();
  const uOf = (s, t) => (t - s.a) / STEP, from = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const watching = (raycaster, t) => { const i = clamp(Math.floor((t - FROM) / STEP), 0, 4), s = stops[i], u = uOf(s, t); return s.tv.group.visible && u > .68 && u < .81 && raycaster.intersectObject(s.tv.face).length ? i : -1; };
  return {
    group: g, door, shift: BACK, film: battle.film, room: battle.room, heart: battle.heart, push: battle.push, blades: battle.hum, shake: battle.shake, movers: battle.movers, rush: battle.rush, flash: battle.flash, sharp: battle.sharp, clock: (t) => (battle.on(t) ? fight.seconds(t) : null),
    nebula: { a: "#0e4a6b", b: "#2d5ad0", c: "#7dffd8", seed: 23.4, density: .5 }, env: 1.15,
    grade: { lift: [.004, .012, .026], gain: [1, 1.01, 1.02], sat: 1.08, con: .16 }, span: () => 5.5,
    // The pad under us mirrors while we're down on it, and not in the wide shots where nobody would see.
    mirror: (t) => { if (battle.on(t)) return battle.mirror(t); const s = stops[clamp(Math.floor((t - FROM) / STEP), 0, 4)], u = uOf(s, t); return (u > .15 && u < .64) || (u > .82 && u < 1.05) ? s.at[1] + .004 : undefined; },
    path, shots, hold, parks, cues, gentle, takes, catch: after(.985),
    focus: (t) => { const s = stops[clamp(Math.floor((t - FROM) / STEP), 0, 4)]; return s.at[0] - .3; },
    update(t, time, { camera, play }) {
      battle.update(t, time);
      far.rotation.z = .5 + time * .01;
      stops.forEach((s) => {
        const d = camera.position.z - s.at[2]; s.w.visible = s.pad.visible = d > -40 && d < 190 && !battle.cut(t); if (!s.w.visible) return;
        const u = uOf(s, t); s.grow = smooth(.587, .77, u) * .5 + clamp((u - .587) / .185) * .5;
        s.w.uniforms.uGrow.value = s.grow; s.w.update(time);
        s.w.drops.update(time, (q) => play?.(s.land, { at: q.n }));
        const come = smooth(.625, .69, u) * (1 - smooth(.796, .824, u)); s.tv.group.visible = come > .002;
        if (s.tv.group.visible) {
          // Up and to the left of the planet as this shot frames it; over the top of it on a phone.
          const n = clamp((1.35 - camera.aspect) / .8), p = s.tv.group.position; from.set(-4.5, 6, 21.2); look.set(lerp(-7, -1.3, n), -4.5, 0).sub(from).normalize(); right.crossVectors(look, up.set(0, 1, 0)).normalize(); up.crossVectors(right, look);
          p.set(...s.at).add(from).addScaledVector(look, 14).addScaledVector(right, lerp(-6.6, -1.5, n)).addScaledVector(up, lerp(1.95, 2.7, n) - (1 - come) * 9 + Math.sin(time * 1.1) * .1);
          s.tv.group.scale.setScalar(lerp(1.36, .86, n) * (.3 + come * .7)); s.tv.group.quaternion.copy(camera.quaternion); s.tv.group.rotateY(lerp(.2, 0, n) + Math.sin(time * .7) * .05 + (1 - come) * 2.4); s.tv.group.rotateZ(Math.sin(time * .9) * .03); s.tv.set(clamp((u - .665) / .045) * smooth(.82, .8, u), time, lerp(1.12, .95, n));
        }
        s.pad.update(time, smooth(.05, .17, u) * (1 - smooth(.583, .596, u)), smooth(.583, .594, u));
      });
    },
    act(t, time, { ship, pilot, play }) {
      if (battle.act(t, time, { ship, pilot, play })) return stops.forEach((q) => { q.item.visible = false; });
      const s = stops[clamp(Math.floor((t - FROM) / STEP), 0, 4)], u = uOf(s, t);
      stops.forEach((q) => { if (q !== s) q.item.visible = uOf(q, t) > 1; });
      ship.hatch(smooth(...WHEN.open, u) * (1 - smooth(...WHEN.shut, u)), time); ship.steps(smooth(.31, .333, u) * (1 - smooth(.93, .95, u)));
      pilot.errand(u, s.legs, ship.group, time, play); if (u > WHEN.set[1]) { s.item.visible = true; s.item.position.copy(s.legs.rest); }
      s.item.rotation.y = time * .8 * smooth(.585, .63, u);
    },
    // Let one fall where someone's pointed, if the planet there has changed.
    over: (raycaster, t) => watching(raycaster, t) >= 0,
    tap(raycaster, t, time, play) {
      const film = watching(raycaster, t); if (film >= 0) return { open: film };
      const s = stops[clamp(Math.floor((t - FROM) / STEP), 0, 4)], u = uOf(s, t);
      if (u < .6 || u > .97) return false;
      ray.copy(raycaster.ray); ball.set(s.w.position, R * 1.01);
      if (!ray.intersectSphere(ball, hit)) return false;
      hit.sub(s.w.position); s.w.drops.drop(hit, time); play?.("fall"); return true;
    }
  };
}
export { lerp };
