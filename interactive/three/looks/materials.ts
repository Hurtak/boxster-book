import * as THREE from 'three';
import type { Uniforms } from './pass.ts';
import { noise, shadow, world } from './shaders.ts';

const surface = /* glsl */ `
varying vec4 vOcc;
varying vec3 vLookAt;
uniform vec3 uOccMix;       // which openness counts for the parts: with everything, among parts, alone
uniform float uOccOpen;     // the car's body is off
uniform float uIsPart;
uniform mat3 uRig;          // world to rig
uniform sampler2D tFloorOcc;
uniform vec2 uFloorExtent;
uniform vec2 uFloorAt;      // height, how much of the car stands on it
vec3 lookNormal;
${noise}
${world}
${shadow}
vec3 lookFloorSeen(vec3 pr, vec3 rr) {
  // The floor as the bodywork sees it, dark where the car stands.
  float t = max(0., pr.y - uFloorAt.x) / max(1e-3, -rr.y);
  vec3 h = pr + rr * min(t, 60.);
  vec2 world = (vec3(h.x, 0., h.z) * uRig).xz;
  float open = mix(1., texture2D(tFloorOcc, world / uFloorExtent * .5 + .5).r, uFloorAt.y);
  return uFloorBounce * open;
}
vec3 lookAround(vec3 pr, vec3 rr, float rough) {
  float blur = rough * rough * .8 + .0015;
  float below = smoothstep(.02 + blur, -.02 - blur, rr.y);
  vec3 up = vec3(rr.x, max(rr.y, .002), rr.z);
  return mix(lookDome(up, blur) + lookPanels(pr, rr, blur), lookFloorSeen(pr, rr), below);
}
float lookOpenness(bool front) {
  return front ? mix(vOcc.x, dot(vOcc.xyz, uOccMix), uIsPart) : vOcc.w;
}
`;

const photographed = /* glsl */ `
uniform vec2 uLightGain;    // of the room on matt surfaces, of the lamps' own highlights
uniform vec3 uLamp;         // light that the surface gives off
uniform vec4 uPartLight;    // edge light on the parts, gain of the room on them
float lookOccSpecular(float nv, float ao, float rough) { return clamp(pow(nv + ao, exp2(-16. * rough - 1.)) - 1. + ao, 0., 1.); }
`;

/** Replaces text that has to be there, so that an update of three cannot quietly drop a change. */
const swap = (source: string, from: string | RegExp, to: string) => {
  const result = source.replace(from, to);
  if (result === source) throw new Error(`Shader text not found: ${String(from).slice(0, 60)}`);
  return result;
};
const after = (chunk: string, code: string) => [`#include <${chunk}>`, `#include <${chunk}>\n${code}`] as const;
const apply = (source: string, changes: (readonly [string, string])[]) =>
  changes.reduce((text, [from, to]) => swap(text, from, to), source);

type Shader = THREE.WebGLProgramParametersWithUniforms;

/** Hands the openness and the place of every point to the fragments. */
function place(shader: Shader) {
  shader.vertexShader = apply(shader.vertexShader, [
    after('common', 'attribute vec4 occl;\nvarying vec4 vOcc;\nvarying vec3 vLookAt;'),
    after('worldpos_vertex', 'vOcc = occl;\nvLookAt = (modelMatrix * vec4(transformed, 1.)).xyz;'),
  ]);
}

