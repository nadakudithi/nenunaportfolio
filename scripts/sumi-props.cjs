/* The loose pieces of scenery for /sumi, drawn here and roughed up so they sit with the ink drawings.
       node scripts/sumi-props.cjs   -> public/media/sumi/prop-*.webp */
const sharp = require("sharp"), path = require("path"), OUT = path.join(__dirname, "../public/media/sumi/prop-");
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r = (a, b) => a + R() * (b - a);
// Rough: bends every edge like a brush on paper. ink: dry black dragged through it. grain: tooth of the paper.
const rough = (n = 7, f = .035) => `<filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="4" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${n}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const dry = (id, fx, fy, cut, k = 9, col = "0.05") => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="4" seed="${Math.floor(r(1, 90))}"/><feColorMatrix values="0 0 0 0 ${col}  0 0 0 0 ${col}  0 0 0 0 ${col}  ${k} 0 0 0 ${-k * cut}"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
const hair = (x0, x1, y0, y1, n, up, w = 2.2, c = "#0c0c0c", o = .75) => Array.from({ length: n }, () => { const x = r(x0, x1), y = r(y0, y1), l = r(.04, .3) * (up ? y1 - y0 : x1 - x0); return `<path d="M${x} ${y} q${up ? r(-3, 3) : l / 2} ${up ? l / 2 : r(-3, 3)} ${up ? r(-2, 2) : l} ${up ? l : r(-2, 2)}" stroke="${c}" stroke-opacity="${r(.3, o)}" stroke-width="${r(.6, w)}" fill="none"/>`; }).join("");
const save = async (name, w, h, defs, body, q = 86) => { await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${rough()}${defs}</defs>${body}</svg>`), { limitInputPixels: false }).webp({ quality: q, alphaQuality: 90 }).toFile(OUT + name + ".webp"); };

const lift = async (name, [x, y, w, h], width, alpha, loop) => {
  const src = sharp(path.join(__dirname, "../public/media/sumi/pass.webp")), m = await src.metadata(), box = { left: Math.round(x * m.width), top: Math.round(y * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) };
  const { data, info } = await src.extract(box).resize({ width }).greyscale().toColourspace("b-w").raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, px = Buffer.alloc(W * H * 4), at = (i, j) => alpha(data[(j * W + i) * info.channels] / 255, i / W, j / H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let a = at(i, j); if (loop) { const lap = W * .14; if (i < lap) { const u = i / lap; a = a * u + at(W - lap + i | 0, j) * (1 - u); } if (i > W - lap) a = at(i, j) * (1 - (i - (W - lap)) / lap) + at(i, j) * ((i - (W - lap)) / lap); } const k = (j * W + i) * 4; px[k] = 20; px[k + 1] = 20; px[k + 2] = 19; px[k + 3] = a * 255; }
  await sharp(px, { raw: { width: W, height: H, channels: 4 } }).extract({ left: 0, top: 0, width: loop ? Math.round(W * .86) : W, height: H }).webp({ quality: 82, alphaQuality: 84 }).toFile(OUT + name + ".webp");
};

