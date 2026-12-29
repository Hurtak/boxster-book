import * as THREE from 'three';
import { hdrTarget, Pass, srgbToLinear, type RGB } from './pass.ts';
import { develop, noise } from './shaders.ts';
import type { Finish } from './types.ts';

/** Bright areas spread over their surroundings, from a small pyramid of blurs. */
class Bloom {
  private readonly levels: THREE.WebGLRenderTarget[] = [];
  private readonly down = new Pass(
    /* glsl */ `
    varying vec2 vUv; uniform sampler2D tSource; uniform vec2 uTexel; uniform float uFirst;
    vec3 tap(vec2 o) { vec3 c = texture2D(tSource, vUv + o * uTexel).rgb; return uFirst > .5 ? min(c, vec3(24.)) : c; }
    void main() {
      vec3 c = tap(vec2(0.)) * .125;
      c += (tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1))) * .125;
      c += (tap(vec2(-2, 0)) + tap(vec2(2, 0)) + tap(vec2(0, -2)) + tap(vec2(0, 2))) * .0625;
      c += (tap(vec2(-2, -2)) + tap(vec2(2, -2)) + tap(vec2(-2, 2)) + tap(vec2(2, 2))) * .03125;
      gl_FragColor = vec4(c, 1.);
    }`,
    { tSource: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
  );
  private readonly up = new Pass(
    /* glsl */ `
    varying vec2 vUv; uniform sampler2D tSource; uniform vec2 uTexel; uniform float uMix;
    void main() {
      vec3 c = texture2D(tSource, vUv).rgb * 4.;
      c += (texture2D(tSource, vUv + vec2(-1, 0) * uTexel).rgb + texture2D(tSource, vUv + vec2(1, 0) * uTexel).rgb + texture2D(tSource, vUv + vec2(0, -1) * uTexel).rgb + texture2D(tSource, vUv + vec2(0, 1) * uTexel).rgb) * 2.;
      c += texture2D(tSource, vUv + vec2(-1, -1) * uTexel).rgb + texture2D(tSource, vUv + vec2(1, -1) * uTexel).rgb + texture2D(tSource, vUv + vec2(-1, 1) * uTexel).rgb + texture2D(tSource, vUv + vec2(1, 1) * uTexel).rgb;
      gl_FragColor = vec4(c / 16., uMix);
    }`,
    { tSource: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.6 } },
    {
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      transparent: true,
    },
  );
  get texture() {
    return this.levels[0].texture;
  }
  setSize(width: number, height: number) {
    for (let i = 0; i < 6; i++) {
      const w = Math.max(2, Math.round(width / 2 ** (i + 1)));
      const h = Math.max(2, Math.round(height / 2 ** (i + 1)));
      if (this.levels[i]) this.levels[i].setSize(w, h);
      else this.levels[i] = hdrTarget(w, h);
    }
  }
  draw(renderer: THREE.WebGLRenderer, source: THREE.Texture, width: number, height: number) {
    let from = source;
    let size = [width, height];
    for (const [i, level] of this.levels.entries()) {
      this.down.uniforms.tSource.value = from;
      this.down.uniforms.uTexel.value.set(1 / size[0], 1 / size[1]);
      this.down.uniforms.uFirst.value = i ? 0 : 1;
      this.down.draw(renderer, level);
      from = level.texture;
      size = [level.width, level.height];
    }
    for (let i = this.levels.length - 2; i >= 0; i--) {
      const small = this.levels[i + 1];
      this.up.uniforms.tSource.value = small.texture;
      this.up.uniforms.uTexel.value.set(1 / small.width, 1 / small.height);
      this.up.draw(renderer, this.levels[i]);
    }
  }
  dispose() {
    this.levels.forEach((level) => level.dispose());
    this.down.dispose();
    this.up.dispose();
  }
}

/** The last pass: glow, development, and corners that get darker. */
export class Composite {
  private readonly pass = new Pass(
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tImage, tBloom;
    uniform float uBloom, uVignette, uDrawn;
    uniform vec2 uSize;
    ${noise}
    ${develop}
    void main() {
      vec3 hdr = texture2D(tImage, vUv).rgb;
      if (uBloom > 0.) hdr = mix(hdr, texture2D(tBloom, vUv).rgb, uBloom);
      vec3 c = uDrawn > .5 ? encode(hdr) : developColour(hdr);
      vec2 q = vUv - .5;
      float shape = length(q * vec2(uSize.x / uSize.y * .72 + .28, 1.) * 1.05);
      c *= 1. - uVignette * smoothstep(.28, .98, shape);
      c += (hash21(gl_FragCoord.xy + .5) - .5) / 255.;
      gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
    }`,
    {
      tImage: { value: null as THREE.Texture | null },
      tBloom: { value: null as THREE.Texture | null },
      uBloom: { value: 0 },
      uVignette: { value: 0 },
      uDrawn: { value: 0 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uExposure: { value: 1 },
      uContrast: { value: 0 },
    },
  );
  private readonly bloom = new Bloom();
  setSize(width: number, height: number) {
    this.pass.uniforms.uSize.value.set(width, height);
    this.bloom.setSize(width, height);
  }
  configure(finish: Finish, drawn: boolean) {
    const u = this.pass.uniforms;
    u.uBloom.value = finish.bloom ?? 0;
    u.uVignette.value = finish.vignette ?? 0;
    u.uDrawn.value = drawn ? 1 : 0;
    u.uExposure.value = finish.exposure ?? 1;
    u.uContrast.value = finish.contrast ?? 0;
  }
  draw(renderer: THREE.WebGLRenderer, image: THREE.Texture) {
    const { tImage, tBloom, uBloom, uSize } = this.pass.uniforms;
    if (uBloom.value > 0) this.bloom.draw(renderer, image, uSize.value.x, uSize.value.y);
    tImage.value = image;
    tBloom.value = this.bloom.texture;
    this.pass.draw(renderer, null);
  }
  dispose() {
    this.bloom.dispose();
    this.pass.dispose();
  }
}

// The development run backwards, so that a floor can be asked for by the
// colour it should have on the page.
const grade = (c: RGB, contrast: number) => c.map((v) => v + (v * v * (3 - 2 * v) - v) * contrast) as RGB;
function untone(d: RGB): RGB {
  const top = Math.min(0.985, Math.max(...d));
  let c = d.map((v) => Math.min(v, top)) as RGB;
  if (top > 0.76) {
    const peak = (0.24 * 0.24) / (1 - top) - 0.24 + 0.76;
    const g = 1 - 1 / (0.15 * (peak - top) + 1);
    c = c.map((v) => (Math.max(0, (v - top * g) / (1 - g)) * peak) / top) as RGB;
  }
  const low = Math.min(...c);
  const offset = low < 0.04 ? 0.4 * Math.sqrt(low) - low : 0.04;
  return c.map((v) => v + offset) as RGB;
}
/** The light a surface must give off to end up as this colour on the page. */
export function undevelop(display: RGB, { exposure = 1, contrast = 0 }: Finish): RGB {
  let c = [...display] as RGB;
  for (let i = 0; i < 60; i++) {
    const now = grade(c, contrast);
    c = c.map((v, j) => Math.min(1, Math.max(0, v + (display[j] - now[j]) * 0.8))) as RGB;
  }
  return untone(c.map(srgbToLinear) as RGB).map((v) => v / exposure) as RGB;
}
