import * as THREE from "three";

// The surfer: a neon stick figure, drawn in glowing lines like a light tube:
// a filled disc for a head (always turned to face us, the way you'd draw one), one
// line for the body and each limb, a gold cap outline, and his board traced in
// pink. He has a face drawn inside the ring (eyes, nose, mouth), pulling
// expressions (setFace), blinking, and glancing the way he looks; from behind
// it's hidden. He can dress for the scene (setOutfit: shades, a beanie, a
// top hat and bow tie, 3D glasses, DJ headphones, a bucket hat and camera, a
// silver chain). He's posed in 3D by points (pelvis, chest, head, hands, feet); knees
// and elbows are solved from those. He's drawn the way you'd draw a stick
// figure: one stroke up the spine into the neck, and each arm and leg one
// unbroken stroke, the arms growing out of the top of the spine and the legs
// out of its foot, bending round smoothly at the elbows and knees. Units:
// he's about 1 tall, feet at y = 0 when standing.
// Facing: travelling along +x with his chest to +z (towards the camera);
// poses are mirrored in x for the other way.

const THIGH = .25, SHIN = .25, UPPER = .19, FORE = .18;
const SHOULDER = .035;  // the arms start just either side of the spine…
const HIP = .03;        // …and the legs
const ROUND = .045;     // how round elbows and knees bend
const RING_SIDES = 8;
const BEND_STEPS = 6;

