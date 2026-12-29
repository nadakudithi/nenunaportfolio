import * as THREE from "three";
import { boxes, letters, seeded, write } from "./art";

/*
  The arcade cabinet the site opens on. The game is already running on its
  screen (the live thing, not a picture of it); scrolling walks up to the glass
  until it fills the view, and from there on you're in it.

  The screen takes the shape of the window, so the last frame of the cabinet
  and the first frame of the game are the same picture.
*/

const FOV = 38;

export function createCabinet(screenMaterial) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b0820");
  scene.fog = new THREE.Fog("#0b0820", 5, 15);
  const camera = new THREE.PerspectiveCamera(FOV, 1, .02, 40);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .05 });
  const plane = new THREE.PlaneGeometry(1, 1);
  const screen = new THREE.Mesh(plane, screenMaterial);
  scene.add(screen);

  scene.add(new THREE.HemisphereLight("#8f7bff", "#1a0f3a", 1.1));
  const front = new THREE.DirectionalLight("#ffd9b0", 1.5);
  front.position.set(-3, 4, 6);
  scene.add(front);
  const glow = new THREE.PointLight("#7fd8ff", 5, 6, 1.6);
  glow.position.set(0, -.1, 1);
  scene.add(glow);
  const rim = new THREE.PointLight("#ff4f8f", 26, 12, 1.7);
  rim.position.set(3.4, 1.6, -.6);
  scene.add(rim);
  const rim2 = new THREE.PointLight("#37e0ee", 22, 12, 1.7);
  rim2.position.set(-3.4, .6, -.6);
  scene.add(rim2);

  // The marquee, painted to the shape of the sign: one line, or two on a phone.
  const art = document.createElement("canvas");
  const ctx = art.getContext("2d");
  const paintSign = (shape) => {
    art.height = 96;
    art.width = Math.round(96 * shape);
    ctx.fillStyle = "#ff4f8f";
    ctx.fillRect(0, 0, art.width, 96);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? "#ff8a2a" : "#ffb53d";
      ctx.fillRect(0, 96 - (9 - i) * 6, art.width, 6);
    }
    const lines = shape > 4.2 ? ["FIND HARSHA"] : ["FIND", "HARSHA"];
    const widest = Math.max(...lines.map((line) => letters(line).width));
    const dot = Math.max(1, Math.min(lines.length > 1 ? 5 : 7, Math.floor((art.width - 16) / widest)));
    const step = dot * 8.4;
    const top = (96 - step * lines.length + dot * 1.4) / 2;
    lines.forEach((line, i) => {
      const x = Math.round((art.width - letters(line).width * dot) / 2);
      const y = Math.round(top + i * step);
      write(ctx, line, x + dot * .7, y + dot * .7, dot, "#1b1440");
      write(ctx, line, x, y, dot, "#fff6df");
    });
  };
  paintSign(5);
  const marqueeMap = new THREE.CanvasTexture(art);
  marqueeMap.colorSpace = THREE.SRGBColorSpace;
  marqueeMap.magFilter = THREE.NearestFilter;
  const marqueeMaterial = new THREE.MeshBasicMaterial({ map: marqueeMap });
  const marquee = new THREE.Mesh(plane, marqueeMaterial);
  scene.add(marquee);

  // Two more cabinets in the dark, for company.
  const other = [["#37e0ee", -1], ["#ffd84d", 1]].map(([tone, side]) => {
    const material = new THREE.MeshBasicMaterial({ color: tone });
    const glass = new THREE.Mesh(plane, material);
    scene.add(glass);
    return { glass, side, material };
  });

  let body = null;
  let far = 1;
  let near = 1;
  let size = { w: 2, h: 1.2 };

  const layout = (aspect) => {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const h = aspect > 1 ? 1.36 : 1.9;
    const w = h * aspect;
    size = { w, h };
    screen.scale.set(w, h, 1);
    const half = w / 2;
    const T = .1;
    const list = [
      // Round the glass.
      [-half - T, h / 2, -.1, w + T * 2, T, .22, "#1b1440"], [-half - T, -h / 2 - T, -.1, w + T * 2, T, .22, "#1b1440"],
      [-half - T, -h / 2, -.1, T, h, .22, "#1b1440"], [half, -h / 2, -.1, T, h, .22, "#1b1440"],
      // The hood and the marquee's box.
      [-half - T, h / 2 + T, -.9, w + T * 2, .5, 1.12, "#2a2150"],
      // Its sides, stepped back above and out at the controls.
      ...[-half - T - .12, half + T].flatMap((x) => [
        [x, -h / 2 - 1.7, -1, .12, h + 2.4, 1.3, "#ff4f8f"], [x, -h / 2 - .55, .3, .12, .5, .5, "#ff4f8f"], [x, h / 2 + .1, .3, .12, .6, .12, "#ff4f8f"],
        [x - .004, -h / 2 - 1.2, -1.004, .128, .16, 1.308, "#ffd84d"], [x - .004, -h / 2 - .98, -1.004, .128, .1, 1.308, "#ff8a2a"]
      ]),
      // The deck.
      [-half - T, -h / 2 - .42, -.1, w + T * 2, .3, .82, "#2a2150"], [-half - T, -h / 2 - .125, .12, w + T * 2, .012, .58, "#4a3f86"],
      // Below it, with a coin door.
      [-half - T, -h / 2 - 1.7, -.9, w + T * 2, 1.3, 1.1, "#221a4c"], [-.34, -h / 2 - 1.5, .2, .68, .8, .04, "#0f0b28"],
      [-.2, -h / 2 - 1.05, .24, .12, .22, .03, "#ff8a2a"], [.08, -h / 2 - 1.05, .24, .12, .22, .03, "#ff8a2a"], [-.15, -h / 2 - 1, .27, .02, .12, .01, "#1b1440"], [.13, -h / 2 - 1, .27, .02, .12, .01, "#1b1440"]
    ];
    // A stick and the buttons.
    const y = -h / 2 - .115;
    const k = Math.min(1, w / 1.5);
    list.push([-.52 * k - .05, y, .36, .1, .03, .1, "#0f0b28"], [-.52 * k - .012, y, .398, .024, .16, .024, "#cfd0e6"], [-.52 * k - .045, y + .15, .365, .09, .08, .09, "#ff4f4f"]);
    [["#37e0ee", 0, .3], ["#ffd84d", .15, .27], ["#3ddc84", .3, .27], ["#ff8a2a", 0, .47], ["#ff4f8f", .15, .44], ["#fff6df", .3, .44]].forEach(([c, x, z]) => list.push([.2 * k + x * k, y, z, .09 * k, .025, .09, c]));
    // The room.
    const floor = -h / 2 - 1.7;
    const r = seeded(4);
    for (let i = -9; i < 9; i++) for (let j = -5; j < 7; j++) list.push([i * .8, floor - .05, j * .8, .8, .05, .8, r() < .09 ? "#5a35c4" : (i + j) % 2 ? "#150f33" : "#1a133f"]);
    other.forEach(({ glass, side }) => {
      const x = side * (half + 1.65);
      list.push([x - .62, floor, -1.9, 1.24, 3.5, 1.1, "#1c1546"], [x - .62, floor + 1.25, -.8, 1.24, .16, .4, "#2a2150"], [x - .62, floor + 3.0, -.8, 1.24, .4, .16, side < 0 ? "#7a5cff" : "#ff8a2a"]);
      glass.position.set(x, floor + 2.2, -.79);
      glass.scale.set(1, .95, 1);
    });
    if (body) { scene.remove(body); body.geometry.dispose(); }
    body = new THREE.Mesh(boxes(list, 1), solid);
    scene.add(body);
    marquee.scale.set(w - .04, .4, 1);
    marquee.position.set(0, h / 2 + T + .25, .226);
    paintSign((w - .04) / .4);
    marqueeMap.dispose();
    marqueeMap.needsUpdate = true;

    near = h / 2 / Math.tan(FOV * Math.PI / 360);
    far = near * (aspect > 1 ? 2.3 : 2);
  };

  const look = new THREE.Vector3();
  // k: 0 stood back in the arcade … 1 nose to the glass, screen edge to edge.
  const update = (time, k, sway) => {
    const e = k * k * (3 - 2 * k);
    const away = 1 - e;
    const distance = near + (far - near) * away;
    const angle = (-.3 + sway.x * .1) * away;
    camera.position.set(Math.sin(angle) * distance, (.2 + sway.y * .08) * size.h * away, Math.cos(angle) * distance);
    camera.lookAt(look.set(0, .06 * size.h * away, 0));
    const flicker = .92 + Math.sin(time * 31) * .03 + Math.sin(time * 7) * .05;
    glow.intensity = 5 * flicker;
    marqueeMaterial.color.setScalar(.86 + flicker * .16);
    other.forEach(({ material }, i) => { material.color.set(Math.floor(time * 1.4 + i) % 3 ? ["#1c7f96", "#b8741a"][i] : ["#7a2a6d", "#2a6d5a"][i]); });
  };

  const dispose = () => {
    body?.geometry.dispose();
    [plane, solid, marqueeMap, marqueeMaterial, ...other.map((o) => o.material)].forEach((d) => d.dispose());
  };

  return { scene, camera, layout, update, dispose };
}
