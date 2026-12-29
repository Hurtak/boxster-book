import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  Box3,
  Mesh,
  Object3DEventMap,
  Raycaster,
  Vector3,
  type BufferGeometry,
  type Matrix4,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { test } from 'vite-plus/test';
import { brakeAssembly } from '../book/13-brakes-and-stability-systems/diagrams/brake-explorer/model.ts';
import brakeScene from '../book/13-brakes-and-stability-systems/diagrams/brake-explorer/scene.json';
import { createAssembly as roofAssembly } from '../book/14-roof-glass-seals-and-drainage/diagrams/roof-explorer/model.ts';
import { group } from '../interactive/models/geometry.ts';
import { referenceCar as buildCar } from '../interactive/models/reference-car.ts';
import { hoseEnd } from '../interactive/models/boxster/brake.ts';
import { tailpipe } from '../interactive/models/boxster/exhaust.ts';
import { windscreenPoint } from '../interactive/models/boxster/windscreen.ts';
import { installAssembly } from '../interactive/three/installed-assembly.ts';
import { disposeObject } from '../interactive/three/scene.ts';
import type { AssemblyModule } from '../interactive/types';
import { modelPart } from './model-helpers';
// The car takes seconds to build, so each test gets a copy of the same one.
let built: Object3D | undefined;
const referenceCar = () => (built ??= buildCar()).clone(true);
const explorers: AssemblyModule[] = [];
for (const chapter of (await readdir('book')).sort()) {
  for (const diagram of await readdir(`book/${chapter}/diagrams`).catch(() => [])) {
    const file = resolve('book', chapter, 'diagrams', diagram, 'model.ts');
    if (!(await readFile(file, 'utf8').catch(() => '')).includes('export function createAssembly')) continue;
    explorers.push(await import(pathToFileURL(file).href));
  }
}
/** The brake tour mounts its model itself, with room in it for the rest of the brake system. */
const brakeTour = {
  config: brakeScene.installation,
  createAssembly: () => {
    const brake = brakeAssembly();
    brake.position.set(0.76, 0.329, 1.2075);
    group('brake-system', brake);
    return brake;
  },
};
function vertices(root: Object3D) {
  root.updateWorldMatrix(true, true);
  const points: Vector3[] = [];
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const positions = object.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++)
      points.push(new Vector3().fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld));
  });
  return points;
}
function sameSurface(
  actual: Object3D<Object3DEventMap> | undefined,
  expected: Object3D<Object3DEventMap> | undefined,
  label: string,
) {
  assert.ok(actual && expected, label);
  const a = vertices(actual),
    b = vertices(expected);
  assert.equal(a.length, b.length, `${label}: same tessellation`);
  a.forEach((point, i) => assert.ok(point.distanceTo(b[i]) < 1e-6, `${label}: vertex ${i}`));
}
test('the roof header uses the car windscreen frame, in the same installed coordinates', () => {
  const car = referenceCar(),
    roof = roofAssembly();
  try {
    const carFrame = modelPart(car, 'windscreen-frame');
    const header = modelPart(modelPart(roof, 'header'), 'windscreen-frame');
    assert.ok(carFrame && header, 'Both views must use the complete named windscreen frame');
    const actual = new Box3().setFromObject(header),
      expected = new Box3().setFromObject(carFrame);
    assert.ok(actual.min.distanceTo(expected.min) < 1e-6);
    assert.ok(actual.max.distanceTo(expected.max) < 1e-6);
    const top = new Vector3(...windscreenPoint(0.5, 1));
    assert.ok(actual.containsPoint(top), 'Header must meet the top of the car windscreen');
  } finally {
    disposeObject(car);
    disposeObject(roof);
  }
});
test('visible frames, seats, controls, glass and road wheel match the shared car vertex for vertex', () => {
  const car = referenceCar();
  const bindings = {
    'body-explorer': [['windscreen-frame', 'windscreen-frame']],
    'roof-explorer': [['header', 'windscreen-frame']],
    'cabin-explorer': [['seat-upholstery', 'driver-seat']],
    'steering-explorer': [['column', 'tan-steering-wheel']],
    'manual-explorer': [['selector', 'gear-lever']],
    'audio-explorer': [
      ['head-unit', 'radio-unit'],
      ['windscreen-aerial', 'curved-windscreen'],
    ],
    'suspension-explorer': [['wheel', 'wheel-fl']],
    'protection-explorer': [
      ['windscreen-frame', 'windscreen-frame'],
      ['front-modules', 'tan-steering-wheel'],
      ['seats', 'driver-seat'],
      ['seats', 'passenger-seat'],
    ],
  };
  try {
    for (const { config, createAssembly } of explorers) {
      const model = createAssembly();
      try {
        for (const [part, name] of bindings[
          config.id as
            | 'body-explorer'
            | 'roof-explorer'
            | 'cabin-explorer'
            | 'steering-explorer'
            | 'manual-explorer'
            | 'audio-explorer'
            | 'suspension-explorer'
            | 'protection-explorer'
        ] ?? []) {
          const owner = modelPart(model, part);
          const actual =
            owner.children.find((child) => child.name === name) ??
            (config.id === 'suspension-explorer' ? modelPart(owner, 'road-wheel') : modelPart(owner, name));
          sameSurface(actual, modelPart(car, name), `${config.id}/${name}`);
        }
      } finally {
        disposeObject(model);
      }
    }
  } finally {
    disposeObject(car);
  }
});
test('the brake wheel is the actual car wheel at the front-left axle, with no duplicate context brake', () => {
  const car = referenceCar(),
    brake = brakeTour.createAssembly();
  try {
    sameSurface(modelPart(brake, 'wheel'), modelPart(car, 'wheel-fl'), 'Brake wheel fits actual axle');
    const cleanup = installAssembly(car, brakeTour.config, brake);
    try {
      assert.equal(car.getObjectByName('wheel-fl'), undefined);
      assert.equal(car.getObjectByName('brake-fl'), undefined);
    } finally {
      cleanup();
    }
  } finally {
    disposeObject(car);
    disposeObject(brake);
  }
});
test('each line of the brakes ends where the hose at its wheel begins', () => {
  const car = referenceCar(),
    brake = brakeTour.createAssembly();
  try {
    const lines = vertices(modelPart(car, 'hydraulics'));
    for (const [axle, z] of [
      ['front', 1.2075],
      ['rear', -1.2075],
    ] as const)
      for (const side of [1, -1] as const) {
        const name = `brake-${axle[0]}${side > 0 ? 'l' : 'r'}`;
        const end = new Vector3(side * 0.76, 0.329, z).add(new Vector3(...hoseEnd(side, axle)));
        const hoses = [vertices(modelPart(car, name))];
        // The tour shows this one in detail instead.
        if (name === 'brake-fl') hoses.push(vertices(modelPart(brake, 'brake-hose')));
        for (const points of [lines, ...hoses])
          assert.ok(
            points.some((point) => point.distanceTo(end) < 0.012),
            `${name}: line and hose meet`,
          );
      }
  } finally {
    disposeObject(car);
    disposeObject(brake);
  }
});
test('the roof bows remain under the cloth and an invalid replacement cannot partly strip the car', () => {
  const roof = roofAssembly(),
    car = referenceCar();
  try {
    const cloth = new Box3().setFromObject(modelPart(roof, 'covering'));
    const frame = new Box3().setFromObject(modelPart(roof, 'roof-frame'));
    assert.ok(frame.max.y <= cloth.max.y, 'No supporting bow protrudes through the roof crown');
    const wheel = modelPart(car, 'wheel-fl');
    assert.throws(
      () => installAssembly(car, { id: 'invalid', hideCarParts: ['wheel-fl', 'nonexistent'] }),
      /missing car replacement target/,
    );
    assert.equal(modelPart(car, 'wheel-fl'), wheel);
  } finally {
    disposeObject(car);
    disposeObject(roof);
  }
});
test('every shipped-car replacement resolves and reused parts retain their exact installed world geometry', async () => {
  const bytes = await readFile('interactive/models/reference-car.glb');
  const { scene: original } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  assert.equal(explorers.length, 14);
  try {
    for (const { config, createAssembly } of [...explorers, brakeTour]) {
      const car = original.clone(true),
        model = createAssembly();
      const positions = model.children.map((object) => [object, object.position.clone()] as const);
      const sources = Object.entries(config.reuseCarParts ?? {}).flatMap(([part, names]) =>
        names.map((name: string) => {
          const object = modelPart(car, name);
          assert.ok(object, `${config.id}/${name}: source survived GLB export`);
          object.updateWorldMatrix(true, true);
          const meshes: { mesh: Mesh; geometry: BufferGeometry; matrix: Matrix4 }[] = [];
          object.traverse((mesh) => {
            if (mesh instanceof Mesh) meshes.push({ mesh, geometry: mesh.geometry, matrix: mesh.matrixWorld.clone() });
          });
          return { part, name, object, meshes };
        }),
      );
      const cleanup = installAssembly(car, config, model);
      try {
        for (const name of config.hideCarParts ?? [])
          assert.equal(car.getObjectByName(name), undefined, `${config.id}/${name}: no duplicate context geometry`);
        for (const { part, name, object, meshes } of sources) {
          assert.equal(car.getObjectByName(name), undefined);
          assert.equal(modelPart(modelPart(model, part), name), object, 'Same object, not an approximate replacement');
          object.updateWorldMatrix(true, true);
          for (const { mesh, geometry, matrix } of meshes) {
            assert.equal(mesh.geometry, geometry, 'Preserve actual source surface');
            matrix.elements.forEach((value: number, i: number) =>
              assert.ok(
                Math.abs(value - mesh.matrixWorld.elements[i]) < 1e-6,
                `${config.id}/${name}: installation moved a surface`,
              ),
            );
          }
        }
        for (const [object, position] of positions)
          assert.ok(object.position.equals(position), `${config.id}: fitting must not move the assembly root`);
      } finally {
        cleanup();
        disposeObject(car);
        disposeObject(model);
      }
    }
  } finally {
    disposeObject(original);
  }
});
test('the twin sports tailpipe keeps its measured size, clears the bumper and joins both silencers', () => {
  const car = referenceCar();
  const model = explorers.find(({ config }) => config.id === 'fluids-explorer')!.createAssembly();
  try {
    const [, y, z] = tailpipe.centre;
    const tips = [1, -1].map((side) => modelPart(car, `sports-tailpipe-${side}`));
    const [left, right] = tips.map((tip) => new Box3().setFromPoints(vertices(tip)));
    for (const { min, max } of [left, right])
      assert.ok(Math.abs(max.x - min.x - 0.088) < 0.0005, 'Each tip is 88 mm across');
    assert.ok(Math.abs(left.max.x - right.max.x - 0.0974) < 0.0005, 'The axes are 97.4 mm apart');

    const around = ['body-shell', 'underbody', 'exhaust-panel', 'exhaust-opening-walls'];
    for (const name of around)
      for (const point of vertices(modelPart(car, name))) {
        const above = point.y - y;
        if (point.z < z - tailpipe.rake * above || point.z > left.max.z) continue;
        const gap = Math.hypot(Math.abs(point.x) - tailpipe.spacing, above) - 0.044;
        assert.ok(gap > 0.003, `${name} is ${(gap * 1000).toFixed(1)} mm from a tip at ${point.toArray().join(', ')}`);
      }

    const outlets = vertices(modelPart(model, 'exhaust-system'));
    for (const side of [-1, 1]) {
      const end = new Vector3(side * tailpipe.reach, y + tailpipe.cross[1], z + tailpipe.cross[2]);
      const joint = new Box3().setFromPoints(outlets.filter((point) => point.distanceTo(end) < 0.04));
      assert.ok(!joint.isEmpty(), 'A silencer outlet reaches each end of the cross pipe');
      assert.ok(joint.getCenter(new Vector3()).setX(end.x).distanceTo(end) < 0.003, 'The outlet and the pipe line up');
    }
  } finally {
    disposeObject(car);
    disposeObject(model);
  }
});
test('the front strut mount fits below the actual bonnet and wheel axes stay coaxial', () => {
  const car = referenceCar();
  const model = explorers.find(({ config }) => config.id === 'suspension-explorer')!.createAssembly();
  try {
    car.updateMatrixWorld(true);
    const hit = new Raycaster(new Vector3(0.57, 2, 1.15), new Vector3(0, -1, 0)).intersectObject(
      modelPart(car, 'body-shell'),
    )[0];
    assert.ok(hit);
    assert.ok(new Box3().setFromObject(modelPart(model, 'body-mounts')).max.y < hit.point.y);
    const wheel = new Box3().setFromObject(modelPart(model, 'wheel')).getCenter(new Vector3());
    assert.ok(wheel.distanceTo(new Vector3(0.76, 0.329, 1.2075)) < 0.002);
  } finally {
    disposeObject(car);
    disposeObject(model);
  }
});
test('the cabin inlet filter stays under the bonnet rather than appearing through it', () => {
  const car = referenceCar();
  const model = explorers.find(({ config }) => config.id === 'cabin-explorer')!.createAssembly();
  try {
    car.updateMatrixWorld(true);
    const blower = new Box3().setFromObject(modelPart(model, 'inlet-blower'));
    for (const x of [-0.13, 0.17])
      for (const z of [0.77, 0.95]) {
        // The bonnet ends at the cowl and the wiper spindles, which cover the rear of the filter.
        const hit = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0)).intersectObjects([
          modelPart(car, 'body-shell'),
          modelPart(car, 'windscreen-cowl'),
          modelPart(car, 'windscreen-fittings'),
        ])[0];
        assert.ok(hit && blower.max.y < hit.point.y, 'Filter must stay inside the surrounding body');
      }
  } finally {
    disposeObject(car);
    disposeObject(model);
  }
});
