import * as THREE from "three";
import { createFighter } from "./rig";
import { G, NOISE, Shape, crowd, loft, sheet, solid } from "./toon";

/*
  The cast. Harsha is built from his own portrait: the light visor, the
  sequinned jacket with silver shoulders, chrome gloves, the beard. The six he
  fights are the things a designer actually fights.
*/

const both = (make) => ({ L: make(1), R: make(-1) });
const spread = (name, pair) => ({ [name + "L"]: pair.L, [name + "R"]: pair.R });
const limb = (len, a, b, bulge = 1.08, e = 2) => loft([[.03, a * .7, a * .7, 0, 0, e], [0, a, a, 0, 0, e], [-len * .35, a * bulge, a * bulge, 0, 0, e], [-len * .92, b, b, 0, 0, e], [-len - .02, b * .8, b * .8, 0, 0, e]], 14);

// ---- Harsha (and, in white, the one who says he isn't) ----------------------------
const HERO = {
  suit: "#20222f", suitSoft: "#2b2e40", shirt: "#0d0e15", silver: "#c9d3e6", skin: "#c68a63", hair: "#15131a", beard: "#1c171b",
  glove: "#8f9bb5", boot: "#15161f", light: "#7fd4ff", band: "#f3f6ff", bandDark: "#11121b", charm: "#e0a75c"
};
const IMPOSTOR = {
  suit: "#f1eee8", suitSoft: "#dcd7cf", shirt: "#fffdf8", silver: "#ff3b30", skin: "#d9d4cc", hair: "#f7f4ee", beard: "#e8e3da",
  glove: "#ffb8ae", boot: "#f1eee8", light: "#ff2a1f", band: "#18141a", bandDark: "#fffdf8", charm: "#ff3b30"
};

