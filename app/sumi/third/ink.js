/*
  The paper and everything painted on it.

  One canvas sits behind the page. Any element handed to add() becomes a plate:
  its picture is drawn where the element is, with a torn brush edge, lines that
  shiver the way redrawn frames do, and a way of arriving as ink soaking into
  paper. The elements stay in the page, so the words, the layout and the alt text
  are ordinary HTML, and if there's no WebGL the pictures are simply there.
*/

const NOISE = 256;

export const JOINTS = 10, GLOWS = 4;
// uTurn swings the whole picture from a nail in the middle of its top edge.
const QUAD = `attribute vec2 a; uniform vec2 uRes; uniform vec4 uRect; uniform float uPad, uTurn; varying vec2 p;
void main(){ p = a * (uRect.zw + 2. * uPad) - uPad; vec2 nail = vec2(uRect.z * .5, 0.), q = p - nail; float c = cos(uTurn), k = sin(uTurn); vec2 s = (uRect.xy + nail + vec2(q.x * c - q.y * k, q.x * k + q.y * c)) / uRes; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`;

const HEAD = `precision highp float; varying vec2 p; uniform sampler2D uNoise; uniform vec2 uRes; uniform vec4 uRect; uniform float uTime, uPage, uDpr;
vec4 N(vec2 q){ return texture2D(uNoise, q / ${NOISE}.); }
float fbm(vec2 q){ return N(q).r * .5 + N(q * 2.1 + 17.).g * .28 + N(q * 4.3 + 51.).b * .15 + N(q * 9.1).a * .07; }
float grain(vec2 s){ return N(s * .55).a * .6 + N(s * 1.31 + 9.).b * .4; }`;

// The page itself: pale paper in some chapters, wet black in others, with a torn wash where they meet.
const PAPER = HEAD + `uniform float uEdge[9]; uniform float uTone[9];
void main(){
  vec2 s = p, g = vec2(p.x, p.y + uPage);
  float w = (fbm(g * .16) - .5) * 210. + (N(g * vec2(.05, 1.4)).g - .5) * 70.;
  float t = uTone[0], near = 1e4;
  for (int i = 1; i < 9; i++) { float d = s.y + w - uEdge[i]; t = mix(t, uTone[i], smoothstep(-2., 5., d)); near = min(near, abs(d)); }
  float wash = fbm(g * .075 + 4.), pool = fbm(g * .21 + 40.);
  float ring = smoothstep(.022, .0, abs(wash - .52)) * .5 + smoothstep(.016, .0, abs(pool - .56)) * .3;
  float light = .815 + (wash - .5) * .17 - ring * .035, dark = .062 + max(0., wash - .42) * .2 + ring * .016;
  float v = mix(dark, light, t);
  v *= 1. - .35 * smoothstep(16., 0., near) * t;
  v += (grain(g) - .5) * mix(.05, .075, t);
  gl_FragColor = vec4(v * 1.006, v, v * .985, 1.);
}`;