export function createSurferRig() {
  // Bright flat colour, so the bloom turns the lines into neon.
  const material = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), transparent: true });
  const bodyMaterial = material("#ff8a2a", 1);
  const capMaterial = material("#5ff6ff", 1);
  const boardMaterial = material("#ff4f9a", 1);
  // The board's deck, filled in (a deeper pink), and its decals.
  const deckMaterial = material("#ff4f9a", .5);
  deckMaterial.side = THREE.DoubleSide;
  const stripeMaterial = material("#5ff6ff", 1);
  const stringerMaterial = material("#fff0dc", .9);
  const boardMaterials = [boardMaterial, deckMaterial, stripeMaterial, stringerMaterial];
  const faceMaterial = material("#fff0dc", .95);
  // His head, filled in (a touch deeper than his lines, so the face's light
  // lines stand out on it).
  const headMaterial = material("#ff8a2a", .78);
  const capFillMaterial = material("#5ff6ff", .62);
  const materials = [bodyMaterial, capMaterial, faceMaterial, headMaterial, capFillMaterial, ...boardMaterials];

  const LINE = .014;   // the line's thickness (radius)
  const rodGeometry = new THREE.CylinderGeometry(1, 1, 1, 8);
  const ballGeometry = new THREE.SphereGeometry(1, 10, 8);
  const ringGeometry = new THREE.TorusGeometry(.085, LINE, 8, 40);
  const arcGeometry = new THREE.TorusGeometry(.104, LINE * .9, 6, 20, Math.PI);
  const FL = LINE * .55;   // the face's lines
  const eyeArcGeometry = new THREE.TorusGeometry(.014, FL, 5, 14, Math.PI);
  const mouthArcGeometry = new THREE.TorusGeometry(.026, FL, 5, 18, Math.PI);
  const eyeRingGeometry = new THREE.TorusGeometry(.014, FL, 5, 18);
  const geometries = [rodGeometry, ballGeometry, ringGeometry, arcGeometry, eyeArcGeometry, mouthArcGeometry, eyeRingGeometry];

  // ---- The body -----------------------------------------------------------------
  const body = new THREE.Group();
  // (Round joins where the lines meet, like a drawn line's caps.)
  const dot = (r = LINE) => { const m = new THREE.Mesh(ballGeometry, bodyMaterial); m.scale.setScalar(r); body.add(m); return m; };
  // A stroke: a tube along a line of points, rounded at the corners, rebuilt
  // as he moves. (Round ends are dots.)
  const stroke = (corners, mat = bodyMaterial, r = LINE, parent = body) => {
    const samples = 2 + corners * (BEND_STEPS + 1);
    const ring = RING_SIDES + 1;
    const position = new Float32Array(samples * ring * 3);
    const index = [];
    for (let i = 0; i < samples - 1; i++) {
      for (let j = 0; j < RING_SIDES; j++) {
        const a = i * ring + j, b = a + ring;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.frustumCulled = false;
    mesh.userData.path = Array.from({ length: samples }, () => new THREE.Vector3());
    mesh.userData.r = r;
    parent.add(mesh);
    return mesh;
  };
  const parts = {
    spine: stroke(1), armL: stroke(2), armR: stroke(2), legL: stroke(2), legR: stroke(2),
    pelvis: dot(), neckTop: dot(),
    handL: dot(LINE * 1.15), handR: dot(LINE * 1.15),
    footL: dot(LINE * 1.15), footR: dot(LINE * 1.15)
  };
  // The head: a ring, and the cap drawn round the top of it with a peak out
  // the front. Both lie flat to the camera.
  const head = new THREE.Group();
  head.add(new THREE.Mesh(ringGeometry, bodyMaterial));
  // (Just behind the ring's line, and behind the face and any glasses.)
  const headFill = new THREE.Mesh(new THREE.CircleGeometry(.085, 40), headMaterial);
  headFill.position.z = -.002;
  geometries.push(headFill.geometry);
  head.add(headFill);
  const cap = new THREE.Group();
  // (The whole cap sits in front of the head's ring, which is a tube LINE
  // thick: so the ring doesn't show through it.)
  const CAP_Z = LINE + .004;
  const crown = new THREE.Mesh(arcGeometry, capMaterial);
  // (Its band sits above his eyes.)
  crown.position.set(0, .045, CAP_Z);
  const peak = new THREE.Mesh(rodGeometry, capMaterial);
  peak.userData.r = LINE * .9;
  const capBand = new THREE.Mesh(rodGeometry, capMaterial);
  capBand.userData.r = LINE * .9;
  // Filled in, a shade darker than its outline, over the top of his head.
  const capFill = new THREE.Mesh(new THREE.CircleGeometry(.104, 32, 0, Math.PI), capFillMaterial);
  capFill.position.set(0, .045, CAP_Z + .003);
  geometries.push(capFill.geometry);
  cap.add(capFill, crown, peak, capBand);
  head.add(cap);
  body.add(head);

  // The peak: from the front of the cap, straight out.
  const peakA = new THREE.Vector3(.06, .065, CAP_Z), peakB = new THREE.Vector3(.17, .057, CAP_Z);
  const bandA = new THREE.Vector3(-.104, .045, CAP_Z), bandB = new THREE.Vector3(.104, .045, CAP_Z);
  body.traverse((o) => { o.frustumCulled = false; });

  // ---- The board ---------------------------------------------------------------
  const board = new THREE.Group();
  const outline = [];
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2;
    const x = Math.cos(a);
    // Pointed at the nose (+x), squarer at the tail.
    const w = .13 * Math.sin(a) * (x > 0 ? Math.pow(1 - x * .55, .9) : 1 - .25 * x * x);
    outline.push(new THREE.Vector3(x * (x > 0 ? .5 : .46), .02, w));
  }
  const boardCurve = new THREE.CatmullRomCurve3(outline, true);
  const boardGeometry = new THREE.TubeGeometry(boardCurve, 80, LINE * .9, 6, true);
  geometries.push(boardGeometry);
  board.add(new THREE.Mesh(boardGeometry, boardMaterial));
  // The deck: a thin slab inside the outline, so it reads as a board even
  // seen nearly edge on. (Drawn in x, z: the shape's y is the board's z.)
  const DECK = .012, TOP = .02 + DECK / 2;
  const deckShape = new THREE.Shape(boardCurve.getPoints(80).map((p) => new THREE.Vector2(p.x, p.z)));
  const deckGeometry = new THREE.ExtrudeGeometry(deckShape, { depth: DECK, bevelEnabled: false, curveSegments: 1 });
  geometries.push(deckGeometry);
  const deck = new THREE.Mesh(deckGeometry, deckMaterial);
  deck.rotation.x = Math.PI / 2;   // (shape y → board z; the slab runs down from TOP)
  deck.position.y = TOP;
  board.add(deck);
  // How wide the board is at x (half its width), for the decals.
  const halfWidth = (x) => {
    const X = x > 0 ? x / .5 : x / .46;
    return .13 * Math.sqrt(Math.max(0, 1 - X * X)) * (X > 0 ? Math.pow(1 - X * .55, .9) : 1 - .25 * X * X);
  };
  const deckUp = new THREE.Vector3(0, 1, 0), deckDir = new THREE.Vector3();
  const deckLine = (mat, ax, az, bx, bz, r) => {
    const m = new THREE.Mesh(rodGeometry, mat);
    const a = new THREE.Vector3(ax, TOP, az), b = new THREE.Vector3(bx, TOP, bz);
    deckDir.subVectors(b, a);
    const length = deckDir.length();
    m.position.addVectors(a, b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(deckUp, deckDir.multiplyScalar(1 / length));
    m.scale.set(r, length, r);
    board.add(m);
    return m;
  };
  // A stringer down the middle, nose to tail…
  deckLine(stringerMaterial, -.43, 0, .47, 0, LINE * .3);
  // …two racing stripes across the nose…
  [.2, .27].forEach((x) => { const w = halfWidth(x) * .86; deckLine(stripeMaterial, x, -w, x, w, LINE * .62); });
  // …and a little record for a logo, near the tail.
  const logo = new THREE.Mesh(new THREE.TorusGeometry(.034, LINE * .4, 6, 28), stripeMaterial);
  geometries.push(logo.geometry);
  logo.rotation.x = Math.PI / 2;
  logo.position.set(-.24, TOP, 0);
  board.add(logo);
  const label = new THREE.Mesh(new THREE.CircleGeometry(.012, 18), stripeMaterial);
  geometries.push(label.geometry);
  label.rotation.x = -Math.PI / 2;
  label.position.set(-.24, TOP + .001, 0);
  board.add(label);
  // The fin, a little line under the tail, filled in.
  const finCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-.43, .02, 0), new THREE.Vector3(-.4, -.05, 0), new THREE.Vector3(-.33, .02, 0)]);
  const finGeometry = new THREE.TubeGeometry(finCurve, 12, LINE * .8, 5, false);
  geometries.push(finGeometry);
  board.add(new THREE.Mesh(finGeometry, boardMaterial));
  const finFill = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(finCurve.getPoints(12).map((p) => new THREE.Vector2(p.x, p.y)))), deckMaterial);
  geometries.push(finFill.geometry);
  board.add(finFill);
  board.traverse((o) => { o.frustumCulled = false; });

  // ---- Posing ------------------------------------------------------------------
  const Y = new THREE.Vector3(0, 1, 0);
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const tmp = new THREE.Vector3();
  const along = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const J = {};
  ["shL", "shR", "hipL", "hipR", "elL", "elR", "knL", "knR", "headC"].forEach((k) => { J[k] = new THREE.Vector3(); });

  const place = (mesh, a, b) => {
    along.subVectors(b, a);
    const length = along.length();
    if (length < 1e-5) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.addVectors(a, b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(Y, along.multiplyScalar(1 / length));
    const r = mesh.userData.r;
    mesh.scale.set(r, length, r);
  };
  // Lay a stroke along points, rounding each corner off with a curve.
  const inDir = new THREE.Vector3(), outDir = new THREE.Vector3();
  const cornerA = new THREE.Vector3(), cornerB = new THREE.Vector3();
  const frameN = new THREE.Vector3(), frameB = new THREE.Vector3(), frameT = new THREE.Vector3();
  const lay = (mesh, points) => {
    const path = mesh.userData.path;
    let n = 0;
    path[n++].copy(points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      inDir.subVectors(p, points[i - 1]);
      outDir.subVectors(points[i + 1], p);
      const lin = inDir.length() || 1e-6, lout = outDir.length() || 1e-6;
      const r = Math.min(ROUND, lin * .45, lout * .45);
      cornerA.copy(p).addScaledVector(inDir, -r / lin);
      cornerB.copy(p).addScaledVector(outDir, r / lout);
      for (let k = 0; k <= BEND_STEPS; k++) {
        const u = k / BEND_STEPS, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
        path[n++].set(
          cornerA.x * a + p.x * b + cornerB.x * c,
          cornerA.y * a + p.y * b + cornerB.y * c,
          cornerA.z * a + p.z * b + cornerB.z * c
        );
      }
    }
    path[n++].copy(points[points.length - 1]);
    // A ring round each point, turned along the way (parallel transport, so
    // the tube doesn't twist).
    const position = mesh.geometry.attributes.position.array;
    const ring = RING_SIDES + 1;
    const radius = mesh.userData.r;
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      frameT.subVectors(b, a);
      if (frameT.lengthSq() < 1e-12) frameT.set(0, 1, 0);
      frameT.normalize();
      if (i === 0) {
        frameN.set(0, 0, 1);
        if (Math.abs(frameT.z) > .9) frameN.set(1, 0, 0);
      }
      frameN.addScaledVector(frameT, -frameN.dot(frameT));
      if (frameN.lengthSq() < 1e-12) frameN.set(1, 0, 0).addScaledVector(frameT, -frameT.x);
      frameN.normalize();
      frameB.crossVectors(frameT, frameN);
      for (let j = 0; j < ring; j++) {
        const ang = (j / RING_SIDES) * Math.PI * 2;
        const cx = Math.cos(ang) * radius, cy = Math.sin(ang) * radius;
        const o = (i * ring + j) * 3;
        position[o] = path[i].x + frameN.x * cx + frameB.x * cy;
        position[o + 1] = path[i].y + frameN.y * cx + frameB.y * cy;
        position[o + 2] = path[i].z + frameN.z * cx + frameB.z * cy;
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true;
  };
  const neckTop = new THREE.Vector3();
  // Two-bone reach from a towards target, bending towards hint.
  const solve = (a, target, l1, l2, hint, joint, end) => {
    along.subVectors(target, a);
    let d = along.length();
    if (d < 1e-5) { joint.copy(a); end.copy(target); return; }
    along.multiplyScalar(1 / d);
    d = Math.min(d, (l1 + l2) * .999);
    end.copy(a).addScaledVector(along, d);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    tmp.copy(hint).addScaledVector(along, -hint.dot(along));
    if (tmp.lengthSq() < 1e-8) tmp.set(0, 0, 1).addScaledVector(along, -along.z);
    tmp.normalize();
    joint.copy(a).addScaledVector(along, x).addScaledVector(tmp, h);
  };
  // ---- The face (in the head's screen-flat frame: x right, y up) ----------------
  const face = new THREE.Group();
  face.position.z = .004;
  head.add(face);
  const faceRod = (parent, ax, ay, bx, by) => {
    const m = new THREE.Mesh(rodGeometry, faceMaterial);
    m.userData.r = FL;
    place(m, new THREE.Vector3(ax, ay, 0), new THREE.Vector3(bx, by, 0));
    parent.add(m);
    return m;
  };
  const faceMesh = (parent, geometry, x, y, rz = 0) => {
    const m = new THREE.Mesh(geometry, faceMaterial);
    m.position.set(x, y, 0);
    m.rotation.z = rz;
    parent.add(m);
    return m;
  };
  const group = (parent, ...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); parent.add(g); return g; };
  // Each eye: a dot (it blinks), shut (a line), happy (^), x, wide (a ring
  // with a pupil), squeezed (> <).
  const makeEye = (sx) => {
    const eye = new THREE.Group();
    eye.position.set(sx * .031, .016, 0);
    face.add(eye);
    const dot = new THREE.Mesh(ballGeometry, faceMaterial);
    dot.scale.set(.0115, .0135, .006);
    eye.add(dot);
    const kinds = {
      dot: group(eye, dot),
      shut: group(eye),
      happy: group(eye),
      x: group(eye),
      wide: group(eye),
      squeeze: group(eye)
    };
    faceRod(kinds.shut, -.013, -.002, .013, -.002);
    faceMesh(kinds.happy, eyeArcGeometry, 0, -.007);
    faceRod(kinds.x, -.011, -.011, .011, .011);
    faceRod(kinds.x, -.011, .011, .011, -.011);
    faceMesh(kinds.wide, eyeRingGeometry, 0, 0);
    const pupil = new THREE.Mesh(ballGeometry, faceMaterial);
    pupil.scale.setScalar(.0062);
    kinds.wide.add(pupil);
    // (Pointing in towards the nose: > on the left eye, < on the right.)
    faceRod(kinds.squeeze, -sx * .012, .009, sx * .01, 0);
    faceRod(kinds.squeeze, sx * .01, 0, -sx * .012, -.009);
    return { eye, kinds, dot };
  };
  const eyes = [makeEye(-1), makeEye(1)];
  const nose = faceRod(face, .002, .002, -.003, -.014);
  // The mouth: smile (u), grin (a D on its side), o, flat, frown, smirk.
  const mouth = new THREE.Group();
  mouth.position.set(0, -.036, 0);
  face.add(mouth);
  const mouths = {
    smile: group(mouth),
    grin: group(mouth),
    o: group(mouth),
    flat: group(mouth),
    frown: group(mouth),
    smirk: group(mouth)
  };
  faceMesh(mouths.smile, mouthArcGeometry, 0, .016, Math.PI).scale.set(.95, .8, 1);
  faceMesh(mouths.grin, mouthArcGeometry, 0, .012, Math.PI).scale.set(1.1, 1, 1);
  faceRod(mouths.grin, -.0286, .012, .0286, .012);
  faceMesh(mouths.o, eyeRingGeometry, 0, -.002).scale.set(.95, 1.25, 1);
  faceRod(mouths.flat, -.018, 0, .018, 0);
  faceMesh(mouths.frown, mouthArcGeometry, 0, -.014).scale.set(.8, .6, 1);
  faceMesh(mouths.smirk, mouthArcGeometry, .008, .012, Math.PI + .35).scale.set(.7, .6, 1);
  // ---- Outfits (setOutfit) ------------------------------------------------------
  // A piece for his head (whatever's on it is his "hat", the thing he loses in
  // a fall: see Peeker.js), his eyes, and his neck or chest, drawn in the
  // same glowing lines. Head and eye pieces lie flat to the camera like the
  // face; neck and chest pieces in a flat frame at his chest (y up his spine).
  const outfitMain = material("#ff4f9a", 1);
  const outfitAlt = material("#ffcf4a", 1);
  const silver = material("#e6e8f2", 1);   // his chain
  const recordMaterial = material("#1a1024", 1);
  const hatFill = material("#ff4f9a", .62);   // (follows outfitMain: setOutfit)
  const outfitLight = material("#fff0dc", .95);
  const lensDark = material("#14081c", 1);
  const lensRed = material("#ff2a4a", 1);
  const lensCyan = material("#2af0ff", 1);
  lensDark.userData.o = .92;
  lensRed.userData.o = lensCyan.userData.o = .55;
  const outfitMaterials = [outfitMain, outfitAlt, outfitLight, lensDark, lensRed, lensCyan, silver, recordMaterial, hatFill];
  materials.push(...outfitMaterials);
  const discGeometry = new THREE.CircleGeometry(1, 24);
  const squareGeometry = new THREE.PlaneGeometry(1, 1);
  const lensRimGeometry = new THREE.TorusGeometry(.024, FL, 5, 28);
  const cupRimGeometry = new THREE.TorusGeometry(.03, FL * 1.3, 5, 24);
  const bandGeometry = new THREE.TorusGeometry(.104, LINE * .8, 6, 26, Math.PI);
  const chainGeometry = new THREE.TorusGeometry(.06, FL * 1.25, 5, 22, Math.PI);
  const camLensGeometry = new THREE.TorusGeometry(.019, FL * 1.3, 5, 22);
  geometries.push(discGeometry, squareGeometry, lensRimGeometry, cupRimGeometry, bandGeometry, chainGeometry, camLensGeometry);
  const line = (parent, mat, ax, ay, bx, by, r = LINE * .9) => {
    const m = new THREE.Mesh(rodGeometry, mat);
    m.userData.r = r;
    place(m, new THREE.Vector3(ax, ay, 0), new THREE.Vector3(bx, by, 0));
    parent.add(m);
    return m;
  };
  const poly = (parent, mat, points, r) => {
    for (let i = 0; i < points.length - 1; i++) line(parent, mat, ...points[i], ...points[i + 1], r);
  };
  const shape = (parent, geometry, mat, x, y, sx = 1, sy = sx, rz = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, 1);
    m.rotation.z = rz;
    parent.add(m);
    return m;
  };
  const blob = (parent, mat, r, x, y) => {
    const m = new THREE.Mesh(ballGeometry, mat);
    m.scale.setScalar(r);
    m.position.set(x, y, 0);
    parent.add(m);
    return m;
  };
  const piece = (parent) => { const g = new THREE.Group(); g.visible = false; parent.add(g); return g; };

  // Hats. (base: the lowest point, for resting on the ground.) Each is
  // filled in, a shade darker than its outline, and like the cap sits in
  // front of the head's ring so the ring doesn't show through. (The depth is
  // on an inner group: the peeker puts a fallen hat back at 0, 0, 0.)
  cap.userData.base = .045;
  const HAT_Z = LINE + .006;
  const front = (hat) => { const g = new THREE.Group(); g.position.z = HAT_Z; hat.add(g); return g; };
  const fill = (parent, points) => {
    const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(outline), hatFill);
    geometries.push(m.geometry);
    m.position.z = -.003;
    parent.add(m);
    return m;
  };
  const beanie = piece(head);
  const beanieIn = front(beanie);
  const dome = new THREE.Mesh(new THREE.CircleGeometry(.104, 32, 0, Math.PI), hatFill);
  geometries.push(dome.geometry);
  dome.position.set(0, .045, -.003);
  dome.scale.set(1, 1.1, 1);
  beanieIn.add(dome);
  shape(beanieIn, arcGeometry, outfitMain, 0, .045, 1, 1.1);
  line(beanieIn, outfitMain, -.106, .045, .106, .045);
  line(beanieIn, outfitMain, -.098, .076, .098, .076);
  [-.07, -.035, 0, .035, .07].forEach((x) => line(beanieIn, outfitMain, x, .049, x, .072, FL));
  blob(beanieIn, outfitLight, .024, 0, .175);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    line(beanieIn, outfitLight, 0, .175, Math.cos(a) * .036, .175 + Math.sin(a) * .036, FL);
  }
  beanie.userData.base = .045;
  const tophat = piece(head);
  const tilted = front(tophat);
  tilted.rotation.z = -.14;
  tilted.position.x = .012;
  fill(tilted, [[-.072, .066], [-.067, .25], [.067, .25], [.072, .066]]);
  line(tilted, outfitMain, -.138, .066, .138, .066);
  poly(tilted, outfitMain, [[-.072, .066], [-.067, .25], [.067, .25], [.072, .066]]);
  line(tilted, outfitAlt, -.07, .098, .07, .098);
  line(tilted, outfitLight, -.042, .125, -.04, .22, FL);
  tophat.userData.base = .046;
  const bucket = piece(head);
  const bucketIn = front(bucket);
  fill(bucketIn, [[-.13, .04], [-.076, .076], [-.064, .162], [.064, .162], [.076, .076], [.13, .04]]);
  poly(bucketIn, outfitMain, [[-.13, .04], [-.076, .076], [-.064, .162], [.064, .162], [.076, .076], [.13, .04]]);
  line(bucketIn, outfitMain, -.13, .04, .13, .04);
  line(bucketIn, outfitAlt, -.074, .09, .074, .09);
  bucket.userData.base = .04;
  const headphones = piece(head);
  shape(headphones, bandGeometry, outfitMain, 0, -.008);
  [-1, 1].forEach((sx) => {
    shape(headphones, discGeometry, lensDark, sx * .104, -.012, .027, .04, 0, .002);
    shape(headphones, cupRimGeometry, outfitMain, sx * .104, -.012, .9, 1.35);
    blob(headphones, outfitAlt, .01, sx * .104, -.012);
  });
  headphones.userData.base = -.052;
  const hats = { cap, beanie, tophat, bucket, headphones };

  // Eyewear (in the face, so it glances with it).
  const shades = piece(face);
  shades.position.z = .004;
  [-1, 1].forEach((sx) => {
    const x = sx * .032;
    shape(shades, discGeometry, lensDark, x, .014, .027, .02);
    shape(shades, lensRimGeometry, outfitMain, x, .014, 1.12, .83);
    line(shades, outfitLight, x - .015, .013, x - .006, .025, FL * .8);
    line(shades, outfitMain, sx * .059, .02, sx * .083, .028, FL);
  });
  line(shades, outfitMain, -.007, .02, .007, .02, FL);
  const glasses3d = piece(face);
  glasses3d.position.z = .004;
  [-1, 1].forEach((sx) => {
    const x = sx * .032;
    // (Tinted lenses behind his eyes, so his expressions show through.)
    shape(glasses3d, squareGeometry, sx < 0 ? lensRed : lensCyan, x, .015, .048, .034, 0, -.006);
    poly(glasses3d, outfitLight, [[x - .025, .033], [x + .025, .033], [x + .025, -.003], [x - .025, -.003], [x - .025, .033]], FL);
    line(glasses3d, outfitLight, sx * .057, .03, sx * .083, .03, FL);
  });
  const eyewear = { shades, glasses3d };

  // Neck and chest.
  const torso = new THREE.Group();
  body.add(torso);
  const bowtie = piece(torso);
  [-1, 1].forEach((sx) => poly(bowtie, outfitAlt, [[0, .062], [sx * .05, .087], [sx * .05, .037], [0, .062]], FL * 1.3));
  blob(bowtie, outfitAlt, .013, 0, .062);
  // His chain: a loop of silver beads round his neck, in 3D, lower at the
  // front, and a little record hanging off it (pink label, silver rim). It's
  // on his body, not flat to us like the rest of these, so it turns with
  // him (laid out in pose: hangChain).
  const chain = piece(body);
  const CHAIN_BEADS = 22;
  const beads = Array.from({ length: CHAIN_BEADS }, () => blob(chain, silver, .0072, 0, 0));
  const pendant = new THREE.Group();
  chain.add(pendant);
  recordMaterial.side = THREE.DoubleSide;
  shape(pendant, discGeometry, recordMaterial, 0, 0, .019, .019, 0, 0);
  shape(pendant, lensRimGeometry, silver, 0, 0, .8, .8, 0, .001);
  shape(pendant, discGeometry, outfitMain, 0, 0, .0065, .0065, 0, .002);
  const snapshot = piece(torso);
  snapshot.position.y = -.1;
  poly(snapshot, outfitLight, [[-.048, -.03], [.048, -.03], [.048, .03], [-.048, .03], [-.048, -.03]], FL * 1.3);
  poly(snapshot, outfitLight, [[-.024, .03], [-.019, .043], [.002, .043], [.007, .03]], FL * 1.1);
  shape(snapshot, camLensGeometry, outfitLight, 0, -.002);
  blob(snapshot, outfitAlt, .008, .033, .017);
  line(snapshot, outfitMain, -.046, .026, -.06, .17, FL);
  line(snapshot, outfitMain, .046, .026, .06, .17, FL);
  const chestwear = { bowtie, chain, camera: snapshot };

  // Clothes (setClothes): a pink jacket with sleeves to the
  // elbow, violet trousers and cream sneakers, drawn round his lines the
  // way the lines are drawn: strokes, just fatter.
  const cloth = (hex, k = 1) => { const m = material(hex, k); m.side = THREE.DoubleSide; return m; };
  const jacketMaterial = cloth("#ff4f9a");
  const trouserMaterial = cloth("#6a3fd0", .9);
  const sneakerMaterial = cloth("#fff0dc", .95);
  const clothMaterials = [jacketMaterial, trouserMaterial, sneakerMaterial];
  materials.push(...clothMaterials);
  const clothes = new THREE.Group();
  clothes.visible = false;
  body.add(clothes);
  const JACKET_R = .05, SLEEVE_R = LINE * 2.1, LEG_R = LINE * 2.1;
  const ball = (mat, r, sy = 1, sz = 1) => { const m = new THREE.Mesh(ballGeometry, mat); m.scale.set(r, r * sy, r * sz); clothes.add(m); return m; };
  const wear = {
    jacket: stroke(0, jacketMaterial, JACKET_R, clothes),
    jacketTop: ball(jacketMaterial, JACKET_R), jacketBottom: ball(jacketMaterial, JACKET_R),
    sleeveL: stroke(2, jacketMaterial, SLEEVE_R, clothes), sleeveR: stroke(2, jacketMaterial, SLEEVE_R, clothes),
    cuffL: ball(jacketMaterial, SLEEVE_R * 1.1), cuffR: ball(jacketMaterial, SLEEVE_R * 1.1),
    seat: ball(trouserMaterial, .036),
    legL: stroke(2, trouserMaterial, LEG_R, clothes), legR: stroke(2, trouserMaterial, LEG_R, clothes),
    shoeL: ball(sneakerMaterial, .032, .75, 1.55), shoeR: ball(sneakerMaterial, .032, .75, 1.55)
  };
  const forward = new THREE.Vector3();
  const cw = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const dress = (p) => {
    forward.crossVectors(side, up).normalize();
    // The jacket: a fat stroke up his middle, round at both ends.
    cw[0].copy(p.pelvis).addScaledVector(up, .035);
    cw[1].copy(p.chest).addScaledVector(up, -.01);
    lay(wear.jacket, [cw[0], cw[1]]);
    wear.jacketBottom.position.copy(cw[0]);
    wear.jacketTop.position.copy(cw[1]);
    // Sleeves, from the shoulders to just past the elbows.
    [["L", wear.sleeveL, wear.cuffL], ["R", wear.sleeveR, wear.cuffR]].forEach(([k, sleeve, cuff]) => {
      const sh = k === "L" ? J.shL : J.shR, el = k === "L" ? J.elL : J.elR;
      cw[2].lerpVectors(el, handEnd[k], .18);
      lay(sleeve, [p.chest, sh, el, cw[2]]);
      cuff.position.copy(cw[2]);
    });
    // Trousers, down to just above the shoes, and the shoes.
    wear.seat.position.copy(p.pelvis);
    [["L", wear.legL, wear.shoeL], ["R", wear.legR, wear.shoeR]].forEach(([k, leg, shoe]) => {
      const hip = k === "L" ? J.hipL : J.hipR, kn = k === "L" ? J.knL : J.knR;
      cw[2].lerpVectors(kn, footEnd[k], .86);
      lay(leg, [p.pelvis, hip, kn, cw[2]]);
      shoe.position.copy(footEnd[k]).addScaledVector(forward, .014);
      shoe.position.y += .008;
      shoe.quaternion.setFromUnitVectors(Z_AXIS, forward);
    });
  };
  const setClothes = (on) => { clothes.visible = !!on; };
  // Lay the chain round his neck along his own side, up and forward.
  const chainFwd = new THREE.Vector3();
  const chainBasis = new THREE.Matrix4();
  const hangChain = (p) => {
    chainFwd.crossVectors(side, up).normalize();
    const round = clothes.visible ? .046 : .03;   // (out over the jacket)
    for (let i = 0; i < CHAIN_BEADS; i++) {
      const a = (i / CHAIN_BEADS) * Math.PI * 2;
      const front = Math.max(0, Math.sin(a));
      const r = round + .016 * front;
      beads[i].position.copy(p.chest)
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(chainFwd, Math.sin(a) * r)
        .addScaledVector(up, .028 - .062 * Math.pow(front, 1.3));
    }
    pendant.position.copy(p.chest)
      .addScaledVector(chainFwd, round + .02)
      .addScaledVector(up, -.056);
    chainBasis.makeBasis(side, up, chainFwd);
    pendant.quaternion.setFromRotationMatrix(chainBasis);
  };

  const OUTFITS = {
    plain: {},
    sunny: { eyes: "shades", main: "#ff4f9a" },
    night: { hat: "beanie", main: "#ff4f9a" },
    gent: { hat: "tophat", neck: "bowtie", main: "#b06bff", alt: "#ff4f9a" },
    movie: { eyes: "glasses3d" },
    dj: { hat: "headphones", main: "#b06bff", alt: "#5ff6ff" },
    tourist: { hat: "bucket", neck: "camera", main: "#22d3c5", alt: "#ffcf4a" },
    party: { eyes: "shades", neck: "chain", main: "#ff4f9a", alt: "#ffcf4a" },
    partyDJ: { hat: "headphones", eyes: "shades", neck: "chain", main: "#ff4f9a", alt: "#ffcf4a" }
  };
  let outfit = "plain";
  let hat = cap;
  let shadesOn = false;
  // Expressions: [left eye, right eye, mouth].
  const EXPRESSIONS = {
    smile: ["dot", "dot", "smile"],
    grin: ["happy", "happy", "grin"],
    laugh: ["happy", "happy", "o"],
    wow: ["wide", "wide", "o"],
    dizzy: ["x", "x", "flat"],
    ouch: ["squeeze", "squeeze", "frown"],
    cool: ["shut", "shut", "smirk"],
    focus: ["dot", "dot", "flat"],
    wink: ["dot", "shut", "smirk"],
    sad: ["dot", "dot", "frown"],
    shout: ["squeeze", "squeeze", "o"],
    bored: ["shut", "shut", "flat"],
    yawn: ["shut", "shut", "o"]
  };
  let expression = "smile";
  let blink = 0;
  const showFace = () => {
    const [l, r, m] = EXPRESSIONS[expression] || EXPRESSIONS.smile;
    [l, r].forEach((kind, i) => {
      const { kinds } = eyes[i];
      // A blink shuts open eyes.
      const k = blink > .5 && (kind === "dot" || kind === "wide") ? "shut" : kind;
      Object.entries(kinds).forEach(([name, g]) => { g.visible = name === k; });
    });
    Object.entries(mouths).forEach(([name, g]) => { g.visible = name === m; });
    // Shades on: no eyes; pushed up on his forehead when he's shocked or hurt.
    const up = shadesOn && (expression === "wow" || expression === "dizzy" || expression === "ouch" || expression === "sad");
    shades.position.y = up ? .052 : 0;
    eyes.forEach(({ eye }) => { eye.visible = !shadesOn || up; });
  };
  // One of OUTFITS; accent (a THREE.Color), if given, colours its main piece.
  const setOutfit = (name, accent) => {
    if (name !== outfit && OUTFITS[name]) {
      outfit = name;
      const o = OUTFITS[name];
      const hatName = o.hat || "cap";
      Object.entries(hats).forEach(([key, h]) => { h.visible = key === hatName; });
      hat = hats[hatName];
      Object.entries(eyewear).forEach(([key, g]) => { g.visible = key === o.eyes; });
      Object.entries(chestwear).forEach(([key, g]) => { g.visible = key === o.neck; });
      outfitMain.color.set(o.main || "#ff4f9a");
      outfitAlt.color.set(o.alt || "#ffcf4a");
      shadesOn = o.eyes === "shades";
      showFace();
    }
    if (accent) outfitMain.color.copy(accent);
    hatFill.color.copy(outfitMain.color).multiplyScalar(.62);
    // (Dark lenses and ear cups, tinted with it, so they read as glass and
    // padding against a dark room rather than holes.)
    lensDark.color.copy(outfitMain.color).multiplyScalar(.22);
  };
  showFace();
  // name: one of EXPRESSIONS; t: a running clock (for blinking).
  const setFace = (name, t = 0) => {
    // Blinks every few seconds, now and then a double.
    const n = Math.floor(t / 3.2);
    const at = n * 3.2 + ((Math.sin(n * 91.7) * 4375.85) % 1 + 1) % 1 * 2.2;
    const since = t - at;
    const b = since >= 0 && (since < .13 || (n % 3 === 0 && since > .26 && since < .38)) ? 1 : 0;
    if (name === expression && b === blink) return;
    expression = name;
    blink = b;
    showFace();
  };

  const handEnd = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const footEnd = { L: new THREE.Vector3(), R: new THREE.Vector3() };

  // p: { pelvis, chest, handL, handR, footL, footR, look, kneeHint, elbowHint,
  // optionally kneeHintL/R and elbowHintL/R } in
  // body units, already mirrored. (L is the back/left side, R the front.)
  const faceCam = new THREE.Quaternion();
  const upWorld = new THREE.Vector3();
  const lookWorld = new THREE.Vector3();
  // rigQuaternion: how the figure is turned in the scene, so the head ring
  // can be turned back square to the camera (which looks down −z).
  const pose = (p, rigQuaternion) => {
    up.subVectors(p.chest, p.pelvis).normalize();
    // Shoulders and hips across the body: perpendicular to the spine, from
    // the back foot's side to the front foot's.
    side.subVectors(p.footR, p.footL);
    side.addScaledVector(up, -side.dot(up));
    if (side.lengthSq() < 1e-6) side.set(0, 0, 1);
    side.normalize();
    J.shL.copy(p.chest).addScaledVector(side, -SHOULDER).addScaledVector(up, -.015);
    J.shR.copy(p.chest).addScaledVector(side, SHOULDER).addScaledVector(up, -.015);
    J.hipL.copy(p.pelvis).addScaledVector(side, -HIP);
    J.hipR.copy(p.pelvis).addScaledVector(side, HIP);
    J.headC.copy(p.chest).addScaledVector(up, .15);
    // (A pose may bend each limb its own way: elbowHintL/R, kneeHintL/R.)
    solve(J.shL, p.handL, UPPER, FORE, p.elbowHintL || p.elbowHint, J.elL, handEnd.L);
    solve(J.shR, p.handR, UPPER, FORE, p.elbowHintR || p.elbowHint, J.elR, handEnd.R);
    solve(J.hipL, p.footL, THIGH, SHIN, p.kneeHintL || p.kneeHint, J.knL, footEnd.L);
    solve(J.hipR, p.footR, THIGH, SHIN, p.kneeHintR || p.kneeHint, J.knR, footEnd.R);

    // One stroke up the spine into the neck; one for each arm (from the top
    // of the spine) and each leg (from its foot), round at the joints.
    neckTop.copy(J.headC).addScaledVector(up, -.08);
    lay(parts.spine, [p.pelvis, p.chest, neckTop]);
    lay(parts.armL, [p.chest, J.shL, J.elL, handEnd.L]);
    lay(parts.armR, [p.chest, J.shR, J.elR, handEnd.R]);
    lay(parts.legL, [p.pelvis, J.hipL, J.knL, footEnd.L]);
    lay(parts.legR, [p.pelvis, J.hipR, J.knR, footEnd.R]);
    parts.pelvis.position.copy(p.pelvis);
    parts.neckTop.position.copy(neckTop);
    parts.handL.position.copy(handEnd.L); parts.handR.position.copy(handEnd.R);
    parts.footL.position.copy(footEnd.L); parts.footR.position.copy(footEnd.R);
    head.position.copy(J.headC);

    // Square to the camera, tilted the way his spine leans on screen, the
    // cap's peak on the side he's looking towards.
    upWorld.copy(up).applyQuaternion(rigQuaternion);
    lookWorld.copy(p.look).applyQuaternion(rigQuaternion);
    const tilt = Math.atan2(-upWorld.x, upWorld.y);
    faceCam.setFromAxisAngle(Z_AXIS, tilt);
    head.quaternion.copy(rigQuaternion).invert().multiply(faceCam);
    // Which way the peak points, in the head's (screen-flat) frame.
    tmp.copy(lookWorld).applyAxisAngle(Z_AXIS, -tilt);
    cap.scale.x = tmp.x < 0 ? -1 : 1;
    // The face glances the way he looks (a three-quarter view), and from
    // behind there's none.
    const lookLength = Math.max(1e-4, tmp.length());
    face.visible = lookWorld.z / lookLength > -.3;
    face.position.x = THREE.MathUtils.clamp(tmp.x / lookLength, -1, 1) * .02;
    face.position.y = THREE.MathUtils.clamp(tmp.y / lookLength, -1, 1) * .012;
    nose.position.x = Math.sign(tmp.x) * .004;
    // His neck and chest pieces: on his chest, flat to us, upright along his spine.
    torso.position.copy(p.chest);
    torso.quaternion.copy(head.quaternion);
    torso.visible = face.visible;
    if (chain.visible) hangChain(p);
    if (clothes.visible) {
      dress(p);
      // (His chain and the like, out on the front of the jacket.)
      tmp.set(0, 0, 1).applyQuaternion(head.quaternion);
      torso.position.addScaledVector(tmp, JACKET_R + .006);
    }
    place(peak, peakA, peakB);
    place(capBand, bandA, bandB);
  };

  const setOpacity = (bodyO, boardO = bodyO) => {
    bodyMaterial.opacity = capMaterial.opacity = capFillMaterial.opacity = bodyO;
    boardMaterials.forEach((m) => { m.opacity = boardO; });
    faceMaterial.opacity = headMaterial.opacity = bodyO;
    outfitMaterials.forEach((m) => { m.opacity = bodyO * (m.userData.o ?? 1); });
    clothMaterials.forEach((m) => { m.opacity = bodyO; });
  };

  const dispose = () => {
    materials.forEach((m) => m.dispose());
    geometries.forEach((g) => g.dispose());
  };

  // (head, cap and materials for the peeker, who loses his cap.)
  return { body, board, head, cap, materials, hat: () => hat, pose, setFace, setOutfit, setClothes, setOpacity, dispose };
}