const jobs = {
  torii() {
    const red = "#b8291d", shape = (d, f = red) => `<path d="${d}" fill="${f}" stroke="#0c0b0b" stroke-width="7" stroke-linejoin="round"/>`;
    const post = (x, lean) => { const d = `M${x - 37 + lean} 190 L${x + 37 + lean} 190 L${x + 45} 1010 L${x - 45} 1010Z`; return shape(d) + `<path d="${d}" filter="url(#d1)"/><path d="M${x + 14 + lean} 200 L${x + 34 + lean} 200 L${x + 42} 1005 L${x + 17} 1005Z" fill="#000" opacity=".3"/>` + hair(x - 34, x + 34, 210, 990, 46, true) + hair(x - 30, x - 8, 220, 900, 12, true, 3, "#ef9b86", .5) + shape(`M${x - 53} 880 L${x + 53} 880 L${x + 57} 1018 L${x - 57} 1018Z`, "#151414") + hair(x - 48, x + 48, 890, 1010, 16, true, 3, "#8c8881", .5); };
    const nuki = "M66 338 L958 338 L958 402 L66 402Z", kasa = "M6 78 Q512 150 1018 78 L1004 156 Q512 214 20 156Z", cap = "M-2 40 Q512 118 1026 40 L1018 92 Q512 164 6 92Z";
    const beam = (d, y0, y1) => shape(d) + `<path d="${d}" filter="url(#d2)"/>` + hair(40, 940, y0, y1, 44, false) + hair(60, 900, y0, y0 + 14, 14, false, 3, "#ef9b86", .5);
    return save("torii", 1024, 1024, dry("d1", .16, .006, .62) + dry("d2", .006, .16, .62), `<g filter="url(#rough)">${post(212, 22)}${post(812, -22)}${beam(nuki, 344, 396)}<path d="M466 186h92v168h-92z" fill="${red}" stroke="#0c0b0b" stroke-width="7"/><path d="M474 212h76v118h-76z" fill="#1a1918" stroke="#0c0b0b" stroke-width="6"/><path d="M486 224h52v94h-52z" fill="none" stroke="#cfc8b8" stroke-width="3"/><path d="M512 236v70M497 252h30M499 276h26M494 300q18-8 36 0" stroke="#cfc8b8" stroke-width="5" fill="none"/>${beam(kasa, 120, 180)}${shape(cap, "#161515")}${hair(40, 960, 84, 124, 40, false, 3, "#a8a49b", .6)}</g>`);
  },
  bamboo() {
    const cane = (x, w, shade) => { let s = "", y = -30; while (y < 1060) { const l = r(130, 200); s += `<path d="M${x - w / 2} ${y + 6} Q${x - w / 2 + 5} ${y + l / 2} ${x - w / 2} ${y + l - 4} L${x + w / 2} ${y + l - 4} Q${x + w / 2 - 5} ${y + l / 2} ${x + w / 2} ${y + 6}Z" fill="${shade}" stroke="#0b0b0b" stroke-width="6"/><path d="M${x - w / 2 - 5} ${y + l - 3} h${w + 10}" stroke="#0b0b0b" stroke-width="9" stroke-linecap="round"/><path d="M${x + w * .12} ${y + 12} v${l - 24} h${w * .3} v${-(l - 24)}z" fill="#000" opacity=".5"/><path d="M${x - w * .26} ${y + 18} v${l * r(.4, .7)}" stroke="#d9d6ce" stroke-opacity=".5" stroke-width="${w * .08}"/>` + hair(x - w / 2.4, x + w / 2.4, y + 10, y + l - 10, 12, true, 2); y += l; } return s; };
    const leaf = (x, y, a, l) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0 Q${l * .35} ${-l * .13} ${l} 0 Q${l * .4} ${l * .1} 0 0Z" fill="#101010"/>`;
    let leaves = ""; for (const [x, y] of [[250, 120], [330, 330], [240, 560], [340, 40], [120, 260], [110, 700]]) for (let i = 0; i < 8; i++) leaves += leaf(x + r(-10, 10), y + r(-10, 10), r(10, 170), r(70, 170));
    return save("bamboo", 512, 1024, "", `<g filter="url(#rough)">${cane(120, 42, "#4b4a47")}${cane(330, 78, "#2c2b2a")}${leaves}</g>`);
  },
  lantern() {
    const ribs = Array.from({ length: 13 }, (_, i) => { const y = 84 + i * 28, u = (i - 6) / 7, w = 108 * Math.sqrt(1 - u * u * .72); return `<path d="M${128 - w} ${y} Q128 ${y + 15} ${128 + w} ${y}" stroke="#141313" stroke-opacity=".62" stroke-width="3.4" fill="none"/>`; }).join("");
    return save("lantern", 256, 512, `<radialGradient id="l" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fffef8"/><stop offset=".6" stop-color="#eeeae0"/><stop offset="1" stop-color="#8d8a83"/></radialGradient>`, `<g filter="url(#rough)"><path d="M128 0V52" stroke="#0c0c0c" stroke-width="6"/><path d="M74 68 C-8 140 -8 370 74 440 H182 C264 370 264 140 182 68Z" fill="url(#l)" stroke="#0c0c0c" stroke-width="6"/>${ribs}<path d="M66 48h124v26H66zM66 434h124v24H66z" fill="#141313"/><path d="M128 458v46M116 462l-4 38M140 462l5 36" stroke="#0c0c0c" stroke-width="5"/></g>`);
  },
  mist() {
    // Suyari-gasumi: the flat bars of mist that let a picture scroll skip over distance.
    const bar = (x, y, w, h) => `<path d="M${x + h / 2} ${y} H${x + w - h / 2} a${h / 2} ${h / 2} 0 0 1 0 ${h} H${x + h / 2} a${h / 2} ${h / 2} 0 0 1 0 ${-h}Z"/>`;
    const bars = bar(180, 20, 700, 62) + bar(20, 78, 640, 66) + bar(330, 140, 650, 58) + bar(120, 194, 520, 44);
    return save("mist", 1024, 256, "", `<g filter="url(#rough)"><g fill="none" stroke="#1a1a1a" stroke-width="9">${bars}</g><g fill="#e3e1db">${bars}</g><path d="M260 40h420M90 112h360M470 168h380M200 216h260" stroke="#1a1a1a" stroke-opacity=".22" stroke-width="4" stroke-linecap="round"/></g>`);
  },
  // Lifted out of the opening drawing: whatever's ink stays, whatever's paper goes.
  async hills() { return lift("hills", [0, .33, 1, .4], 2048, (l, x, y) => Math.min(1, Math.max(0, (.76 - l) * 1.9)) * Math.min(1, Math.max(0, y - .04) * 3) * Math.min(1, (1 - y) * 3), true); },
  async pines() { return lift("pines", [0, .26, .31, .74], 700, (l, x, y) => Math.min(1, Math.max(0, (.62 - l) * 3.2)) * Math.min(1, (1 - x) * 5) * Math.min(1, (1 - y) * 9 + .1) * Math.min(1, Math.max(0, (y - x * 1.1 + .42) * 6))); },
  roller() {
    return save("roller", 192, 1024, `<linearGradient id="p" x1="0" x2="1"><stop offset="0" stop-color="#6d6a65"/><stop offset=".3" stop-color="#efece5"/><stop offset=".7" stop-color="#b3b0a9"/><stop offset="1" stop-color="#45433f"/></linearGradient><linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#0b0b0b"/><stop offset=".35" stop-color="#5a5752"/><stop offset="1" stop-color="#0b0b0b"/></linearGradient>`, `<g filter="url(#rough)"><path d="M60 8h72v1008H60z" fill="url(#w)" stroke="#0b0b0b" stroke-width="5"/><path d="M48 8h96v30H48zM48 986h96v30H48z" fill="#1b1a19" stroke="#0b0b0b" stroke-width="5"/><path d="M22 60h148v904H22z" fill="url(#p)" stroke="#0b0b0b" stroke-width="6"/>${hair(28, 164, 70, 950, 60, true, 2.4)}<path d="M38 64v896M154 64v896" stroke="#111" stroke-opacity=".35" stroke-width="3"/></g>`);
  },
  parcel() {
    const f = "M50 120 Q44 88 80 82 L432 82 Q468 88 462 120 L474 318 Q472 352 436 354 L76 354 Q40 352 38 318Z";
    return save("parcel", 512, 400, dry("d1", .02, .05, .63), `<g filter="url(#rough)"><path d="${f}" fill="#bf2b1f" stroke="#0c0b0b" stroke-width="8"/><path d="${f}" filter="url(#d1)"/><path d="M60 320 Q250 366 460 318 L470 350 L44 350Z" fill="#000" opacity=".3"/><path d="M60 92 Q190 150 240 184 M452 92 Q330 150 276 184 M50 340 Q160 250 238 206 M466 338 Q360 250 280 206" stroke="#0c0b0b" stroke-width="6" fill="none"/><path d="M248 190 Q150 60 96 92 Q80 150 240 204Z M268 190 Q366 60 420 92 Q436 150 276 204Z M246 200 Q170 250 176 300 Q232 280 262 210Z M270 200 Q340 250 336 300 Q284 280 256 210Z" fill="#cf3527" stroke="#0c0b0b" stroke-width="7" stroke-linejoin="round"/><path d="M226 178 Q258 156 290 178 Q300 204 284 222 Q256 236 230 220 Q216 200 226 178Z" fill="#a92318" stroke="#0c0b0b" stroke-width="7"/><path d="M120 104 Q180 120 226 176M396 104 Q336 120 290 176M196 280 Q220 250 240 222M318 280 Q300 250 280 222" stroke="#ee8f7c" stroke-width="5" fill="none" stroke-linecap="round"/></g>`);
  }
};
const only = process.argv.slice(2); Promise.all(Object.keys(jobs).filter((k) => !only.length || only.includes(k)).map((k) => jobs[k]()));
