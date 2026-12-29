import * as THREE from 'three';
import { frameBounds, geometryCorners } from '../three/component-explorer.ts';
import type { LookId } from '../three/looks/catalogue.ts';
import { disposeObject, isRenderable, scene3D } from '../three/scene.ts';
import type { Camera, View } from './views.ts';

export const modes = {
  shaded: 'Shaded',
  clay: 'Clay',
  zebra: 'Zebra',
  normals: 'Normals',
  materials: 'Meshes',
  wire: 'Wireframe',
} as const;
export type Mode = keyof typeof modes;

export interface Cell {
  view: string | Camera;
  title?: string;
  // The one on show unless it names another; empty for the plain model.
  look?: LookId | '';
  // Part of a reference photograph, in its own pixels: left, top, width, height.
  crop?: [number, number, number, number];
  // 0 shows the model, 1 the photograph.
  photo?: number;
}
export interface Pick {
  path: string[];
  material: string;
  colour: string;
  point: number[];
  normal: number[];
}

const halfTan = (fov: number) => Math.tan(THREE.MathUtils.degToRad(fov / 2));
const degrees = (tangent: number) => THREE.MathUtils.radToDeg(2 * Math.atan(tangent));
// Lines of a look have a size on the page, so its pictures are drawn as wide as the book's figures.
const bookWidth = 656;

