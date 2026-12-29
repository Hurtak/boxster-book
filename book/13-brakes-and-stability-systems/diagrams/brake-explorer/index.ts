import * as THREE from 'three';
import { sampleTimeline, segment } from '../../../../interactive/math.ts';
import { group } from '../../../../interactive/models/geometry.ts';
import { ownMaterials } from '../../../../interactive/models/own-materials.ts';
import reference from '../../../../interactive/models/reference-car.glb';
import { installAssembly } from '../../../../interactive/three/installed-assembly.ts';
import { disposeObject, loadModel, scene3D } from '../../../../interactive/three/scene.ts';
import { initializeState, type DiagramContext } from '../../../../interactive/types';
import { assemblyTour, cameraPath, carLeft, coverLeft, stageAt } from '../../../../interactive/assembly-tour';
import assembly from './brake.glb';
import config from './scene.json';

const path = cameraPath(config.camera);

export async function mount(host: HTMLElement, { state: saved, signal, whenVisible }: DiagramContext) {
  const state = initializeState(saved, { progress: stageAt.xRay, part: 'disc', focusPart: false });
  state.progress ??= 0;
  state.part ??= 'disc';
  const tour = assemblyTour(host, {
    title: 'From the car to the front brake',
    note: '2010 2.9 layout with a photo-guided green and tan car. Selected parts are blue; the wheel is ghosted to expose the brake. Factory PET plates 602-000, 604-010 and 401-005 identify the parts. Mechanical geometry, pipe and wire routing, colours, clearances and exploded distances are illustrative.',
    texts: config.texts,
    parts: config.parts.map((part) => ({ ...part, description: part.text })),
    initialPart: 'disc',
    state,
    signal,
    onChange: (animate) => update(animate),
  });
  const { stage } = tour;
  stage.classList.add('diagram-stage-3d');
  let visualProgress = state.progress;
  let visualFocus = Number(state.focusPart);
  let paint = (_animate = false) => {};
  const update = (animate = false) => {
    const p = state.progress,
      exploded = segment(p, stageAt.closeUp, stageAt.exploded);
    tour.refresh();
    host.dataset.progress = String(p);
    host.dataset.exploded = exploded.toFixed(3);
    host.dataset.part = state.part;
    host.dataset.focusPart = String(state.focusPart);
    paint(animate);
  };
  update();
  host.dispatchEvent(new Event('diagram-layout'));
  await whenVisible;
  signal.throwIfAborted();
  const loaded = await Promise.allSettled([
    loadModel(reference, signal, import.meta.url),
    loadModel(assembly, signal, import.meta.url),
  ]);
  const failure = loaded.find((result) => result.status === 'rejected');
  if (failure) {
    loaded.filter((result) => result.status === 'fulfilled').forEach((result) => disposeObject(result.value));
    throw failure.reason;
  }
  const [car, brake] = loaded.map((result) => {
    if (result.status !== 'fulfilled') throw result.reason;
    return result.value;
  });
  let view;
  try {
    view = scene3D(stage, { signal });
  } catch (error) {
    disposeObject(car);
    disposeObject(brake);
    throw error;
  }
  brake.position.set(0.76, 0.329, 1.2075);
  // The brake lines and the other three brakes stay when the car around them turns into a ghost.
  const system = group('brake-system', brake.getObjectByName('disc')!.parent!);
  const disposeReplaced = installAssembly(car, config.installation, brake);
  signal.addEventListener('abort', disposeReplaced, { once: true });
  const wheelAxis = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.24, 0, 0), new THREE.Vector3(1.2, 0, 0)]),
    new THREE.LineDashedMaterial({
      color: '#7d9387',
      dashSize: 0.025,
      gapSize: 0.018,
      transparent: true,
    }),
  );
  wheelAxis.computeLineDistances();
  wheelAxis.position.copy(brake.position);
  const parts = config.parts.map((part) => {
    const object = brake.getObjectByName(part.name);
    if (!object) throw new Error(`Missing named model part: ${part.name}`);
    ownMaterials(object);
    return { ...part, object, initial: object.position.clone() };
  });
  const shown = view.show({
    car,
    assembly: brake,
    links: [wheelAxis],
    ghosts: [brake.getObjectByName('wheel')!],
  });
  paint = (animate) => {
    const startProgress = visualProgress;
    const startFocus = visualFocus;
    const startPosition = view.camera.position.clone();
    const startTarget = view.controls.target.clone();
    view.transition((amount, moveCamera) => {
      visualProgress = THREE.MathUtils.lerp(startProgress, state.progress, amount);
      visualFocus = THREE.MathUtils.lerp(startFocus, Number(state.focusPart), amount);
      const p = visualProgress;
      tour.follow(p);
      const pose = sampleTimeline(p, path);
      view.fade(car, carLeft(p));
      view.fade(system, 1 - segment(p, 35, 60));
      const exploded = segment(p, stageAt.closeUp, stageAt.exploded);
      wheelAxis.visible = exploded > 0 && visualFocus < 1;
      wheelAxis.material.opacity = exploded * 0.6;
      for (const part of parts) {
        part.object.position.copy(part.initial).addScaledVector(new THREE.Vector3(...part.offset), exploded);
        if (part.name === 'wheel') part.object.position.x += segment(p, stageAt.xRay, stageAt.closeUp) * 0.18;
        part.object.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          for (const material of [object.material].flat()) {
            if (material instanceof THREE.MeshStandardMaterial) {
              material.emissive.set(part.name === state.part ? '#123b78' : '#000000');
              material.emissiveIntensity = part.name === state.part ? 0.65 : 0;
            }
          }
        });
        const ghost = part.name === 'wheel' && state.part !== 'wheel' ? coverLeft(p) : 1;
        view.fade(part.object, THREE.MathUtils.lerp(ghost, part.name === state.part ? 1 : 0.08, visualFocus));
      }
      const selected = parts.find((part) => part.name === state.part)!;
      if (!moveCamera) return;
      const position = new THREE.Vector3(...pose.position);
      const target = new THREE.Vector3(...pose.target);
      if (state.focusPart) {
        brake.updateMatrixWorld(true);
        const sphere = new THREE.Box3().setFromObject(selected.object).getBoundingSphere(new THREE.Sphere());
        const vertical = THREE.MathUtils.degToRad(view.camera.fov / 2);
        const halfFov = Math.min(vertical, Math.atan(Math.tan(vertical) * view.camera.aspect));
        const distance = Math.max(0.35, (sphere.radius / Math.sin(halfFov)) * 1.25);
        const direction = position.clone().sub(target).normalize();
        target.copy(sphere.center);
        position.copy(sphere.center).addScaledVector(direction, distance);
      }
      if (amount === 1) {
        view.camera.position.copy(position);
        view.controls.target.copy(target);
      } else {
        view.camera.position.copy(startPosition).lerp(position, amount);
        view.controls.target.copy(startTarget).lerp(target, amount);
      }
      view.controls.update();
    }, animate);
  };
  update();
  await shown;
  return () => {
    view.dispose();
    disposeReplaced();
  };
}
