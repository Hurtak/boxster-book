import * as THREE from 'three';
import { hexToLinear } from './pass.ts';
import { resolvePars } from './resolve.ts';
import { floorLight, noise, shadow } from './shaders.ts';
import type { Drawing } from './types.ts';

// Pictures that are drawn instead of photographed. The materials tell their own flat
// colour and how much light they get; here that light becomes shade in steps, everything
// gets a line around it, and what is behind the car is drawn instead of lit.

/** The surroundings: a flat picture, with the light on the floor in place of its opacity. */
export const sceneryFragment = /* glsl */ `
varying vec2 vUv;
uniform mat4 uUnproject;
uniform mat3 uCamera;
uniform vec3 uEye;
uniform vec3 cNear, cFar;
${noise}
${shadow}
${floorLight}
void main() {
  vec4 v = uUnproject * vec4(vUv * 2. - 1., 1., 1.);
  vec3 rd = normalize(uCamera * (v.xyz / v.w));
  vec3 col = mix(cNear, cFar, smoothstep(0., 1., vUv.y));
  float light = 1.;
  if (rd.y < -1e-4 && uEye.y > uGround.x) {
    vec2 open = lookFloor(uEye + rd * ((uEye.y - uGround.x) / -rd.y));
    light = min(open.y, smoothstep(0., .8, open.x));
  }
  gl_FragColor = vec4(col, light);
}`;

/**
 * Where lines start, and how strong each is: around things, and within them; then
 * whether there is a line at all.
 */
export const linesFragment = /* glsl */ `
${resolvePars}
uniform float uCrease;    // how sharply a surface has to turn
void main() {
  vec4 c = texture2D(tNormal, vUv), ci = texture2D(tInfo, vUv);
  bool here = c.w > 0.;
  // A small thing on a large one keeps its finer pen.
  float around = 0., within = 0., strength = here ? ci.z : 1.;
  float straight = abs(dot(c.xyz, lookRay(vUv)));
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7853982;
    vec2 o = vec2(cos(a), sin(a)) * uTexel;
    vec4 n = texture2D(tNormal, vUv + o), ni = texture2D(tInfo, vUv + o);
    bool there = n.w > 0.;
    if (there) strength = min(strength, ni.z);
    if (here != there) { around = 1.; continue; }
    if (!here) continue;
    // Thinner where one thing stands in front of another, and where two of them meet.
    float jump = abs(c.w - n.w) / min(c.w, n.w);
    around = max(around, smoothstep(.02, .05, jump * smoothstep(.0, .25, straight)) * .75);
    within = max(within, smoothstep(uCrease, uCrease + .06, 1. - dot(c.xyz, n.xyz)));
    if (abs(ci.x - ni.x) > .001) within = max(within, .75);
  }
  gl_FragColor = vec4(vec2(around, within) * strength, 0., step(.05, max(around, within)));
}`;

/** Averages that over the samples of a picture. */
export const tallyFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tEdges;
void main() { gl_FragColor = texture2D(tEdges, vUv); }`;

/**
 * A gap may be narrower than a pixel, so that only some samples meet it. Those that miss
 * it take its line from the others. Where lines crowd they get thinner, so that wheels
 * and grilles do not fill up.
 */
export const crowdFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tEdges, tKnown;
uniform vec2 uTexel;
uniform float uScale, uSeed;
uniform vec3 uPen;
${noise}
void main() {
  vec4 e = texture2D(tEdges, vUv), known = texture2D(tKnown, vUv);
  if (e.a < .5 && known.a > .02) {
    // It may also run between two pixels, and then each of them has met it half as often.
    float missed = 1., often = 0., most = 0.;
    for (int y = -1; y < 2; y++)
      for (int x = -1; x < 2; x++) {
        vec2 at = vUv + vec2(x, y) * uTexel;
        float met = texture2D(tKnown, at).a;
        missed *= 1. - texture2D(tEdges, at).a;
        often += met / 3.;
        most = max(most, met);
      }
    e.rg = known.rg / known.a * smoothstep(.02, .12, often) * smoothstep(.3, .6, known.a / most) * missed;
  }
  if (max(e.r, e.g) > 0.) {
    float reach = max(3., uPen.x * 2.6 * uScale), busy = 0.;
    for (int i = 0; i < 32; i++)
      busy += texture2D(tEdges, vUv + vogel(i, 32, uSeed * 2.4) * reach * uTexel).a;
    // How many lines there would have to be next to each other to cover as much.
    float crowd = busy / 32. * reach * .785;
    e.rg /= 1. + max(0., crowd - 3.) * .5;
  }
  gl_FragColor = e;
}`;

