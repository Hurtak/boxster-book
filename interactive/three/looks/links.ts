import * as THREE from 'three';

const vertexShader = /* glsl */ `
uniform vec3 uFrom, uTo;
uniform vec2 uSize;
varying vec2 vAt;       // along the link and across it, CSS pixels
varying float vLength;
void main() {
  vec4 a = projectionMatrix * viewMatrix * vec4(uFrom, 1.);
  vec4 b = projectionMatrix * viewMatrix * vec4(uTo, 1.);
  // What is behind the eye has no place in the picture.
  vec2 front = vec2(a.z + a.w, b.z + b.w);
  if (front.x < 0. && front.y < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (front.x < 0.) a = mix(a, b, front.x / (front.x - front.y));
  if (front.y < 0.) b = mix(b, a, front.y / (front.y - front.x));
  a /= a.w; b /= b.w;
  vec2 start = a.xy * .5 * uSize, way = b.xy * .5 * uSize - start;
  vLength = length(way);
  vec2 along = way / max(vLength, 1e-3);
  vAt = vec2(mix(-3., vLength + 3., position.x), position.y * 3.);
  vec2 at = start + along * vAt.x + vec2(-along.y, along.x) * vAt.y;
  gl_Position = vec4(at / uSize * 2., mix(a.z, b.z, vAt.x / max(vLength, 1e-3)), 1.);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uColour;
uniform vec4 uHalo;
uniform float uOpacity, uScale;
varying vec2 vAt;
varying float vLength;
// Dashes and the gaps between them.
const vec2 dash = vec2(5., 3.5);
float line(float from, float to, float width) {
  float away = length(vec2(vAt.x - clamp(vAt.x, from, to), vAt.y));
  return clamp((width * .5 - away) * uScale + .5, 0., 1.);
}
void main() {
  float start = floor(clamp(vAt.x, 0., vLength) / (dash.x + dash.y)) * (dash.x + dash.y);
  float next = min(start + dash.x + dash.y, vLength);
  float solid = max(line(start, min(start + dash.x, vLength), 1.4), line(next, min(next + dash.x, vLength), 1.4));
  float halo = line(0., vLength, 2.8) * uHalo.a * (1. - solid);
  gl_FragColor = vec4(uColour * solid + uHalo.rgb * halo, solid + halo) * uOpacity;
}`;

/** Dashed lines over the finished picture, wide enough to be seen on any ground. */
export class Links {
  private readonly shared = {
    uSize: { value: new THREE.Vector2() },
    uScale: { value: 1 },
    uHalo: { value: new THREE.Vector4() },
  };
  private readonly scene = new THREE.Scene();
  private readonly strip = new THREE.BufferGeometry();
  private readonly drawn: { link: THREE.Line; mesh: THREE.Mesh; uniforms: ReturnType<typeof inputs> }[];
  private dark = false;

  constructor(links: THREE.Line[]) {
    this.strip.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3),
    );
    this.strip.setIndex([0, 1, 2, 2, 1, 3]);
    this.drawn = links.map((link) => {
      const uniforms = inputs();
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...this.shared, ...uniforms },
        side: THREE.DoubleSide,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.strip, material);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return { link, mesh, uniforms };
    });
  }

  get shown() {
    return this.drawn.some(({ link }) => link.visible);
  }

  set(dark: boolean) {
    this.dark = dark;
    if (dark) this.shared.uHalo.value.set(0, 0, 0, 0.2);
    else this.shared.uHalo.value.set(1, 1, 1, 0.4);
  }

  /** Draws them into the current target, behind whatever its depth says is in front. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    renderer.getSize(this.shared.uSize.value);
    this.shared.uScale.value = renderer.getPixelRatio();
    for (const { link, mesh, uniforms } of this.drawn) {
      mesh.visible = link.visible;
      const points = link.geometry.getAttribute('position');
      uniforms.uFrom.value.fromBufferAttribute(points, 0).applyMatrix4(link.matrixWorld);
      uniforms.uTo.value.fromBufferAttribute(points, 1).applyMatrix4(link.matrixWorld);
      const { color, opacity } = link.material as THREE.LineBasicMaterial;
      const colour = color.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
      const keep = this.dark ? 0.45 : 1;
      uniforms.uColour.value
        .set(colour.r, colour.g, colour.b)
        .multiplyScalar(keep)
        .addScalar(1 - keep);
      uniforms.uOpacity.value = opacity;
    }
    renderer.render(this.scene, camera);
  }

  dispose() {
    this.strip.dispose();
    this.drawn.forEach(({ mesh }) => (mesh.material as THREE.Material).dispose());
  }
}

const inputs = () => ({
  uFrom: { value: new THREE.Vector3() },
  uTo: { value: new THREE.Vector3() },
  uColour: { value: new THREE.Vector3() },
  uOpacity: { value: 1 },
});