const PLATE = HEAD + `uniform sampler2D uTex; uniform vec2 uSize, uFocus, uPan, uOrigin, uShake; uniform vec4 uCut; uniform vec3 uLine;
uniform float uZoom, uInk, uBloom, uLit, uAlpha, uBorder, uRough, uBoil, uFlow, uWater, uBlur, uSplit, uInvert, uKind, uSeed, uClean;
float field(vec2 q, vec2 size, vec2 from, float seed){ vec2 k = (q / size - from) * vec2(size.x / size.y, 1.); vec2 far = max(from, 1. - from) * vec2(size.x / size.y, 1.); return length(k) / length(far) * .62 + (fbm(q * .19 + seed) - .5) * .95 + .19; }
vec3 look(vec2 uv){ return texture2D(uTex, uv).rgb; }

// What makes a drawing move: a small map of it (near, wind, stream), up to ten joints, and lamps that flicker.
uniform sampler2D uMap; uniform float uLive, uDolly, uPivot, uGust, uCount, uLamps; uniform vec2 uEye, uReveal; uniform vec4 uStream, uRadial, uWipe;
uniform vec4 uJointA[${JOINTS}], uJointB[${JOINTS}], uJointC[${JOINTS}], uGlow[${GLOWS}];
vec2 alive(vec2 u, vec2 mid, float aspect, out vec3 m){
  vec2 b = u;
  // Look round things: near parts slide further than far ones.
  for (int i = 0; i < 4; i++) { float d = texture2D(uMap, b).r - uPivot; b = mid + (u - mid) * (1. - uDolly * d) - uEye * d; }
  m = texture2D(uMap, b).rgb;
  for (int i = 0; i < ${JOINTS}; i++) {
    if (float(i) >= uCount) break; vec4 A = uJointA[i], B = uJointB[i], C = uJointC[i];
    vec2 e = (b - A.xy) / A.zw; float far = length(e); if (far > 1.) continue;
    float w = 1. - smoothstep(C.w, 1., far), c = cos(B.z), s = sin(B.z); vec2 k = (b - C.xy - B.xy) * vec2(aspect, 1.) / B.w; k = vec2(k.x * c + k.y * s, k.y * c - k.x * s) / vec2(aspect, 1.) + B.xy;
    b += (k - b) * w;
  }
  float g = m.g * uGust * (.65 + .35 * sin(uTime * .8 + b.x * 5.));
  b += g * vec2(sin(b.x * 24. + b.y * 13. - uTime * 3.3) * .6 + sin(b.y * 57. - b.x * 9. - uTime * 5.9) * .3, (sin(b.x * 41. - uTime * 4.6) + .5 * sin(b.x * 17. + b.y * 30. - uTime * 2.7)) * aspect * .55) * .0042;
  return b;
}
void main(){
  vec2 size = uRect.zw, o = p; float fold = 1., cover = 0.; vec3 cloth = vec3(0.);
  if (uKind > .5) {
    // One pull of a wide dry brush, left to right.
    float x = p.x / size.x, bristle = N(vec2(p.x * .035 + uSeed, p.y * 1.7)).g * .6 + N(vec2(p.x * .02, p.y * .62 + uSeed)).r * .4;
    float top = size.y * (.11 + .1 * (N(vec2(p.x * .13, uSeed)).r - .5)) + (bristle - .5) * 16., low = size.y * (.9 + .1 * (N(vec2(p.x * .11, uSeed + 60.)).g - .5)) + (bristle - .5) * 20.;
    float dry = smoothstep(.52, 1.05, x) * .62 + smoothstep(.03, -.02, x) * .5, edge = min(p.y - top, low - p.y);
    float a = smoothstep(0., 1.5, edge) * smoothstep(dry - .05, dry + .07, bristle + smoothstep(0., size.y * .35, edge) * .16);
    a *= smoothstep(0., .03, uInk * 1.12 - x - (bristle - .5) * .16);
    vec3 c = uLine * (1. + (fbm(p * .4) - .5) * .3) + (bristle - .5) * .05;
    gl_FragColor = vec4(c, 1.) * a * uAlpha; return;
  }
  // Ways of opening. 1 sliding doors, 2 a fan, 3 a folding screen, 4 a shop curtain.
  if (uReveal.x > .5 && uReveal.y < 1.) {
    float u = uReveal.y; vec2 n = p / size;
    if (uReveal.x < 1.5) {
      float half_ = size.x * .5, x = abs(p.x - half_) - u * half_, side = p.x > half_ ? 1. : 0.;
      if (x > 0.) { vec2 k = vec2(x / half_ * 3., n.y * 6.), e = abs(fract(k) - .5); float wood = max(smoothstep(.44, .46, e.x), smoothstep(.45, .465, e.y)); wood = max(wood, step(x, 9.) + step(half_ - 9., x)); wood = max(wood, step(.84, n.y) * .9);
        cloth = mix(vec3(.83, .82, .79) * (.94 + .1 * fbm(p * .3)), vec3(.1), min(1., wood)); cover = 1.; } else fold = mix(.55, 1., smoothstep(-70., 0., -x) * 0. + smoothstep(0., 60., -x));
    } else if (uReveal.x < 2.5) {
      vec2 k = p - vec2(size.x * .5, size.y * 1.06); float an = atan(k.x, -k.y), reach = u * 1.75; float rib = fract(an * 7.6 + .5);
      if (abs(an) > reach) discard; fold = mix(1., .72 + .42 * abs(rib - .5) * 2. * step(.0, 1.), (1. - u * u)); float bone = smoothstep(.05, .02, min(rib, 1. - rib)) * (1. - u); cloth = vec3(.09); cover = max(bone, step(reach - .05, abs(an)) * (1. - u));
    } else if (uReveal.x < 3.5) {
      float w = mix(.12, 1., u), x = (n.x - .5) / w + .5; if (x < 0. || x > 1.) discard; float leaf = x * 6., i = floor(leaf), k = fract(leaf), z = mod(i, 2.) > .5 ? k : 1. - k, lean = 1. - u;
      float tall = 1. - lean * .13 * z; float y = (n.y - .5) / tall + .5; if (y < 0. || y > 1.) discard; o = vec2(x, y) * size; fold = 1. - lean * (mod(i, 2.) > .5 ? .5 : .08); cloth = vec3(.07); cover = (smoothstep(.03, .01, k) + smoothstep(.97, .99, k)) * min(1., lean * 3.);
    } else {
      float i = floor(n.x * 3.), k = fract(n.x * 3.), sway = sin(uTime * 3. + i * 1.7 + n.y * 3.) * .02, drop = 1.06 - u * 1.12 + sin(uTime * 2.6 + i * 2.1 + n.x * 9.) * .018 * (1. - u);
      if (n.y < drop) { float fold_ = .5 + .5 * sin(n.x * 58. + sin(n.y * 7. + uTime * 2.) * 1.6); cloth = vec3(.09 + .07 * fold_ * (.4 + n.y)); vec2 c = (vec2(k + sway, n.y - drop + .52) - vec2(.5, .0)) * vec2(size.x / 3., size.y) / (size.x / 3.); float ring = abs(length(c) - .27); cloth = mix(cloth, vec3(.86, .85, .82), smoothstep(.045, .035, ring) + smoothstep(.12, .11, length(c))); cover = smoothstep(.0, .012, k - .004 - abs(sway) * n.y) * smoothstep(.0, .012, .996 - k); }
    }
  }
  // The torn edge, and the line round it. uCut leans the top and bottom edges.
  float beat = floor(uTime * 6.);
  float across = p.x / size.x, wob = (N(p * .33 + beat * 3.7 * step(.01, uBoil)).r - .5) * uRough + (N(p * .07).g - .5) * uRough * 1.6;
  float d = min(min(p.x, size.x - p.x), min(p.y - mix(uCut.x, uCut.y, across), size.y - p.y - mix(uCut.z, uCut.w, across))) + wob;
  float a = uRough > 0. ? smoothstep(-.6, .9, d) : step(0., d);
  // Pulled in behind something running past: everything on one side of a dry brush.
  if (uWipe.x > .5) { float k = (uWipe.y - p.x) * uWipe.z, br = N(vec2(p.x * .03, p.y * 1.5)).g * .62 + N(vec2(p.x * .015, p.y * .5)).r * .38; float dry = 1. - smoothstep(0., uWipe.w, k + (fbm(p * .3) - .5) * uWipe.w * .5); a *= smoothstep(dry - .06, dry + .06, br * .96 + .02); }
  if (a < .003) discard;
  // Fill the frame, whatever its shape, without ever showing past the picture.
  float s = max(size.x / uSize.x, size.y / uSize.y) * uZoom; vec2 span = uSize * s, half_ = size * .5 / span;
  vec2 mid = clamp(uFocus + uPan, half_, 1. - half_), q = o - size * .5 + uShake;
  // A cut runs through it and the two halves slide.
  float gap = 0.;
  if (uSplit > 0.) { vec2 n = normalize(vec2(.93, -.36)), al = vec2(-n.y, n.x); float k = dot(q - vec2(size.x * .035, 0.), n) + (N(vec2(dot(q, al) * .5, 3.)).r - .5) * 26.; float side = sign(k); gap = smoothstep(uSplit * .42, uSplit * .42 - 2., abs(k)); q -= al * side * uSplit * .8 + n * side * uSplit * .42; }
  vec2 uv = mid + q / span; vec3 m = vec3(uPivot, 0., 0.); if (uLive > .5) uv = alive(uv, mid, uSize.x / uSize.y, m);
  uv += (vec2(N(p * .3 + beat * 7.3).r, N(p * .3 + beat * 5.1 + 80.).g) - .5) * uBoil * 2. / span;
  if (uWater > 0. && uv.y > uWater) { float deep = (uv.y - uWater) / (1. - uWater); uv.x += (N(vec2(uv.y * 900. + uTime * 9., uTime * 3.)).r - .5) * .012 * (1. - deep * .7); }
  vec3 c;
  if (uFlow > 0.) {
    float sky = smoothstep(.62, .12, uv.y) * uFlow; vec2 dir = (vec2(.75, .12) + (N(uv * 190.).rg - .5) * .9) * .05 * sky;
    float a0 = fract(uTime * .045), a1 = fract(a0 + .5); c = mix(look(uv - dir * a0), look(uv - dir * a1), abs(2. * a0 - 1.));
    float fog = smoothstep(.45, .7, fbm(uv * vec2(110., 230.) + vec2(uTime * 2.4, 0.))) * smoothstep(.36, .56, uv.y) * smoothstep(1.02, .7, uv.y); c = mix(c, vec3(.79), fog * .5 * uFlow);
  } else if (uLive > .5 && (abs(uStream.x) + abs(uStream.y) + abs(uRadial.z) > .0) && m.b > .02) {
    // Two copies drifting along, each fading out before it's gone too far, so it never stops and never jumps.
    vec2 dir = uStream.xy + (uv - uRadial.xy) * uRadial.z; float f0 = fract(uStream.z), f1 = fract(f0 + .5);
    vec2 d0 = dir * (f0 - .5) * m.b, d1 = dir * (f1 - .5) * m.b; d0 *= smoothstep(0., .5, texture2D(uMap, uv - d0).b + .02); d1 *= smoothstep(0., .5, texture2D(uMap, uv - d1).b + .02);
    c = mix(look(uv - d0), look(uv - d1), abs(2. * f0 - 1.));
    if (uStream.w > 0.) { vec3 sum = c; for (int i = 1; i < 6; i++) sum += look(uv - mix(d0, d1, abs(2. * f0 - 1.)) + dir * (float(i) / 5. - .5) * uStream.w * m.b); c = mix(c, sum / 6., .75); }
  } else if (uBlur > .5) { c = vec3(0.); float sum = 0.; for (int i = 0; i < 11; i++) { float k = float(i) / 10. - .5, w = 1. - abs(k); c += look(uv + vec2(k * uBlur / span.x, 0.)) * w; sum += w; } c /= sum; }
  else c = look(uv);
  for (int i = 0; i < ${GLOWS}; i++) { if (float(i) >= uLamps) break; vec4 G = uGlow[i]; vec2 e = (uv - G.xy) * vec2(uSize.x / uSize.y, 1.) / G.z; float l = exp(-dot(e, e)) * G.w; c = c * (1. + l * 1.1) + l * .055; }
  float grey = dot(c, vec3(.3, .59, .11));
  // A photograph starts as a wash drawing of itself, and its colours soak in after.
  if (uBloom < 1.) {
    float f = field(p, size, uOrigin, uSeed + 90.), r = uBloom * 1.55 - .2, in_ = smoothstep(0., .03, r - f);
    float step_ = mix(grey, floor(grey * 5. + N(p * .5).r) / 5., .55); vec3 wash = vec3(step_ * .8 + .06);
    c = mix(wash, c, in_); c *= 1. - .5 * smoothstep(.028, 0., abs(r - f)) * step(.001, uBloom);
  }
  c = mix(vec3(grey) * .5, c, uLit); c = mix(c * fold, cloth, clamp(cover, 0., 1.));
  if (uInk < 1.) {
    float f = field(p, size, uOrigin, uSeed), r = uInk * 1.6 - .2, k = r - f;
    a *= smoothstep(0., .012, k); c = mix(vec3(.3 + .28 * N(p * .4).g), c, smoothstep(.0, .3, k)); c *= 1. - .55 * smoothstep(.035, 0., k);
  }
  c = mix(c, vec3(1.) - vec3(dot(c, vec3(.33))), uInvert); c = mix(c, vec3(.95), gap);
  c *= 1. + (grain(p + uSeed) - .5) * mix(.2, .035, uClean);
  if (uBorder > 0.) { float bw = uBorder * (.5 + 1.1 * N(p * .21 + 31.).b), line = 1. - smoothstep(bw - .8, bw + .8, d); line *= smoothstep(.2, .34, N(p * vec2(.23, .23) + 77.).r + .12); c = mix(c, uLine, line); }
  gl_FragColor = vec4(c, 1.) * a * uAlpha;
}`;