/** Has the room light the material's own surface. */
function light(shader: Shader) {
  const matt = 'vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );';
  const shiny = 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );';
  const environment = swap(
    swap(THREE.ShaderChunk.envmap_physical_pars_fragment, matt, `${matt}\nenvMapColor.rgb *= uLightGain.x;`),
    shiny,
    `// A polished surface sees the lights themselves; a rougher one a blurred picture of
     // the room, taken from the middle of the car.
     vec3 rr = uRig * reflectVec, pr = uRig * vLookAt;
     if (roughness < .22) return lookAround(pr, rr, roughness);
     reflectVec = normalize((pr - vec3(0., .7, 0.)) / 5. + rr) * uRig;
     ${shiny}`,
  );
  const lights = swap(
    THREE.ShaderChunk.lights_fragment_begin,
    /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]+;/,
    'directLight.color *= lookShadow(directionalShadowMap[ i ], vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w, lookNormal);',
  );
  shader.fragmentShader = apply(shader.fragmentShader, [
    after('common', surface + photographed),
    ['#include <envmap_physical_pars_fragment>', environment],
    after('clearcoat_normal_fragment_begin', 'lookNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );'),
    ['#include <lights_fragment_begin>', lights],
    after(
      'aomap_fragment',
      `#ifdef DOUBLE_SIDED
         float occ = lookOpenness(gl_FrontFacing);
       #else
         float occ = lookOpenness(true);
       #endif
       // Whatever the body used to cover was measured in its shade.
       float opened = uOccOpen * (1. - uIsPart);
       float occShine = clamp(mix(occ, 1., .25 * opened), 0., 1.);
       occ = clamp(mix(occ, 1., .6 * opened), 0., 1.);
       float lookNV = saturate(dot(geometryNormal, geometryViewDir));
       // Light bounced between nearby surfaces takes their colour with it.
       vec3 al = clamp(material.diffuseColor, 0., .9);
       vec3 tinted = max(vec3(occ), ((occ * (2.0404 * al - .3324) + (-4.7951 * al + .6417)) * occ + (2.7552 * al + .6903)) * occ);
       reflectedLight.indirectDiffuse *= tinted;
       reflectedLight.indirectSpecular *= lookOccSpecular(lookNV, occShine, material.roughness);
       reflectedLight.directSpecular *= uLightGain.y;
       // Lights that fill rather than cast shadows must not reach the cabin floor.
       reflectedLight.directDiffuse *= mix(1., smoothstep(0., .45, occ), .85);
       #ifdef USE_CLEARCOAT
         clearcoatSpecularIndirect *= lookOccSpecular(saturate(dot(geometryClearcoatNormal, geometryViewDir)), occShine, .22);
         clearcoatSpecularDirect *= uLightGain.y;
       #endif
       if (uIsPart > .5) {
         reflectedLight.indirectDiffuse *= uPartLight.w;
         reflectedLight.indirectSpecular *= uPartLight.w;
         float up = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix).y;
         reflectedLight.directSpecular += uPartLight.rgb * pow(1. - lookNV, 3.) * smoothstep(-.35, .5, up) * mix(.25, 1., occ);
       }
       totalEmissiveRadiance += uLamp;`,
    ),
    after(
      'opaque_fragment',
      `#ifdef PREMULTIPLIED_ALPHA
         // Glass: the pane is clear, its reflections are not.
         vec3 shine = totalSpecular;
         #ifdef USE_CLEARCOAT
           shine += (clearcoatSpecularDirect + clearcoatSpecularIndirect) * material.clearcoat;
         #endif
         float a = diffuseColor.a;
         float rim = pow(1. - saturate(abs(dot(geometryNormal, geometryViewDir))), 5.);
         gl_FragColor = vec4(totalDiffuse * a + totalEmissiveRadiance + shine * .3, clamp(a + rim * .5 * (1. - a), 0., 1.));
       #endif`,
    ),
    ['#include <premultiplied_alpha_fragment>', ''],
  ]);
}

const flat = /* glsl */ `
uniform vec4 uKind;         // paint, metal, lamp cover, glass
uniform float uIsPrint;     // letters, which are solid ink
uniform vec3 uColours;      // power that lightens dark colours, the same for greys, strength of colour
uniform vec3 cPaint, cInk;  // the car's paint, and the lines
uniform vec3 cChosen;
uniform vec4 uGleam;        // brightness where a highlight begins, its strength on paint, on metal, on glass
uniform vec4 uPane;         // colour of the glass and how much it covers
uniform float uCover;       // how much lamp covers hide
uniform float uShade;       // how much of the surface is there while its part fades
const vec3 LOOK_LUMA = vec3(.2126, .7152, .0722);
vec3 lookColour(vec3 c) {
  c = max(c, vec3(1e-4));
  float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  float hue = smoothstep(.15, .6, 1. - low / top);
  float lifted = pow(top, mix(uColours.y, uColours.x, hue));
  vec3 made = clamp(1. + (c / top - 1.) * uColours.z, 0., 1.) * lifted;
  return mix(mix(made, cPaint, uKind.x), cInk, uIsPrint);
}
// The figure marks the chosen part by letting it glow blue.
vec3 lookChosen(vec3 c, vec3 glow) { return mix(c, cChosen, smoothstep(.001, .01, glow.b) * uIsPart); }
`;

/**
 * Has the surface tell its own colour, and in place of its opacity how much light
 * it gets: 0 none, 1 full, 2 a highlight. The drawing makes its shades from that.
 */