// Striped surroundings show whether reflections flow smoothly across a panel.
const zebra = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `varying vec3 facing; varying vec3 place;
    void main() {
      facing = mat3(modelMatrix) * normal;
      vec4 world = modelMatrix * vec4(position, 1.0);
      place = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `varying vec3 facing; varying vec3 place;
    void main() {
      vec3 n = normalize(facing) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 r = reflect(normalize(place - cameraPosition), n);
      float stripe = sin(atan(r.y, length(r.xz)) * 26.0);
      float edge = fwidth(stripe);
      gl_FragColor = vec4(vec3(mix(0.06, 0.94, smoothstep(-edge, edge, stripe))), 1.0);
    }`,
});
const overrides: Partial<Record<Mode, THREE.Material>> = {
  clay: new THREE.MeshStandardMaterial({ color: '#a9aeb0', roughness: 0.55, side: THREE.DoubleSide }),
  normals: new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }),
  wire: new THREE.MeshBasicMaterial({ color: '#17201b', wireframe: true }),
  zebra,
};

// Owns the renderer. It outlives the models on it, also when their sources are edited.
export function createStage(host: HTMLElement, photo: HTMLImageElement, sheet: HTMLCanvasElement) {
  const controller = new AbortController();
  let lens: Camera | null = null;
  const fit = (camera: THREE.PerspectiveCamera, { fov, photo: matched }: Camera) => {
    if (fov === undefined) return;
    // Keep the intended frame visible when the window is narrower than it.
    const frame = matched ? matched.size[0] / matched.size[1] : 1.5;
    camera.fov = degrees(halfTan(fov) * Math.max(1, frame / camera.aspect));
    camera.updateProjectionMatrix();
  };
  const view = scene3D(host, {
    signal: controller.signal,
    onResize: ({ camera }) => {
      if (lens) fit(camera, lens);
    },
  });
  const { scene, camera, controls, renderer } = view;
  controls.minDistance = 0.02;
  controls.maxDistance = 40;
  const defaultFov = 36;
  let model: THREE.Object3D | null = null;
  let mode: Mode = 'shaded';
  const highlight = new THREE.BoxHelper(new THREE.Object3D(), '#1b6a4c');
  highlight.visible = false;
  scene.add(highlight);
  const swapped = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  const bounds = () => {
    const box = new THREE.Box3();
    model?.updateMatrixWorld(true);
    model?.traverseVisible((object) => {
      if (object instanceof THREE.Mesh) box.expandByObject(object);
    });
    return box.isEmpty() ? new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1)) : box;
  };
  const place = (target: THREE.PerspectiveCamera, camera: Camera) => {
    target.position.fromArray(camera.position);
    target.up.set(0, 1, 0);
    target.lookAt(new THREE.Vector3().fromArray(camera.target));
    const roll = camera.roll ?? 0;
    // Tilting the up direction keeps the roll while the orbit controls run.
    target.up.set(-Math.sin(roll), Math.cos(roll), 0).applyQuaternion(target.quaternion);
    target.lookAt(new THREE.Vector3().fromArray(camera.target));
    target.fov = camera.fov ?? defaultFov;
    const distance = new THREE.Vector3()
      .fromArray(camera.position)
      .distanceTo(new THREE.Vector3().fromArray(camera.target));
    target.near = THREE.MathUtils.clamp(distance * 0.03, 0.002, 0.4);
    target.updateProjectionMatrix();
    fit(target, { ...camera, fov: target.fov });
  };
  const resolve = (choice: View, aspect: number): Camera => {
    if (choice.camera) return choice.camera;
    const { fov = defaultFov * 0.8 } = choice;
    const framing = new THREE.PerspectiveCamera(fov, aspect);
    const direction = new THREE.Vector3().fromArray(choice.direction ?? [-0.55, 0.45, 0.7]).normalize();
    const box = bounds();
    // The book's figures leave less room around a rounded car than around its box.
    const points = choice.fov && model ? geometryCorners(model) : undefined;
    const pose = frameBounds(box, framing, direction, 1.12, points);
    return { position: pose.position as Camera['position'], target: pose.target as Camera['target'], fov };
  };

  const applyMode = () => {
    for (const [mesh, material] of swapped) mesh.material = material;
    swapped.clear();
    scene.overrideMaterial = overrides[mode] ?? null;
    if (mode !== 'materials' || !model) return;
    let index = 0;
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      swapped.set(object, object.material);
      const colour = new THREE.Color().setHSL((index * 0.381966) % 1, 0.75, 0.42 + 0.12 * (index % 3));
      object.material = new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide });
      index++;
    });
  };
  const dispose = () => {
    applyMode();
    controller.abort();
  };

  return {
    view,
    // The parts of the model that a look treats differently: the car, and what a chapter is about.
    setModel(next: THREE.Object3D, figure: Parameters<typeof view.show>[0]) {
      for (const [mesh, material] of swapped) mesh.material = material;
      swapped.clear();
      highlight.visible = false;
      const previous = model;
      previous?.removeFromParent();
      model = next;
      scene.add(next);
      applyMode();
      void view.show(figure);
      // By now the look has let go of it as well.
      if (previous) disposeObject(previous);
      view.render();
    },
    setMode(next: Mode) {
      mode = next;
      applyMode();
      view.render();
    },
    look(choice: View) {
      const camera3 = resolve(choice, camera.aspect);
      lens = camera3;
      controls.target.fromArray(camera3.target);
      place(camera, camera3);
      controls.update();
      view.render();
    },
    pose(): Camera {
      return {
        position: camera.position.toArray(),
        target: controls.target.toArray(),
        fov: lens?.fov ?? defaultFov,
        roll: 0,
      };
    },
    // Leaving a photograph's camera drops its roll and exact framing.
    release() {
      if (lens) lens = { ...lens, photo: undefined, roll: 0 };
      camera.up.set(0, 1, 0);
    },
    outline(object: THREE.Object3D | null) {
      highlight.visible = Boolean(object);
      if (object) highlight.setFromObject(object);
      view.render();
    },
    pick(clientX: number, clientY: number): (Pick & { object: THREE.Object3D }) | null {
      if (!model) return null;
      const box = host.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2),
        camera,
      );
      const visible: THREE.Object3D[] = [];
      model.traverseVisible((object) => {
        if (object instanceof THREE.Mesh) visible.push(object);
      });
      const [hit] = ray.intersectObjects(visible, false);
      if (!hit) return null;
      const mesh = hit.object as THREE.Mesh;
      const path: string[] = [];
      for (let at: THREE.Object3D | null = mesh; at && at !== scene; at = at.parent) path.unshift(at.name || at.type);
      const material = [swapped.get(mesh) ?? mesh.material].flat()[0];
      const normal = (hit.normal ?? hit.face!.normal).clone().transformDirection(mesh.matrixWorld);
      const colour =
        'color' in material && material.color instanceof THREE.Color ? `#${material.color.getHexString()}` : '';
      return {
        object: mesh,
        path,
        material: material.name || material.type,
        colour,
        point: hit.point.toArray(),
        normal: normal.toArray(),
      };
    },
    // Renders any number of cameras into one image, optionally with their photographs.
    async drawSheet(
      cells: (Omit<Cell, 'view' | 'look'> & { view: View; look: LookId | '' })[],
      { columns = 3, width = host.clientWidth * devicePixelRatio, aspect = 1.5, blend = 0 } = {},
    ) {
      const count = Math.max(1, Math.min(columns, cells.length)),
        rows = Math.ceil(cells.length / count);
      const w = Math.floor(width / count),
        h = Math.round(w / aspect);
      sheet.width = w * count;
      sheet.height = h * rows;
      const context = sheet.getContext('2d')!;
      context.fillStyle = '#f2f4f7';
      context.fillRect(0, 0, sheet.width, sheet.height);
      context.imageSmoothingQuality = 'high';
      const size = renderer.getSize(new THREE.Vector2()),
        ratio = renderer.getPixelRatio(),
        outlined = highlight.visible;
      highlight.visible = false;
      const images = await Promise.all(
        cells.map(async ({ view: { camera: matched } }) => {
          if (!matched?.photo) return null;
          const image = new Image();
          image.src = matched.photo.file;
          await image.decode();
          return image;
        }),
      );
      for (const [i, { view: choice, look, title, crop, photo: amount = blend }] of cells.entries()) {
        const left = (i % count) * w,
          top = Math.floor(i / count) * h;
        const across = look ? bookWidth : w;
        // As sharp as on a dense screen.
        renderer.setPixelRatio(look ? Math.max(2, w / across) : 1);
        renderer.setSize(across, Math.round(across / aspect), false);
        const paint = async () => {
          const target = new THREE.Vector3().fromArray(resolve(choice, aspect).target);
          await view.look!.portrait(look || undefined, eye, target);
          context.drawImage(renderer.domElement, left, top, w, h);
        };
        const eye = new THREE.PerspectiveCamera(defaultFov, aspect, 0.01, 60);
        const image = images[i];
        if (image) {
          const [photoWidth, photoHeight] = choice.camera!.photo!.size;
          eye.aspect = photoWidth / photoHeight;
          const [x, y, across, down] = crop ?? [0, 0, photoWidth, photoHeight];
          // Grow the crop to the cell's shape instead of stretching it.
          const fullWidth = Math.max(across, down * aspect),
            fullHeight = fullWidth / aspect;
          const x0 = x - (fullWidth - across) / 2,
            y0 = y - (fullHeight - down) / 2;
          eye.setViewOffset(photoWidth, photoHeight, x0, y0, fullWidth, fullHeight);
          place(eye, resolve(choice, aspect));
          eye.fov = choice.camera!.fov!;
          eye.updateProjectionMatrix();
          await paint();
          if (amount > 0) {
            context.save();
            context.beginPath();
            context.rect(left, top, w, h);
            context.clip();
            context.globalAlpha = amount;
            const k = w / fullWidth;
            context.drawImage(image, left - x0 * k, top - y0 * k, photoWidth * k, photoHeight * k);
            context.restore();
          }
        } else {
          place(eye, resolve(choice, aspect));
          await paint();
        }
        context.font = `${Math.round(11 * devicePixelRatio)}px ui-monospace, monospace`;
        const label = title ?? choice.title;
        const high = 16 * devicePixelRatio;
        context.fillStyle = '#f2f4f7';
        context.fillRect(left, top, context.measureText(label).width + high, high * 1.4);
        context.fillStyle = '#17201b';
        context.fillText(label, left + high / 2, top + high);
      }
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      highlight.visible = outlined;
      await view.look?.follow();
      view.render();
      return { columns: count, rows };
    },
    statistics() {
      let vertices = 0,
        triangles = 0,
        meshes = 0;
      const materials = new Set<THREE.Material>();
      model?.traverse((object) => {
        if (!isRenderable(object)) return;
        meshes++;
        [object.material].flat().forEach((material) => materials.add(material));
        const { position } = object.geometry.attributes;
        vertices += position.count;
        triangles += (object.geometry.index?.count ?? position.count) / 3;
      });
      const size = bounds().getSize(new THREE.Vector3());
      return { vertices, triangles: Math.round(triangles), meshes, materials: materials.size, size: size.toArray() };
    },
    showPhoto(source: string | undefined, amount: number) {
      photo.hidden = !source || amount === 0;
      if (source && photo.getAttribute('src') !== source) photo.src = source;
      photo.style.opacity = String(amount);
    },
    dispose,
  };
}