// Loose pieces: a gate, a runner, a lantern. Cut out, and free to turn, lean, wave or walk.
const PIECE_V = `attribute vec2 a; uniform vec2 uRes, uAnchor; uniform vec4 uBox; uniform vec2 uPad; uniform float uTurn; varying vec2 p;
void main(){ p = a * (1. + 2. * uPad) - uPad; vec2 q = (p - uAnchor) * uBox.zw; float c = cos(uTurn), k = sin(uTurn); vec2 s = (uBox.xy + vec2(q.x * c - q.y * k, q.x * k + q.y * c)) / uRes; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`;
const PIECE = `precision highp float; varying vec2 p; uniform sampler2D uTex, uNoise; uniform vec4 uBox, uCell, uFog, uTint; uniform float uAlpha, uMode, uPhase, uTime, uFlip, uSeed, uSmear, uShade, uWisp;
vec4 at(vec2 q){ if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec4(0.); return texture2D(uTex, uCell.xy + q * uCell.zw); }
void main(){
  vec2 q = p; if (uFlip > .5) q.x = 1. - q.x; float beat = floor(uTime * 8.);
  q += (texture2D(uNoise, p * uBox.zw / 700. + beat * .37 + uSeed).rg - .5) * 2.2 / uBox.zw;
  if (uMode > .5 && uMode < 1.5) {
    // Seen from behind, walking: each leg shortens as it lifts, the coat swings, the umbrella nods.
    float s = sin(uPhase), l = max(0., s), r = max(0., -s), leg = q.x < .5 ? l : r; float knee = smoothstep(.6, .7, q.y);
    if (q.y > .6) q.y = .6 + (q.y - .6) / (1. - .2 * leg * knee); q.x += (q.x < .5 ? -1. : 1.) * .018 * leg * knee;
    q.x += sin(uPhase) * .022 * smoothstep(.75, .35, q.y) + smoothstep(.45, .7, q.y) * smoothstep(.76, .68, q.y) * sin(uPhase * 1. + q.y * 26.) * .014;
    float up = smoothstep(.34, .2, q.y); q.y += up * (q.x - .5) * (sin(uPhase * .5) * .05 + sin(uTime * .9) * .022); q.x += up * sin(uTime * 1.3) * .012;
    q.x += smoothstep(.5, .6, q.y) * smoothstep(.72, .62, q.y) * sin(uTime * 2.6 + q.y * 30.) * .01;
  } else if (uMode > 1.5 && uMode < 2.5) { float w = q.y * q.y; q.x += sin(q.y * 4. - uTime * 2.2 + uSeed) * .035 * w + uPhase * w; q.y += sin(q.x * 11. + uTime * 2.4 + uSeed) * .012 * w; }
  else if (uMode > 2.5) { float w = 1. - q.y; q.x += (sin(uTime * 1.1 + uSeed) * .5 + sin(uTime * 2.7 + q.y * 5. + uSeed)) * .014 * w * (1. + uPhase); }
  vec4 c = at(q);
  if (uShade > .5) {
    // A shadow: all ink but for the red, a thin line of bare paper round it, and a dry brush dragging behind.
    float l = dot(c.rgb, vec3(.3, .59, .11)) / max(c.a, .01), red = smoothstep(.1, .26, (c.r - max(c.g, c.b)) / max(c.a, .01)), body = smoothstep(.25, .7, c.a);
    vec3 ink = mix(vec3(.036 + max(0., l - .3) * .085), min(vec3(1.), c.rgb / max(c.a, .01) * vec3(1.12, .85, .8)), red);
    float neg = step(1.5, uShade); ink = mix(ink, mix(vec3(.88 - max(0., .32 - l) * .5), ink, red), neg);
    vec2 px = p * uBox.zw, r = (1.5 + uBox.w * .0042) / uBox.zw; float near = 0.; for (int i = 0; i < 8; i++) { float an = float(i) * .7854; near = max(near, at(q + vec2(cos(an), sin(an)) * r).a); }
    float rim = near * smoothstep(.26, .5, texture2D(uNoise, px / 330. + uSeed).r + .1) * .8, tail = 0.;
    if (uWisp > .001) { float br = texture2D(uNoise, vec2(px.x * .0009 + beat * .13, px.y * .021)).a * .62 + texture2D(uNoise, vec2(px.x * .002, px.y * .0075 + beat * .21)).b * .38; for (int i = 1; i < 10; i++) { float k = float(i) / 9.; tail = max(tail, at(q + vec2(uWisp * k, (br - .5) * .02 * k)).a * smoothstep(.0, .05, br - .33 - k * .3)); } }
    float a = body + (1. - body) * max(rim, tail * .92); vec3 col = ink * body + (1. - body) * (vec3(mix(.05, .86, neg)) * tail * .92 * (1. - rim) + mix(vec3(.88, .872, .85), vec3(.05), neg) * rim);
    c = vec4(col, a);
  } else if (uSmear > .001) { q.x += (texture2D(uNoise, p * uBox.zw / 256.).a - .5) * uSmear * .2; for (int i = 1; i < 9; i++) c += at(q + vec2(uSmear * float(i) / 8., 0.)) * (1. - float(i) / 9.); c /= 5.; }
  c.rgb = mix(c.rgb, uTint.rgb * c.a, uTint.a); c.rgb *= 1. + (texture2D(uNoise, p * uBox.zw / 256. + uSeed).a - .5) * .13;
  c.rgb = mix(c.rgb, uFog.rgb * c.a, uFog.a); gl_FragColor = c * uAlpha;
}`;