function flatten(shader: Shader) {
  const text = apply(shader.fragmentShader, [
    after('common', surface + flat),
    [
      '#include <alphatest_fragment>',
      `#ifdef USE_ALPHATEST
         // Opacity has lost its place. A part that fades gets holes instead, others in every sample.
         if (uShade <= fract(ign(gl_FragCoord.xy) + uSeed * .61803398875)) discard;
       #endif`,
    ],
    // The weave of a cloth would only fray the edges between light and shade.
    ['#include <normal_fragment_maps>', ''],
    after('clearcoat_normal_fragment_begin', 'lookNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );'),
  ]);
  // Everything after this is about lighting.
  const [start] = text.split('#include <lights_physical_fragment>');
  if (start === text) throw new Error('Shader text not found: lights');
  shader.fragmentShader = `${start}
    vec3 lookV = normalize(cameraPosition - vLookAt);
    vec3 pr = uRig * vLookAt, rr = uRig * reflect(-lookV, lookNormal);
    #ifdef DOUBLE_SIDED
      float occ = lookOpenness(gl_FrontFacing);
    #else
      float occ = lookOpenness(true);
    #endif
    occ = clamp(mix(occ, 1., .6 * uOccOpen * (1. - uIsPart)), 0., 1.);
    float shadowed = 1.;
    #if NUM_DIR_LIGHT_SHADOWS > 0
      // Measured a little above the surface. A drawing has no use for shade between the
      // smallest things, only for clean edges.
      vec3 above = vec3(dot(lookNormal, uKeyRight.xyz), dot(lookNormal, uKeyUp.xyz), dot(lookNormal, uKeyAway.xyz)) / vec3(uKeyRight.w, uKeyUp.w, uKeyAway.w);
      shadowed = lookShadow(directionalShadowMap[ 0 ], vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w + above * .02, lookNormal);
    #endif
    // Even with the angle: half the light at the edge of the shade. A surface in shadow
    // keeps what the sky gives it, and only deep gaps are dark for being gaps.
    float level = 1. - acos(clamp(-dot(lookNormal, uKeyAway.xyz), -1., 1.)) / 3.14159265;
    level = min(level, mix(.24 + .12 * lookNormal.y, 1., shadowed));
    level = min(level, smoothstep(-.02, .3, occ));
    vec3 seen = lookAround(pr, rr, max(.12, roughnessFactor * .7));
    float mirror = dot(seen, LOOK_LUMA); mirror /= mirror + .35;
    level = mix(level, mirror, uKind.y * .7);
    float gleam = dot(lookPanels(pr, rr, .004), LOOK_LUMA);
    gleam = smoothstep(uGleam.x * .8, uGleam.x * 1.2, gleam);
    // Edges too small to be drawn would only glitter, and on a flat side of a part a
    // highlight looks like a piece of its own.
    float bend = length(fwidth(lookNormal));
    gleam *= (1. - smoothstep(.12, .35, bend)) * mix(1., smoothstep(.004, .02, bend), uIsPart);
    vec3 own = lookChosen(lookColour(diffuseColor.rgb), totalEmissiveRadiance);
    float clear = max(uKind.z, uKind.w);
    gleam *= mix(mix(smoothstep(.6, .3, roughnessFactor) * uGleam.z, uGleam.y, uKind.x), uGleam.w, clear);
    #ifdef PREMULTIPLIED_ALPHA
      // Glass: a pane of its own colour, and highlights on it. A coloured lens hides more
      // than a clear one, and the cover of a lamp that a chapter explains hides less.
      float tint = 1. - min(own.r, min(own.g, own.b)) / max(own.r, max(own.g, own.b));
      float cover = mix(min(uCover, mix(1., .4, uIsPart)), 1., .85 * smoothstep(.3, .7, tint));
      float pane = mix(mix(diffuseColor.a, uPane.a, uKind.w), cover, uKind.z);
      own = mix(own, uPane.rgb, uKind.w);
      pane *= uShade;
      gleam *= uShade;
      float covers = pane + (1. - pane) * gleam;
      gl_FragColor = vec4(mix(own * pane, vec3(1.), gleam), covers);
    #else
      gl_FragColor = vec4(own, level + gleam * (2. - level));
    #endif
  }`;
}

type Shading = Pick<THREE.Material, 'onBeforeCompile' | 'customProgramCacheKey'>;

/**
 * What to change about one of the model's own materials for a look: to be lit by its room, or drawn
 * from flat colours. `edition` is the model's own: prepared again, it must not get the shaders and
 * inputs of the last time.
 */
export const lookShader = (inputs: Uniforms, drawn: boolean, edition: string): Shading => ({
  onBeforeCompile(shader) {
    Object.assign(shader.uniforms, inputs);
    place(shader);
    if (drawn) flatten(shader);
    else light(shader);
  },
  customProgramCacheKey: () => `${edition}${drawn ? '-flat' : ''}`,
});

/**
 * The material's own shader, with the inputs of a look beside it. three.js keeps every
 * shader a material has used, but only the inputs of the one it compiled last. A look
 * would otherwise come back without its own.
 */
export const plainShader = (material: THREE.Material, inputs: Uniforms): Shading => {
  const key = material.customProgramCacheKey();
  return {
    onBeforeCompile: (shader) => void Object.assign(shader.uniforms, inputs),
    customProgramCacheKey: () => key,
  };
};
