import * as THREE from 'three';

export type Uniforms = Record<string, THREE.IUniform>;
export type RGB = [number, number, number];

export const passVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** One triangle that covers the whole picture, drawn with a fragment shader. */
export class Pass<Inputs extends Uniforms = Uniforms> {
  readonly uniforms: Inputs;
  readonly material: THREE.ShaderMaterial;
  private readonly scene = new THREE.Scene();
  // Not shared: a renderer that is gone would stay registered on it.
  private readonly triangle = new THREE.BufferGeometry();
  constructor(fragmentShader: string, uniforms: Inputs, options: THREE.ShaderMaterialParameters = {}) {
    this.uniforms = uniforms;
    this.material = new THREE.ShaderMaterial({
      vertexShader: passVertex,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending,
      ...options,
    });
    this.triangle.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    const mesh = new THREE.Mesh(this.triangle, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.scene.matrixWorldAutoUpdate = false;
  }
  draw(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
    const { autoClear, shadowMap } = renderer;
    const { enabled } = shadowMap;
    shadowMap.enabled = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, flat);
    shadowMap.enabled = enabled;
    renderer.autoClear = autoClear;
  }
  dispose() {
    this.material.dispose();
    this.triangle.dispose();
  }
}

/** A picture that keeps brightness beyond white. */
export const hdrTarget = (width: number, height: number, options: THREE.RenderTargetOptions = {}) =>
  new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
    ...options,
  });

export const srgbToLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** `#rrggbb` as three numbers from 0 to 1. */
export const hexToSrgb = (hex: string): RGB => {
  const value = parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
};
export const hexToLinear = (hex: string) => hexToSrgb(hex).map(srgbToLinear) as RGB;