// A path through tall cedars, running at you. Paper white at the far end.
const PATH = HEAD + `uniform vec4 uView; uniform float uAlpha;
void main(){
  float F = uRes.y * .86, run = uView.x; vec2 c = vec2(uRes.x * .5 + uView.y, uRes.y * uView.z), d = p - c; float tall = 1.55, z = 60., v; vec3 fog = vec3(.835, .83, .815);
  float zf = d.y > 1. ? tall * F / d.y : 1e4, wall = 3.7 + (N(vec2(p.y * .06, 3.)).r - .5) * .35, zw = wall * F / max(1., abs(d.x)); float side = d.x > 0. ? 1. : 0.;
  if (zf < zw) { z = zf; float x = d.x * z / F, w = z + run; float step_ = fract(w / 1.5), n = fbm(vec2(x * 26., w * 21.)); float edge = smoothstep(1.95, 2.1, abs(x) + (n - .5) * .5);
    float slab = .62 + (n - .5) * .62 - smoothstep(.1, .0, step_) * .4 - smoothstep(.03, .0, abs(fract(x * .62 + floor(w / 1.5) * .37) - .5) - .0) * .25; slab += smoothstep(.62, .8, fbm(vec2(x * 7., w * 2.))) * .35; v = mix(slab, .12 + .34 * smoothstep(.45, .75, fbm(vec2(x * 40., w * 38.))), edge); }
  else { z = zw; float w = z + run, y = tall - d.y * z / F; float col = w * .62 + side * 31., id = floor(col), k = fract(col), lean = (N(vec2(id * 7.3, 5.)).r - .5) * .3, trunk = smoothstep(.36, .3, abs(k - .5 + lean * .3)); float bark = N(vec2(col * 46., y * 5. + id * 9.)).g; float leaf = fbm(vec2(w * 17., y * 13. + side * 40.));
    float back = mix(.66, .3, smoothstep(.4, .62, leaf) * smoothstep(1., 6., y) + smoothstep(1.4, .2, y) * .8); v = mix(back, .07 + bark * .26, trunk); v = mix(v, .1, smoothstep(.56, .62, leaf) * smoothstep(3.4, 7., y)); v = mix(v, .13 + .3 * smoothstep(.5, .7, leaf), smoothstep(.95, .35, y + (leaf - .5) * 1.4)); }
  float f = 1. - exp(-z / uView.w); vec3 col = mix(vec3(v), fog, f); col *= 1. + (grain(p) - .5) * .16; col = mix(col, fog, smoothstep(uRes.y * .22, 0., length(d * vec2(1., 1.25))) * .75);
  gl_FragColor = vec4(col, 1.) * uAlpha;
}`;

