import * as THREE from "three";
import { bake } from "./bake";
import { T, clamp, col, flare, glow, lerp, mesh, rand, swarm } from "./kit";
import { metal } from "./props";
import { plated, skin } from "./plating";
import { BOX, decal, throws } from "./surface";

/*
  The sleeper. A hundred and fifty units from its boots to its aerials, which
  makes Harsha about as tall as its lip. It faces +z, origin in the middle of
  its chest. Every part of it that has to wake up has a dial of its own:

    veins   how far the light has run, from the palm of its hand outwards
    heart   0 stopped, 1 going
    wave    how far the paint has spread from where the bomb went off
    eyes    each one's light, lid, mood and where it's looking
    pose()  its head, its jaw, both arms, and every finger
*/

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const SHOULDER = [31, 19, -1], ARM = 28, WRIST = 10, NECK = [0, 33, 0], EYE = [6.1, 17.2, 13.6], HEART = [0, 7, 21], SLOT = [0, -8.2, 20.4];

// Ribs stood on end: [y, half width, how far forward, how far back, x, z, squareness].
const tall = (ribs, seg = 48, per = 7) => skin(ribs.map(([y, w, f, b, x = 0, z = 0, e = 3]) => [y, w, b, f, x, -z, e]), seg, per).rotateX(-Math.PI / 2);
const capped = (ribs) => { const [a, b] = [ribs[0], ribs.at(-1)], shut = (r, d) => [r[0] + d, .02, .02, .02, r[4] || 0, r[5] || 0, r[6] || 3], brim = (r, d) => [r[0] + d, r[1] * .93, r[2] * .93, r[3] * .93, r[4] || 0, r[5] || 0, r[6] || 3]; return [shut(a, -.36), brim(a, -.35), ...ribs, brim(b, .35), shut(b, .36)]; };
const BODY = [[-31, 12.5, 10, 10, 0, 0, 3.4], [-26, 15, 12.6, 11.4, 0, 0, 3.4], [-14, 18.6, 16, 13.6, 0, 0, 3.4], [0, 22, 18.6, 15.4, 0, 0, 3.2], [11, 23.4, 18.8, 16, 0, 0, 3.1], [20, 20.6, 15.6, 14.4, 0, 0, 3], [26, 14, 11, 11, 0, 0, 2.8], [30, 9, 8, 8, 0, 0, 2.4]];
// Where the front of its chest is, at any x and y.
export const front = (x, y) => { let i = 0; while (i < BODY.length - 2 && y > BODY[i + 1][0]) i++; const a = BODY[i], b = BODY[i + 1], u = clamp((y - a[0]) / (b[0] - a[0])), [w, f, , , , e] = [1, 2, 3, 4, 5, 6].map((k) => lerp(a[k], b[k], u)); return f * Math.max(0, 1 - Math.abs(clamp(x / w, -1, 1)) ** e) ** (1 / e); };

/*
  The paint. Everything armoured has a colour it was and a colour it's going to
  be; in between there's a front of wet paint going outwards from burst. Far
  away it's all a bit lost in the haze, and that's most of what makes it big.
*/
const coat = { uBurst: { value: V(0, 0, 0) }, uWave: { value: -40 }, uHaze: { value: col("#0d2a44") }, uThick: { value: .0016 }, uDust: { value: 1 } };
const livery = (m, hex, other = null, size = 3) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(), own = { uCoat: { value: col(hex) }, uCoat2: { value: col(other || hex) }, uCheck: { value: other ? 1 / size : 0 }, uPale: { value: Math.max(.05, (m.color.r + m.color.g + m.color.b) / 3) } };
  m.onBeforeCompile = (s, r) => {
    was(s, r); Object.assign(s.uniforms, coat, own);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFar, vUpW;").replace("#include <project_vertex>", "#include <project_vertex>\nvFar = (modelMatrix * vec4(transformed, 1.)).xyz; vUpW = mat3(modelMatrix) * objectNormal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFar, vUpW; uniform vec3 uBurst, uCoat, uCoat2, uHaze; uniform float uWave, uCheck, uPale, uThick, uDust; float wet = 0.; vec3 fresh = vec3(0.);")
      .replace("#include <normal_fragment_maps>", `{
        float rag = gritAt(.021).g * 1.5 + gritAt(.09).b * .5 - 1., far = distance(vFar, uBurst) + rag * 15., on = smoothstep(0., 1.4, uWave - far), lum = clamp(dot(diffuseColor.rgb, vec3(.333)) / uPale, .32, 1.5);
        vec3 q = floor(vMade * uCheck + .001), c = uCheck > 0. && mod(q.x + q.y + q.z, 2.) > .5 ? uCoat2 : uCoat;
        // A thousand years of dust on anything facing up, until it's painted over.
        float dust = smoothstep(.25, .95, normalize(vUpW).y) * smoothstep(.2, .7, gritAt(.05).g + .15) * uDust * (1. - on); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .4, .46), dust * .7); roughnessFactor = mix(roughnessFactor, .95, dust); metalnessFactor *= 1. - dust * .8;
        diffuseColor.rgb = mix(diffuseColor.rgb, c * (.5 + .5 * lum), on * .95); roughnessFactor = mix(roughnessFactor, .4, on); metalnessFactor = mix(metalnessFactor, .06, on);
        wet = on * (1. - smoothstep(0., 9., uWave - far)) * step(-20., uWave); fresh = c;
      }
      #include <normal_fragment_maps>`)
      .replace("#include <opaque_fragment>", `outgoingLight += fresh * wet * 1.1; outgoingLight = mix(outgoingLight, uHaze, 1. - exp(-length(vViewPosition) * uThick));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key + "livery"; return m;
};

// The light in its veins: it runs out from the palm, and once it's there it keeps pulsing.
const blood = { uRun: { value: 0 }, uBeat: { value: 0 }, uT: T };
const veinMat = () => new THREE.ShaderMaterial({ uniforms: blood, vertexShader: `attribute float aRun; varying float vRun; void main() { vRun = aRun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `varying float vRun; uniform float uRun, uBeat, uT; void main() { float on = smoothstep(0., 2.5, uRun - vRun), head = on * smoothstep(16., 0., uRun - vRun); float flow = pow(.5 + .5 * sin(vRun * .42 - uT * 3.4), 6.); vec3 c = mix(vec3(.12, .62, 1.), vec3(.6, .95, 1.), flow) * (.75 + flow * 1.5 + uBeat * .7) + vec3(.75, 1., 1.) * head * 3.6; gl_FragColor = vec4(mix(vec3(.012, .018, .026), c, on), 1.); }` });
const vein = (points, from, to, r = .34, n = 60) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), n, r, 7), a = new Float32Array(g.attributes.position.count); for (let i = 0; i < a.length; i++) a[i] = lerp(from, to, Math.floor(i / 8) / n); g.setAttribute("aRun", new THREE.BufferAttribute(a, 1)); return g; };

