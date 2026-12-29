import { HOME, along, key } from "./flight";
import { smooth } from "./kit";
import { raid } from "./raid";
import * as fight from "./raid";
import * as THREE from "three";
import { HOMELEN, PORT } from "../content";

/*
  The launch, with company. Everything up to here is the launch as it always was
  (hello, in stories.js), which only knows its own times, so they're squeezed to
  make room; then, with the station still behind us, the raid (raid.js), and what's
  left of the wing smokes all the way to the wormhole. ?raid=work puts the fight
  back where it used to be, at the start of Work.
*/
export function takeoff(stop, far) {
  const u = (t) => t / PORT, k = (t) => t * PORT, [FROM, TO] = fight.take, at = (n) => n / HOMELEN, g = stop.group, sun = g.userData.sun.userData.from.toArray();
  const path = [...stop.path.filter(([t]) => t < .88).map(([t, ...r]) => [k(t), ...r]), key(FROM, [0, -.3, -114]), key(TO, [0, -.6, -164]), key(at(HOMELEN - 1.1), [0, HOME[1], -232]), key(1, [HOME[0], HOME[1], far + 9.54 + HOME[2]])];
  // The camera comes round after her in one long turn as she goes by.
  const swing = [[.735, -6.2, 1.2, -29, .2, .2, -21], [.765, -6.4, 1.7, -37, .4, .4, -37.5], [.795, -5.2, 1.9, -47, .3, .6, -57]], shots = [...stop.shots.filter(([t]) => t < .72), ...swing, ...stop.shots.filter(([t]) => t > .82)].map(([t, ...r]) => [k(t), ...r]);
  const look = new Float32Array(6), here = new Float32Array(5), point = new THREE.Vector3();   // (on a phone, keep the ship in the middle of it)
  const spot = new Float32Array(5), battle = raid((s) => { along(path, fight.at(s), spot); return new THREE.Vector3(spot[0], spot[1], spot[2]); }, sun);
  // Out of sight while we're somewhere else entirely; the lamps stay, or everything would have to be lit again from scratch.
  const props = [], sort = (o) => { let lamp = false; o.traverse((q) => { lamp ||= q.isLight; }); if (o.isLight) return; if (lamp) o.children.forEach(sort); else props.push([o, true]); }; g.children.filter((o) => o !== stop.door).forEach(sort); g.add(battle.group);
  let gone = false; const leave = (cut) => { if (cut === gone) return; gone = cut; props.forEach((p) => { if (cut) { p[1] = p[0].visible; p[0].visible = false; } else p[0].visible = p[1]; }); };
  const past = (f) => (t) => f?.(u(t)), ours = (name, or) => (t) => (battle.on(t) ? battle[name](t) : or?.(t));
  return {
    ...stop, life: "home", sees: 180, path, shots, film: battle.film, hold: stop.hold.map((h) => h.map(k)), parks: stop.parks.map((h) => h.map(k)), gentle: stop.gentle.map(([a, b, s]) => [k(a), k(b), s]), takes: [...stop.takes.map(([a, b, s]) => [k(a), k(b), s]), fight.take],
    cues: [...stop.cues.map((c) => ({ ...c, at: k(c.at), back: c.back && k(c.back) })), ...battle.cues], catch: at(HOMELEN - .75),
    rooms: [{ ...stop.room, t: k(stop.room.t), inside: past(stop.room.inside) }, battle.room], lively: (t) => !battle.cut(t) && (u(t) < .2 || u(t) > .7),
    mirror: ours("mirror", past(stop.mirror)), span: (t) => (battle.on(t) ? 5.5 : stop.span(u(t))), radius: (t) => (battle.on(t) ? .7 : stop.radius(u(t))), focus: (t) => { const x = u(t); if (x < .63) return stop.focus(x); const [, , , , e, f] = along(shots, t, look), [i, j, l] = along(path, t, here), w = smooth(.63, .67, x); return point.set(i * w, e + (j - e) * w, f + (l - f) * w); }, brisk: (t) => (u(t) > .68 ? 40 : undefined), heart: battle.heart, blades: battle.hum, flash: battle.flash,
    movers: (t) => (battle.on(t) ? battle.movers() : null), rush: ours("rush"), push: ours("push", () => null), shake: ours("shake", () => 0), sharp: ours("sharp", () => null), clock: (t) => (battle.on(t) ? fight.clock(t) : null),
    // How the wing is.
    hurt: (t) => { const s = fight.seconds(t); return t >= TO ? 1 : !battle.on(t) || s < 4.79 || (s > 22.5 && s < 53) ? 0 : s > 53 ? 1 : .7; },
    update(t, time, more) { const cut = battle.cut(t); leave(cut); if (!cut) stop.update(u(t), time, more); battle.update(t, time); },
    act(t, time, who) { if (!battle.act(t, time, who)) stop.act(u(t), time, who); }
  };
}
