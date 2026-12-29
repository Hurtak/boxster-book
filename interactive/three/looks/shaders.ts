// Shader source shared by the backdrop, the car's materials, the captured
// reflections and the finishing passes. Its functions start with `look`, clear
// of the names in three's own shaders.

export const noise = /* glsl */ `
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return s; }
vec2 vogel(int i, int n, float phi) { float r = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.399963229728653 + phi; return vec2(cos(a), sin(a)) * r; }
`;

/** The most light panels a room can have. */
export const PANELS = 12;

// The room, in rig space: x to the right of the picture, y up, z towards the
// viewer. Light panels are evaluated analytically, so a tube stays razor sharp
// in the lacquer.
export const world = /* glsl */ `
#define PANELS ${PANELS}
// Centre; half its width and softness; half its height; colour.
uniform vec4 uPanel[PANELS * 4];
uniform int uPanels;
uniform vec3 uDome[4];
uniform vec4 uDomeAt;
uniform vec3 uFloorBounce;

vec3 lookDome(vec3 rd, float blur) {
  float e = rd.y;
  vec3 c = mix(uDome[0], uDome[1], smoothstep(uDomeAt.x - blur, uDomeAt.y + blur, e));
  c = mix(c, uDome[2], smoothstep(uDomeAt.y - blur, uDomeAt.z + blur, e));
  return mix(c, uDome[3], smoothstep(uDomeAt.z - blur, uDomeAt.w + blur, e));
}

float lookBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }

// The light panels as the paint reflects them. Nothing else shows them.
vec3 lookPanels(vec3 ro, vec3 rd, float blur) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < PANELS; i++) {
    if (i >= uPanels) break;
    vec4 a = uPanel[i * 4], b = uPanel[i * 4 + 1], c = uPanel[i * 4 + 2], d = uPanel[i * 4 + 3];
    vec3 n = cross(b.xyz, c.xyz);
    float dn = dot(rd, n);
    float t = dot(a.xyz - ro, n) / dn;
    if (!(t > 0.) || t > 400.) continue;
    vec3 p = ro + rd * t - a.xyz;
    vec2 size = vec2(length(b.xyz), length(c.xyz));
    vec2 q = vec2(dot(p, b.xyz) / size.x, dot(p, c.xyz) / size.y);
    float soft = b.w + blur * t;
    // Spread the light of a thin source instead of letting the blur brighten it.
    float keep = min(1., min(size.x, size.y) * 2. / max(1e-4, soft * 1.2));
    float s = max(soft, 1e-4);
    float m = (1. - smoothstep(-s, s, lookBox(q, size))) * mix(1., keep, step(1e-4, blur));
    sum += d.rgb * m;
  }
  return sum;
}
`;

export const shadow = /* glsl */ `
uniform vec4 uKeyRight; // light's right axis, width covered (m)
uniform vec4 uKeyUp;    // light's up axis, height covered (m)
uniform vec4 uKeyAway;  // direction the light travels, depth covered (m)
uniform vec4 uKeySoft;  // penumbra per metre of gap, least and greatest radius (m), search radius (m)
uniform float uSeed;

// Contact-hardening shadow from raw depth: find the blockers, then filter by
// how far above the surface they are.
float lookShadow(sampler2D map, vec3 s, vec3 n) {
  if (s.x <= 0. || s.y <= 0. || s.x >= 1. || s.y >= 1. || s.z >= 1.) return 1.;
  float phi = fract(ign(gl_FragCoord.xy) + uSeed * .61803398875) * 6.2831853;
  vec2 scale = 1. / vec2(uKeyRight.w, uKeyUp.w);
  float facing = dot(n, uKeyAway.xyz);
  // Depth change per metre sideways on the receiver's own plane.
  vec2 slope = -vec2(dot(n, uKeyRight.xyz), dot(n, uKeyUp.xyz)) / (sign(facing) * max(abs(facing), .12)) / uKeyAway.w;
  slope = clamp(slope, vec2(-3.), vec2(3.));
  float bias = .006 / uKeyAway.w;
  float sum = 0., hits = 0.;
  for (int i = 0; i < 12; i++) {
    vec2 o = vogel(i, 12, phi) * uKeySoft.w;
    float d = texture2D(map, s.xy + o * scale).r;
    if (d < s.z + dot(o, slope) - bias) { sum += d; hits += 1.; }
  }
  if (hits < .5) return 1.;
  float gap = max(0., s.z - sum / hits) * uKeyAway.w;
  float radius = clamp(gap * uKeySoft.x, uKeySoft.y, uKeySoft.z);
  float lit = 0.;
  for (int i = 0; i < 18; i++) {
    vec2 o = vogel(i, 18, phi + 2.1) * radius;
    lit += step(s.z + dot(o, slope) - bias, texture2D(map, s.xy + o * scale).r);
  }
  return lit / 18.;
}
`;

// How much of the room's light reaches a place on the floor, and how much of the key light.
export const floorLight = /* glsl */ `
uniform vec4 uGround;     // height, car standing, assembly standing, overhead share
uniform sampler2D tFloorOcc, tKey;
uniform mat4 uKeyMatrix;
uniform vec2 uFloorExtent;
vec2 lookFloor(vec3 p) {
  vec2 at = p.xz / uFloorExtent, rim = abs(at);
  vec4 o = mix(vec4(1.), texture2D(tFloorOcc, clamp(at * .5 + .5, 0., 1.)), 1. - smoothstep(.62, .98, max(rim.x, rim.y)));
  float car = mix(o.r, o.b, uGround.w), some = mix(o.g, o.a, uGround.w);
  return vec2(
    mix(mix(1., some, uGround.z), car, uGround.y),
    lookShadow(tKey, (uKeyMatrix * vec4(p, 1.)).xyz, vec3(0., 1., 0.)));
}
`;

// From light to the colours of the page: tone curve, then grading.
export const develop = /* glsl */ `
uniform float uExposure, uContrast;
vec3 encode(vec3 c) { c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 toneMap(vec3 c) {
  float x = min(c.r, min(c.g, c.b)); float offset = x < .08 ? x - 6.25 * x * x : .04; c -= offset;
  float peak = max(c.r, max(c.g, c.b)); if (peak < .76) return max(c, 0.);
  float d = .24; float top = 1. - d * d / (peak + d - .76); c *= top / peak;
  return mix(c, vec3(top), 1. - 1. / (.15 * (peak - top) + 1.));
}
vec3 developColour(vec3 hdr) {
  vec3 c = encode(toneMap(hdr * uExposure));
  return mix(c, c * c * (3. - 2. * c), uContrast);
}
`;