// An eye. on: the light; lid: 0 open, 1 shut; glad: 0 round, 1 a curve; look: where it's pointed.
const lens = () => new THREE.ShaderMaterial({
  uniforms: { uOn: { value: 0 }, uLid: { value: 0 }, uGlad: { value: 0 }, uLook: { value: new THREE.Vector2() }, uSpark: { value: 0 }, uT: T },
  vertexShader: `varying vec2 v; varying vec3 vN, vV; void main() { v = position.xy / 4.; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec2 v; varying vec3 vN, vV; uniform float uOn, uLid, uGlad, uSpark, uT; uniform vec2 uLook;
    void main() {
      float r = length(v); vec2 q = v - uLook * .3 * (1. - uGlad); float k = length(q);
      vec2 cell = fract(v * 26.) - .5; float led = smoothstep(.5, .18, length(cell));
      float iris = smoothstep(.72, .6, k), ring = smoothstep(.07, .0, abs(k - .58)), spokes = .8 + .2 * sin(atan(q.y, q.x) * 36.), core = smoothstep(.24, .16, k);
      vec3 warm = vec3(1., .56, .16), c = warm * (iris * .85 * spokes * smoothstep(.12, .6, k) + ring * 2.6) + vec3(1., .86, .6) * core * 4.2 + warm * exp(-k * k * 2.6) * .35;
      // Pleased: just the top of the circle.
      float smile = smoothstep(.0, .06, .86 - r) * smoothstep(.0, .06, length(v - vec2(0., -.52)) - .82); c = mix(c, vec3(1., .72, .3) * smile * 3.4, uGlad);
      float lid = 1. - uLid * 1.06, edge = lid + v.x * v.x * .16, open = smoothstep(0., .04, edge - abs(v.y) * 1.02 - step(v.y, 0.) * .0); 
      c *= uOn * mix(.62, 1.12, led) * open * smoothstep(1., .9, r);
      vec3 dead = vec3(.012, .016, .024) + vec3(.02, .028, .04) * led * smoothstep(1., .5, r); float f = pow(1. - max(0., dot(vN, vV)), 3.);
      vec3 shut = vec3(.05, .055, .065) * (.7 + .3 * step(.5, fract(v.y * 9.))); vec3 o = mix(shut, dead + c, open);
      o += vec3(.35, .5, .75) * (f * .5 + smoothstep(.12, 0., abs(v.x * .8 + v.y - .75)) * .1) + warm * exp(-r * r * 14.) * uSpark * 6.;
      gl_FragColor = vec4(o, 1.);
    }` });

// What's behind the glass in its chest.
const furnace = () => new THREE.ShaderMaterial({ uniforms: { uOn: { value: 0 }, uBeat: { value: 0 }, uTurn: { value: 0 } }, vertexShader: `varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 v; uniform float uOn, uBeat, uTurn; void main() { float r = length(v), a = atan(v.y, v.x); float vanes = .5 + .5 * sin(a * 12. + uTurn * 3. + r * 5.), two = .5 + .5 * sin(a * 7. - uTurn * 2. - r * 9.); vec3 c = vec3(1., .62, .16) * (exp(-r * r * 7.) * (3.4 + uBeat * 5.) + vanes * smoothstep(1., .3, r) * .55 * (1. + uBeat) + two * smoothstep(.5, .0, abs(r - .62)) * .6); c += vec3(1., .85, .5) * smoothstep(.03, 0., abs(r - .34 - uBeat * .05)) * 1.6; gl_FragColor = vec4(c * uOn + vec3(.008, .01, .014), 1.); }` });