// ---- Poses -----------------------------------------------------------------------
// Each fills `out` (an object of Vector3s made by makePose) for facing +x; call
// mirror(out, -1) to face −x.
export function makePose() {
  const v = () => new THREE.Vector3();
  return { pelvis: v(), chest: v(), handL: v(), handR: v(), footL: v(), footR: v(), look: v(), kneeHint: v(), elbowHint: v() };
}

export function mirror(p, dir) {
  if (dir >= 0) return p;
  // (The limbs keep their roles: L stays the back arm and leg, R the front.)
  Object.values(p).forEach((vector) => { vector.x = -vector.x; });
  return p;
}

export function blendPose(out, a, b, k) {
  Object.keys(out).forEach((key) => out[key].lerpVectors(a[key], b[key], k));
  return out;
}

// Riding: feet across the board, knees bent by `crouch` (0…1), arms out for balance.
export function stancePose(out, crouch, t) {
  const hipY = .5 - .14 * crouch;
  out.footL.set(-.21, .03, 0);
  out.footR.set(.21, .03, 0);
  out.pelvis.set(-.01, hipY, -.03 - .03 * crouch);
  out.chest.set(.05 + .08 * crouch, hipY + .3 - .04 * crouch, .03 + .05 * crouch);
  out.handR.set(.38, hipY + .12 + .04 * Math.sin(t * 2.1), .12);
  out.handL.set(-.36, hipY + .2 + .05 * Math.sin(t * 1.7 + 1), .02);
  out.look.set(1, -.1, .45);
  out.kneeHint.set(.15, 0, 1);
  out.elbowHint.set(0, -1, -.4);
  return out;
}

