import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, DoubleSide, Mesh, Raycaster, Vector3 } from 'three';
import { test } from 'vite-plus/test';
import { brakeAssembly } from '../book/13-brakes-and-stability-systems/diagrams/brake-explorer/model';
import brakeScene from '../book/13-brakes-and-stability-systems/diagrams/brake-explorer/scene.json';
import { createAssembly as steeringAssembly } from '../book/12-steering-wheels-and-tyres/diagrams/steering-explorer/model';
import { createAssembly as manualAssembly } from '../book/08-manual-transmission-and-clutch/diagrams/manual-explorer/model';
import { createAssembly as audioAssembly } from '../book/17-audio-navigation-and-communication/diagrams/audio-explorer/model';
import { referenceCar } from '../interactive/models/reference-car';
import { inspectionBounds } from '../interactive/three/component-explorer';
import { disposeObject } from '../interactive/three/scene';
import { modelPart } from './model-helpers';

test('front calipers trail their axle while the rear proxies remain on the leading side', () => {
  const brake = brakeAssembly(),
    car = referenceCar();
  try {
    brake.updateMatrixWorld(true);
    car.updateMatrixWorld(true);
    for (const name of ['caliper', 'inner-pad', 'outer-pad', 'pistons', 'pad-retainers']) {
      const part = modelPart(brake, name);
      assert.ok(part.matrixWorld.determinant() > 0, `${name} avoids reflected negative scale`);
      assert.ok(new Box3().setFromObject(part).getCenter(new Vector3()).z < 0, name);
      const spec = brakeScene.parts.find((entry) => entry.name === name)!;
      assert.ok(spec.offset[2] <= 0, `${name} explodes away from the disc rather than through it`);
    }
    for (const side of ['l', 'r']) {
      for (const [axle, centre, direction] of [
        ['f', 1.2075, -1],
        ['r', -1.2075, 1],
      ] as const) {
        const proxy = modelPart(car, `brake-${axle}${side}`);
        const z = new Box3().setFromObject(proxy.children[1]).getCenter(new Vector3()).z;
        assert.ok((z - centre) * direction > 0);
      }
    }
  } finally {
    disposeObject(brake);
    disposeObject(car);
  }
});

test('the raised disc hat and hub have aligned open wheel-bolt apertures', () => {
  const brake = brakeAssembly();
  try {
    brake.updateMatrixWorld(true);
    const hat = modelPart(brake, 'hat-mounting-face');
    const hub = modelPart(brake, 'hub');
    assert.ok(new Box3().setFromObject(hat).min.x > 0.014);
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5;
      const ray = new Raycaster(
        new Vector3(1, Math.cos(angle) * 0.065, Math.sin(angle) * 0.065),
        new Vector3(-1, 0, 0),
      );
      assert.equal(ray.intersectObject(hat).length, 0, `hat hole ${i}`);
      // The flange is pierced; the smaller hub barrel cannot fill its bolt circle.
      assert.equal(ray.intersectObject(hub, true).length, 0, `hub hole ${i}`);
    }
    const solid = new Raycaster(new Vector3(1, 0.053, 0), new Vector3(-1, 0, 0));
    assert.ok(solid.intersectObject(hat).length > 0, 'Material between bore and outer skirt');
  } finally {
    disposeObject(brake);
  }
});

test('the tyre has two hollow sidewalls instead of a solid torus across the air cavity', () => {
  const model = steeringAssembly();
  try {
    model.updateMatrixWorld(true);
    const tyre = modelPart(model, 'tyre');
    const origin = tyre.localToWorld(new Vector3(1, 0.27, 0));
    const casing = modelPart(tyre, 'hollow-tyre-casing') as Mesh;
    // Count entries and exits, including back faces; this is a geometry test.
    for (const material of [casing.material].flat()) material.side = DoubleSide;
    const hits = new Raycaster(origin, new Vector3(-1, 0, 0)).intersectObject(casing);
    const crossings = new Set(hits.map((hit) => hit.point.x.toFixed(5)));
    assert.equal(crossings.size, 4, 'Inner and outer skin of both sidewalls');
  } finally {
    disposeObject(model);
  }
});

test('pedal inspection keeps the pressure pipe while sizing the local hardware', () => {
  const model = manualAssembly();
  try {
    const pedal = modelPart(model, 'pedal-hydraulics');
    const complete = new Box3().setFromObject(pedal).getSize(new Vector3());
    const inspected = inspectionBounds(pedal).getSize(new Vector3());
    assert.ok(complete.z > 2, 'Rearward hydraulic pipe retained');
    assert.ok(inspected.z < 0.4 && inspected.y > 0.45, 'Pedal and master remain readable');
  } finally {
    disposeObject(model);
  }
});

test('speaker diaphragms remain visible from the cabin-facing side of the cutaway', () => {
  const model = audioAssembly();
  try {
    let count = 0;
    model.traverse((object) => {
      if (object.name !== 'diaphragm-section') return;
      assert.ok(object instanceof Mesh);
      object.updateWorldMatrix(true, true);
      const indices = object.geometry.index!;
      const offset = Math.floor(indices.count / 9) * 3;
      const triangle = [0, 1, 2].map((i) =>
        new Vector3()
          .fromBufferAttribute(object.geometry.attributes.position, indices.getX(offset + i))
          .applyMatrix4(object.matrixWorld),
      );
      const point = triangle[0].clone().add(triangle[1]).add(triangle[2]).divideScalar(3);
      const normal = triangle[1].clone().sub(triangle[0]).cross(triangle[2].clone().sub(triangle[0])).normalize();
      for (const side of [-1, 1]) {
        const origin = point.clone().addScaledVector(normal, 0.01 * side);
        const hits: ReturnType<Raycaster['intersectObject']> = new Raycaster(
          origin,
          normal.clone().multiplyScalar(-side),
        ).intersectObject(object);
        assert.ok(hits.length > 0 && hits[0].distance < 0.02, 'Visible from both sides of the thin diaphragm');
      }
      count++;
    });
    assert.equal(count, 4);
  } finally {
    disposeObject(model);
  }
});

test('narrow oil-pump SVGs track per-state piston/spring anchors and drop clipped source leaders', async () => {
  const [more, less] = await Promise.all([
    readFile(
      new URL('../book/07-lubrication-cooling-and-exhaust/images/oil-overlap-narrow-0.svg', import.meta.url),
      'utf8',
    ),
    readFile(
      new URL('../book/07-lubrication-cooling-and-exhaust/images/oil-overlap-narrow-1.svg', import.meta.url),
      'utf8',
    ),
  ]);
  for (const svg of [more, less]) {
    assert.doesNotMatch(svg, /M91 302L|M681 258L|M363 161V183|M37 169H100L134 218/);
  }
  assert.match(more, /M35 200L106\.6 174\.8M295 122L279\.3 186\.4/);
  assert.match(less, /M35 200L144\.0 174\.8M295 122L298\.0 186\.4/);
});
