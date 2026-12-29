import { noise, world } from './shaders.ts';

/** Everything a shader that turns the renderings into one picture may read. A drawing adds its own. */
export const resolvePars = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tBeauty;
uniform sampler2D tShell;       // the car's outer skin alone: normal, coverage
uniform sampler2D tNormal, tInfo; // everything solid: normal and distance; number, role, strength of its lines
uniform sampler2D tCarNormal, tCarInfo; // the same of what can be seen through: the opened car, and in drawn pictures faint parts
uniform vec2 uShell;            // strength, on a dark ground
uniform vec3 uShellColour;
uniform vec2 uTexel;
uniform float uScale;           // device pixels per CSS pixel
uniform float uSeed;
uniform vec3 uEye;
uniform mat3 uRig;
uniform mat4 uUnproject;
uniform mat3 uCamera;
${noise}
${world}
vec3 lookRay(vec2 uv) { vec4 v = uUnproject * vec4(uv * 2. - 1., 1., 1.); return normalize(uCamera * (v.xyz / v.w)); }
vec3 beauty(vec2 uv) { return texture2D(tBeauty, uv).rgb; }
// Outline of whatever a normal-and-depth buffer holds. x: outer contour, y: inner edge.
vec2 lookEdges(sampler2D normals, sampler2D info, vec2 uv, float width, float crease) {
  vec4 c = texture2D(normals, uv); vec4 ci = texture2D(info, uv);
  float outer = 0., inner = 0., strength = ci.z;
  width = max(width, .75); // any less and a pixel would be compared with itself
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7853982; vec2 o = vec2(cos(a), sin(a)) * width * uTexel;
    vec4 n = texture2D(normals, uv + o); vec4 ni = texture2D(info, uv + o);
    bool ca = c.w > 0., na = n.w > 0.;
    strength = max(strength, ni.z);
    if (ca != na) { outer = 1.; continue; }
    if (!ca) continue;
    float near = min(c.w, n.w);
    float jump = abs(c.w - n.w) / near;
    if (jump > .045) outer = max(outer, smoothstep(.045, .075, jump));
    inner = max(inner, smoothstep(crease, crease + .22, 1. - dot(c.xyz, n.xyz)));
    inner = max(inner, smoothstep(.004, .012, jump * step(.2, abs(dot(c.xyz, normalize(uEye))) )) * .8);
    if (abs(ci.x - ni.x) > .001) inner = max(inner, .75);
  }
  return vec2(outer, inner) * strength;
}
`;

// The car as a clear shell around the chapter's parts.
const shellBlend = /* glsl */ `
vec3 lookShell(vec3 col, vec2 uv, vec3 rd) {
  if (uShell.x <= 0.) return col;
  vec4 s = texture2D(tShell, uv);
  if (s.a < .004) return col;
  // The parts stay vivid: the shell steps back wherever one is behind it.
  float part = step(.25, texture2D(tInfo, uv).y);
  float strength = uShell.x * s.a * mix(1., mix(.32, .15, uShell.y), part);
  vec3 n = normalize(s.xyz);
  float nv = abs(dot(n, rd));
  vec2 e = lookEdges(tCarNormal, tCarInfo, uv, uScale * .7, .2);
  float line = clamp(e.x * .9 + e.y * .5, 0., 1.);
  float rim = pow(1. - nv, 2.2);
  vec3 r = uRig * reflect(rd, n);
  vec3 pr = uRig * uEye * .25;
  vec3 seen = min(lookDome(vec3(r.x, max(r.y, 0.), r.z), .05) + lookPanels(pr, r, .02), vec3(4.));
  float mirror = .02 + .4 * pow(1. - nv, 4.);
  if (uShell.y > .5) {
    // On a dark ground glass shows by the light it catches.
    vec3 lit = col * (1. - .3 * rim * strength) + uShellColour * (rim * .55 + line * .22 + .012) * strength;
    return lit + seen * mirror * strength;
  }
  // On a light ground it shows by the light it holds back.
  float hold = clamp(rim * .85 + line * .5 + .07, 0., .92) * strength;
  vec3 tint = col * mix(vec3(1.), uShellColour / max(max(uShellColour.r, uShellColour.g), max(uShellColour.b, .2)) * .5, hold);
  return tint + seen * mirror * .12 * strength;
}
`;

export const photoFragment = /* glsl */ `
${resolvePars}
${shellBlend}
void main() {
  vec3 rd = lookRay(vUv);
  vec3 col = lookShell(beauty(vUv), vUv, rd);
  gl_FragColor = vec4(min(max(col, 0.), vec3(60.)), 1.);
}`;