// Riding with some life in it: pumping down the line in time, the body
// twisting into each turn (`carve`, −1 top turn … 1 bottom turn) with the
// front arm leading and the back arm trailing, a sway in the hips, and now and
// then a glance out at us.
export function ridePose(out, crouch, t, carve, seed = 0) {
  const pump = .5 + .5 * Math.sin(t * 5.2 + seed);
  const hipY = .5 - .14 * crouch - .03 * pump;
  out.footL.set(-.21, .03, 0);
  out.footR.set(.21, .03, 0);
  out.pelvis.set(-.01 - .02 * carve, hipY, -.03 - .03 * crouch + .02 * Math.sin(t * 2.6 + seed));
  out.chest.set(.05 + .08 * crouch + .04 * carve, hipY + .3 - .04 * crouch - .02 * pump, .03 + .05 * crouch + .04 * carve);
  out.handR.set(.38 + .06 * carve, hipY + .12 - .1 * carve + .04 * Math.sin(t * 2.1), .12 + .1 * carve);
  out.handL.set(-.36 - .06 * carve, hipY + .2 + .08 * carve + .05 * Math.sin(t * 1.7 + 1), .02 - .12 * carve);
  // Looking down the line; every few seconds a look round at the camera.
  const glance = Math.max(0, Math.sin(t * .9 + seed * 3)) ** 6;
  out.look.set(1 - .8 * glance, -.1 + .1 * glance, .45 + .6 * glance);
  out.kneeHint.set(.15, 0, 1);
  out.elbowHint.set(0, -1, -.4);
  return out;
}