export const drawingFragment = /* glsl */ `
${resolvePars}
uniform sampler2D tLines, tCarLines;
uniform vec3 cLine, cMid, cDeep, cBright, cCast;
uniform vec3 uSteps;      // light at which shade, deep shade and brightness begin
uniform float uBrightness;
uniform vec3 uPen;        // radii around things, within them, and of the opened car
uniform float uPressure, uCast;

// A line is as wide as the place where it starts says, so thick contours and thin
// details can meet. A start alone adds a pixel to that, however large pixels are; the
// radius makes up for it.
float radius(float reach) { return uScale * (reach + .25) - .5; }
float pen(sampler2D lines, vec2 reach) {
  float far = max(0., radius(max(reach.x, reach.y))) + .75, ink = 0.;
  for (int i = 0; i < 44; i++) {
    vec2 o = vogel(i, 44, uSeed * 2.4) * far;
    vec4 e = texture2D(lines, vUv + o * uTexel);
    float r = radius(max(reach.x * e.r, reach.y * e.g));
    ink = max(ink, clamp(r + .5 - length(o), 0., 1.) * smoothstep(0., .12, max(e.r, e.g)));
  }
  return ink;
}
void main() {
  vec4 seen = texture2D(tBeauty, vUv);
  vec3 col = seen.rgb;
  if (texture2D(tNormal, vUv).w > 0.) {
    float level = min(seen.a, 1.), soft = min(fwidth(level), .012) + 1e-4;
    vec3 lit = smoothstep(uSteps - soft, uSteps + soft, vec3(level));
    col = min(seen.rgb * (1. + lit.z * uBrightness * cBright), 1.);
    col = mix(seen.rgb * cMid, col, lit.x);
    col = mix(seen.rgb * cDeep, col, lit.y);
    col = mix(col, vec3(1.), smoothstep(1.2, 1.8, seen.a));
  } else {
    float dark = 1. - smoothstep(.488, .512, seen.a);
    col = mix(col, cCast, dark * uCast);
  }
  float press = 1. + (vnoise(gl_FragCoord.xy / uScale * .035 + 21.) - .5) * 2. * uPressure;
  col = mix(col, cLine, pen(tLines, uPen.xy * press));
  if (uShell.x > 0.) {
    float part = step(.25, texture2D(tInfo, vUv).y);
    col = mix(col, uShellColour, pen(tCarLines, vec2(uPen.z, uPen.z * .7)) * mix(.7, .3, part));
  }
  gl_FragColor = vec4(max(col, 0.), 1.);
}`;

const colour = () => ({ value: new THREE.Vector3() });

export const drawingInputs = () => ({
  // The surroundings.
  uCast: { value: 0 },
  cNear: colour(),
  cFar: colour(),
  cCast: colour(),
  // Shade.
  uSteps: { value: new THREE.Vector3() },
  uBrightness: { value: 0 },
  cMid: colour(),
  cDeep: colour(),
  cBright: colour(),
  // Lines.
  tEdges: { value: null as THREE.Texture | null },
  tKnown: { value: null as THREE.Texture | null },
  tLines: { value: null as THREE.Texture | null },
  tCarLines: { value: null as THREE.Texture | null },
  uPen: { value: new THREE.Vector3() },
  uPressure: { value: 0 },
  uCrease: { value: 0 },
  cLine: colour(),
});

export function setDrawing(inputs: ReturnType<typeof drawingInputs>, { shade, line, scene }: Drawing) {
  const paint = ({ value }: { value: THREE.Vector3 }, name: string) => value.set(...hexToLinear(name));
  const { near, far, cast } = scene;
  inputs.uCast.value = cast.strength;
  paint(inputs.cNear, near);
  paint(inputs.cFar, far);
  paint(inputs.cCast, cast.colour);
  const { mid, deep, bright } = shade;
  inputs.uSteps.value.set(...shade.steps, bright.from);
  inputs.uBrightness.value = bright.strength;
  paint(inputs.cMid, mid);
  paint(inputs.cDeep, deep);
  paint(inputs.cBright, bright.colour);
  inputs.uPen.value.set(line.outer, line.inner, line.open);
  inputs.uPressure.value = line.pressure;
  inputs.uCrease.value = line.crease;
  paint(inputs.cLine, line.colour);
}
