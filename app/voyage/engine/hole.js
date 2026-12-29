import * as THREE from "three";
import { NOISE, T } from "./kit";

/*
  The black hole, drawn the honest way: for every point on screen a ray of light
  is followed as the hole bends it, so the disc behind shows up over the top and
  under the bottom without anyone drawing it there. One unit in here is the
  hole's own radius; the disc runs from IN to OUT.
*/
export const HOLE = 56;   // how big it is at the end of the line
const IN = 2.6, OUT = 9.4, REACH = 14;
// Shared with anything shiny enough to show it (his visor, in pilot.js).
export const holeGLSL = (radius) => NOISE + `
      uniform samplerCube uSky; uniform float uT, uPower;
      const float RAD = ${radius.toFixed(1)}, IN = ${IN.toFixed(2)}, OUT = ${OUT.toFixed(2)};
      vec3 heat(float h) { vec3 c = mix(vec3(.42, .06, .02), vec3(1., .36, .09), smoothstep(0., .36, h)); c = mix(c, vec3(1., .56, .22), smoothstep(.32, .7, h)); return mix(c, vec3(1., .8, .56), smoothstep(.72, 1.15, h)); }
      vec4 fire(vec3 p, float far) {
        float r = length(p.xz); if (r < IN || r > OUT) return vec4(0.);
        // Combed out along its orbits, finer and finer. Two copies wind up in turn and hand over, so it never shears to dust.
        float a = atan(p.z, p.x), n = 0., fine = 0.;
        for (int i = 0; i < 2; i++) {
          float ph = fract(uT * .035 + float(i) * .5), w = a + (ph - .5) * 46. / pow(r, 1.5) + uT * .09, k = 1. - abs(ph * 2. - 1.), s = float(i) * 7.; vec2 o = vec2(cos(w), sin(w));
          n += k * (noise(vec3(o * r * .9, r * 2.6 + s)) * .5 + noise(vec3(o * r * 1.7 + 4., r * 6.8 + s)) * .3 + noise(vec3(o * r * 2.4, r * 17. + s)) * .2 * far);
          fine += k * noise(vec3(o * r * 1.3, r * 31. + s)) * far;
        }
        float x = (OUT - r) / (OUT - IN), h = pow(x, 1.35), d = smoothstep(.22, .74, n + h * .16) * smoothstep(0., .2, x) * smoothstep(IN, IN + .22, r);
        // What's coming towards us is brighter, a little.
        float beam = 1. + .34 * sin(a + .2); d *= .56 + fine * .88;
        return vec4(heat(h * (.72 + n * .5)) * d * (.62 + h * h * 2.1) * beam * beam, clamp(d * 1.35, 0., .94));
      }
      // Follow the light that reaches us going rd, back from at, on the edge of it all. Both in the hole's own space.
      vec3 hole(vec3 at, vec3 rd) {
        vec3 p = at / RAD * ${REACH.toFixed(1)}, v = rd, h = cross(p, v); float h2 = dot(h, h);
        vec3 acc = vec3(0.); float left = 1., near = 99.; bool caught = false; float far = 1.;
        // Start each ray somewhere slightly different, so the steps don't show.
        p += v * .3 * HOLE_GRAIN;
        for (int i = 0; i < 120; i++) {
          float r = length(p);
          if (r < 1.) { caught = true; break; }
          if (r > ${(REACH + .6).toFixed(1)}) break;
          float dt = clamp((r - .75) * .105, .035, .8);
          v += -1.5 * h2 * p / (r * r * r * r * r) * dt; vec3 q = p + v * dt, st = q - p; near = min(near, length(p + st * clamp(-dot(p, st) / dot(st, st), 0., 1.)));
          if (p.y * q.y < 0.) { vec4 f = fire(mix(p, q, p.y / (p.y - q.y)), far); acc += f.rgb * left; left *= 1. - f.a; far *= .5; if (left < .02) break; }
          // Thin hot gas standing off the disc, above and below.
          float c = length(p.xz); acc += vec3(1., .44, .16) * exp(-abs(p.y) * (2.1 + 4. / c)) * smoothstep(IN - .3, IN + 1., c) * smoothstep(OUT + 1.5, IN, c) * left * dt * .03;
          p = q;
        }
        // Far out the bending fades away, so the edge of the ball never shows.
        float b = sqrt(h2);
        if (!caught) acc += textureCube(uSky, HOLE_TURN * normalize(mix(normalize(v), rd, smoothstep(6.5, 13., b)))).rgb * left / uPower;
        // Light that very nearly didn't get away.
        acc += vec3(1., .8, .58) * exp(-pow((near - 1.5) * 13., 2.)) * .75 * left * (caught ? 0. : 1.);
        return acc * uPower;
      }`;
export function blackHole(radius, cube) {
  const uniforms = { uT: T, uSky: { value: cube }, uEye: { value: new THREE.Vector3() }, uPower: { value: 1 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vP; varying mat3 vTurn; void main() { vP = position; vTurn = mat3(modelMatrix); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vP; varying mat3 vTurn; uniform vec3 uEye;
      #define HOLE_TURN vTurn
      #define HOLE_GRAIN fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453)
      ` + holeGLSL(radius) + `
      void main() {
        gl_FragColor = vec4(hole(vP, normalize(vP - uEye)), 1.);
      }`
  }));
  m.renderOrder = -4;
  m.look = (camera, power = 1) => { m.updateMatrixWorld(); uniforms.uEye.value.copy(camera.position); m.worldToLocal(uniforms.uEye.value); uniforms.uPower.value = power; };
  return m;
}