// A bit of style on top of a riding pose, `k` 0…1 through it (it eases in and
// out). Kinds: "grab" (crouched, front hand on the rail), "shaka" (back hand
// up by his head, wiggling, looking at us), "arch" (soul arch: chest back,
// arms wide), "pump" (fist pumping up and down), "point" (points out at us).
export function styleMove(out, kind, k, t) {
  const w = Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) ** .6;
  if (w <= 0) return out;
  const hipY = out.pelvis.y;
  const to = (v, x, y, z) => v.lerp(tmpPose.set(x, y, z), w);
  if (kind === "grab") {
    to(out.pelvis, -.03, .34, -.08);
    to(out.chest, .14, .58, .1);
    to(out.handR, .06, .08, .2);
    to(out.handL, -.42, .78, -.06);
    to(out.look, 1, -.2, .3);
  } else if (kind === "shaka") {
    to(out.pelvis, -.01, .47, -.03);
    to(out.chest, .03, .8, .04);
    to(out.handL, -.1 + .05 * Math.sin(t * 16), 1.02, .28);
    to(out.handR, .4, .58, .16);
    to(out.look, .2, .05, 1);
    to(out.elbowHint, -1, 0, .4);
  } else if (kind === "arch") {
    to(out.pelvis, .02, .47, 0);
    to(out.chest, -.06, .79, -.05);
    to(out.handL, -.55, .86, -.12);
    to(out.handR, .55, .86, -.12);
    to(out.look, .5, .6, .4);
    to(out.elbowHint, 0, -.3, -1);
  } else if (kind === "pump") {
    const beat = Math.max(0, Math.sin(t * 11));
    to(out.pelvis, -.01, hipY + .02, -.03);
    to(out.chest, .04, hipY + .32, .05);
    to(out.handL, -.12, .78 + .26 * beat, .14);
    to(out.handR, .42, .6, .16);
    to(out.look, .25, .1, 1);
    to(out.elbowHint, -1, -.2, .3);
  } else if (kind === "point") {
    to(out.chest, .05, hipY + .3, .08);
    to(out.handR, .3, .78, .55);
    to(out.handL, -.36, .62, -.02);
    to(out.look, .3, 0, 1);
    to(out.elbowHint, 0, -.4, -1);
  }
  return out;
}
const tmpPose = new THREE.Vector3();
export const STYLE_MOVES = ["grab", "shaka", "arch", "pump", "point"];

