import * as THREE from 'three';
import { Pass, type Uniforms } from './pass.ts';
import { resolvePars } from './resolve.ts';

// A full-size drawing of the car for it to stand on: the plan in the middle and
// the four elevations folded out around it, each to be read from its own side.
// Canvas right is the car's left (+x), canvas down is its front (+z).
const sheet: [number, number] = [7.2, 9.6];
/** Pixels per metre. */
const density = 370;
const gap = 0.42;

/** Published measurements, millimetres. */
const length = 4342;
const width = 1801;
const height = 1292;
const wheelbase = 2415;

export const planFont = '500 100px "IBM Plex Mono"';

export interface Plan {
  texture: THREE.Texture;
  /** Width across the car and length along it, metres. */
  size: [number, number];
}

/** `roots` make up the car, with everything in place. */
export function drawPlan(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  roots: THREE.Object3D[],
  normals: THREE.ShaderMaterial,
  shared: Uniforms,
): Plan {
  const [w, h] = sheet.map((metres) => Math.round(metres * density));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ink = canvas.getContext('2d')!;
  ink.fillStyle = '#000';
  ink.fillRect(0, 0, w, h);
  ink.translate(w / 2, h / 2);
  ink.scale(density, density);
  ink.strokeStyle = ink.fillStyle = '#fff';

  const edges = new Pass(
    /* glsl */ `${resolvePars}
    void main() {
      vec2 e = lookEdges(tNormal, tInfo, vUv, 1.15, .22);
      gl_FragColor = vec4(vec3(max(e.x, e.y * .62)), 1.);
    }`,
    {
      ...shared,
      uEye: { value: new THREE.Vector3() },
      tNormal: { value: null as THREE.Texture | null },
      tInfo: { value: null as THREE.Texture | null },
      uTexel: { value: new THREE.Vector2() },
    },
  );
  const exact = renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
  /** A straight-on view with nothing foreshortened, as white lines on black. */
  const view = (
    from: THREE.Vector3Tuple,
    up: THREE.Vector3Tuple,
    size: [number, number],
    centre: THREE.Vector3Tuple,
  ) => {
    const [across, tall] = size.map((metres) => Math.round(metres * density));
    const camera = new THREE.OrthographicCamera(-size[0] / 2, size[0] / 2, size[1] / 2, -size[1] / 2, 0.1, 14);
    camera.up.set(...up);
    camera.position.set(...centre).addScaledVector(new THREE.Vector3(...from), 6);
    camera.lookAt(...centre);
    const target = new THREE.WebGLRenderTarget(across, tall, {
      count: 2,
      type: exact,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    const lines = new THREE.WebGLRenderTarget(across, tall, { depthBuffer: false });
    scene.overrideMaterial = normals;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    [edges.uniforms.tNormal.value, edges.uniforms.tInfo.value] = target.textures;
    edges.uniforms.uEye.value.set(...from);
    edges.uniforms.uTexel.value.set(1 / across, 1 / tall);
    edges.draw(renderer, lines);
    const bytes = new Uint8Array(across * tall * 4);
    renderer.readRenderTargetPixels(lines, 0, 0, across, tall, bytes);
    target.dispose();
    lines.dispose();
    const image = document.createElement('canvas');
    image.width = across;
    image.height = tall;
    const context = image.getContext('2d')!;
    const data = context.createImageData(across, tall);
    const row = across * 4;
    for (let y = 0; y < tall; y++) data.data.set(bytes.subarray((tall - 1 - y) * row, (tall - y) * row), y * row);
    context.putImageData(data, 0, 0);
    return image;
  };
  const place = (image: HTMLCanvasElement, x: number, y: number, turn: number) => {
    const [across, tall] = [image.width / density, image.height / density];
    ink.save();
    ink.translate(x, y);
    ink.rotate(turn);
    ink.globalCompositeOperation = 'lighten';
    ink.drawImage(image, -across / 2, -tall / 2, across, tall);
    ink.restore();
  };

  const holds = (child: THREE.Object3D) => roots.some((root) => child.getObjectById(root.id));
  const others = scene.children.filter((child) => child.visible && !holds(child));
  others.forEach((child) => (child.visible = false));
  const bounds = roots.reduce((box, root) => box.expandByObject(root), new THREE.Box3());
  const midZ = (bounds.min.z + bounds.max.z) / 2;
  const half = width / 2000;
  const nose = length / 2000;
  // The elevations are drawn upwards from the road, so the road line sits at this distance.
  const flank = half + gap + height / 1000;
  const face = nose + gap + height / 1000;
  const [long, wide, tall] = [4.7, 2.3, 1.5];
  const mid = tall / 2 - 0.04;
  place(view([0, 1, 0], [0, 0, -1], [wide, long], [0, 0.6, midZ]), 0, midZ, 0);
  place(view([1, 0, 0], [0, 1, 0], [long, tall], [0, mid, midZ]), flank - mid, midZ, -Math.PI / 2);
  place(view([-1, 0, 0], [0, 1, 0], [long, tall], [0, mid, midZ]), -flank + mid, midZ, Math.PI / 2);
  place(view([0, 0, 1], [0, 1, 0], [wide, tall], [0, mid, 0]), 0, midZ + face - mid, 0);
  place(view([0, 0, -1], [0, 1, 0], [wide, tall], [0, mid, 0]), 0, midZ - face + mid, Math.PI);
  edges.dispose();
  others.forEach((child) => (child.visible = true));

  // Lines and lettering, in metres from the middle of the sheet.
  const line = (from: [number, number], to: [number, number], weight = 0.004, dash: number[] = []) => {
    ink.lineWidth = weight;
    ink.setLineDash(dash);
    ink.beginPath();
    ink.moveTo(...from);
    ink.lineTo(...to);
    ink.stroke();
    ink.setLineDash([]);
  };
  const text = (value: string, x: number, y: number, turn = 0) => {
    ink.save();
    ink.translate(x, y);
    ink.rotate(turn);
    ink.fillStyle = '#000';
    ink.fillRect(-0.37, -0.095, 0.74, 0.19);
    ink.fillStyle = '#fff';
    // Glyphs a few hundredths of a unit tall lose their hinting; draw them large.
    ink.scale(0.00115, 0.00115);
    ink.font = `${planFont}, ui-monospace, monospace`;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillText(value, 0, 0);
    ink.restore();
  };
  const tick = (x: number, y: number) => line([x - 0.035, y + 0.035], [x + 0.035, y - 0.035], 0.008);
  const along = (x: number, from: number, to: number, millimetres: number) => {
    line([x, from], [x, to]);
    tick(x, from);
    tick(x, to);
    text(`${millimetres.toLocaleString('en-GB')} mm`, x, (from + to) / 2, -Math.PI / 2);
  };
  const across = (y: number, from: number, to: number, millimetres: number) => {
    line([from, y], [to, y]);
    tick(from, y);
    tick(to, y);
    text(`${millimetres.toLocaleString('en-GB')} mm`, (from + to) / 2, y);
  };
  const centre = [0.16, 0.03, 0.02, 0.03];
  line([0, midZ - face - 0.1], [0, midZ + face + 0.1], 0.004, centre);
  // Road lines under the elevations.
  for (const side of [1, -1]) {
    line([side * flank, midZ - nose - 0.2], [side * flank, midZ + nose + 0.2], 0.006);
    line([-half - 0.2, midZ + side * face], [half + 0.2, midZ + side * face], 0.006);
  }
  // The axles come from the model, a published wheelbase apart.
  const axle = wheelbase / 2000;
  const wheels = { front: new THREE.Box3(), rear: new THREE.Box3() };
  roots.forEach((root) =>
    root.traverse((object) => {
      if (/^wheel-[fr][lr]$/.test(object.name))
        wheels[object.name[6] === 'f' ? 'front' : 'rear'].expandByObject(object);
    }),
  );
  const centres = Object.values(wheels).map((box) => (box.isEmpty() ? 0 : (box.min.z + box.max.z) / 2));
  const middle = (centres[0] + centres[1]) / 2;
  const [front, rear] = [middle + axle, middle - axle];
  for (const z of [front, rear]) {
    line([-half - 0.16, z], [half + 0.16, z], 0.004, centre);
    line([flank - 0.62, z], [flank + 0.3, z], 0.003, centre);
  }
  along(flank + 0.24, rear, front, wheelbase);
  for (const z of [midZ - nose, midZ + nose]) line([flank + 0.05, z], [flank + 0.56, z], 0.003);
  along(flank + 0.5, midZ - nose, midZ + nose, length);
  for (const x of [-half, half]) line([x, midZ + face + 0.05], [x, midZ + face + 0.36], 0.003);
  across(midZ + face + 0.28, -half, half, width);
  const roof = midZ + face - height / 1000;
  for (const y of [roof, midZ + face]) line([half + 0.06, y], [half + 0.4, y], 0.003);
  along(half + 0.32, roof, midZ + face, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return { texture, size: sheet };
}
