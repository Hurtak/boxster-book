import { floorLight, noise, shadow, world } from './shaders.ts';

// The room behind the car and the floor under it, drawn on one triangle: every
// pixel works out what its ray meets.
export const backdropFragment = /* glsl */ `
varying vec2 vUv;
uniform mat4 uUnproject;
uniform mat3 uCamera, uRig;
uniform vec3 uEye;
uniform vec3 cNear, cFar, cWall, cTop;
uniform vec4 uPool;
uniform vec4 uBack;       // wall distance, rise start, rise end, grain
uniform vec3 uAmbient;
uniform sampler2D tMirror, tMirrorDepth, tPlan;
uniform mat4 uMirrorMatrix, uMirrorInverse;
uniform vec3 uGloss;      // head-on share or 0 without polish, blur, fade
uniform vec3 uMirrorScale; // across and up per metre at one metre, on
uniform vec3 uPlan;       // strength of the car's plan on the floor, half its size
uniform vec3 cPlan;
uniform float uBeam;      // the car's lamps are on
${noise}
${world}
${shadow}
${floorLight}
// Light the car's own lamps throw on the floor, in the car's axes.
vec3 lookBeams(vec3 p) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 2; i++) {
    float x = i == 0 ? .62 : -.62;
    vec3 d = p - vec3(x, .69, 1.72);
    if (d.z > .05) {
      float across = d.x / d.z - sign(x) * .05, drop = -d.y / d.z;
      float spread = exp(-across * across * 3.2) * .8 + exp(-across * across * 26.) * .6;
      float cut = smoothstep(.02, .09, drop) * exp(-drop * .75) * smoothstep(.05, .5, d.z);
      sum += vec3(1., .90, .74) * spread * cut * .69 / pow(dot(d, d) + .35, 1.05) * 2.6;
    }
    vec3 r = p - vec3(x * 1.06, .74, -1.9);
    if (r.z < .1) sum += vec3(1., .035, .012) * .22 * smoothstep(.1, -.5, r.z) / pow(dot(r, r) + .2, 1.25);
  }
  return sum;
}
vec4 lookMirror(vec3 h, float t, float phi) {
  vec4 m = uMirrorMatrix * vec4(h, 1.);
  vec2 uv = m.xy / m.w * .5 + .5;
  if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return vec4(0.);
  vec2 perMetre = uMirrorScale.xy / t;
  // How high above the floor is what this spot reflects?
  float height = 0., found = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 p = uv + vogel(i, 9, phi) * perMetre * .05 * min(1., uGloss.y * 6.);
    float z = texture2D(tMirrorDepth, p).r;
    if (z >= 1.) continue;
    vec4 c = vec4(p * 2. - 1., z * 2. - 1., 1.);
    vec4 w = uMirrorInverse * c;
    height += max(0., w.y / w.w - uGround.x); found += 1.;
  }
  height = found > 0. ? height / found : .25;
  float r = height * uGloss.y;
  vec4 sum = vec4(0.);
  if (r * max(perMetre.x, perMetre.y) < .0008) sum = texture2D(tMirror, uv);
  else {
    for (int i = 0; i < 14; i++) sum += min(texture2D(tMirror, uv + vogel(i, 14, phi + 1.3) * perMetre * r), vec4(5.));
    sum /= 14.;
  }
  return sum * exp(-height * uGloss.z);
}
void main() {
  vec4 v = uUnproject * vec4(vUv * 2. - 1., 1., 1.);
  vec3 rd = normalize(uCamera * (v.xyz / v.w));
  vec3 ro = uRig * uEye, rr = uRig * rd;
  bool down = rr.y < -1e-4 && ro.y > uGround.x;
  float t = down ? (ro.y - uGround.x) / -rr.y : 1e4;
  vec3 h = ro + rr * t;
  float phi = fract(ign(gl_FragCoord.xy + 7.3) + uSeed * .61803398875) * 6.2831853;
  vec3 floorColour = mix(cNear, cFar, smoothstep(uPool.z, uPool.w, length(h.xz - uPool.xy)));
  // Beyond the sweep the floor becomes a wall.
  float tw = rr.z < -1e-4 ? (-uBack.x - ro.z) / rr.z : 1e4;
  float y = ro.y + rr.y * tw - uGround.x;
  vec3 wall = mix(cWall, cTop, smoothstep(uBack.y, uBack.z, y));
  float bend = down ? 1. - smoothstep(uBack.x * .82, uBack.x * 1.02, -h.z) : 0.;
  vec3 col = wall;
  if (bend > 0.) {
    vec3 hw = h * uRig;
    vec2 open = lookFloor(hw);
    vec3 light = uAmbient * open.x + (1. - uAmbient) * open.y * mix(1., open.x, .25);
    if (uPlan.x > 0.) {
      vec2 a = vec2(hw.x, -hw.z) / uPlan.yz * .5 + .5;
      float ink = texture2D(tPlan, a).r;
      if (all(greaterThan(a, vec2(0.))) && all(lessThan(a, vec2(1.)))) floorColour = mix(floorColour, cPlan, ink * uPlan.x);
    }
    if (uBack.w > 0.) floorColour *= 1. + (fbm(hw.xz * 34.) - .5) * uBack.w;
    vec3 lit = floorColour * light;
    if (uBeam > 0.) lit += (floorColour * 6. + .02) * lookBeams(hw) * uGround.y;
    if (uGloss.x > 0.) {
      vec3 up = vec3(rr.x, -rr.y, rr.z);
      vec3 room = lookDome(up, .02 + uGloss.y * .3);
      vec4 car4 = uMirrorScale.z > .5 ? lookMirror(hw, t, phi) : vec4(0.);
      float f = mix(uGloss.x, 1., pow(1. - up.y, 5.)) * (1. - smoothstep(uBack.x * .4, uBack.x * .95, -h.z));
      lit = mix(lit, room * (1. - car4.a) + car4.rgb, clamp(f, 0., 1.));
    }
    col = mix(wall, lit, bend);
  }
  gl_FragColor = vec4(col, 1.);
}`;