export function buildHarsha(kind = "hero") {
  const c = kind === "hero" ? HERO : IMPOSTOR;
  const suit = { color: c.suit, sequin: .8 };
  const s = {};

  s.pelvis = (() => {
    const g = new Shape();
    g.add(loft([[-.12, .115, .085], [-.05, .142, .108], [.06, .138, .104], [.1, .128, .096]]), { color: c.boot });
    g.box(.05, .036, .014, { color: c.glove, metal: 1 }, [0, .055, .108]);
    // The jacket's tails: open at the front, loose at the hem.
    const skirt = (u, v) => {
      const a = .36 + u * (Math.PI * 2 - .72);
      const r = 1 + v * .62;
      return [Math.sin(a) * .152 * r, .1 - v * .56 - .03 * Math.cos(a) * v, Math.cos(a) * .118 * r - v * .04];
    };
    g.add(sheet(skirt, 26, 9), { ...suit, flex: (x, y) => Math.max(0, (.02 - y) / .5) });
    return g.build();
  })();
  s.belly = new Shape()
    .add(loft([[-.03, .145, .108], [.08, .134, .1], [.2, .143, .106], [.3, .16, .114]]), suit)
    .add(loft([[-.02, .05, .02, 0, .098], [.3, .062, .02, 0, .106]], 10), { color: c.shirt })
    .build();
  s.chest = (() => {
    const g = new Shape();
    g.add(loft([[-.24, .155, .112], [-.13, .178, .124], [-.02, .2, .118, 0, -.004], [.035, .178, .1, 0, -.008], [.075, .105, .078, 0, -.008], [.1, .062, .06, 0, -.006]], 26), suit);
    // Shirt, tie, lapels.
    g.add(loft([[-.24, .058, .016, 0, .106], [-.06, .062, .016, 0, .112], [.05, .05, .02, 0, .082], [.1, .03, .03, 0, .04]], 10), { color: c.shirt });
    g.add(loft([[-.24, .02, .008, 0, .123], [.02, .014, .01, 0, .106]], 6), { color: c.suitSoft });
    [1, -1].forEach((k) => {
      g.add(sheet((u, v) => {
        const w = Math.sin(Math.min(1, v * 1.25) * Math.PI) * .062 + .008;
        return [k * (.05 - .012 * v + u * w), .075 - v * .31, .1 + .022 * Math.sin(v * 2.6) + .008 - u * .022];
      }, 3, 8), { color: c.suitSoft });
      // Silver sequins running down from the shoulder.
      g.add(loft([[-.052, .05, .078, k * .176, -.004], [-.01, .06, .09, k * .18, -.004], [.03, .05, .078, k * .172, -.006], [.056, .028, .05, k * .15, -.008]], 14), { color: c.silver, sequin: .5, metal: .45 });
      for (let i = 0; i < 4; i++) g.box(.012, .05 + .03 * ((i * 7) % 3), .008, { color: c.silver, glow: .5 }, [k * (.098 + i * .021), -.03 - .014 * ((i * 5) % 3), .122 - i * .009]);
    });
    g.add(new THREE.ConeGeometry(.024, .032, 3), { color: c.charm, metal: .6, flat: true }, { at: [0, -.06, .134] });
    return g.build();
  })();
  s.head = (() => {
    const g = new Shape();
    const skin = { color: c.skin };
    g.add(loft([[-.04, .056, .058, 0, -.01], [.09, .05, .054, 0, -.004]], 14), skin);
    g.add(loft([[.052, .034, .04, 0, .034], [.075, .056, .066, 0, .022], [.115, .074, .09, 0, .01], [.17, .083, .102, 0, .002], [.23, .086, .107, 0, 0], [.285, .081, .101, 0, 0], [.325, .06, .078, 0, -.004], [.345, .024, .034, 0, -.006]], 24), skin);
    // Nose and ears.
    g.add(loft([[.148, .017, .017, 0, .108], [.166, .016, .02, 0, .104], [.205, .008, .012, 0, .1]], 8), skin);
    [1, -1].forEach((k) => g.ball(.022, skin, [k * .087, .185, -.008], [.5, 1.15, .8]));
    // Beard: full, a touch longer at the chin, with the lip showing.
    g.add(loft([[.03, .026, .03, 0, .044], [.05, .052, .058, 0, .032], [.09, .075, .09, 0, .016], [.116, .081, .096, 0, .009], [.13, .084, .085, 0, -.004], [.17, .087, .05, 0, -.02]], 24), { color: c.beard });
    g.add(loft([[.128, .04, .016, 0, .094], [.144, .034, .018, 0, .1], [.156, .016, .012, 0, .101]], 12), { color: c.beard });
    g.box(.036, .009, .01, { color: kind === "hero" ? "#a65f50" : "#ff3b30" }, [0, .122, .108]);
    // Hair, swept up and back.
    g.add(loft([[.19, .087, .062, 0, -.05], [.24, .092, .088, 0, -.03], [.29, .092, .108, 0, -.012], [.33, .086, .114, 0, .002], [.366, .07, .1, 0, .008], [.392, .042, .066, 0, .008], [.4, .012, .02, 0, .004]], 24), { color: c.hair });
    for (let i = 0; i < 5; i++) g.add(loft([[0, .016, .03], [.03, .012, .034, 0, -.012], [.05, .003, .008, 0, -.034]], 8), { color: c.hair }, { at: [(i - 2) * .031, .352 + .01 * (2 - Math.abs(i - 2)), .072 - .006 * Math.abs(i - 2)], rot: [-.25, 0, -(i - 2) * .12] });
    // The visor: a chequered band with a bar of light through it.
    const band = (y0, y1, r, a0, a1) => sheet((u, v) => {
      const a = a0 + (a1 - a0) * u;
      return [Math.sin(a) * .094 * r, y0 + (y1 - y0) * v, Math.cos(a) * .116 * r + .002];
    }, 6, 1);
    const n = 9, half = 1.72;
    for (let i = 0; i < n; i++) {
      const a0 = -half + (i / n) * half * 2, a1 = -half + ((i + 1) / n) * half * 2;
      g.add(band(.183, .248, 1.05, a0, a1), { color: i % 2 ? c.band : c.bandDark, metal: .35 });
    }
    g.add(band(.209, .222, 1.09, -1.3, 1.3), { color: c.light, glow: 1 });
    return g.build();
  })();
  Object.assign(s, spread("upper", both(() => new Shape().add(limb(.3, .066, .05, 1.06), suit).build())));
  Object.assign(s, spread("fore", both(() => new Shape().add(limb(.25, .053, .044, 1.06), suit).add(loft([[-.19, .05, .05], [-.25, .054, .054]], 14), { color: c.glove, metal: 1 }).build())));
  const fist = (k) => {
    const g = new Shape();
    g.add(loft([[.03, .036, .034], [-.01, .046, .042], [-.05, .05, .048], [-.085, .04, .042]], 14), { color: c.bandDark });
    g.box(.062, .055, .022, { color: c.glove, metal: 1 }, [0, -.03, .044], [.12, 0, 0]);
    for (let i = 0; i < 4; i++) g.ball(.0165, { color: c.glove, metal: 1 }, [(i - 1.5) * .025, -.084, .02], [1, 1, 1.25]);
    g.ball(.017, { color: c.glove, metal: 1 }, [k * -.045, -.05, .03], [.9, 1.5, 1]);
    return g.build();
  };
  const palm = (k) => {
    const g = new Shape();
    g.add(loft([[.03, .034, .03], [-.03, .045, .022], [-.075, .046, .018]], 12), { color: c.bandDark });
    g.box(.056, .05, .012, { color: c.glove, metal: 1 }, [0, -.035, .02]);
    for (let i = 0; i < 4; i++) g.add(loft([[0, .011, .011], [-.075 + .008 * Math.abs(i - 1.4), .008, .008]], 8), { color: c.glove, metal: 1 }, { at: [(i - 1.5) * .024, -.075, 0], rot: [.12, 0, (i - 1.5) * -.09] });
    g.add(loft([[0, .012, .012], [-.06, .009, .009]], 8), { color: c.glove, metal: 1 }, { at: [k * -.042, -.03, .008], rot: [.2, 0, k * -.7] });
    return g.build();
  };
  Object.assign(s, spread("hand", both(fist)), spread("open", both(palm)));
  Object.assign(s, spread("thigh", both(() => new Shape().add(limb(.46, .088, .06, 1.02), { color: c.boot }).build())));
  Object.assign(s, spread("shin", both(() => new Shape()
    .add(limb(.42, .06, .046, 1.12), { color: c.boot })
    .add(loft([[-.2, .064, .066], [-.4, .056, .058], [-.45, .058, .06]], 14), { color: c.suitSoft })
    .add(loft([[-.2, .067, .069], [-.215, .067, .069]], 14), { color: c.light, glow: 1 }).build())));
  Object.assign(s, spread("foot", both(() => new Shape()
    .add(loft([[.05, .05, .055, 0, -.005, 2.4], [0, .052, .085, 0, .025, 2.4], [-.045, .055, .115, 0, .05, 2.8]], 18), { color: c.suitSoft })
    .add(loft([[-.045, .06, .122, 0, .05, 2.8], [-.08, .06, .122, 0, .05, 2.8]], 18), { color: c.light, glow: .85 }).build())));

  const man = createFighter(s);
  // Light round the fists when he winds up (0…1).
  const glow = new THREE.ShaderMaterial({
    uniforms: { ...G, uA: { value: 0 }, uC: { value: new THREE.Color(c.light) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vU; void main() { vU = uv - .5; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vU; uniform float uA, uTime; uniform vec3 uC; void main() { float r = length(vU) * 2.; float a = atan(vU.y, vU.x); float s = pow(max(0., 1. - r), 2.2) + .5 * pow(max(0., 1. - r * (1.4 + .5 * sin(a * 6. + uTime * 9.))), 3.); gl_FragColor = vec4(uC * s * uA, 1.); }`
  });
  const plane = new THREE.PlaneGeometry(1.1, 1.1);
  ["handL", "handR"].forEach((name) => { const m = new THREE.Mesh(plane, glow); m.position.y = -.05; m.renderOrder = 5; man.bones[name].add(m); });
  man.charge = (a) => { glow.uniforms.uA.value = a; };
  return man;
}

// ---- 1. The Blank: a colossus of folded paper, a cursor blinking where a face should be
export function buildBlank() {
  const paper = { color: "#fffdf6", flat: true };
  const blue = { color: "#2b3cff" };
  const fold = (rings, seg = 5) => loft(rings, seg);
  const s = {};
  s.pelvis = new Shape().add(fold([[-.14, .08, .07], [-.02, .17, .12], [.1, .12, .09]]), paper).build();
  s.belly = new Shape().add(fold([[-.02, .11, .08], [.12, .15, .11], [.3, .13, .1]], 6), paper).build();
  s.chest = new Shape().add(fold([[-.26, .13, .1], [-.1, .26, .16], [.04, .24, .13], [.1, .07, .06]], 6), paper)
    .box(.3, .008, .01, blue, [0, -.05, .142], [.16, 0, 0]).box(.24, .008, .01, blue, [-.03, -.1, .15], [.16, 0, 0]).box(.28, .008, .01, blue, [-.01, -.15, .142], [-.2, 0, 0]).build();
  const page = new THREE.Shape();
  page.moveTo(-.17, 0); page.lineTo(.17, 0); page.lineTo(.17, .34); page.lineTo(.08, .44); page.lineTo(-.17, .44); page.closePath();
  s.head = new Shape()
    .add(new THREE.ExtrudeGeometry(page, { depth: .03, bevelEnabled: false }), paper, { at: [0, .01, .02] })
    .add(new THREE.TetrahedronGeometry(.062), { color: "#cfd6ff", flat: true }, { at: [.115, .39, .05], rot: [.4, .5, .3] }).build();
  Object.assign(s, spread("upper", both(() => new Shape().add(fold([[.05, .05, .05], [-.03, .11, .1], [-.3, .055, .05]], 4), paper).build())));
  Object.assign(s, spread("fore", both(() => new Shape().add(fold([[.02, .05, .05], [-.09, .095, .085], [-.26, .06, .06]], 4), paper).build())));
  const crumple = (r) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = .82 + .34 * Math.abs(Math.sin(x * 61 + y * 87 + z * 43));
      p.setXYZ(i, x * k, y * k, z * k);
    }
    return g;
  };
  Object.assign(s, spread("hand", both(() => new Shape().add(crumple(.13), paper, { at: [0, -.06, 0] }).build())));
  Object.assign(s, spread("thigh", both(() => new Shape().add(fold([[.04, .07, .07], [-.08, .12, .11], [-.46, .06, .06]], 4), paper).build())));
  Object.assign(s, spread("shin", both(() => new Shape().add(fold([[.02, .06, .06], [-.12, .1, .09], [-.44, .05, .05]], 4), paper).build())));
  Object.assign(s, spread("foot", both(() => new Shape().add(new THREE.ConeGeometry(.1, .34, 4), paper, { at: [0, -.03, .08], rot: [Math.PI / 2, Math.PI / 4, 0], scale: [1.1, 1, .6] }).build())));
  const man = createFighter(s, { line: .011, headTurn: .65 });
  const cursor = solid(new Shape().box(.034, .19, .02, { color: "#2b3cff", glow: 1 }).build(), man.set, { cast: false, line: false });
  cursor.position.set(-.02, .2, .062);
  man.bones.head.add(cursor);
  man.tick = (time) => { cursor.visible = (time * 1.6) % 1 < .58; };
  man.crumple = crumple;
  return man;
}

// ---- 2. Deadline: a clock for a head, clock hands for blades, a coat of torn-off days --
export function gearShape(r, teeth, depth, paint, hole = .55) {
  const sh = new THREE.Shape();
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r * .86;
    if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(rr, 0);
  }
  sh.closePath();
  const h = new THREE.Path(); h.absarc(0, 0, r * hole, 0, Math.PI * 2, true); sh.holes.push(h);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 28 });
  g.translate(0, 0, -depth / 2);
  const out = new Shape().add(g, { ...paint, flat: true });
  for (let i = 0; i < 4; i++) out.box(r * .15, r * 1.5, depth * .7, paint, [0, 0, 0], [0, 0, (i / 4) * Math.PI]);
  out.add(new THREE.CylinderGeometry(r * .2, r * .2, depth * 1.3, 20), paint, { rot: [Math.PI / 2, 0, 0] });
  return out.build();
}
export function buildDeadline() {
  const coat = { color: "#c4231f" }, brass = { color: "#ffc640", metal: .55 }, black = { color: "#23121a" }, cream = { color: "#fff6dc" };
  const s = {};
  s.pelvis = (() => {
    const g = new Shape().add(loft([[-.1, .1, .08], [.08, .12, .09]]), black);
    for (let i = 0; i < 9; i++) {
      const a = .5 + (i / 8) * (Math.PI * 2 - 1);
      const leaf = (u, v) => { const b = a + (u - .5) * .56; const r = 1 + v * .7; return [Math.sin(b) * .14 * r, .08 - v * .5, Math.cos(b) * .11 * r]; };
      g.add(sheet(leaf, 3, 5), { ...(i % 2 ? cream : coat), flex: (x, y) => Math.max(0, (.02 - y) / .46) });
    }
    return g.build();
  })();
  s.belly = new Shape().add(loft([[-.02, .12, .09], [.14, .1, .08], [.3, .14, .1]]), coat).build();
  s.chest = new Shape().add(loft([[-.24, .13, .1], [-.05, .2, .12], [.04, .17, .1], [.12, .05, .05]]), coat)
    .add(loft([[-.24, .04, .02, 0, .092], [.05, .07, .02, 0, .09]], 8), cream).add(new THREE.ConeGeometry(.035, .2, 4), black, { at: [0, -.08, .12] }).build();
  s.head = (() => {
    const g = new Shape();
    const disc = (r, d, paint, z) => g.add(new THREE.CylinderGeometry(r, r, d, 40), paint, { at: [0, .27, z], rot: [Math.PI / 2, 0, 0] });
    g.add(loft([[-.04, .03, .03], [.08, .03, .03]], 10), brass);
    disc(.25, .13, brass, 0); disc(.215, .14, cream, .006);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.box(i % 3 ? .012 : .024, .036, .01, black, [Math.sin(a) * .18, .27 + Math.cos(a) * .18, .078], [0, 0, -a]); }
    [1, -1].forEach((k) => { g.ball(.075, brass, [k * .14, .53, 0]); g.box(.016, .06, .016, black, [k * .1, .5, 0], [0, 0, -k * .5]); });
    // Two unimpressed eyes.
    [1, -1].forEach((k) => g.box(.07, .024, .01, { color: "#c4231f", glow: 1 }, [k * .07, .315, .08], [0, 0, k * .38]));
    return g.build();
  })();
  Object.assign(s, spread("upper", both(() => new Shape().add(limb(.3, .055, .038), coat).build())));
  Object.assign(s, spread("fore", both(() => new Shape().add(limb(.26, .042, .034), coat).add(loft([[-.2, .05, .05], [-.26, .05, .05]], 12), brass).build())));
  const blade = (len, w) => { const b = new THREE.Shape(); b.moveTo(-w * .3, 0); b.lineTo(-w, -len * .62); b.lineTo(0, -len); b.lineTo(w, -len * .62); b.lineTo(w * .3, 0); b.closePath(); const g = new THREE.ExtrudeGeometry(b, { depth: .022, bevelEnabled: false }); g.translate(0, 0, -.011); return g; };
  s.handL = new Shape().add(blade(.78, .062), black).ball(.05, brass, [0, -.01, 0]).build();
  s.handR = new Shape().add(blade(.56, .085), black).ball(.05, brass, [0, -.01, 0]).build();
  Object.assign(s, spread("thigh", both(() => new Shape().add(limb(.46, .064, .044), black).build())));
  Object.assign(s, spread("shin", both(() => new Shape().add(limb(.42, .045, .034), black).build())));
  Object.assign(s, spread("foot", both(() => new Shape().add(loft([[.04, .036, .04], [-.02, .045, .13, 0, .06], [-.08, .045, .16, 0, .08]], 14), brass).build())));
  const man = createFighter(s, { headTurn: .8 });
  [1, -1].forEach((k) => {
    const gear = solid(gearShape(.115, 9, .045, { color: "#ffc640", metal: .55 }), man.set);
    gear.position.set(k * .2, .02, 0); gear.rotation.y = Math.PI / 2;
    man.bones.chest.add(gear);
    man["gear" + k] = gear;
  });
  const handGeo = (len, w) => new Shape().box(w, len, .012, { color: "#23121a" }, [0, len / 2 - .02, 0]).build();
  const minute = solid(handGeo(.17, .02), man.set, { cast: false, line: false });
  const hour = solid(handGeo(.11, .03), man.set, { cast: false, line: false });
  [minute, hour].forEach((h) => { h.position.set(0, .27, .088); man.bones.head.add(h); });
  man.tick = (time, t) => {
    minute.rotation.z = -t * 60 - Math.floor(time * 2) * .1; hour.rotation.z = -t * 9;
    man.gear1.rotation.x = time * .9; man["gear-1"].rotation.x = time * .9;
  };
  return man;
}

// ---- 3. Static: a body of televisions, all of them on ------------------------------
export function buildStatic(screens) {
  const shell = { color: "#4a2fa8" }, dark = { color: "#1c0f45" }, pink = { color: "#ff2e88" }, cyan = { color: "#3df2ff", glow: .9 };
  const s = {};
  const set = [];
  const tv = (w, h, d, paint = shell) => {
    const g = new Shape().box(w, h, d, paint).box(w * .86, h * .82, .02, dark, [0, 0, d / 2]);
    g.box(w * .5, h * .5, d * .4, dark, [0, 0, -d / 2]);
    return g;
  };
  const screen = (bone, w, h, at, i, rot = [0, 0, 0]) => set.push({ bone, w: w * .78, h: h * .72, at, i, rot });
  s.pelvis = new Shape().add(loft([[-.1, .1, .08], [.08, .12, .1]], 8), dark).box(.26, .06, .2, pink, [0, .05, 0]).build();
  s.belly = new Shape().add(loft([[0, .06, .06], [.1, .08, .07], [.2, .06, .06], [.3, .08, .07]], 10), dark).build();
  s.chest = (() => { const g = tv(.56, .44, .34); g.box(.6, .03, .36, pink, [0, .22, 0]); return g.build(); })();
  screen("chest", .56, .44, [0, 0, .186], 0);
  s.head = (() => {
    const g = tv(.38, .3, .28); g.parts.forEach((p) => { for (let i = 1; i < p.position.length; i += 3) p.position[i] += .27; });
    [1, -1].forEach((k) => { g.box(.012, .26, .012, dark, [k * .07, .53, -.02], [0, 0, -k * .5]); g.ball(.024, pink, [k * .132, .645, -.02]); });
    return g.build();
  })();
  screen("head", .38, .3, [0, .27, .155], 1);
  const cable = (len, r) => { const rings = []; for (let i = 0; i <= 12; i++) rings.push([-(i / 12) * len, r * (i % 2 ? 1.22 : .92), r * (i % 2 ? 1.22 : .92)]); return loft(rings, 12); };
  Object.assign(s, spread("upper", both(() => new Shape().add(cable(.3, .042), dark).build())));
  Object.assign(s, spread("fore", both((k) => { const g = new Shape().add(cable(.26, .036), dark); g.box(.17, .2, .16, k > 0 ? shell : pink, [0, -.15, 0]); return g.build(); })));
  screen("foreL", .2, .17, [.088, -.15, 0], 2, [0, Math.PI / 2, Math.PI / 2]);
  screen("foreR", .2, .17, [-.088, -.15, 0], 3, [0, -Math.PI / 2, Math.PI / 2]);
  Object.assign(s, spread("hand", both(() => { const g = new Shape().box(.17, .15, .17, pink, [0, -.06, 0]); for (let i = 0; i < 3; i++) g.box(.034, .05, .034, cyan, [(i - 1) * .05, -.15, 0]); return g.build(); })));
  Object.assign(s, spread("thigh", both(() => new Shape().add(cable(.46, .054), dark).build())));
  Object.assign(s, spread("shin", both(() => new Shape().add(cable(.42, .044), dark).box(.16, .2, .15, shell, [0, -.2, .01]).build())));
  screen("shinL", .16, .2, [0, -.2, .09], 4); screen("shinR", .16, .2, [0, -.2, .09], 5);
  Object.assign(s, spread("foot", both(() => new Shape().box(.16, .1, .3, pink, [0, -.03, .06]).build())));
  const man = createFighter(s, { line: .01, headTurn: .5 });
  man.screens = set.map(({ bone, w, h, at, i, rot }) => {
    const material = screens(i, w / h);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(...at); mesh.rotation.set(...rot); mesh.renderOrder = 2;
    man.bones[bone].add(mesh);
    return mesh;
  });
  man.tick = () => {};
  return man;
}

// ---- 4. Scope Creep: one small ask, and then another, and another --------------------
export function buildCreep() {
  const tones = ["#ff6a4d", "#ffe9c9", "#0f6f68", "#ffb27d", "#14504e"];
  const s = {};
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stack = (len, r, n = 4) => {
    const g = new Shape();
    for (let i = 0; i < n; i++) {
      const y = -((i + .5) / n) * len;
      const w = r * (1.5 + rnd() * .9);
      g.box(w, (len / n) * 1.06, w * (.85 + rnd() * .3), { color: tones[Math.floor(rnd() * 5)] }, [(rnd() - .5) * r * .4, y, (rnd() - .5) * r * .4], [0, (rnd() - .5) * .5, 0]);
    }
    return g;
  };
  s.pelvis = new Shape().box(.3, .18, .24, { color: tones[4] }, [0, 0, 0]).build();
  s.belly = new Shape().box(.26, .16, .22, { color: tones[1] }, [.02, .1, 0], [0, .2, 0]).box(.3, .14, .25, { color: tones[0] }, [-.01, .24, 0], [0, -.12, 0]).build();
  s.chest = new Shape().box(.5, .26, .32, { color: tones[2] }, [0, -.1, 0]).box(.2, .12, .34, { color: tones[1] }, [-.1, -.08, .02]).box(.12, .12, .34, { color: tones[0] }, [.12, -.13, .02]).box(.4, .1, .26, { color: tones[4] }, [0, .06, 0]).build();
  s.head = new Shape().box(.24, .2, .22, { color: tones[1] }, [0, .19, 0]).box(.28, .06, .25, { color: tones[0] }, [0, .31, 0], [0, .1, 0]).box(.17, .034, .02, { color: "#123c3b" }, [0, .2, .112])
    .box(.034, .034, .02, { color: "#fff36b", glow: 1 }, [.045, .2, .118]).box(.034, .034, .02, { color: "#fff36b", glow: 1 }, [-.045, .2, .118]).box(.03, .16, .03, { color: tones[4] }, [.07, .41, -.04]).build();
  Object.assign(s, spread("upper", both(() => stack(.3, .075, 3).build())), spread("fore", both(() => stack(.27, .08, 3).build())));
  Object.assign(s, spread("hand", both(() => new Shape().box(.21, .19, .21, { color: tones[0] }, [0, -.07, 0]).box(.23, .05, .23, { color: tones[1] }, [0, -.1, 0]).build())));
  Object.assign(s, spread("thigh", both(() => stack(.46, .09, 4).build())), spread("shin", both(() => stack(.42, .085, 4).build())));
  Object.assign(s, spread("foot", both(() => new Shape().box(.2, .12, .32, { color: tones[4] }, [0, -.02, .06]).build())));
  const man = createFighter(s, { line: .009, headTurn: .5 });
  // What gets bolted on: blocks that swell out of him as the scope grows.
  const extras = [];
  const add = (bone, at, size, tone, order) => {
    const m = solid(new Shape().box(size, size * .8, size, { color: tones[tone] }).build(), man.set);
    m.position.set(...at); m.rotation.y = order * 1.3;
    man.bones[bone].add(m); extras.push({ m, order });
  };
  add("chest", [.3, .06, 0], .24, 0, 0); add("chest", [-.3, .08, 0], .26, 1, 1); add("chest", [.08, .1, -.24], .3, 3, 1); add("foreR", [0, -.14, 0], .25, 2, 2); add("foreL", [0, -.12, 0], .27, 0, 2);
  add("chest", [-.16, .2, -.18], .26, 4, 3); add("pelvis", [.18, -.02, .02], .24, 3, 3); add("chest", [.38, .22, -.04], .2, 1, 3); add("chest", [-.4, .24, -.02], .2, 0, 4); add("shinL", [0, -.2, 0], .24, 1, 4); add("shinR", [0, -.24, 0], .24, 0, 4); add("head", [0, .42, -.02], .17, 2, 4);
  man.grow = (g) => extras.forEach(({ m, order }) => { const k = Math.min(1, Math.max(0, g * 5 - order)); m.scale.setScalar(.001 + k * k * (3 - 2 * k)); m.visible = k > 0; });
  man.tick = () => {};
  return man;
}

// ---- Fire: three flat colours, licking upwards --------------------------------------
export function flame(w, h, seed = 0) {
  const g = loft([[0, .3, .3], [.12, .47, .47], [.3, .5, .5], [.55, .36, .36], [.8, .17, .17], [1, .01, .01]], 22);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, uSeed: { value: seed }, uHeat: { value: 1 } },
    vertexShader: NOISE + `uniform float uTime, uSeed, uHeat; varying vec3 vN, vW; varying float vY; void main() { vec3 p = position; vY = p.y; float k = p.y * p.y; p.xz *= .55 + .45 * uHeat; p.y *= .25 + .75 * uHeat; p.x += (vnoise(vec2(p.y * 3. - uTime * 3.2, uSeed)) - .5) * k * 1.1; p.z += (vnoise(vec2(p.y * 3. - uTime * 3.6, uSeed + 9.)) - .5) * k * 1.1; p.xz *= 1. + .3 * (vnoise(vec2(atan(p.z, p.x) * 2. + uSeed, p.y * 5. - uTime * 4.)) - .5); vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(p, 1.); vW = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + `uniform float uTime, uSeed; varying vec3 vN, vW; varying float vY; void main() { float f = abs(dot(normalize(vN), normalize(-vW))); float n = vnoise(vec2(vY * 6. - uTime * 4.5, f * 3. + uSeed)); float v = f * 1.25 - vY * .75 + (n - .5) * .5; vec3 c = v > .62 ? vec3(1., .97, .72) : v > .3 ? vec3(1., .75, .12) : vec3(1., .36, .06); if (vY > .55 && n * f < (vY - .55) * .7) discard; gl_FragColor = vec4(c, 1.); }`
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.set(w, h, w); mesh.renderOrder = 2;
  mesh.heat = (v) => { m.uniforms.uHeat.value = v; mesh.visible = v > .02; };
  return mesh;
}

// ---- 5. Burnout: a lit match who won't go out ---------------------------------------
export function buildBurnout() {
  const wood = (y0, y1) => ({ flat: true, paint: (x, y) => { const k = Math.min(1, Math.max(0, (y - y0) / (y1 - y0))); return k > .66 ? "#f0c58a" : k > .33 ? "#a8683c" : "#2a1518"; } });
  const sq = (len, a, b) => loft([[.02, a * .8, a * .8, 0, 0, 5], [0, a, a, 0, 0, 5], [-len * .33, a, a, 0, 0, 5], [-len * .66, (a + b) / 2, (a + b) / 2, 0, 0, 5], [-len, b, b, 0, 0, 5]], 12);
  const s = {};
  const pale = { color: "#f0c58a", flat: true }, char = { color: "#2a1518", flat: true };
  s.pelvis = new Shape().add(loft([[-.12, .11, .09, 0, 0, 5], [.08, .12, .1, 0, 0, 5]], 12), pale).build();
  s.belly = new Shape().add(loft([[-.02, .1, .09, 0, 0, 5], [.3, .12, .1, 0, 0, 5]], 12), pale).build();
  s.chest = new Shape().add(loft([[-.24, .12, .1, 0, 0, 5], [-.04, .21, .12, 0, 0, 5], [.06, .19, .11, 0, 0, 5]], 12), pale)
    .add(loft([[.05, .195, .115, 0, 0, 5], [.13, .09, .08, 0, 0, 4]], 12), char).build();
  s.head = new Shape().add(loft([[-.04, .05, .05], [.08, .055, .055]], 10), char)
    .add(loft([[.05, .08, .08], [.13, .15, .15], [.24, .175, .175], [.36, .15, .15], [.45, .08, .08], [.48, .02, .02]], 20), { color: "#b3201c" })
    .add(new THREE.ConeGeometry(.045, .09, 3), { color: "#ffe46b", glow: 1 }, { at: [.07, .27, .155], rot: [Math.PI, .3, .55], scale: [1, 1, .3] })
    .add(new THREE.ConeGeometry(.045, .09, 3), { color: "#ffe46b", glow: 1 }, { at: [-.07, .27, .155], rot: [Math.PI, -.3, -.55], scale: [1, 1, .3] })
    .box(.12, .02, .02, { color: "#ffe46b", glow: 1 }, [0, .175, .15]).build();
  Object.assign(s, spread("upper", both(() => new Shape().add(sq(.3, .06, .052), wood(-.55, .1)).build())), spread("fore", both(() => new Shape().add(sq(.27, .056, .062), wood(-.3, .1)).build())));
  Object.assign(s, spread("hand", both(() => new Shape().add(new THREE.IcosahedronGeometry(.105, 1), { color: "#b3201c" }, { at: [0, -.05, 0] }).build())));
  Object.assign(s, spread("thigh", both(() => new Shape().add(sq(.46, .076, .06), wood(-.9, .1)).build())), spread("shin", both(() => new Shape().add(sq(.42, .062, .056), wood(-.42, .1)).build())));
  Object.assign(s, spread("foot", both(() => new Shape().add(loft([[.04, .06, .07, 0, 0, 5], [-.08, .07, .14, 0, .05, 5]], 12), char).build())));
  const man = createFighter(s, { line: .01, headTurn: .45 });
  const fires = [["head", .5, 1.05, [0, .2, -.03]], ["handL", .3, .5, [0, -.08, 0]], ["handR", .3, .5, [0, -.08, 0]], ["chest", .4, .5, [.17, .02, -.03]], ["chest", .4, .5, [-.17, .02, -.03]]].map(([bone, w, h, at], i) => {
    const f = flame(w, h, i * 7.3);
    f.position.set(...at);
    man.bones[bone].add(f);
    return { f, bone };
  });
  const q = new THREE.Quaternion();
  man.tick = (time, t, heat = 1) => fires.forEach(({ f, bone }) => {
    // Fire goes up, whatever the hand is doing.
    man.bones[bone].getWorldQuaternion(q);
    f.quaternion.copy(q.invert());
    f.heat(heat);
  });
  return man;
}

export { crowd };