const START = { zoom: 1, ink: 1, bloom: 1, lit: 1, alpha: 1, border: 0, rough: 0, boil: .55, flow: 0, water: 0, blur: 0, split: 0, invert: 0, kind: 0, seed: 0, clean: 0, turn: 0, dolly: 0, pivot: .4, gust: 1 };

export function createInk(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("No WebGL");
  if (!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision) throw new Error("No highp");
  const build = (frag, vert = QUAD) => {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, "precision highp float;" + vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, text]) => {
      const shader = gl.createShader(type); gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    });
    gl.bindAttribLocation(program, 0, "a"); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const at = {}, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(program, i).name; at[name.replace("[0]", "")] = gl.getUniformLocation(program, name); }
    return { program, at };
  };
  const paper = build(PAPER), plate = build(PLATE), piece = build(PIECE, PIECE_V), path = build(PATH);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Soft noise that tiles, four different sheets of it in one.
  {
    const data = new Uint8Array(NOISE * NOISE * 4);
    for (let c = 0; c < 4; c++) {
      const cell = [32, 16, 8, 2][c], n = NOISE / cell, dots = Array.from({ length: n * n }, Math.random), at = (x, y) => dots[((y + n) % n) * n + ((x + n) % n)];
      for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) {
        const X = x / cell, Y = y / cell, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
        data[(y * NOISE + x) * 4 + c] = 255 * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE, NOISE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
  }
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

  const store = new Map(), plates = [];
  let W = 1, H = 1, dpr = 1, fine = 1, slow = 0, gone = false, busy = false;
  const queue = []; let pieces = [], road = null;
  // One at a time, so a run of big pictures never lands in the same frame.
  const work = async () => {
    if (busy || gone || !queue.length) return; busy = true; const t = queue.shift();
    try {
      const blob = await (await fetch(t.src)).blob(), bitmap = await createImageBitmap(blob);
      if (gone) return bitmap.close();
      t.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
      const kind = t.clear ? gl.RGBA : gl.RGB; gl.texImage2D(gl.TEXTURE_2D, 0, kind, kind, gl.UNSIGNED_BYTE, bitmap); const even = (n) => (n & (n - 1)) === 0, mip = t.clear && even(bitmap.width) && even(bitmap.height); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      t.w = bitmap.width; t.h = bitmap.height; bitmap.close();
    } catch (error) { t.failed = true; console.warn("Couldn't load " + t.src, error); }
    busy = false; work();
  };
  const want = (src, clear) => { let t = store.get(src); if (!t) { t = { src, w: 1, h: 1, clear }; store.set(src, t); queue.push(t); work(); } return t; };

  return {
    load: (src, clear) => want(src, clear),
    // A picture made here rather than fetched: lettering on cloth, say.
    make(name, canvas) { let t = store.get(name); if (!t) { t = { src: name }; store.set(name, t); } if (!t.tex) t.tex = gl.createTexture(); t.w = canvas.width; t.h = canvas.height; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; },
    // Loose pieces for this frame. `after` is the plate they go in front of; without one they go on top of everything.
    piece(src, x, y, w, h, o = {}) { pieces.push({ src, x, y, w, h, ...o }); },
    path(o) { road = o; },
    size: (src) => { const t = store.get(src); return t?.tex ? [t.w, t.h] : null; },
    // How many of these pictures have arrived.
    ready: (list) => list.filter((src) => { const t = want(src); return t.tex || t.failed; }).length,
    add(el, src, options = {}) { const q = { el, src, cut: [0, 0, 0, 0], focus: [.5, .5], pan: [0, 0], shake: [0, 0], origin: [.5, .5], line: [.06, .06, .06], eye: [0, 0], reveal: [0, 1], stream: [0, 0, 0, 0], radial: [0, 0, 0, 0], wipe: [0, 0, 0, 0], life: null, live: null, ...START, seed: plates.length * 13.7, ...options, on: true, rect: null }; plates.push(q); return q; },
    resize() {
      W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 1.5, 2300 / W) * fine;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    },
    // A machine that can't keep up gets a slightly softer picture instead of a slower one.
    pace(dt) { slow = dt > .021 && dt < .055 ? slow + 1 : Math.max(0, slow - 2); if (slow > 50 && fine > .55) { slow = 0; fine -= .2; this.resize(); } },
    // Where every plate is right now. Read all at once, before anything's moved.
    measure() { plates.forEach((q) => { const r = q.el.getBoundingClientRect(); q.rect = [r.left, r.top, r.width, r.height]; q.seen = r.bottom > -40 && r.top < H + 40 && r.right > -40 && r.left < W + 40 && r.width > 0; if (q.src && r.bottom > -H * 1.5 && r.top < H * 2.5) { want(q.src); if (q.life) want(q.life); } }); },
    draw(time, page, bands) {
      const common = ({ program, at }) => { gl.useProgram(program); gl.uniform1i(at.uNoise, 1); gl.uniform2f(at.uRes, W, H); gl.uniform1f(at.uTime, time); gl.uniform1f(at.uPage, page); };
      common(paper); gl.uniform4f(paper.at.uRect, 0, 0, W, H); gl.uniform1f(paper.at.uPad, 0); gl.uniform1f(paper.at.uTurn, 0);
      const edge = new Float32Array(9).fill(1e5), tone = new Float32Array(9).fill(bands.at(-1)[1]); bands.forEach(([y, t], i) => { edge[i] = y; tone[i] = t; });
      gl.uniform1fv(paper.at.uEdge, edge); gl.uniform1fv(paper.at.uTone, tone);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const stick = (list) => {
        if (!list.length) return; common(piece); const v = piece.at; gl.uniform1i(v.uTex, 0);
        list.forEach((s) => {
          const t = want(s.src, true); if (!t.tex || (s.alpha ?? 1) <= .003) return; const wisp = s.shade ? (s.wisp || 0) + (s.smear || 0) * 2.2 : 0; gl.uniform1f(v.uShade, Number(s.shade || 0)); gl.uniform1f(v.uWisp, wisp); gl.uniform2f(v.uPad, s.shade ? .04 + wisp : 0, s.shade ? .03 : 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
          gl.uniform4f(v.uBox, s.x, s.y, s.w, s.h); gl.uniform2fv(v.uAnchor, s.anchor || [.5, .5]); gl.uniform1f(v.uTurn, s.turn || 0); gl.uniform4fv(v.uCell, s.cell || [0, 0, 1, 1]); gl.uniform4fv(v.uFog, s.fog || [0, 0, 0, 0]); gl.uniform4fv(v.uTint, s.tint || [0, 0, 0, 0]);
          gl.uniform1f(v.uAlpha, s.alpha ?? 1); gl.uniform1f(v.uMode, s.mode || 0); gl.uniform1f(v.uPhase, s.phase || 0); gl.uniform1f(v.uFlip, s.flip ? 1 : 0); gl.uniform1f(v.uSeed, s.seed || 0); gl.uniform1f(v.uSmear, s.smear || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      };
      const early = pieces.filter((s) => s.first), rest = pieces.filter((s) => !s.first && !s.after), tied = new Map(); pieces.forEach((s) => { if (s.after) { if (!tied.has(s.after)) tied.set(s.after, []); tied.get(s.after).push(s); } }); pieces = [];
      const walk = () => { if (!road) return; common(path); const v = path.at, o = road; road = null; gl.uniform4f(v.uRect, 0, o.top || 0, W, H); gl.uniform1f(v.uPad, 0); gl.uniform1f(v.uTurn, 0); gl.uniform4f(v.uView, o.run, o.sway || 0, o.horizon, o.fog); gl.uniform1f(v.uAlpha, o.alpha ?? 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      stick(early);
      const u = plate.at; let drawn = 0, ours = false;
      plates.forEach((q) => {
        const extra = tied.get(q);
        if (!q.on || !q.seen || q.alpha <= .003 || q.ink <= 0) { if (extra) { stick(extra); ours = false; } return; }
        const t = q.src ? want(q.src) : null, life = q.life && q.live ? want(q.life) : null; if (t && !t.tex) return;
        if (!ours) { common(plate); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uMap, 2); ours = true; }
        if (life?.tex) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, life.tex); } gl.activeTexture(gl.TEXTURE0); if (t) gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.uniform4fv(u.uRect, q.rect); gl.uniform1f(u.uPad, q.rough ? q.rough * 1.4 : 0); gl.uniform2f(u.uSize, t ? t.w : 1, t ? t.h : 1);
        gl.uniform2fv(u.uFocus, q.focus); gl.uniform2fv(u.uPan, q.pan); gl.uniform2fv(u.uOrigin, q.origin); gl.uniform2fv(u.uShake, q.shake); gl.uniform4fv(u.uCut, q.cut); gl.uniform3fv(u.uLine, q.line);
        gl.uniform2fv(u.uEye, q.eye); gl.uniform2fv(u.uReveal, q.reveal); gl.uniform4fv(u.uWipe, q.wipe); gl.uniform4fv(u.uStream, q.stream); gl.uniform4fv(u.uRadial, q.radial); gl.uniform1f(u.uLive, life?.tex ? 1 : 0);
        const l = life?.tex ? q.live : null; gl.uniform1f(u.uCount, l ? l.n : 0); gl.uniform1f(u.uLamps, l ? l.lamps : 0); if (l) { gl.uniform4fv(u.uJointA, l.a); gl.uniform4fv(u.uJointB, l.b); gl.uniform4fv(u.uJointC, l.c); gl.uniform4fv(u.uGlow, l.glow); }
        for (const k in START) gl.uniform1f(u["u" + k[0].toUpperCase() + k.slice(1)], q[k]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); drawn++;
        if (extra) { stick(extra); ours = false; }
      });
      if (road) { walk(); } stick(rest);
      return drawn;
    },
    plates,
    dispose() { gone = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  };
}
