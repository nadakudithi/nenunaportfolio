import * as THREE from "three";
import { FOOT, RAIL, SEAT } from "./cockpit";
import { HOLE, holeGLSL } from "./hole";
import { T, clamp, flare, glow, lerp, mesh, rand, smooth, swarm } from "./kit";

/*
  Harsha, suited up. The suit is the jacket from the portrait: black sequins,
  silver ones over the shoulders, chrome gloves, the bronze triangle, and the
  chequered visor with its bar of light. Built about one unit tall, facing -z,
  with his feet at the origin, then sized to fit his own cockpit.
*/
const chequers = () => {
  const c = document.createElement("canvas"); c.width = 320; c.height = 96;
  const g = c.getContext("2d");
  for (let y = 0; y < 3; y++) for (let x = 0; x < 10; x++) { g.fillStyle = (x + y) % 2 ? "#eef4ff" : "#07080d"; g.fillRect(x * 32, y * 32, 32, 32); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
export const HIP = .44;
const THIGH = .2, SHIN = .2;
export const SIZE = .66, PACE = .24;   // how big he is beside the ship, and how long his stride
// Where you'd stand to climb aboard a ship parked here.
export const footOf = ([x, y, z], yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return new THREE.Vector3(x + FOOT[0] * c + FOOT[2] * s, y + FOOT[1], z - FOOT[0] * s + FOOT[2] * c); };
// An errand, by u. The scenes keep to the same times.
export const WHEN = { open: [.293, .338], out: [.332, .458], grab: [.455, .478], walk: [.478, .55], set: [.56, .585], done: .59, back: [.775, .83], in: [.83, .93], shut: [.925, .955] };

// Where on the way up a boot lands, a hand's on the sill, and the seat takes him (and the sound of it on the way down).
const TREADS = [...[0, 1, 2, 3, 4].map((k) => [(k + .7) / 5 * .55, "rung"]), [.6, "sill"], [.9, "seat", "strap"]];

export function buildPilot() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const suit = new THREE.MeshPhysicalMaterial({ color: "#1b1f2e", metalness: .5, roughness: .42, clearcoat: .6, envMapIntensity: 1.6 });
  const shell = new THREE.MeshPhysicalMaterial({ color: "#f1f4fb", metalness: .1, roughness: .25, clearcoat: 1, envMapIntensity: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#dfe7f5", metalness: 1, roughness: .12, envMapIntensity: 1.6 });
  const bronze = new THREE.MeshStandardMaterial({ color: "#d79a55", metalness: 1, roughness: .25, envMapIntensity: 1.6 });
  const black = new THREE.MeshStandardMaterial({ color: "#474e68", metalness: 1, roughness: .16, envMapIntensity: 1.6 });
  const silver = new THREE.MeshStandardMaterial({ color: "#eef3ff", metalness: 1, roughness: .14, envMapIntensity: 2.2 });
  const bar = glow("#8fdcff", 4);

  const hips = new THREE.Group(); hips.position.y = HIP; body.add(hips);
  const chest = new THREE.Group(); hips.add(chest);
  chest.add(mesh(new THREE.SphereGeometry(1, 32, 24), suit, [0, .17, 0], [0, 0, 0], [.145, .2, .105]), mesh(new THREE.SphereGeometry(1, 24, 16), suit, [0, .01, 0], [0, 0, 0], [.118, .09, .098]));
  // Sequins, all the way round; silver where they climb over the shoulders.
  const disc = new THREE.CylinderGeometry(.0125, .0125, .003, 6);
  const lay = (n, from, to, mat) => swarm(disc, mat, n, (i, o) => {
    const y = lerp(from, to, rand(i + 1)), a = rand(i + 40) * 6.283, r = Math.sqrt(Math.max(0, 1 - y * y));
    o.position.set(Math.cos(a) * r * .148, .17 + y * .203, Math.sin(a) * r * .108);
    o.lookAt(Math.cos(a) * r * 2 + (rand(i) - .5) * .5, .17 + y * 1.4 + (rand(i + 9) - .5) * .5, Math.sin(a) * r * 2.6); o.rotateX(Math.PI / 2);
  });
  chest.add(lay(420, -.9, .55, black), lay(230, .5, .96, silver));
  chest.add(mesh(new THREE.TorusGeometry(.03, .006, 4, 3), bronze, [0, .15, -.112], [.1, 0, Math.PI / 2]), mesh(new THREE.TorusGeometry(.112, .014, 8, 36), chrome, [0, .03, 0], [Math.PI / 2, 0, 0], [1, .84, 1]));
  // The jet on his back.
  const jets = [1, -1].map((k) => {
    chest.add(mesh(new THREE.CapsuleGeometry(.042, .15, 6, 14), shell, [k * .055, .18, .125]), mesh(new THREE.CylinderGeometry(.024, .036, .04, 14), chrome, [k * .055, .07, .125]));
    const f = flare("#6cc6ff", .5, 0, .3); f.position.set(k * .055, .01, .125); chest.add(f); return f;
  });
  // Helmet.
  const head = new THREE.Group(); head.position.y = .47; chest.add(head);
  const seg = (r, spread, a, b, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 40, 16, Math.PI * 1.5 - spread, spread * 2, a, b - a), mat);
  head.add(mesh(new THREE.SphereGeometry(.142, 40, 30), shell), mesh(new THREE.TorusGeometry(.095, .02, 10, 36), chrome, [0, -.112, 0], [Math.PI / 2, 0, 0]));
  head.add(seg(.147, 1.25, 1.06, 1.92, new THREE.MeshPhysicalMaterial({ map: chequers(), metalness: .3, roughness: .08, clearcoat: 1, envMapIntensity: 1.2 })), seg(.151, 1.2, 1.4, 1.54, bar));
  [1, -1].forEach((k) => head.add(mesh(new THREE.CylinderGeometry(.034, .034, .03, 20), chrome, [k * .142, -.005, 0], [0, 0, Math.PI / 2])));
  head.add(mesh(new THREE.CylinderGeometry(.003, .004, .1, 6), chrome, [.11, .13, .03], [0, 0, -.4]), mesh(new THREE.SphereGeometry(.009, 8, 6), glow("#ff9a5c", 3), [.13, .178, .03]));

  const limb = (parent, at, upper, lower, r, end) => {
    const top = new THREE.Group(), low = new THREE.Group(); top.position.set(...at); low.position.y = -upper;
    top.add(mesh(new THREE.CapsuleGeometry(r, upper - r, 6, 14), suit, [0, -upper / 2, 0]), mesh(new THREE.SphereGeometry(r * 1.12, 16, 12), chrome, [0, -upper, 0]), low);
    low.add(mesh(new THREE.CapsuleGeometry(r * .92, lower - r, 6, 14), suit, [0, -lower / 2, 0])); end(low);
    parent.add(top); return { top, low };
  };
  const legs = [-1, 1].map((k) => limb(hips, [k * .066, -.02, 0], THIGH, SHIN, .05, (low) => low.add(mesh(new THREE.SphereGeometry(1, 20, 14), shell, [0, -SHIN + .012, -.022], [0, 0, 0], [.056, .05, .085]), mesh(new THREE.CylinderGeometry(.052, .056, .05, 18), chrome, [0, -SHIN + .06, 0]))));
  const arms = [-1, 1].map((k) => limb(chest, [k * .15, .285, 0], .15, .14, .037, (low) => low.add(mesh(new THREE.SphereGeometry(.043, 18, 14), chrome, [0, -.155, 0]), mesh(new THREE.CylinderGeometry(.04, .043, .03, 16), shell, [0, -.115, 0]))));

  // Two fingers up, for photographs.
  const vees = arms.map(({ low }) => { const v = new THREE.Group(); [-1, 1].forEach((k) => v.add(mesh(new THREE.CapsuleGeometry(.0125, .06, 4, 10), chrome, [k * .021, -.215, 0], [0, 0, k * .3]))); v.rotation.y = Math.PI / 2; v.visible = false; low.add(v); return v; });

  /*
    What the visor sees: the black hole, and really it. Every bit of the glass
    sends its light off the way a mirror would, and that light is followed round
    the hole just as it is in the sky, so the two always match. The glass counts
    as flatter than the helmet it's on, or there'd be next to nothing to see;
    flattened about the very spot that faces halfway from us to the hole, which
    is where a mirror would have it, and then eased towards the middle of the glass.
    And it's a helmet, not a mirror: the glass is thick and not quite true, so what's
    in it is pulled out of shape, smeared along the curve and split into colours.
  */
  const eye = { uT: T, uK: { value: 0 }, uSky: { value: null }, uPower: { value: 1 }, uIn: { value: new THREE.Matrix4() }, uTurn: { value: new THREE.Matrix3() }, uAt: { value: new THREE.Vector3() } };
  const seen = new THREE.Mesh(new THREE.SphereGeometry(.1535, 56, 28, Math.PI * 1.5 - 1.27, 2.54, 1.03, .92), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: eye,
    vertexShader: `uniform vec3 uAt; varying vec3 vN, vW, vF, vH; varying vec2 vU; void main() { vU = uv * 2. - 1.; vN = mat3(modelMatrix) * normal; vec3 o = modelMatrix[3].xyz; vH = normalize(normalize(cameraPosition - o) + normalize(uAt - o)); vF = vH + .4 * (vH - mat3(modelMatrix) * vec3(0., 0., -1.) / length(modelMatrix[2].xyz)); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN, vW, vF, vH; varying vec2 vU; uniform mat4 uIn; uniform mat3 uTurn; uniform float uK;
      #define HOLE_TURN uTurn
      #define HOLE_GRAIN .5
      ` + holeGLSL(HOLE) + `
      void main() {
        // The shape of the glass, round at the corners.
        float edge = pow(pow(abs(vU.x), 5.) + pow(abs(vU.y), 3.5), .25), glass = 1. - smoothstep(1. - fwidth(edge) * 1.5, 1., edge); if (glass <= 0.) discard;
        vec3 look = normalize(vW - cameraPosition), N = normalize(vN), F = normalize(vF), c = vec3(0.), all = vec3(0.); vec2 g = vU * vec2(2.6, 1.3);
        // Waves in the glass: long ones that bend it, short ones that tear its edges.
        vec3 wave = vec3(noise(vec3(g * 1.1, 3.)) - .5, noise(vec3(g * 1.3 + 7., 1.)) - .5, 0.) * .13 + vec3(noise(vec3(g * 4.2, 5.)) - .5, noise(vec3(g.x * 2.4, g.y * 7. + 3., 9.)) - .5, 0.) * .04;
        float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 6; i++) {
        float k = (float(i) + jit) / 6.; vec3 tint = clamp(vec3(1.5 - abs(k * 4. - 3.2), 1.5 - abs(k * 4. - 2.), 1.5 - abs(k * 4. - .8)), 0., 1.) + .06, n = normalize(mix(N, F, mix(.55, .72, k)) + wave * mix(.8, 1.15, k)), r = reflect(look, n), l;
        vec3 o = (uIn * vec4(vW, 1.)).xyz, d = normalize(mat3(uIn) * r); float b = dot(o, d), q = b * b - dot(o, o) + RAD * RAD;
        if (q > 0. && b < 0.) l = hole(o + d * (-b - sqrt(q)), d); else l = textureCube(uSky, r).rgb;
        c += min(l, vec3(3.)) * tint; all += tint; }
        c /= all;
        // Gold on the inside of the glass, and a thin bright lip where it turns away.
        float rim = pow(1. - clamp(dot(-look, N), 0., 1.), 3.);
        c = c * vec3(1.06, .97, .84) + vec3(1., .5, .2) * (.012 + rim * .1);
        // A little of the chequers through it, but not where the light itself would glint off them.
        gl_FragColor = vec4(c * uK, mix(.93, 1., smoothstep(.86, .96, dot(N, normalize(vH)))) * min(uK, 1.)) * glass; }`
  })); head.add(seen);

  let stepped = 0;
  const p = { walk: 0, stride: 0, crouch: 0, lean: 0, sit: 0, left: [0, .1, .25], right: [0, .1, .25], head: [0, 0], jet: 0, climb: 0, rung: 0, spread: [0, 0], tilt: 0, free: 0, peace: 0, twist: 0, split: 0 };
  const spot = new THREE.Vector3(), from = new THREE.Vector3(), turnY = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0); let climbed = null;
  const stride = (dist, play, on = "pad") => { const n = Math.floor(dist / PACE); if (n !== stepped) { if (Math.abs(n - stepped) < 3) play?.("step", { on }); stepped = n; } return dist / PACE * Math.PI; };
  const api = {
    group, amble: stride, arms, chest,
    // What's in his visor: the black hole itself, and how bright; and how much of his own light he's left on.
    sees(hole, k, light = 1) { eye.uK.value = k; seen.visible = !!hole && k > .01; if (seen.visible) { eye.uIn.value.copy(hole.matrixWorld).invert(); eye.uTurn.value.setFromMatrix4(hole.matrixWorld); eye.uAt.value.setFromMatrixPosition(hole.matrixWorld); eye.uSky.value = hole.material.uniforms.uSky.value; } bar.color.set("#8fdcff").multiplyScalar(4 * light); },
    // Pose him. Arms are [forward, out, elbow]; time keeps him breathing.
    pose(o, time = 0) {
      const q = { ...p, ...o }, swing = Math.sin(q.walk) * .62 * q.stride, breathe = Math.sin(time * 1.7) * .02;
      const thigh = [q.crouch * 1.35 + q.sit * 1.5 + swing, q.crouch * 1.35 + q.sit * 1.42 - swing]; thigh[0] += q.split; thigh[1] -= q.split * .8;
      const knee = [q.crouch * 2.2 + q.sit * (1.35 + Math.sin(time * 1.3) * .22) + Math.max(0, -Math.cos(q.walk)) * .8 * q.stride, q.crouch * 2.2 + q.sit * (1.3 + Math.sin(time * 1.3 + 1.6) * .22) + Math.max(0, Math.cos(q.walk)) * .8 * q.stride];
      // On the ladder: opposite hand and foot, one rung at a time.
      [0, 1].forEach((i) => { const s = Math.sin(q.rung * Math.PI + i * Math.PI); thigh[i] += q.climb * (.62 + s * .5); knee[i] += q.climb * (1.02 + s * .62); });
      legs.forEach((l, i) => { l.top.rotation.x = thigh[i]; l.top.rotation.z = (i ? 1 : -1) * q.spread[i]; l.low.rotation.x = -knee[i]; });
      const c = q.crouch; hips.position.z = 0; hips.position.y = HIP - (1 - Math.cos(c * 1.35)) * THIGH - (1 - Math.cos(c * .85)) * SHIN + Math.abs(Math.cos(q.walk)) * .018 * q.stride;
      // Or told where his hips and feet are, and the knees work it out: [up, back] each.
      if (q.hips) { hips.position.y = q.hips[0]; hips.position.z = q.hips[1]; q.feet.forEach(([y, z], i) => { const down = q.hips[0] - .02 - y, on = q.hips[1] - z, d = Math.min(.3995, Math.hypot(down, on)), b = Math.acos(d / (THIGH + SHIN)); legs[i].top.rotation.x = Math.atan2(on, down) + b; legs[i].low.rotation.x = -2 * b; }); }
      chest.rotation.set(-q.lean + breathe * .6, swing * .16 + q.twist, q.tilt);
      [q.left, q.right].forEach(([f, out, bend], i) => { const k = i ? 1 : -1; const s = Math.sin(q.rung * Math.PI + (1 - i) * Math.PI); f = lerp(f, 2.05 + s * .5, q.climb); bend = lerp(bend, .62 - s * .45, q.climb); arms[i].top.rotation.set(f + (i ? 1 : -1) * swing * .75, 0, k * (out + breathe)); arms[i].low.rotation.x = bend; });
      // Hands told where to be, [up, back] each: elbows bend out of the way.
      if (q.hands) q.hands.forEach(([y, z, out = .3], i) => { const a = .15, b = .155, c = Math.cos(q.lean), s = Math.sin(q.lean), down = hips.position.y + .285 * c - y, on = hips.position.z - .285 * s - z, d = Math.min(.303, Math.hypot(down, on)), k = i ? 1 : -1; arms[i].top.rotation.set(Math.atan2(on, down) + q.lean - Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), 0, k * out); arms[i].low.rotation.x = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)); });
      // Or let go altogether.
      if (q.free) arms.forEach(({ top, low }, i) => { const k = i ? 1 : -1, r = top.rotation; r.set(lerp(r.x, .25, q.free), 0, lerp(r.z, k * (1.95 + Math.sin(time * 5 + i) * .1), q.free)); low.rotation.x = lerp(low.rotation.x, .3, q.free); });
      vees.forEach((v) => { v.visible = q.peace > .02; v.scale.setScalar(Math.max(.01, q.peace)); });
      head.rotation.set(q.head[0] + q.lean * .6, q.head[1], 0);
      jets.forEach((f, i) => { f.material.uniforms.uP.value = q.jet * (1.1 + Math.sin(time * 40 + i) * .3); });
    },
    // Where something held in both hands sits.
    hands(v) { return v.set(0, HIP + .17, -.25).applyMatrix4(group.matrixWorld); },
    face(y) { group.rotation.set(0, y, 0); },
    /*
      Climbing aboard, by u: up the ladder, a leg over the sill, down into the
      seat. Run it backwards and he climbs out. At 1 he's at the controls.
    */
    board(ship, u, time, play) {
      group.visible = true; group.scale.setScalar(SIZE); ship.updateMatrixWorld();
      const up = clamp(u / .55), over = clamp((u - .55) / .23), sit = smooth(.78, 1, u);
      const [x0, y0, z0] = FOOT, near = .17, rx = (y) => lerp(RAIL[1][0], RAIL[0][0], clamp((y - RAIL[1][1]) / (RAIL[0][1] - RAIL[1][1]))) - near;
      const n = up * 5, rung = Math.floor(n) + smooth(.15, .85, n % 1), y = y0 + rung / 5 * .5; let yaw = -Math.PI / 2;
      from.set(lerp(x0, rx(y), smooth(0, .12, up)), y, z0);
      if (over > 0) { const k = smooth(0, 1, over); from.set(lerp(rx(y), 0, k), lerp(y, -.14, k) + Math.sin(over * Math.PI) * .3, lerp(z0, -1.1, k)); yaw = lerp(-Math.PI / 2, 0, smooth(.35, 1, over)); }
      if (sit > 0) { from.set(0, lerp(-.14, SEAT[1] - HIP * SIZE, sit), lerp(-1.1, SEAT[2], sit)); yaw = 0; }
      // Each of these sounds once as it's passed, either way. Without play we're only posing him, and that mustn't count.
      if (play) { const was = climbed ?? u; climbed = u; if (Math.abs(u - was) < .3) TREADS.forEach(([m, name, down]) => { if (was < m && u >= m) play(name); else if (was >= m && u < m) play(down || name); }); }
      group.position.copy(ship.localToWorld(from)); ship.getWorldQuaternion(group.quaternion).multiply(turnY.setFromAxisAngle(UP, yaw));
      const climb = smooth(0, .1, up) * (1 - smooth(0, .4, over)), lift = Math.sin(over * Math.PI), idle = Math.sin(time * .9) * .03;
      api.pose({ climb, rung, crouch: lift * .45, lean: climb * .08 + lift * .35 - sit * .12, sit: sit * .98, head: [sit * -.04 + climb * .28 * (1 - up), sit * Math.sin(time * .35) * .16], left: [lerp(.4 + lift * .9, 1.02 + idle, sit), lerp(.2 + lift * .4, .16, sit), lerp(.4, .42, sit)], right: [lerp(.4 + lift * .9, 1.0 - idle, sit), lerp(.2 + lift * .4, -.1, sit), lerp(.4, .55, sit)] }, time);
      group.updateMatrixWorld(true);
    },
    /*
      One errand, by u: down the ladder, take the thing from the locker, over to
      the socket, set it down, stand back, and home again. stay keeps him there,
      waving. Outside those times he's at the controls.
    */
    errand(u, { foot, a, b, socket, item, rest, stay }, ship, time, play) {
      const W = WHEN, part = ([p, q]) => clamp((u - p) / (q - p)); if (item) item.visible = u > W.grab[0];
      if (u < W.out[1]) return api.board(ship, 1 - part(W.out), time, play);
      if (!stay && u > W.in[0]) return api.board(ship, part(W.in), time, play);
      group.visible = true; group.scale.setScalar(SIZE);
      const way = (k) => group.position.copy(foot).multiplyScalar((1 - k) ** 2).addScaledVector(a, 2 * k * (1 - k)).addScaledVector(b, k * k), long = foot.distanceTo(a) + a.distanceTo(b);
      const heading = (k, s) => { spot.copy(a).sub(foot).multiplyScalar(1 - k).addScaledVector(from.copy(b).sub(a), k).multiplyScalar(s); return Math.atan2(-spot.x, -spot.z); };
      const carry = { left: [1.05, .02, .75], right: [1.05, .02, .75] }, pose = {}, at = Math.atan2(-(socket.x - b.x), -(socket.z - b.z)); let yaw = at; const wrap = (p, q, k) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
      const hull = spot.set(0, 0, 0).applyMatrix4(ship.matrixWorld), first = Math.atan2(-(hull.x - foot.x), -(hull.z - foot.z)), mix = (x, y, k) => x.map((v, i) => lerp(v, y[i], k));
      if (u < W.walk[0]) { const k = part(W.grab); way(0); yaw = wrap(first, heading(0, 1), smooth(.45, 1, k)); Object.assign(pose, { left: mix([.1, .1, .3], carry.left, smooth(0, .4, k)), right: mix([.1, .1, .3], carry.right, smooth(0, .4, k)) }); }
      else if (u < W.walk[1]) { const k = part(W.walk); way(k); yaw = heading(k, 1); Object.assign(pose, carry, { walk: stride(long * k, play), stride: smooth(0, .08, k) * smooth(1, .92, k) }); }
      else if (stay || u < W.back[0]) {
        const down = smooth(W.walk[1], W.set[0], u) * smooth(W.done + .03, W.set[1], u), done = smooth(W.set[1], W.done + .03, u); way(1); yaw = wrap(heading(1, 1), at, smooth(W.walk[1], W.walk[1] + .008, u));
        Object.assign(pose, { crouch: down * .62, lean: down * .5, left: mix(carry.left, [.05, .16, .3], done), right: mix(carry.right, [.05, .16, .3], done), head: [done * .22, 0] });
        // Something's just happened to the planet: arms up.
        const cheer = stay ? 0 : smooth(.64, .67, u) * smooth(.765, .74, u); pose.left = mix(pose.left, [0, 2.6 + Math.sin(time * 4) * .14, .1], cheer); pose.right = mix(pose.right, [0, 2.6 - Math.sin(time * 4) * .14, .1], cheer);
        if (stay) { const w = smooth(.66, .74, u); yaw = wrap(yaw, stay, w); pose.head = [0, 0]; pose.right = mix(pose.right, [0, 2.5 + Math.sin(time * 3.4) * .28, .35], w); }
      } else { const k = part(W.back); way(1 - k); yaw = wrap(at, heading(1 - k, -1), smooth(0, .12, k)); yaw = wrap(yaw, first, smooth(.9, 1, k)); Object.assign(pose, { walk: stride(long * k, play), stride: smooth(0, .08, k) * smooth(1, .92, k), left: [0, .1, .4], right: [0, .1, .4] }); }
      api.face(yaw); api.pose(pose, time); group.updateMatrixWorld(true);
      if (item) { const k = part(W.grab), out = smooth(0, .55, k); api.hands(spot); from.set(-.3, -.12, -.75); ship.localToWorld(from); item.position.lerpVectors(from, spot, out); if (u > W.set[0]) item.position.lerpVectors(spot, rest, smooth(W.set[0], W.set[1], u)); item.scale.setScalar(lerp(.2, 1, out)); }
    }
  };
  return api;
}