export function titan() {
  const g = new THREE.Group(), many = { env: 1.15, wear: 1, grime: .7, bevel: .22 };
  const shell = livery(plated("#6f7580", { tile: .036, relief: .9, paint: "#575c66", soot: .62, roughness: .56, metalness: .45, ...many }), "#f1e6cf"), limb = livery(plated("#646a75", { tile: .046, relief: .95, paint: "#4b505b", soot: .62, roughness: .55, metalness: .45, ...many }), "#ff5326"), trim = livery(plated("#5a606c", { tile: .06, relief: .9, soot: .6, metalness: .5, ...many }), "#10b9bd"), check = livery(plated("#636974", { tile: .05, relief: .5, soot: .5, metalness: .4, ...many }), "#f6f1e6", "#14161f", 2.6), pink = livery(plated("#5d626d", { tile: .07, relief: .8, soot: .6, ...many }), "#ff3f9c");
  const joint = livery(plated("#2c3038", { tile: .075, relief: 1.1, soot: .7, roughness: .42, ...many }), "#2a2d3a"), pipe = livery(metal("#7e848f", .85, .38, { envMapIntensity: 1.2 }, { grime: 1, scale: .1, bevel: .1 }), "#c9ced8"), dark = livery(metal("#101319", .7, .5, { envMapIntensity: 1 }, { grime: 1, scale: .1, bevel: .1 }), "#12141c");
  const veins = veinMat(), put = (to, t, shade = true) => bake(t, .22).forEach(([m, geometry]) => to.add(throws(new THREE.Mesh(geometry, m), shade)));
  const kit = () => { const t = new THREE.Group(), add = (...m) => t.add(...m); return { t, add, box: (m, at, size, rot) => add(mesh(BOX, m, at, rot, size)), rod: (m, a, b, len, at, rot = [0, 0, 0], seg = 32) => add(mesh(new THREE.CylinderGeometry(a, b, len, seg), m, at, rot)), hoop: (m, r, w, at, rot = [0, 0, 0], seg = 56) => add(mesh(new THREE.TorusGeometry(r, w, 10, seg), m, at, rot)), hose: (m, pts, r) => add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 36, r, 9), m)) }; };
  const flow = (to, ...list) => list.forEach((q) => to.add(new THREE.Mesh(q, veins)));
  const FLAT = [Math.PI / 2, 0, 0], ACROSS = [0, 0, Math.PI / 2];

  // ---- Its trunk ----
  {
    const { t, add, box, rod, hoop, hose } = kit();
    add(mesh(tall(capped(BODY), 72, 8), shell));
    // Breastplates, standing off the body, and bands of armour below them.
    [-1, 1].forEach((k) => {
      add(mesh(tall(capped([[-3, 4.4, 3.2, 2, k * 14.6, 15.2, 4], [4, 6, 3.8, 3, k * 15.4, 15.8, 4], [13, 6.2, 3.6, 3, k * 14.8, 15, 4], [19, 4.6, 2.6, 2.4, k * 13, 12.6, 4]]), 32, 6), shell));
      add(mesh(tall(capped([[-24, 3.2, 1.8, 3, k * 11.5, 10.8, 4], [-16, 4.6, 2.2, 3, k * 13.4, 12.8, 4], [-8, 5, 2.2, 3, k * 14.8, 14, 4]]), 28, 6), limb));
      for (let i = 0; i < 5; i++) box(dark, [k * (20.9 - i * .28), -4 - i * 2.4, 5.4], [2.4, 1.1, 8], [0, 0, k * -.1]);
      for (let i = 0; i < 3; i++) hose(i % 2 ? pipe : dark, [[k * (6 + i * 1.6), 28, 6 - i], [k * (13 + i * 1.8), 28 - i, 9], [k * (20 + i * 1.2), 22 - i * 1.4, 7]], .8 - i * .14);
      hose(joint, [[k * 9, -29, 7], [k * 12.4, -36, 9], [k * 10, -43, 7]], 1.3); hose(pipe, [[k * 5, -30, 9.6], [k * 6.4, -36, 11.4], [k * 5.4, -42, 9]], .7);
      // What it carries on its back.
      rod(joint, 4.6, 4.2, 30, [k * 8, 4, -18.4]); [-9, -2, 5, 12].forEach((y) => hoop(pipe, 4.75, .4, [k * 8, y, -18.4], FLAT)); add(mesh(new THREE.SphereGeometry(4.6, 32, 16, 0, TAU, 0, 1.571), limb, [k * 8, 19, -18.4])); rod(dark, 3, 4.4, 5, [k * 8, -13.4, -18.4]);
    });
    // The furnace door in the middle of its chest.
    rod(joint, 9.6, 10.6, 6, [HEART[0], HEART[1], 17.6], FLAT, 72); hoop(limb, 9.2, 1.25, [0, HEART[1], 20.7], undefined, 90); hoop(pipe, 7.5, .3, [0, HEART[1], 21.1]); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; box(i % 4 ? pipe : trim, [Math.cos(a) * 9.2, HEART[1] + Math.sin(a) * 9.2, 21.7], [.8, .8, .8], [0, 0, a]); }
    for (let i = 0; i < 3; i++) box(pipe, [0, HEART[1], 21.5], [15, .34, .3], [0, 0, i * Math.PI / 3]);
    // The money box.
    box(joint, [0, SLOT[1], 18.6], [12.6, 5.4, 3.4]); box(trim, [0, SLOT[1] + 3, 18.8], [13.4, .8, 3.6]); box(trim, [0, SLOT[1] - 3, 18.8], [13.4, .8, 3.6]); [-1, 1].forEach((k) => box(trim, [k * 6.4, SLOT[1], 18.8], [.8, 6.6, 3.6])); box(pipe, [3.9, SLOT[1], 20.35], [2.3, 1.5, .24]); box(dark, [3.9, SLOT[1], 20.44], [1.5, .2, .2]);
    // Waist, hips.
    for (let i = 0; i < 4; i++) rod(joint, 11 - i * .4, 11 - i * .4, 1.7, [0, -32.6 - i * 2.3, 0], undefined, 56); rod(dark, 9.6, 9.6, 12, [0, -37, 0], undefined, 40);
    add(mesh(tall(capped([[-53, 7, 7, 7, 0, 0, 3], [-49, 13, 10, 9.6, 0, 0, 3.4], [-43, 14.6, 11, 10.6, 0, 0, 3.4], [-40.6, 13, 10.4, 10, 0, 0, 3.4]]), 56, 7), shell)); box(limb, [0, -47, 10.4], [7, 7, 2], [.16, 0, 0]);
    // Collar.
    [0, 1, 2].forEach((i) => hoop(i % 2 ? pipe : joint, 8.4 - i * .7, 1.1, [0, 29.6 + i * 1.6, 0], FLAT, 60)); hoop(trim, 11.4, 1.3, [0, 27.4, .4], FLAT, 70);
    put(g, t);
    // Bolts by the hundred, following the body.
    g.add(swarm(new THREE.SphereGeometry(.26, 10, 6), pipe, 220, (i, o) => { const row = Math.floor(i / 22), u = (i % 22) / 21 * 2 - 1, y = [-27, -20.4, -13, -5.4, 1.6, 9, 14.6, 18.4, 22, 25][row], w = [12, 14.6, 17, 19.4, 21, 22, 21, 19.6, 17, 13][row] * .97; o.position.set(u * w, y, front(u * w, y) + .1); if (Math.hypot(o.position.x, y - HEART[1]) < 11 || (Math.abs(o.position.x) < 8 && Math.abs(y - SLOT[1]) < 5)) o.scale.setScalar(.0001); }));
  }
  const glass = furnace(); g.add(mesh(new THREE.CircleGeometry(7.4, 72), glass, [HEART[0], HEART[1], 20.9])); const hub = new THREE.Group(); hub.position.set(0, HEART[1], 21.2); { const { t, box, hoop, rod } = kit(); hoop(pipe, 4.9, .34, [0, 0, 0]); hoop(pipe, 2.5, .26, [0, 0, .2]); for (let i = 0; i < 6; i++) box(joint, [Math.cos(i * TAU / 6) * 3.7, Math.sin(i * TAU / 6) * 3.7, 0], [2.6, .5, .3], [0, 0, i * TAU / 6]); rod(trim, .9, 1.1, .7, [0, 0, .3], FLAT); put(hub, t, false); } g.add(hub);
  const halo = flare("#ffb648", 58, 0, .25); halo.position.set(0, HEART[1], 24); g.add(halo);
  const sign = decal(6.6, 1.5, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = "#fff"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = `800 ${h * .62}px "Unbounded","Arial Black",sans-serif`; q.fillText("INSERT", w / 2, h * .54); }, { px: 128, worn: .05, power: 1 }), sign2 = decal(6.6, 1.5, (q, w, h) => { q.fillStyle = "#fff"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = `800 ${h * .62}px "Unbounded","Arial Black",sans-serif`; q.fillText("COIN", w / 2, h * .54); }, { px: 128, worn: .05, power: 1 }); [sign, sign2].forEach((q, i) => { q.material = new THREE.MeshBasicMaterial({ map: q.material.map || q.material.uniforms?.uMap?.value, transparent: true, depthWrite: false, color: "#ffc45a" }); q.position.set(-1.7, SLOT[1] + (i ? -1 : .9), 20.36); g.add(q); });
  const mark = mesh(new THREE.TorusGeometry(1.05, .07, 8, 48), glow("#ffc45a", 1), [3.9, SLOT[1], 20.52], [0, 0, 0], [1, .74, 1]); g.add(mark);
  // Veins over the chest: in from its shoulder, round the heart, and off to everywhere else.
  const over = (pts, a, b, r) => vein(pts.map(([x, y, up = .15]) => [x, y, front(x, y) + up]), a, b, r), ringed = Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * TAU) * 11.4, HEART[1] + Math.sin(i / 24 * TAU) * 11.4, .35]);
  flow(g, over([[20.4, 17], [17.8, 20.4, 1.4], [13, 21.4, .6], [9.4, 14.6, .5]], 84, 100, .4), vein(ringed.map(([x, y]) => [x, y, Math.max(front(x, y) + .3, 18.4)]), 100, 124, .36, 90), over([[-9.4, 14.6, .5], [-13, 21.4, .6], [-17.8, 20.4, 1.4], [-20.4, 17]], 118, 134, .4), over([[-5, -4.6, .5], [-7.6, -12, .5], [-7.6, -20, .4], [-5, -29, .3]], 118, 144, .4), over([[5, -4.6, .5], [7.6, -12, .5], [7.6, -20, .4], [5, -29, .3]], 118, 144, .4), over([[4, 17.7, .4], [4.4, 22, .4], [3.6, 27, .6]], 112, 124, .36), over([[-4, 17.7, .4], [-4.4, 22, .4], [-3.6, 27, .6]], 112, 124, .36));

  // ---- Legs: hanging, one a little ahead of the other ----
  [-1, 1].forEach((k) => {
    const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(k * 9.6, -48, 0); hip.rotation.set(k > 0 ? -.34 : -.1, 0, k * .1); knee.position.set(0, -26, 0); knee.rotation.x = k > 0 ? .62 : .3; g.add(hip); hip.add(knee);
    { const { t, add, rod, box, hoop } = kit(); add(mesh(new THREE.SphereGeometry(7, 40, 24), joint)); add(mesh(tall(capped([[-23, 5.4, 5.6, 5.4], [-14, 6.8, 7, 6.6], [-5, 7.4, 7.8, 7.2], [0, 6.4, 6.8, 6.4]]), 40, 6), shell)); hoop(trim, 6.7, .8, [0, -19, 0], FLAT); box(limb, [0, -10, 7], [7, 11, 1.8]); rod(joint, 5, 5, 12.6, [0, -26, 0], ACROSS, 40); [-1, 1].forEach((q) => rod(pipe, 3.4, 3.4, .8, [q * 6.5, -26, 0], ACROSS)); put(hip, t); }
    { const { t, add, rod, box, hoop, hose } = kit(); add(mesh(tall(capped([[-29, 5.2, 5.4, 5.2, 0, 0, 3.4], [-22, 7.4, 7.6, 7.4, 0, 0, 3.4], [-10, 8, 8.2, 8.4, 0, 0, 3.4], [-4, 6, 6.4, 6.6, 0, 0, 3.2]]), 44, 7), limb)); hoop(check, 7.4, 1.2, [0, -21, 0], FLAT, 60); box(shell, [0, -11, 8.4], [8, 13, 2.2], [.04, 0, 0]); rod(joint, 4, 4.6, 5, [0, -31, 0]); hose(pipe, [[5, -4, -5], [8.6, -14, -6.6], [5, -27, -5]], .7);
      add(mesh(tall(capped([[-39, 7.6, 14, 7.8, 0, 0, 3.6], [-36, 7.4, 13, 7.6, 0, 0, 3.6], [-33, 5.8, 7, 6.2, 0, 0, 3.2]]), 40, 6), shell)); box(joint, [0, -40, 3], [14, 1.6, 20]); box(trim, [0, -36, 13], [11, 3.4, 2]); put(knee, t); }
    flow(hip, vein([[k * -2, -3, 8.1], [k * -4.6, -10, 7], [k * -3, -20, 6.6]], 146, 164, .34)); flow(knee, vein([[k * -3, -4, 6.8], [k * -5.4, -11, 8], [k * -4, -22, 8], [k * -3, -28, 6]], 168, 190, .34));
  });

  // ---- Its head ----
  const head = new THREE.Group(), jaw = new THREE.Group(); head.position.set(...NECK); jaw.position.set(0, 8, -4); head.add(jaw); g.add(head);
  {
    const { t, add, box, rod, hoop, hose } = kit();
    rod(joint, 6.4, 7, 8, [0, 1.4, -1]); add(mesh(tall(capped([[7.4, 11.6, 11.8, 11.4, 0, 0, 3.8], [12, 13, 12.6, 12.4, 0, 0, 3.6], [20, 13.2, 12.4, 12.8, 0, 0, 3.4], [25.4, 11.4, 10.4, 11.4, 0, 0, 3], [28.4, 7.4, 6.6, 7.4, 0, 0, 2.6]]), 64, 8), shell));
    // A brow, a ridge over the top, cheeks.
    add(mesh(tall(capped([[21.4, 12.6, 2.2, 3, 0, 12, 5], [23.4, 11.8, 2.6, 3, 0, 11.4, 5], [25, 10, 1.6, 2.4, 0, 10.2, 5]]), 40, 6), limb)); for (let i = 0; i < 9; i++) box(i % 2 ? limb : joint, [0, 29 - Math.abs(i - 3.4) ** 2 * .26, 8 - i * 2.4], [3.4, 2, 2.1], [(i - 3.4) * -.1, 0, 0]); box(shell, [0, 14.6, 13], [3, 6, 2]);
    [-1, 1].forEach((k) => {
      // Goggles, deep enough to stand in.
      add(mesh(new THREE.CylinderGeometry(5.2, 5.6, 6, 72, 1, true), limb, [k * EYE[0], EYE[1], 13.4], FLAT)); add(mesh(new THREE.CylinderGeometry(4.3, 4.1, 3.4, 72, 1, true), Object.assign(joint.clone(), { side: THREE.BackSide, onBeforeCompile: joint.onBeforeCompile, customProgramCacheKey: joint.customProgramCacheKey }), [k * EYE[0], EYE[1], 14.8], FLAT)); hoop(shell, 4.76, .5, [k * EYE[0], EYE[1], 16.4], undefined, 80); hoop(pipe, 4.2, .12, [k * EYE[0], EYE[1], 15.6], undefined, 72); hoop(pipe, 4.12, .1, [k * EYE[0], EYE[1], 14.6], undefined, 72); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .13; box(pipe, [k * EYE[0] + Math.cos(a) * 4.76, EYE[1] + Math.sin(a) * 4.76, 16.92], [.34, .34, .16], [0, 0, a]); }
      // Ears.
      rod(joint, 5.4, 5.8, 3, [k * 13.6, 16.4, -.6], ACROSS, 48); rod(pink, 4.4, 4.4, 1.6, [k * 15.4, 16.4, -.6], ACROSS, 48); hoop(pipe, 4.5, .3, [k * 16.2, 16.4, -.6], [0, Math.PI / 2, 0]); rod(pipe, .3, .5, 17, [k * 16.6, 25, -2], [-.16, 0, k * -.12], 12); rod(pipe, .16, .2, 9, [k * 15.4, 23.4, 1.4], [.1, 0, k * -.2], 10); add(mesh(new THREE.SphereGeometry(.8, 20, 14), trim, [k * 17.6, 33.4, -3.4]));
      hose(joint, [[k * 5, 1, -7], [k * 8.4, 3.4, -11], [k * 7, 9, -12]], 1); for (let i = 0; i < 4; i++) box(dark, [k * 12.7, 10.4 + i * 1.2, 5.6], [1, .55, 4.4]);
    }); box(dark, [0, 8, 2], [18, 1, 17]); put(head, t);
    const { t: j, add: a2, box: b2, hoop: h2 } = kit(); a2(mesh(tall(capped([[-8.6, 5.6, 9, 6, 0, 4, 3.2], [-6.4, 10, 11.6, 8.4, 0, 4, 3.4], [-3, 11.9, 12.7, 8, 0, 4, 3.6], [-1.2, 11.7, 12.4, 7.6, 0, 4, 3.6]]), 56, 7), shell)); for (let i = 0; i < 9; i++) b2(i % 2 ? pipe : joint, [(i - 4) * 1.9, -3.4, 16.5 - Math.abs(i - 4) ** 2 * .1], [1.25, 3.4, 1.1]); b2(limb, [0, -6.6, 15.2], [9, 1.6, 2], [.5, 0, 0]); [-1, 1].forEach((k) => { b2(joint, [k * 11.6, -1.4, 1], [2, 4, 7]); h2(pipe, 1.6, .4, [k * 12.7, -.4, .6], [0, Math.PI / 2, 0]); }); put(jaw, j);
    flow(head, ...[-1, 1].flatMap((k) => [vein([[k * 4, 2, 7], [k * 9.4, 5.4, 9.6], [k * 12.6, 10.6, 8.4], [k * 13.4, 14, 6]], 128, 142, .3), vein([[k * 12.9, 19.6, 7], [k * 11.8, 24.4, 6], [k * 7.4, 28.4, 4], [k * 3, 30, 0]], 146, 160, .28)]));
  }
  const gullet = glow("#ff7a2a", 0); head.add(mesh(new THREE.PlaneGeometry(17, 11), gullet, [0, 5.4, 2], [-.2, 0, 0]));
  const eyes = [1, -1].map((k) => { const m = lens(), q = mesh(new THREE.SphereGeometry(10.5, 48, 24, 0, TAU, 0, .392).rotateX(Math.PI / 2).translate(0, 0, -9.7), m, [k * EYE[0], EYE[1], EYE[2] - .6]), f = flare("#ffb04a", 34, 0, .3); f.position.set(k * EYE[0], EYE[1], 19); head.add(q, f); return { u: m.uniforms, f, at: [k * EYE[0], EYE[1], EYE[2]] }; });

  // ---- Arms ----
  const limbs = [1, -1].map((k) => {
    const up = new THREE.Group(), low = new THREE.Group(), hand = new THREE.Group(); g.add(up, low, hand);
    { const { t, add, rod, hoop, hose, box } = kit(); add(mesh(new THREE.SphereGeometry(8, 40, 28), joint)); add(mesh(tall(capped([[-26, 4.4, 4.6, 4.6], [-18, 5.6, 5.8, 5.8], [-8, 5.4, 5.6, 5.6]]), 36, 6), joint)); [-12, -16, -20].forEach((y) => hoop(pipe, 6, .5, [0, y, 0], FLAT)); hose(pipe, [[k * 4, -5, 5], [k * 6.8, -14, 5], [k * 3.6, -25, 4.4]], .7); hose(dark, [[k * -4, -5, -5], [k * -6.8, -14, -4], [k * -3.6, -25, -4]], .9); box(shell, [k * 5.8, -15, 0], [2, 11, 6.4]); put(up, t); }
    const cap_ = new THREE.Group(); g.add(cap_); cap_.position.set(k * (SHOULDER[0] + 1.4), SHOULDER[1] + 1.6, SHOULDER[2]); cap_.rotation.z = k * -.2;
    { const { t, add, hoop, box } = kit(); add(mesh(new THREE.SphereGeometry(12.4, 64, 32, 0, TAU, 0, 1.75), limb, [0, 0, 0], [0, 0, 0], [1, 1.04, 1.08]), mesh(new THREE.SphereGeometry(11.7, 40, 20, 0, TAU, 0, 1.75), Object.assign(joint.clone(), { side: THREE.BackSide, onBeforeCompile: joint.onBeforeCompile, customProgramCacheKey: joint.customProgramCacheKey }), [0, 0, 0], [0, 0, 0], [1, 1.04, 1.08])); hoop(check, 12.3, 1.5, [0, -1.8, 0], FLAT, 90); box(shell, [0, 12.6, 0], [6, 1.4, 17]); box(trim, [0, 13.2, 0], [2.2, 1.2, 15]); for (let i = 0; i < 5; i++) box(joint, [k * 11.6, 3.6 + i * .2, -6 + i * 3], [2, 2.4, 1.6], [0, 0, k * -.3]); put(cap_, t); }
    { const { t, add, rod, hoop, box, hose } = kit(); rod(joint, 5.4, 5.4, 11.6, [0, 0, 0], ACROSS, 40); [-1, 1].forEach((q) => rod(pink, 3.8, 3.8, 1, [q * 6.2, 0, 0], ACROSS, 40)); add(mesh(tall(capped([[-25, 6.6, 6.8, 6.8, 0, 0, 3.4], [-20, 8.2, 8.4, 8.2, 0, 0, 3.6], [-10, 7.6, 7.8, 7.6, 0, 0, 3.4], [-4, 5.2, 5.4, 5.4, 0, 0, 3]]), 44, 7), limb)); hoop(shell, 7.4, 1.3, [0, -23.6, 0], FLAT, 60); hoop(check, 7.6, 1.1, [0, -12, 0], FLAT, 60); box(shell, [k * 7.4, -15.6, 0], [2.4, 10, 8]); for (let i = 0; i < 4; i++) box(dark, [k * 8.7, -12.4 - i * 2.1, 0], [.5, 1, 6]); rod(joint, 4.2, 4.6, 5, [0, -27, 0]); put(low, t); }
    // The hand: palm up, flat enough to land on, fingers along +z.
    const fingers = [];
    { const { t, add, box, hoop } = kit(); add(mesh(new THREE.BoxGeometry(1, 1, 1), dark, [0, -2.6, 0], [0, 0, 0], [15, 3.6, 17])); add(mesh(tall(capped([[-5.4, 6, 8, 8, 0, 0, 4.4], [-4, 8, 9, 9.2, 0, 0, 5], [-1.2, 8.7, 9.5, 9.7, 0, 0, 6], [-.36, 8.4, 9.3, 9.5, 0, 0, 6]]), 64, 5), joint)); box(shell, [0, -5.2, -.6], [13, 1.8, 13]);
      hoop(pipe, 5.4, .16, [0, .02, -1.4], FLAT, 80); for (let i = 0; i < 4; i++) box(pipe, [(i - 1.5) * 4.2, -2, 9.4], [3.3, 3, 1.4]); box(joint, [k * -8.8, -2.6, -3.4], [2.6, 3.6, 5]); put(hand, t); }
    const finger = (at, rot, sizes, thick, base) => { let to = new THREE.Group(); to.position.set(...at); to.rotation.set(...rot, "YXZ"); hand.add(to); const chain = []; sizes.forEach((len, i) => { const j = new THREE.Group(); if (i) j.position.z = sizes[i - 1]; to.add(j); const w = thick * (1 - i * .09), { t, add, rod, box } = kit(); rod(pipe, w * .52, w * .52, w * 1.06, [0, 0, 0], ACROSS, 24); add(mesh(skin([[.3, .02, .02, .02, 0, 0, 3.6], [.32, w * .42, w * .4, w * .42, 0, 0, 3.6], [1.2, w * .5, w * .44, w * .5, 0, 0, 3.6], [len - 1, w * .48, w * .42, w * .5, 0, 0, 3.6], [len - .25, w * .4, w * .34, w * .4, 0, 0, 3.2], [len - .2, .02, .02, .02, 0, 0, 3.2]], 28, 5), i === sizes.length - 1 ? trim : joint)); box(shell, [0, -w * .5, len * .5], [w * .8, w * .22, len * .62]); put(j, t); chain.push(j); to = j; }); fingers.push({ chain, base }); };
    [0, 1, 2, 3].forEach((i) => finger([(i - 1.5) * 4.25, -2, 9.6], [0, (i - 1.5) * .06, 0], [[7, 6, 4.6], [7.8, 6.6, 5], [7.6, 6.4, 5], [6.4, 5.2, 4.2]][k > 0 ? i : 3 - i], 3.7, [.05, .1, .12])); finger([k * -9.4, -2, -2.4], [0, k * -.95, 0], [6.6, 5.6], 4, [.02, .1]);
    const S = 1;
    if (k > 0) {
      const y = .03, c = [-2.6, y, 3.4]; flow(hand, ...[0, 1, 2, 3].map((i) => vein([[c[0], y, c[2]], [lerp(c[0], (i - 1.5) * 4.25, .7), y, 5.8], [(i - 1.5) * 4.25, y, 8.9]], 2, 12, .13, 30)), vein([c, [-3.4, y, -.6], [-1.6, y, -5.4], [0, y, -9]], 2, 18, .2, 40), vein([c, [-6, y, 1.6], [-8, y, -2]], 2, 12, .13, 24), vein([c, [3.4, y, .6], [4.6, y, -4], [1, y, -8.6]], 4, 20, .11, 40));
      fingers.slice(0, 4).forEach((f) => f.chain.forEach((j, n) => flow(j, vein([[0, 1.62 - n * .12, .9], [0, 1.66 - n * .12, 3], [0, 1.6 - n * .12, 5.2 - n * .8]], 13 + n * 6, 18 + n * 6, .13, 14))));
    } else flow(hand, vein([[0, .03, -9], [-2, .03, -3], [0, .03, 4]], 182, 198, .2, 30));
    flow(low, vein([[k * -2, -26, 6.4], [k * -3.4, -19, 8.5], [k * -3, -11, 8.2], [k * -2, -4, 5.8]], ...(k > 0 ? [44, 20] : [160, 182]), .34)); flow(up, vein([[k * -2, -25, 5], [k * -2.6, -16, 6.2], [k * -2, -7, 7]], ...(k > 0 ? [68, 48] : [138, 158]), .34));
    return { k, up, low, hand, fingers, S };
  });

  /*
    An arm. at is where the middle of its palm is, out which way its fingers
    point, face which way the palm looks, all in its own space; the elbow falls
    wherever it has to, towards pole. curl closes the hand.
  */
  const S = V(0, 0, 0), W = V(0, 0, 0), E = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), m4 = new THREE.Matrix4();
  const point = (grp, from, to, fore) => { a.subVectors(from, to).normalize(); b.crossVectors(a, fore).normalize(); c.crossVectors(b, a); m4.makeBasis(b, a, c); grp.position.copy(from); grp.quaternion.setFromRotationMatrix(m4); };
  const arm = (i, { at, out, face, pole, curl = 0, thumb = .95 }) => {
    const L = limbs[i]; S.set(L.k * SHOULDER[0], SHOULDER[1], SHOULDER[2]); const q = L.hand.quaternion; c.copy(out).normalize(); a.copy(face).addScaledVector(c, -face.dot(c)).normalize(); b.crossVectors(a, c); m4.makeBasis(b, a, c); q.setFromRotationMatrix(m4); L.hand.position.copy(at);
    W.set(0, -2, -WRIST).applyQuaternion(q).add(at); const d = Math.min(ARM * 2 - .05, S.distanceTo(W)); a.subVectors(W, S).normalize(); b.copy(pole).addScaledVector(a, -pole.dot(a)).normalize(); E.copy(S).addScaledVector(a, d / 2).addScaledVector(b, Math.sqrt(Math.max(0, ARM * ARM - d * d / 4)));
    const fore = V(0, 0, 1); point(L.up, S, E, fore); point(L.low, E, W, fore);
    L.fingers[4].chain[0].parent.rotation.y = -L.k * thumb;
    L.fingers.forEach((f) => f.chain.forEach((j, r) => { j.rotation.x = -(f.base[r] + curl * (r ? 1.25 : .9)); }));
  };
  return {
    group: g, head, jaw, eyes, arm, limbs, coat,
    set({ veins: run = 0, heart = 0, beat = 0, turn = 0, wave = -40, mouth = 0, coin = 0 }) {
      blood.uRun.value = run; blood.uBeat.value = beat; glass.uniforms.uOn.value = heart; glass.uniforms.uBeat.value = beat; glass.uniforms.uTurn.value = turn; hub.rotation.z = turn; halo.material.uniforms.uP.value = heart * (.42 + beat * .5); coat.uWave.value = wave;
      gullet.color.set("#ff6a1c").multiplyScalar(mouth); [sign, sign2, mark].forEach((q) => q.material.color.set("#ffb84a").multiplyScalar(coin));
    }
  };
}