// Standing tall on the board, the back arm up, waving.
export function waveOnBoardPose(out, t) {
  stancePose(out, .1, t);
  out.handL.set(-.16 + .08 * Math.sin(t * 11), 1.06, .12);
  out.elbowHint.set(-1, 0, .3);
  out.look.set(.3, 0, 1);
  return out;
}

// An air: knees tucked, arms up and out.
export function airPose(out, t) {
  out.footL.set(-.2, .03, 0);
  out.footR.set(.2, .03, 0);
  out.pelvis.set(0, .4, 0);
  out.chest.set(.02, .7, .03);
  out.handL.set(-.34, .98, .08);
  out.handR.set(.34, .98, .08);
  out.look.set(1, 0, .4);
  out.kneeHint.set(0, 0, 1);
  out.elbowHint.set(0, -.3, -1);
  return out;
}

// Thrown: limbs flung out and windmilling, centred on the pelvis (at 0).
export function flailPose(out, t, seed) {
  const a = t * 9 + seed;
  out.pelvis.set(0, 0, 0);
  out.chest.set(.04, .29, .03);
  out.handL.set(-.3 + .1 * Math.cos(a), .38 + .18 * Math.sin(a), .1 * Math.cos(a * .7));
  out.handR.set(.3 + .1 * Math.cos(a + 2), .34 + .18 * Math.sin(a + 2), .1 * Math.sin(a * .6));
  out.footL.set(-.18, -.38 + .08 * Math.sin(a * .8), .1 * Math.sin(a * .5));
  out.footR.set(.2, -.34 + .1 * Math.sin(a * .8 + 2), -.08);
  out.look.set(.4, .2, 1);
  out.kneeHint.set(0, 0, 1);
  out.elbowHint.set(0, -1, -.3);
  return out;
}

