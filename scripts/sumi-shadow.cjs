/*
  Turns him into a shadow in the drawings he appears in. Reads public/media/sumi/<name>.webp,
  writes public/media/sumi/shadow/<name>.webp; the originals aren't touched.

  Each outline is in pixels of a copy of the picture 1500 wide. `soft` keeps more of the drawing.
  Inside it everything goes to ink except what's red; round it runs a thin line of bare paper.

    node scripts/sumi-shadow.cjs [names]
*/
const sharp = require("sharp"), fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "../public/media/sumi/"), OUT = DIR + "shadow/";
const WHO = {
  "before-job": [["600,170 640,145 700,138 750,162 778,215 776,250 782,285 797,360 832,440 864,500 852,560 800,577 770,560 755,492 595,465 562,548 584,585 530,627 480,627 420,612 350,617 300,602 272,560 275,520 308,490 340,420 370,370 430,320 520,285 575,290 556,240 566,200"]],
  "before-mentor": [["1010,180 1050,170 1100,188 1138,235 1132,263 1200,283 1290,322 1352,380 1388,440 1392,468 1438,510 1426,540 1438,620 1478,690 1440,707 1330,707 1180,742 1150,717 1122,692 1100,722 1030,737 1000,720 1050,690 1100,670 1122,640 1060,652 1020,625 1022,592 960,620 923,595 928,558 965,543 1006,552 1012,510 1050,470 1065,400 1058,367 1030,362 998,330 1000,300 950,297 938,260 953,220"]],
  "before-shift": [["518,60 560,10 600,-10 780,-10 842,60 868,130 852,190 800,240 757,270 802,310 832,350 870,348 922,378 938,410 880,432 830,447 790,440 768,452 782,484 740,480 700,540 660,590 600,640 520,690 460,740 400,740 250,690 150,652 138,600 144,522 48,512 78,440 98,380 160,353 180,320 230,250 330,200 430,168 525,163 548,150 528,110"]],
  "before-now": [["303,92 520,33 562,55 642,130 718,195 700,207 642,207 642,260 662,340 682,400 672,422 642,427 642,460 590,477 522,470 532,560 502,580 512,640 572,770 562,800 452,800 442,832 388,832 385,782 340,807 208,792 198,700 213,620 288,560 208,440 183,380 188,280 238,250 298,170 308,120"]],
  "place-well": [["183,130 290,38 420,58 427,70 352,105 357,150 332,165 357,210 374,320 357,335 372,390 352,420 377,480 330,472 307,477 302,555 243,555 240,482 196,520 196,555 168,555 153,490 200,457 190,432 128,452 168,382 184,352 133,347 118,285 148,220 163,158 250,150 255,132"]],
  "place-coins": [["1113,326 1170,253 1262,263 1242,295 1270,300 1310,293 1347,340 1362,385 1347,405 1322,440 1352,490 1364,512 1200,520 1168,505 1188,455 1205,430 1188,400 1198,350 1180,322"]],
  "place-alley": [["743,140 855,131 892,165 932,226 882,217 857,247 872,290 892,340 912,380 907,440 922,500 957,535 920,545 878,482 860,422 832,412 817,543 763,543 768,432 640,422 638,385 623,340 638,230 700,198 712,215 770,195 790,180"]],
  "place-jam": [["123,88 235,33 327,100 267,110 267,130 242,152 257,180 277,290 267,330 277,370 240,387 226,362 222,410 202,430 207,520 218,537 93,542 103,440 118,390 88,360 73,290 63,240 83,140 110,120 180,130 190,110"]],
  "place-kitchen": [["133,80 200,40 267,80 217,96 217,108 237,130 252,210 242,255 217,285 207,370 222,381 153,387 148,290 128,255 116,190 133,110 175,100 185,91"]],
  ride: [["645,260 680,220 745,210 665,206 690,180 730,165 830,182 950,150 1040,120 1100,108 1120,160 1112,192 1087,196 1112,225 1180,225 1237,265 1252,310 1242,370 1202,417 1130,422 1060,397 1026,340 1028,280 1060,236 1040,240 1012,310 972,347 830,347 810,342 760,382 690,372 643,320", .52], ["963,60 990,28 1032,43 1042,90 1017,110 1000,116 1042,122 1040,140 960,142 945,205 900,250 885,300 850,310 820,285 850,200 803,140 798,115 823,85 890,70 955,72", 0]],
  "cut-thumb": [["348,180 470,60 560,-8 850,-8 960,68 1002,130 1058,185 1010,228 950,212 890,152 802,142 772,200 777,300 807,400 848,440 812,502 740,502 690,518 600,502 500,462 400,402 368,340 343,250"]],
  theatre: [["1318,300 1340,260 1390,260 1407,300 1397,325 1420,313 1452,340 1492,390 1472,470 1442,490 1447,520 1432,622 1390,632 1310,642 1288,610 1298,520 1278,500 1248,450 1238,395 1260,385 1290,420 1325,400 1318,350"]],
  moon: [["735,470 750,453 772,465 770,490 797,510 802,555 810,580 797,602 700,602 688,575 703,555 713,505 738,490"]],
  arms: [["702,186 735,212 742,195 757,195 762,212 798,186 796,195 767,225 770,270 766,302 748,312 730,302 726,260 733,225 703,200"]]
};
// Under the hat: nothing but the eyes.
const EYES = ["313,280 400,273 500,283 562,320 604,356 560,374 480,374 390,362 343,325", "942,356 1000,319 1060,283 1214,272 1203,312 1150,362 1060,372 980,367"];

