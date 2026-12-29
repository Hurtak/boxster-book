import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { LookId } from './catalogue.ts';
import { pageTheme } from './choice.ts';
import { planFont } from './floor-plan.ts';
import { Links } from './links.ts';
import { change, Model } from './model.ts';
import { bakeOcclusion } from './occlusion.ts';
import { LookRenderer } from './renderer.ts';
import { Room } from './room.ts';
import { settings } from './settings.ts';

/** Samples that a picture at rest is refined with, and how many are enough on a slow computer. */
const SAMPLES = { usual: 32, slow: 8 };
/** How much closer a look shows the whole car. */
const closer = 0.3;
/** A layer the camera leaves out: links are drawn over the picture instead of in it. */
const UNSEEN = 1;

export interface Figure {
  host: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  car?: THREE.Object3D;
  /** The car's own groups. */
  groups: THREE.Object3D[];
  assembly: THREE.Object3D;
  /** The chapter's parts, and where each of them sits when it is installed. */
  installed: Map<THREE.Object3D, THREE.Vector3>;
  /** Those of them that can be seen through once the car is open. */
  ghosts: THREE.Object3D[];
  /** Dashed lines, each from one point to another. */
  links: THREE.Line[];
  /** How much of each group the figure shows. */
  presence: Map<THREE.Object3D, number>;
}

/** Prepares a figure's car and parts for being drawn in looks. Nothing on show changes yet. */
export async function prepareLooks(figure: Figure, signal: AbortSignal) {
  const { host, scene, camera, renderer, controls, links } = figure;
  if (!['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some((name) => renderer.extensions.has(name)))
    throw new Error('This browser cannot draw the figure in a look');
  const used: { dispose(): void }[] = [];
  const dispose = () => used.splice(0).forEach((item) => item.dispose());
  const room = new Room(renderer, scene);
  used.push(room);
  const model = new Model(figure, room.uniforms);
  used.push(model);
  const lines = new Links(links);
  used.push(lines);
  let picture: LookRenderer;
  let samples = SAMPLES.usual;
  try {
    const occlusion = await bakeOcclusion(renderer, model, signal);
    used.push(occlusion);
    // The floor plan is lettered in the book's own type, or else in whatever is there.
    await document.fonts.load(planFont).catch(() => {});
    signal.throwIfAborted();
    picture = new LookRenderer(renderer, scene, room, model, lines, occlusion.floor, occlusion.slow);
    used.push(picture);
    if (occlusion.slow) samples = SAMPLES.slow;
  } catch (error) {
    dispose();
    throw error;
  }

  let undo: (() => void)[] | undefined;
  let done = 0;

  const enter = () => {
    const lights = scene.children.filter((child) => child instanceof THREE.Light);
    undo = [
      change(scene, { background: null, environment: null, environmentIntensity: 1 }),
      change(renderer.shadowMap, { type: THREE.BasicShadowMap }),
      ...lights.map((light) => change(light, { visible: false })),
      ...links.map((link) => change(link.layers, { mask: 1 << UNSEEN })),
    ];
    model.enter();
    room.group.visible = true;
  };

  /** Brings the whole car closer and, because its nose comes nearest, a little higher. */
  const frame = (camera: THREE.PerspectiveCamera) => {
    const zoom = 1 + closer * THREE.MathUtils.smoothstep(model.carPresence(), 0, 0.08);
    const { x: width, y: height } = renderer.getSize(new THREE.Vector2());
    const shift = Math.round((zoom - 1) * height * 1.7) / 10;
    const { view } = camera;
    if (camera.zoom === zoom && view?.fullWidth === width && view.fullHeight === height && view.offsetY === shift)
      return;
    camera.zoom = zoom;
    camera.setViewOffset(width, height, 0, shift, width, height);
    // A finger keeps hold of the spot it drags.
    controls.panSpeed = 1 / zoom;
  };

  return {
    /** Draws the figure in this look from now on. */
    wear(id: LookId) {
      if (!undo) enter();
      const look = settings[id](pageTheme());
      picture.set(look);
      Object.assign(host.dataset, { look: id, tone: look.tone });
    },
    /** Hands the figure back as it was. */
    takeOff() {
      undo?.forEach((put) => put());
      undo = undefined;
      model.leave();
      room.leave();
      renderer.shadowMap.needsUpdate = true;
      camera.zoom = 1;
      camera.clearViewOffset();
      controls.panSpeed = 1;
      delete host.dataset.look;
      delete host.dataset.tone;
    },
    fade: (root: THREE.Object3D, amount: number) => model.fade(root, amount),
    /** Draws the next frame, of a new picture if anything has changed. True while the picture still gets better. */
    draw(changed: boolean, eye = camera, target = controls.target) {
      if (changed) {
        done = 0;
        frame(eye);
        eye.updateMatrixWorld();
        scene.updateMatrixWorld();
      }
      picture.draw(eye, target, done++);
      return done < samples;
    },
    dispose,
  };
}
export type LookStage = Awaited<ReturnType<typeof prepareLooks>>;
