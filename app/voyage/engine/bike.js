import * as THREE from "three";
import { bake } from "./bake";
import { NOISE, T, col, flare, glow, loft, mesh, swarm } from "./kit";
import { block, gloss, metal } from "./props";
import { throws } from "./surface";

/*
  The motorbike, after the one in Harsha's photo: a blue scrambler with a lime
  stripe, silver on the tank, a round headlamp, wire wheels with knobbly tyres
  and a helmet bag strapped on behind. Built to the suit's measure (he's about
  one unit tall), facing -z, with the road at y 0.
*/
export const REAR = .4, FRONT = -.42, WHEEL = .192;             // the axles, and how big the wheels are
export const SEATED = { hips: [.47, .1], feet: [[.13, .06], [.13, .06]], hands: [[.655, -.215], [.655, -.215]] };

const tube = (points, r, mat, steps = 24, sides = 8) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides), mat);
const rod = (a, b, r, mat, r2 = r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = mesh(new THREE.CylinderGeometry(r2, r, d.length(), 14), mat); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };
const paintwork = () => {
  // Round the tank and along it: blue over the top, a lime line, then bare silver.
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#1c62b4"; g.fillRect(0, 0, 512, 256);
  const side = (x0, s) => { const at = (u) => x0 + s * u * 512; g.fillStyle = "#c9cdd4"; g.beginPath(); g.moveTo(at(-.1), 0); g.lineTo(at(.035), 0); g.lineTo(at(-.005), 256); g.lineTo(at(-.1), 256); g.fill(); g.fillStyle = "#d3ee2f"; g.beginPath(); g.moveTo(at(.045), 0); g.lineTo(at(.062), 0); g.lineTo(at(.022), 256); g.lineTo(at(.004), 256); g.fill(); g.fillStyle = "#123f78"; g.beginPath(); g.moveTo(at(.068), 0); g.lineTo(at(.074), 0); g.lineTo(at(.034), 256); g.lineTo(at(.028), 256); g.fill(); };
  // u runs from the right side over the top to the left, then underneath.
  side(0, 1); side(256, -1); g.fillStyle = "#c9cdd4"; g.fillRect(256, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

export function buildBike() {
  const group = new THREE.Group(), lean = new THREE.Group(), body = new THREE.Group(), steer = new THREE.Group(); group.add(lean); lean.add(body, steer);
  const blue = gloss("#1c62b4", { roughness: .24 }), tank = gloss("#ffffff", { map: paintwork(), roughness: .22 }, { wear: .15, grime: .25 }), black = metal("#1a1d24", .6, .42), engine = metal("#2b2f38", .75, .38, {}, { wear: .8, grime: .7, bevel: .008, scale: 1.4 }), steel = metal("#c9ced8", 1, .2, {}, { wear: .2, grime: .5, scale: 1.6 }), pipe = metal("#d8c9b4", 1, .22, {}, { wear: .2, grime: .7, scale: 1.6 }), rubber = metal("#14151a", 0, .9, {}, { wear: 0, grime: .7, scale: 2 }), leather = metal("#17181d", .05, .62, {}, { wear: 0, grime: .8, scale: 1.4 }), lime = gloss("#d3ee2f"), orange = glow("#ff8a2a", 1.2), tail = new THREE.MeshBasicMaterial({ color: "#ff2a1a" });
  // Everything solid that doesn't move against its neighbours becomes one piece per material.
  const fix = (parts, to) => { const root = new THREE.Group(); root.add(...parts); bake(root, .006).forEach(([m, g]) => to.add(throws(new THREE.Mesh(g, m)))); };

  // ---- Wheels ----
  const rims = [], wheel = (front) => {
    const w = new THREE.Group(), parts = [], tyre = front ? .034 : .04, R = WHEEL - tyre;
    parts.push(mesh(new THREE.TorusGeometry(R, tyre * .92, 14, 56), rubber, [0, 0, 0], [0, Math.PI / 2, 0]), mesh(new THREE.TorusGeometry(R - tyre * .72, .011, 8, 56), steel, [0, 0, 0], [0, Math.PI / 2, 0], [1, 1, 1.7]), mesh(new THREE.CylinderGeometry(.03, .03, .075, 20), black, [0, 0, 0], [0, 0, Math.PI / 2]), mesh(new THREE.CylinderGeometry(.012, .012, .13, 12), steel, [0, 0, 0], [0, 0, Math.PI / 2]));
    for (let i = 0; i < 34; i++) for (let k = -1; k <= 1; k++) { const a = (i + (k ? .5 : 0)) / 34 * Math.PI * 2, r = R + tyre * (k ? .72 : .93); const o = block(rubber, [k * tyre * .58, Math.cos(a) * r, Math.sin(a) * r], [tyre * .52, .013, .021], [a, 0, 0]); parts.push(o); }
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, b = a + (i % 4 < 2 ? .5 : -.5), k = i % 2 ? 1 : -1; parts.push(rod([k * .03, Math.cos(b) * .026, Math.sin(b) * .026], [0, Math.cos(a) * (R - tyre * .7), Math.sin(a) * (R - tyre * .7)], .0016, steel)); }
    const s = front ? -1 : 1; parts.push(mesh(new THREE.RingGeometry(.048, .086, 40, 1), steel, [s * .046, 0, 0], [0, s * Math.PI / 2, 0]), mesh(new THREE.RingGeometry(.048, .086, 40, 1), steel, [s * .045, 0, 0], [0, -s * Math.PI / 2, 0])); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; parts.push(rod([s * .046, 0, 0], [s * .046, Math.cos(a) * .052, Math.sin(a) * .052], .005, black)); }
    fix(parts, w); const ring = glow("#58c8ff", .8); rims.push(ring); w.add(mesh(new THREE.TorusGeometry(R - tyre * .98, .0032, 6, 64), ring, [0, 0, 0], [0, Math.PI / 2, 0])); return w;
  };
  const back = wheel(false), fore = wheel(true); back.position.set(0, WHEEL, REAR); lean.add(back);

  // ---- The body ----
  const B = [];
  B.push(mesh(loft([[-.2, .02, .02, 0, .575, 2.4], [-.185, .058, .056, 0, .572, 2.6], [-.12, .082, .074, 0, .566, 2.6], [-.03, .08, .07, 0, .556, 2.6], [.05, .058, .052, 0, .538, 2.5], [.085, .03, .03, 0, .525, 2.2]], 40), tank), mesh(new THREE.CylinderGeometry(.02, .022, .012, 20), steel, [0, .643, -.09], [.1, 0, 0]));
  B.push(mesh(loft([[.02, .03, .018, 0, .525, 2.6], [.06, .058, .03, 0, .515, 2.8], [.14, .068, .032, 0, .505, 3], [.24, .062, .03, 0, .522, 3], [.33, .056, .028, 0, .545, 3], [.375, .03, .014, 0, .552, 2.4]], 28), leather)); for (let i = 0; i < 7; i++) B.push(block(black, [0, .5365 + (i > 3 ? (i - 3) * .006 : 0), .1 + i * .034], [.112, .004, .004]));
  // The helmet bag on the back.
  B.push(mesh(new THREE.SphereGeometry(1, 32, 22), leather, [0, .645, .335], [-.15, 0, 0], [.088, .085, .1]), mesh(new THREE.TorusGeometry(.09, .005, 8, 40), rubber, [0, .642, .335], [Math.PI / 2 - .15, 0, 0], [1, 1.12, 1]), block(lime, [0, .665, .434], [.05, .008, .006], [-.25, 0, 0])); [-1, 1].forEach((k) => B.push(tube([[k * .05, .55, .3], [k * .088, .62, .3], [k * .055, .715, .32], [0, .733, .325]], .0045, black, 14, 6)));
  // Frame, side panels, swinging arm, springs.
  [-1, 1].forEach((k) => {
    B.push(tube([[0, .6, -.215], [k * .035, .53, -.14], [k * .045, .47, .06], [k * .05, .5, .26], [k * .045, .52, .38]], .011, black), tube([[0, .57, -.225], [k * .03, .42, -.23], [k * .045, .2, -.17], [k * .05, .15, -.02], [k * .05, .19, .12], [k * .045, .46, .1]], .011, black));
    B.push(rod([k * .05, .2, .11], [k * .058, WHEEL, REAR], .013, black, .011), rod([k * .062, .24, .33], [k * .052, .47, .27], .008, steel)); for (let i = 0; i < 9; i++) B.push(mesh(new THREE.TorusGeometry(.017, .0042, 6, 16), black, [k * (.0605 - i * .0009), .27 + i * .019, .323 - i * .0049], [Math.PI / 2 - .24, 0, 0]));
    B.push(mesh(loft([[.02, .008, .02, k * .058, .44, 2.6], [.05, .01, .05, k * .064, .432, 3], [.16, .01, .046, k * .066, .446, 3], [.215, .006, .012, k * .058, .478, 2.4]], 18), blue), block(lime, [k * .0755, .458, .11], [.002, .009, .075], [.12, 0, 0]));
    // Guards round the engine, pegs, an indicator each side.
    B.push(tube([[k * .04, .4, -.235], [k * .115, .38, -.245], [k * .135, .28, -.215], [k * .115, .17, -.16], [k * .045, .16, -.12]], .0085, black, 30), rod([k * .045, .148, .03], [k * .14, .143, .035], .009, rubber), rod([k * .05, .54, .385], [k * .095, .54, .39], .005, black), mesh(new THREE.CapsuleGeometry(.0115, .02, 4, 10), orange, [k * .105, .54, .39], [0, 0, Math.PI / 2]));
  });
  // The engine: one big cylinder, finned.
  B.push(mesh(loft([[-.17, .045, .04, 0, .235, 3], [-.14, .068, .066, 0, .235, 3.4], [.04, .07, .072, 0, .232, 3.6], [.11, .05, .05, 0, .24, 3]], 28), engine), mesh(new THREE.CylinderGeometry(.052, .052, .165, 32), engine, [0, .235, -.09], [0, 0, Math.PI / 2]), mesh(new THREE.CylinderGeometry(.036, .036, .172, 28), steel, [0, .235, -.09], [0, 0, Math.PI / 2]), mesh(new THREE.CylinderGeometry(.04, .04, .155, 28), engine, [0, .228, .03], [0, 0, Math.PI / 2]), mesh(new THREE.CylinderGeometry(.036, .036, .16, 20), engine, [0, .37, -.105], [-.12, 0, 0]));
  for (let i = 0; i < 9; i++) B.push(block(engine, [0, .31 + i * .0165, -.098 - i * .002], [.118 - (i > 6 ? .01 : 0), .0065, .118], [-.12, 0, 0])); B.push(block(engine, [0, .468, -.118], [.085, .03, .092], [-.12, 0, 0])); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; [-1, 1].forEach((k) => B.push(mesh(new THREE.CylinderGeometry(.004, .004, .012, 6), steel, [k * .084, .235 + Math.cos(a) * .043, -.09 + Math.sin(a) * .043], [0, 0, Math.PI / 2]))); }
  B.push(block(engine, [0, .3, .1], [.075, .09, .08]), mesh(new THREE.CylinderGeometry(.03, .026, .05, 18), black, [.0, .405, -.01], [Math.PI / 2, 0, 0]));
  // Exhaust: down from the head, under, and up into the can.
  B.push(tube([[.02, .44, -.17], [.045, .4, -.235], [.06, .28, -.24], [.066, .165, -.17], [.07, .13, -.03], [.078, .16, .1], [.088, .215, .17]], .0165, pipe, 40, 14), rod([.09, .225, .18], [.1, .33, .41], .03, black, .034), rod([.1, .326, .4], [.103, .356, .465], .034, steel, .026), rod([.119, .25, .22], [.13, .33, .39], .014, steel));
  // Chain, brake, stand, rear guard and lamp.
  B.push(block(black, [-.062, .235, .25], [.008, .02, .26], [-.02, 0, 0]), block(steel, [-.06, .165, .25], [.005, .007, .27], [.02, 0, 0]), mesh(new THREE.TorusGeometry(WHEEL + .022, .03, 6, 30, 1.25), black, [0, WHEEL, REAR], [0, Math.PI / 2, 0], [1, 1, .22]), block(black, [0, .515, .415], [.075, .022, .07], [-.3, 0, 0]), block(tail, [0, .525, .452], [.06, .016, .01]), block(black, [0, .42, .475], [.095, .062, .006], [-.35, 0, 0]));
  fix(B, body); const stand = rod([-.045, .17, .02], [-.115, .0, .05], .007, black); body.add(stand);

  // ---- What turns with the bars: forks, wheel, lamp, bars. They pivot on the raked stem ----
  const F = [], S = new THREE.Vector3(0, .6, -.215), at = (x, y, z) => [x - S.x, y - S.y, z - S.z]; steer.position.copy(S);
  [-1, 1].forEach((k) => {
    F.push(rod(at(k * .052, WHEEL - .01, FRONT + .012), at(k * .052, .36, -.342), .0165, blue), rod(at(k * .052, .35, -.345), at(k * .052, .655, -.205), .0115, steel)); for (let i = 0; i < 8; i++) F.push(mesh(new THREE.TorusGeometry(.0165, .0055, 8, 16), rubber, at(k * .052, .37 + i * .0145, -.337 + i * .0066), [Math.PI / 2 + .43, 0, 0]));
    F.push(tube([at(0, .668, -.215), at(k * .06, .67, -.215), at(k * .11, .705, -.2), at(k * .2, .7, -.165)], .0075, black, 20), rod(at(k * .155, .704, -.18), at(k * .215, .698, -.16), .0125, rubber), rod(at(k * .13, .702, -.205), at(k * .205, .694, -.2), .003, steel), mesh(new THREE.CapsuleGeometry(.011, .022, 4, 10), orange, at(k * .098, .59, -.262), [0, 0, Math.PI / 2]), rod(at(k * .05, .59, -.255), at(k * .09, .59, -.262), .005, black));
    // Hand guards and mirrors.
    F.push(mesh(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI, .5, 2.1), black, at(k * .18, .7, -.215), [0, Math.PI, 0], [.05, .032, .03]), tube([at(k * .13, .705, -.19), at(k * .145, .76, -.185), at(k * .165, .795, -.175)], .0035, black, 10, 6), mesh(new THREE.CylinderGeometry(.031, .027, .012, 26), black, at(k * .17, .812, -.175), [Math.PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(.028, 26), steel, at(k * .17, .812, -.1685)));
    F.push(block(blue, at(k * .058, .37, -.36), [.004, .03, .06], [-.4, 0, 0]));
  });
  F.push(block(black, at(0, .565, -.247), [.135, .022, .04], [-.43, 0, 0]), block(black, at(0, .652, -.208), [.135, .018, .045], [-.43, 0, 0]), mesh(new THREE.CylinderGeometry(.036, .034, .03, 26), black, at(0, .688, -.235), [.5, 0, 0]), mesh(new THREE.TorusGeometry(WHEEL + .017, .034, 8, 40, 1.75), blue, at(0, WHEEL, FRONT), [0, Math.PI / 2, 0], [1, 1, .2]));
  // The mudguard's arc starts straight up; lay it over the wheel.
  F[F.length - 1].rotation.set(0, Math.PI / 2, 0); F[F.length - 1].geometry = new THREE.TorusGeometry(WHEEL + .017, .034, 8, 40, 1.75).rotateZ(.5);
  F.push(mesh(new THREE.SphereGeometry(.068, 32, 20, 0, 6.3, 0, Math.PI / 2), black, at(0, .575, -.292), [Math.PI / 2 - .06, 0, 0], [1, .85, 1]), mesh(new THREE.TorusGeometry(.066, .0075, 12, 44), steel, at(0, .5755, -.294), [.06, 0, 0]), mesh(loft([[-.33, .03, .012, 0, .648, 2.4], [-.3, .058, .022, 0, .662, 2.6], [-.25, .066, .03, 0, .668, 2.8]].map(([z, a, b, x, y, e]) => [z - S.z, a, b, x, y - S.y, e]), 22), blue));
  fix(F, steer); fore.position.set(...at(0, WHEEL, FRONT)); steer.add(fore);
  // The lamp: a lens cut into bars, a ring round it, and what it throws.
  const lamp = { uK: { value: 0 } }, lens = mesh(new THREE.CircleGeometry(.062, 44), new THREE.ShaderMaterial({ uniforms: lamp, vertexShader: `varying vec2 v; void main() { v = position.xy / .062; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; uniform float uK; void main() { float r = length(v), bars = .7 + .3 * sin(v.x * 34.) * step(abs(v.y), .75); float hot = exp(-r * r * 5.), ring = smoothstep(.08, .02, abs(r - .84)); gl_FragColor = vec4(mix(vec3(.12, .14, .17), vec3(.3), bars * .4) * (1.2 - r * .7) + vec3(1., .9, .72) * uK * (hot * 7. + bars * .9) + vec3(.7, .9, 1.) * ring * (.1 + uK * 3.5), 1.); }` }), at(0, .5755, -.2965), [0, Math.PI, 0]); steer.add(lens);
  const burst = flare("#ffe6bd", 1.1, 0, .5); burst.position.set(...at(0, .5755, -.33)); steer.add(burst);
  const spot = new THREE.SpotLight("#ffe2b4", 0, 26, .5, .75, 1.25); spot.position.set(...at(0, .59, -.34)); spot.target.position.set(...at(0, .02, -4.6)); steer.add(spot, spot.target);
  // Its light in the dust.
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.05, 1.5, 6, 40, 1, true).translate(0, -3, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...lamp, uSee: { value: 1 }, uT: T, uC: { value: col("#ffdca6") } },
    vertexShader: `varying vec2 v; varying vec3 vN, vV, vW; void main() { v = uv; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vV = -p.xyz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: NOISE + `varying vec2 v; varying vec3 vN, vV, vW; uniform vec3 uC; uniform float uT, uK, uSee; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float n = .45 + 1.1 * noise(vW * 2.2 + vec3(uT * .2, 0., uT * .1)); gl_FragColor = vec4(uC * pow(f, 2.4) * pow(clamp(v.y, 0., 1.), 2.6) * n * uK * uSee * .34 * smoothstep(.2, 1.4, length(vV)), 1.); }` })); beam.position.copy(spot.position); beam.rotation.x = -.13; beam.renderOrder = 3; steer.add(beam);
  const brake = flare("#ff3a1f", .5, 0, .3); brake.position.set(0, .525, .47); body.add(brake);

  return {
    group, spot,
    // turned is how far the wheels have rolled; steer and lean in radians; sink how far the springs are down; light and stop 0…1.
    // from is where the camera is: you're only dazzled if the lamp's looking at you.
    set({ from, rolled = 0, turn = 0, tip = 0, sink = 0, light = 0, stop = 0, stood = 0, time = 0 }) {
      back.rotation.x = -(rolled / WHEEL) % 6.28318; fore.rotation.x = back.rotation.x; steer.quaternion.setFromAxisAngle(AXIS, turn); lean.rotation.z = tip; body.position.y = -sink; steer.position.y = S.y - sink * .8; fore.position.y = WHEEL - S.y + sink * .8;
      lamp.uK.value = light; let glare = 0; if (from) { steer.updateWorldMatrix(true, false); eye.copy(from).applyMatrix4(back4.copy(steer.matrixWorld).invert()).sub(burst.position).normalize(); glare = Math.max(0, -eye.z) ** 3; } burst.material.uniforms.uP.value = light * glare * .7; beam.material.uniforms.uSee.value = 1 - glare * .8; spot.intensity = light * 46; beam.visible = light > .02; tail.color.set("#ff2a1a").multiplyScalar(.35 + light * .7 + stop * 5); brake.material.uniforms.uP.value = stop * 1.4 + light * .25; stand.visible = stood > .5; rims.forEach((r) => r.color.set("#58c8ff").multiplyScalar(.1 + light * 1.5));
    }
  };
}
const eye = new THREE.Vector3(), back4 = new THREE.Matrix4();
const AXIS = new THREE.Vector3(0, .91, .415).normalize();