// Near enough to see his face: a little of the drawing is left in the black.
const CLOSE = new Set(["before-job", "before-mentor", "before-shift", "before-now", "cut-thumb", "theatre"]);

const curve = (s) => { const p = s.split(" ").map((q) => q.split(",").map(Number)), n = p.length; let d = `M${p[0]}`; for (let i = 0; i < n; i++) { const [a, b, c, e] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]], k = .13; d += `C${b[0] + (c[0] - a[0]) * k} ${b[1] + (c[1] - a[1]) * k} ${c[0] - (e[0] - b[0]) * k} ${c[1] - (e[1] - b[1]) * k} ${c}`; } return d + "Z"; };
const mask = async (w, h, shapes, blur) => (await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 1500 ${1500 * h / w}"><rect width="1500" height="2000"/>${shapes.map((s) => `<path d="${curve(s)}" fill="#fff"/>`).join("")}</svg>`)).blur(blur).extractChannel(0).raw().toBuffer());
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

async function shade(name) {
  const { data, info } = await sharp(DIR + name + ".webp").removeAlpha().raw().toBuffer({ resolveWithObject: true }), { width: w, height: h } = info, k = w / 1500, grain = (i, f) => noise((i % w) / k / f, Math.floor(i / w) / k / f) * .65 + noise((i % w) / k / f * 2.7 + 9, Math.floor(i / w) / k / f * 2.7) * .35;
  if (name === "cut-eyes") {
    const m = await mask(w, h, EYES, 1.6 * k), glow = await mask(w, h, EYES, 26 * k);
    for (let i = 0; i < w * h; i++) { const l = data[i * 3], y = i / w / h, hat = step(.3, .22, y), dark = 7 + Math.max(0, l - 70) * (.1 + hat * .13 + glow[i] / 255 * .5), v = dark + (Math.min(255, l * 1.22) - dark) * m[i] / 255; data[i * 3] = data[i * 3 + 1] = data[i * 3 + 2] = v; }
  } else for (const [shape, soft = 0] of WHO[name]) {
    const near = await mask(w, h, [shape], 6 * k), wide = await mask(w, h, [shape], 9 * k), big = CLOSE.has(name);
    for (let i = 0; i < w * h; i++) {
      if (!wide[i]) continue; const n = grain(i, 7) - .5, lum = data[i * 3 + 1] / 255, inn = step(.4, .56, near[i] / 255 + n * .2 + (.36 - lum) * .5), rim = step(.16, .4, wide[i] / 255 + n * .3) * (1 - inn) * step(.32, .6, grain(i, 34) + .06) * (soft ? 0 : big ? .16 : .42);
      const o = i * 3, r = data[o], g = data[o + 1], b = data[o + 2], l = r * .3 + g * .59 + b * .11, red = step(22, 60, r - Math.max(g, b)), v = soft ? l * soft : 8 + Math.max(0, l - 38) * (big ? .27 : .13);
      const dark = [v * (1 - red) + Math.min(255, r * 1.12) * red, v * (1 - red) + g * red * .8, v * (1 - red) + b * red * .8];
      for (let c = 0; c < 3; c++) { let x = data[o + c]; x += (226 - x) * rim; data[o + c] = x + (dark[c] - x) * inn; }
    }
  }
  await sharp(data, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 84 }).toFile(OUT + name + ".webp"); return name;
}
fs.mkdirSync(OUT, { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : [...Object.keys(WHO), "cut-eyes"];
Promise.all(names.map(shade)).then((n) => console.log(n.length + " shadows"));