// Swimming freestyle, face down along +x; the sea is at y = 0.
export function swimPose(out, t) {
  const a = t * 3.2;
  out.pelvis.set(-.24, -.05, 0);
  out.chest.set(.06, -.02, 0);
  // One arm over the top while the other pulls underneath.
  out.handL.set(.06 + .3 * Math.cos(a), -.02 + .18 * Math.sin(a), -.08);
  out.handR.set(.06 + .3 * Math.cos(a + Math.PI), -.02 + .18 * Math.sin(a + Math.PI), .08);
  out.footL.set(-.72, -.06 + .05 * Math.sin(t * 11), -.05);
  out.footR.set(-.72, -.06 + .05 * Math.sin(t * 11 + Math.PI), .05);
  // Turning his head to breathe now and then.
  out.look.set(.5, -1, .7 * Math.max(0, Math.sin(a)));
  out.kneeHint.set(0, -1, 0);
  out.elbowHint.set(0, 1, 0);
  return out;
}

// Treading water, head and shoulders out, facing the camera; waving if `wave`.
export function treadPose(out, t, wave) {
  out.pelvis.set(0, -.36, -.02);
  out.chest.set(0, -.07, 0);
  out.handR.set(.26 + .06 * Math.sin(t * 4), -.14, .1);
  if (wave) out.handL.set(-.13 + .08 * Math.sin(t * 10), .4, .08);
  else out.handL.set(-.26 - .06 * Math.sin(t * 4), -.14, .1);
  out.footL.set(-.14 + .05 * Math.cos(t * 5), -.78, .06 * Math.sin(t * 5));
  out.footR.set(.14 + .05 * Math.cos(t * 5 + 2), -.78, .06 * Math.sin(t * 5 + 2));
  out.look.set(.15, 0, 1);
  out.kneeHint.set(0, 0, 1);
  out.elbowHint.set(wave ? -1 : 0, wave ? 0 : -1, .2);
  return out;
}

// Lying on the board (its deck at y ≈ .03), chin up, arms paddling either side.
export function paddlePose(out, t) {
  const a = t * 4.2;
  out.pelvis.set(-.2, .075, 0);
  out.chest.set(.13, .09, 0);
  out.handL.set(.18 + .2 * Math.cos(a), .02 - .14 * Math.max(0, Math.sin(a)) + .06 * Math.max(0, -Math.sin(a)), -.17);
  out.handR.set(.18 + .2 * Math.cos(a + Math.PI), .02 - .14 * Math.max(0, Math.sin(a + Math.PI)) + .06 * Math.max(0, -Math.sin(a + Math.PI)), .17);
  out.footL.set(-.64, .1 + .02 * Math.sin(t * 3), -.05);
  out.footR.set(-.64, .1 + .02 * Math.sin(t * 3 + 1), .05);
  out.look.set(1, .35, 0);
  out.kneeHint.set(0, -1, 0);
  out.elbowHint.set(0, 1, 0);
  return out;
}
