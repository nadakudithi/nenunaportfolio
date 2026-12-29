import * as THREE from "three";
import { buildCockpit, hullSkin } from "./cockpit";
import { NOISE, T, clamp, col, drawWords, flare, glow, lerp, loft, mesh, rand, swarm } from "./kit";
import { plating } from "./plating";
import { BOX, decal, detail, hazard, stencil, throws } from "./surface";
import { wound } from "./wound";

/*
  The ship, SH-01. It's cut from Harsha's own portrait: a black hull, a
  chequered visor with a bar of light for a cockpit, silver sequins laid over
  the shoulders as scales, chrome fingers for landing gear, and the bronze
  triangle from the chain set into the spine. It flies on a gyroscope: three
  rings turning round a captive star. The nose points down -z.
*/

const plume = (length, width, hex) => {
  const g = new THREE.CylinderGeometry(1, .25, 1, 28, 24, true);
  g.translate(0, -.5, 0); g.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: T, uC: { value: col(hex) }, uPush: { value: .5 } },
    vertexShader: `varying float vL; varying vec3 vN, vV; varying float vA; uniform float uPush, uT; void main() { vec3 p = position; vL = p.z; vA = atan(p.y, p.x); p.xy *= 1. + .12 * sin(vL * 22. - uT * 40.) * vL; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(p, 1.); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + `varying float vL; varying vec3 vN, vV; varying float vA; uniform vec3 uC; uniform float uPush, uT; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float n = noise(vec3(cos(vA) * 2., sin(vA) * 2., vL * 9. - uT * 16.)); float diamonds = .55 + .45 * pow(.5 + .5 * cos(vL * 34.), 3.); float a = pow(clamp(1. - vL, 0., 1.), 1.8) * pow(f, 1.6) * (.55 + n * .8) * diamonds; vec3 c = mix(uC, vec3(1.), pow(max(0., 1. - vL * 2.4), 2.) * f); gl_FragColor = vec4(c * a * (1. + uPush * 3.4), 1.); }`
  });
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  m.push = (k) => { material.uniforms.uPush.value = k; m.scale.set(width * (1 + k * .25), width * (1 + k * .25), length * (.45 + k * 1.5)); };
  m.push(.3);
  return m;
};

export function buildShip() {
  const ship = new THREE.Group();
  const life = { bevel: .006, scale: .55 }, hull = plating(detail(new THREE.MeshPhysicalMaterial({ color: "#1a1f30", metalness: .8, roughness: .34, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 2.1 }), { ...life, wear: .4, grime: .7 }), { tile: .8, relief: .55, soot: .45 });
  const plate = plating(detail(new THREE.MeshStandardMaterial({ color: "#333a52", metalness: .85, roughness: .42, envMapIntensity: 1.7 }), { ...life, wear: .9, grime: 1 }), { tile: 1.3, relief: .8, soot: .6 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#dfe7f5", metalness: 1, roughness: .1, envMapIntensity: 1.7 });
  const bronze = new THREE.MeshStandardMaterial({ color: "#d79a55", metalness: 1, roughness: .22, envMapIntensity: 1.6 });
  const light = glow("#7fd4ff", 3.2), warm = glow("#ffb26b", 3);

  // Fuselage: a long low blade, wide at the shoulders, pinched before the drive.
  const body = [[-2.35, .015, .012, 0, -.05], [-2.1, .11, .06, 0, -.045, 2.3], [-1.7, .235, .125, 0, -.02, 2.4], [-1.2, .34, .2, 0, .01, 2.5], [-.65, .44, .255, 0, .03, 2.6], [-.1, .5, .26, 0, .03, 2.7], [.4, .42, .23, 0, .02, 2.6], [.8, .27, .185, 0, .01, 2.3], [1.08, .2, .16]];
  const at = (z) => { let i = 0; while (i < body.length - 2 && z > body[i + 1][0]) i++; const a = body[i], b = body[i + 1], k = clamp((z - a[0]) / (b[0] - a[0])); return { w: lerp(a[1], b[1], k), h: lerp(a[2], b[2], k), y: lerp(a[4] || 0, b[4] || 0, k), e: lerp(a[5] || 2, b[5] || 2, k) }; };
  ship.add(mesh(hullSkin(at, -2.35, 1.08), hull), mesh(new THREE.CircleGeometry(1, 32), plate, [0, 0, 1.08], [0, 0, 0], [.2, .16, 1]));
  // Belly keel, and panel seams that catch the light.
  ship.add(mesh(loft([[-1.5, .02, .02, 0, -.12], [-.7, .15, .09, 0, -.21, 3], [.3, .19, .1, 0, -.2, 3], [.95, .06, .05, 0, -.13]], 20), plate));
  [-1.35, -.9, -.38, .18, .62].forEach((z) => { const s = at(z), open = z < -.7 ? .92 : 0; const r = mesh(new THREE.TorusGeometry(1, .008, 6, 64, Math.PI * 2 - open * 2).rotateZ(Math.PI / 2 + open), plate, [0, s.y, z], [0, 0, 0], [s.w * 1.012, s.h * 1.02, 1]); ship.add(r); });

  // The cockpit, its canopy, and the ladder up to it.
  const pit = buildCockpit(at, { hull, plate, chrome, bronze }), visor = pit.lid; ship.add(pit.inside, visor, ...pit.ladder);

  // Sequins: scales laid in rows from the shoulders back, each tipped its own way.
  const scale = new THREE.CylinderGeometry(.03, .03, .007, 6);
  const sequin = new THREE.MeshStandardMaterial({ color: "#eaf1ff", metalness: 1, roughness: .13, envMapIntensity: 2.3 });
  const rows = 25, per = 40;
  const scales = swarm(scale, sequin, rows * per, (i, o) => {
    const r = Math.floor(i / per), k = i % per;
    const z = -.72 + r * .06 + (k % 2) * .02;
    const s = at(z), a = lerp(.18, Math.PI - .18, (k + (r % 2) * .5) / per);
    const fade = Math.abs(Math.cos(a));                        // densest at the shoulders, bare along the spine
    const c = Math.cos(a), n = Math.sin(a), e = 2 / 2.6;
    o.position.set(s.w * Math.sign(c) * Math.abs(c) ** e * 1.012, s.y + s.h * n ** e * 1.025, z);
    o.rotation.set((rand(i) - .5) * .5 + .14, 0, a - Math.PI / 2 + (rand(i + 99) - .5) * .5);
    o.scale.setScalar(rand(i + 5) < fade * 1.5 - .12 - r * .012 ? .75 + rand(i + 31) * .5 : .0001);
  });
  ship.add(throws(scales));

  // Wings: two pairs of swept blades with lit edges.
  const wingShape = (pts) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach((p) => (p.length === 2 ? s.lineTo(...p) : s.bezierCurveTo(...p))); s.closePath(); return s; };
  const wing = wingShape([[0, -.55], [.7, -.5, 1.35, -.2, 2.05, .75], [2.1, .95], [1.5, .62, .95, .55, .55, .72], [0, .55]]);
  const wingGeo = new THREE.ExtrudeGeometry(wing, { depth: .035, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 3, curveSegments: 24 });
  wingGeo.rotateX(Math.PI / 2); wingGeo.translate(0, .017, 0);
  const inner = new THREE.ExtrudeGeometry(wingShape([[.3, -.3], [.8, -.25, 1.2, .02, 1.62, .55], [1.2, .42, .8, .38, .3, .42]]), { depth: .012, bevelEnabled: false, curveSegments: 20 });
  inner.rotateX(Math.PI / 2);
  const fin = new THREE.ExtrudeGeometry(wingShape([[0, 0], [.25, .1, .42, .4, .5, .95], [.62, .98], [.64, .6, .62, .25, .7, 0]]), { depth: .022, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 2 });
  fin.rotateY(-Math.PI / 2);
  const lead = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24, m = 1 - u; lead.push(new THREE.Vector3(3 * m * m * u * .7 + 3 * m * u * u * 1.35 + u ** 3 * 2.05, .0, m ** 3 * -.55 + 3 * m * m * u * -.5 + 3 * m * u * u * -.2 + u ** 3 * .75 - .025)); }
  const edge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lead), 50, .011, 6);
  const nameCanvas = drawWords(["SRI HARSHA"], { width: 1024, height: 160, size: 112, color: "#dfe9ff" });
  const nameMap = new THREE.CanvasTexture(nameCanvas); nameMap.colorSpace = THREE.SRGBColorSpace; nameMap.anisotropy = 8;
  const plumes = [];
  [1, -1].forEach((k) => {
    const w = new THREE.Group();
    w.position.set(k * .32, .0, .12); w.scale.x = k; w.rotation.z = k * -.13;
    w.add(mesh(wingGeo, hull), mesh(inner, plate, [0, .05, .02]), mesh(edge, light));
    // Small second pair above, swept the other way.
    w.add(mesh(wingGeo, plate, [-.05, .12, .5], [0, .35, .5], [.36, .7, .5]));
    w.add(mesh(fin, hull, [1.86, .0, .42], [0, 0, -.12], .62), mesh(fin, hull, [1.86, -.01, .42], [Math.PI, Math.PI, .12], [.4, .36, .62]));
    w.add(mesh(new THREE.SphereGeometry(.026, 10, 8), k > 0 ? light : warm, [2.07, .01, .86]));
    ship.add(w);
    // Nacelle, slung under the wing root.
    const n = new THREE.Group();
    n.position.set(k * .66, -.09, .5);
    n.add(mesh(loft([[-.75, .02, .02], [-.6, .085, .085], [-.2, .125, .125], [.3, .135, .135], [.55, .105, .105], [.62, .115, .115]], 28), hull));
    [-.35, -.1, .16, .4].forEach((z) => n.add(mesh(new THREE.TorusGeometry(.131, .012, 8, 36), chrome, [0, 0, z])));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; n.add(mesh(new THREE.BoxGeometry(.018, .008, .34), i % 2 ? plate : chrome, [Math.cos(a) * .137, Math.sin(a) * .137, .03], [0, 0, a + Math.PI / 2])); }
    n.add(mesh(new THREE.CircleGeometry(.098, 28), glow("#a9e6ff", 4.5), [0, 0, .615]));
    const f = plume(1.5, .1, "#4fb4ff"); f.position.z = .61; n.add(f); plumes.push(f);
    ship.add(n);
    // Chrome fingers under the chin (they fold in at speed).
    for (let i = 0; i < 3; i++) ship.add(mesh(new THREE.CapsuleGeometry(.018, .2, 6, 12), chrome, [k * (.1 + i * .055), -.16 - i * .006, -1.18 + i * .13], [Math.PI / 2 - .12, 0, k * -.16]));
    // The name, on the wing.
    const tag = mesh(new THREE.PlaneGeometry(.92, .145), new THREE.MeshBasicMaterial({ map: nameMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [k * 1.02, -.012, .4], [-Math.PI / 2, k * -.13, k * -.42]);
    tag.rotation.order = "YXZ"; ship.add(tag);
    // The small print: what not to stand on, and what's hot.
    [[decal(.3, .05, stencil("NO STEP", "#ffb26b"), { px: 256, power: 1.8, worn: .3 }), [1.5, .075, .46], .52], [decal(.34, .034, hazard(), { px: 256, worn: .5 }), [.62, .068, .5], 0]].forEach(([m, [x, y, z], turn]) => { m.position.set(x, y, z); m.rotation.set(-Math.PI / 2, 0, -turn); if (k < 0) m.scale.x = -1; m.material.side = THREE.DoubleSide; w.add(m); });
  });

  // Greebles: vents, hatches and pipes along the spine.
  ship.add(swarm(BOX, plate, 90, (i, o) => { const z = -.55 + rand(i) * 1.45, s = at(z), x = (rand(i + 7) - .5) * .17; o.position.set(x, s.y + s.h * .985, z); o.scale.set(.012 + rand(i + 3) * .04, .012 + rand(i + 13) * .026, .02 + rand(i + 23) * .09); }));
  ship.add(mesh(new THREE.CylinderGeometry(.006, .012, .42, 8), chrome, [.06, .42, .28], [.5, 0, -.1]), mesh(new THREE.SphereGeometry(.014, 8, 8), warm, [.081, .606, .381]));
  // The triangle off his chain.
  const tri = mesh(new THREE.TorusGeometry(.09, .016, 4, 3), bronze, [0, .285, -.32], [-Math.PI / 2, 0, Math.PI / 2]);
  ship.add(tri, mesh(new THREE.CircleGeometry(.052, 3), glow("#ffc27a", 2), [0, .283, -.32], [-Math.PI / 2, 0, Math.PI / 2]));

  // The drive: a captive star inside three turning rings.
  const drive = new THREE.Group(); drive.position.z = 1.36;
  const core = mesh(new THREE.IcosahedronGeometry(.115, 4), new THREE.ShaderMaterial({ uniforms: { uT: T, uPush: { value: 0 } }, vertexShader: `varying vec3 vP, vN; void main() { vP = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: NOISE + `varying vec3 vP, vN; uniform float uT, uPush; void main() { float n = fbm3(vP * 16. + uT * 1.4); vec3 c = mix(vec3(.12, .45, 1.), vec3(1.), smoothstep(.3, .7, n)); gl_FragColor = vec4(c * (2.4 + uPush * 4.), 1.); }` }));
  const halo = flare("#5ab8ff", 1.15, .55, .5);
  drive.add(core, halo);
  const rings = [.3, .39, .48].map((r, i) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(r, .021 - i * .002, 10, 80), i === 1 ? bronze : chrome));
    const n = 8 + i * 4;
    g.add(swarm(new THREE.BoxGeometry(.05, .034, .05), hull, n, (j, o) => { const a = (j / n) * Math.PI * 2; o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); o.rotation.z = a; }));
    g.add(swarm(new THREE.BoxGeometry(.012, .05, .056), light, n, (j, o) => { const a = ((j + .5) / n) * Math.PI * 2; o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); o.rotation.z = a; }));
    drive.add(g);
    return g;
  });
  [0, 1, 2].forEach((i) => { const a = (i / 3) * Math.PI * 2 + Math.PI / 2; const arm = mesh(loft([[-.42, .03, .03], [0, .024, .034], [.16, .012, .012]], 10), plate, [Math.cos(a) * .22, Math.sin(a) * .2, -.05]); drive.add(arm); });
  const main = plume(2.6, .19, "#4aa8ff"); main.position.z = .08; drive.add(main); plumes.push(main);
  ship.add(drive);

  // It brings its own key light, so it always reads against the dark.
  const key = new THREE.PointLight("#bfe2ff", 9, 14, 1.8); key.position.set(-2.4, 3, 1.6);
  const back = new THREE.PointLight("#58b4ff", 5, 5, 2); back.position.set(0, .2, 2);
  ship.add(key, back);

  // Three legs, folded away in flight.
  const legs = [[0, -.1, -.95], [.42, -.12, .45], [-.42, -.12, .45]].map(([x, y, z]) => {
    const g = new THREE.Group(); g.position.set(x, y, z);
    g.add(mesh(new THREE.CylinderGeometry(.026, .02, .46, 10), chrome, [0, -.23, 0]), mesh(new THREE.CylinderGeometry(.035, .035, .2, 10), plate, [0, -.1, 0]), mesh(new THREE.CylinderGeometry(.075, .095, .035, 18), plate, [0, -.485 - (y + .12), 0]));
    ship.add(g); return g;
  });

  /*
    Taking it apart and building it back. Every piece knows which way is out;
    a moving plane decides how much is real, and the rest is drawn as a plan.
  */
  const box = new THREE.Box3(), mid = new THREE.Vector3();
  const parts = ship.children.filter((o) => !o.isLight).map((o, i) => {
    box.setFromObject(o); if (box.isEmpty()) mid.set(0, 0, 0); else box.getCenter(mid);
    const out = mid.clone().multiply(new THREE.Vector3(1.25, 2.6, .75)); if (Math.abs(out.y) < .12) out.y += (rand(i) - .35) * .9; if (Math.abs(out.x) < .1) out.x += (rand(i + 5) - .5) * .5;
    return { o, home: o.position.clone(), out, turn: o.rotation.clone(), r: rand(i + 3) - .5 };
  });
  const real = new THREE.Plane(new THREE.Vector3(0, 0, -1), 99), plan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 99);
  const wire = new THREE.MeshBasicMaterial({ color: col("#58d8ff").multiplyScalar(1.1), wireframe: true, transparent: true, opacity: .34, depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes: [plan] });
  const ghosts = [], fires = [...plumes, core, halo];
  const solid = []; ship.traverse((o) => { if (o.isMesh && !fires.includes(o)) solid.push(o); });
  solid.forEach((o) => { if (!o.material.isShaderMaterial) o.material.clippingPlanes = [real]; if (!o.isInstancedMesh && !o.material.map && !o.material.isShaderMaterial) { const g = new THREE.Mesh(o.geometry, wire); g.visible = false; o.add(g); ghosts.push(g); } });
  const nose = new THREE.Vector3(), cut = new THREE.Vector3(), burnt = wound(); ship.add(burnt);
  let apart = -1;

  let spin = 0;
  return {
    group: ship, key, parts,
    hatch(k, time) { pit.hatch(k, time); }, steps: pit.steps, fly: pit.fly,
    gear(k) { legs.forEach((g) => { g.visible = k > .01; g.scale.set(1, Math.max(.01, k), 1); }); },
    explode(k) { if (k === apart) return; apart = k; parts.forEach(({ o, home, out, turn, r }) => { if (legs.includes(o)) return; o.position.copy(home).addScaledVector(out, k); if (o !== visor && o !== drive) o.rotation.set(turn.x + r * k * .7, turn.y + r * k * .9, turn.z); }); },
    // What the raid left us with (wound.js), and how fast we're going.
    hurt: burnt.set,
    // 1 is all there; 0 is only a drawing. Call after the ship has been placed.
    build(k) {
      const drawing = k < .999; ghosts.forEach((g) => { g.visible = drawing; }); fires.forEach((f) => { f.visible = k > .9; }); if (k <= .9) back.intensity = 0;
      if (!drawing) { real.constant = 1e4; return; }
      ship.updateMatrixWorld(true); nose.set(0, 0, 1).transformDirection(ship.matrixWorld); cut.set(0, 0, lerp(-3.4, 3.4, k)).applyMatrix4(ship.matrixWorld);
      real.normal.copy(nose).negate(); real.constant = cut.dot(nose); plan.normal.copy(nose); plan.constant = -cut.dot(nose);
    },
    update(dt, push) {
      spin += dt * (.5 + push * 5.5);
      rings[0].rotation.set(spin * 1.3, spin * .4, 0); rings[1].rotation.set(spin * .3, spin * 1.05, spin * .2); rings[2].rotation.set(Math.sin(spin * .5) * .5, spin * .22, spin * .8);
      core.material.uniforms.uPush.value = push;
      halo.material.uniforms.uP.value = .4 + push * .75;
      back.intensity = 3.5 + push * 14;
      plumes.forEach((p) => { p.push(clamp(.12 + push, 0, 1.25)); p.visible = push > -.105; });
    }
  };
}
