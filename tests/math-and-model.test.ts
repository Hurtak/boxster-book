import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { test } from 'vite-plus/test';
import { calculateManualRatio } from '../book/08-manual-transmission-and-clutch/diagrams/manual-ratio-explorer/index.ts';
import {
  differentialSpeeds,
  openDifferentialTorque,
} from '../book/10-differential-driveshafts-and-mounts/diagrams/drivetrain-open-differential/model.ts';
import { gripBudget } from '../book/12-steering-wheels-and-tyres/diagrams/tyre-grip-budget/index.ts';
import { cameraPath } from '../interactive/assembly-tour.ts';
import { kineticEnergy, sampleTimeline } from '../interactive/math.ts';
import { seatCentre } from '../interactive/models/boxster/seats.ts';
import type { Lamp, SurfaceKind } from '../interactive/models/boxster/surfaces.ts';
import { modelPart } from './model-helpers';
test('the tyre force envelope shares capacity and distinguishes requests beyond the limit', () => {
  assert.deepEqual(gripBudget(60, 80, 100), { resultant: 100, remainingLateral: 80, within: true });
  assert.equal(gripBudget(60, 90, 100).within, false);
  assert.equal(gripBudget(100, 0, 100).within, true);
  assert.equal(gripBudget(120, 0, 100).remainingLateral, 0);
  assert.equal(gripBudget(60, 60, 70).within, false);
  let previous = Infinity;
  for (let force = 0; force <= 120; force++) {
    const result = gripBudget(force, 0, 100);
    assert.ok(result.remainingLateral <= previous);
    assert.ok(Number.isFinite(result.resultant + result.remainingLateral));
    previous = result.remainingLateral;
  }
  for (const args of [
    [-1, 0, 100],
    [0, NaN, 100],
    [0, 0, 0],
    [0, 0, Infinity],
  ] as const) {
    assert.throws(() => gripBudget(args[0], args[1], args[2]), RangeError);
  }
});
const config = JSON.parse(
  await readFile(
    new URL('../book/13-brakes-and-stability-systems/diagrams/brake-explorer/scene.json', import.meta.url),
    'utf8',
  ),
);
test('ideal gearing conserves rotational power and the open differential respects speed and grip constraints', () => {
  const first = calculateManualRatio(1, 3000, 200);
  const sixth = calculateManualRatio(6, 3000, 200);
  assert.ok(first.axleTorqueNm > sixth.axleTorqueNm);
  assert.ok(first.wheelRpm < sixth.wheelRpm);
  for (let gear = 1; gear <= 6; gear++) {
    const result = calculateManualRatio(gear, 3000, 200);
    assert.ok(Math.abs(result.axleTorqueNm * result.wheelRpm - 200 * 3000) < 1e-8);
  }
  for (const difference of [-100, -20, 0, 20, 100]) {
    const speeds = differentialSpeeds(300, difference);
    assert.equal((speeds.leftRpm + speeds.rightRpm) / 2, 300);
  }
  assert.deepEqual(openDifferentialTorque(800, 100), { eachNm: 100, totalNm: 200, unusedNm: 600 });
  assert.deepEqual(openDifferentialTorque(800, 600), { eachNm: 400, totalNm: 800, unusedNm: 0 });
  assert.equal(openDifferentialTorque(800, 0).totalNm, 0);
});
test('the energy example uses SI units, speed squared and total mass', () => {
  const reference = kineticEnergy(1400, 100);
  assert.ok(Math.abs(reference - 540.12345679) < 1e-6);
  assert.equal(kineticEnergy(1400, 200), reference * 4);
  assert.equal(kineticEnergy(2800, 100), reference * 2);
  assert.equal(kineticEnergy(1400, 0), 0);
  for (const [mass, speed] of [
    [0, 100],
    [1400, -1],
    [NaN, 100],
    [1400, Infinity],
  ] as const) {
    assert.throws(() => kineticEnergy(mass, speed), RangeError);
  }
});
test('the camera follows authored positions and stops at the ends of the timeline', () => {
  const camera = cameraPath(config.camera);
  for (const frame of camera) {
    const sampled = sampleTimeline(frame.at, camera);
    for (const key of ['position', 'target'] as const)
      sampled[key].forEach((number, i) => assert.ok(Math.abs(number - frame[key][i]) < 1e-12));
  }
  assert.deepEqual(sampleTimeline(-1, camera), sampleTimeline(0, camera));
  assert.deepEqual(sampleTimeline(101, camera), sampleTimeline(100, camera));
  const middle = sampleTimeline(15, camera);
  for (const key of ['position', 'target'] as const)
    middle[key].forEach((number, i) =>
      assert.ok(Math.abs(number - (camera[0][key][i] + camera[1][key][i]) / 2) < 1e-12),
    );
});
test('the actual shipped GLB has the named parts and the stated front-disc envelope', async () => {
  const source = await readFile(
    new URL('../book/13-brakes-and-stability-systems/diagrams/brake-explorer/brake.glb', import.meta.url),
  );
  const buffer = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(buffer, '');
  const { parts } = config;
  for (const { name } of parts) assert.ok(modelPart(scene, name), `Missing ${name}`);
  // The hat stands proud of the friction ring; 28 mm describes the two
  // braking faces and ventilation gap, not the complete disc's axial height.
  const friction = new Box3().setFromObject(modelPart(scene, 'inner-friction-ring'));
  friction.union(new Box3().setFromObject(modelPart(scene, 'outer-friction-ring')));
  const dimensions = friction.getSize(new Vector3());
  for (const [axis, metres] of [
    ['x', 0.028],
    ['y', 0.318],
    ['z', 0.318],
  ] as const) {
    assert.ok(Math.abs(dimensions[axis] - metres) < 1e-6, `${axis}: ${dimensions[axis]}`);
  }
  assert.equal(modelPart(scene, 'pistons').children.length, 4);
  assert.equal(modelPart(scene, 'front-brake-assembly').userData.units, 'metres');
});
test('the photo-guided car keeps the complete book interface and valid detailed geometry', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  for (const name of [
    'body',
    'interior',
    'chassis',
    'engine',
    'gearbox',
    'hydraulics',
    'wheel-fl',
    'wheel-fr',
    'wheel-rl',
    'wheel-rr',
    'brake-fl',
    'brake-fr',
    'brake-rl',
    'brake-rr',
    'driver-seat',
    'passenger-seat',
    'curved-windscreen',
  ]) {
    assert.ok(modelPart(scene, name), `Missing ${name}`);
  }
  let vertices = 0;
  let paint: MeshStandardMaterial | undefined, tan: MeshStandardMaterial | undefined;
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const position = object.geometry.attributes.position,
      normal = object.geometry.attributes.normal;
    vertices += position.count;
    for (let i = 0; i < position.count; i++) {
      assert.ok(
        Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)),
        `Invalid vertex in ${object.name}`,
      );
      if (normal)
        assert.ok(
          Number.isFinite(normal.getX(i) + normal.getY(i) + normal.getZ(i)),
          `Invalid normal in ${object.name}`,
        );
    }
    for (const surface of [object.material].flat()) {
      if (!(surface instanceof MeshStandardMaterial)) continue;
      if (surface.name.startsWith('Deep metallic green')) paint = surface;
      if (surface.name.startsWith('Tan leather')) tan = surface;
    }
  });
  assert.ok(vertices > 100000, 'The shipped asset should retain its detailed geometry');
  assert.ok(source.length < 16 * 1024 * 1024, 'Keep the model practical for the web edition');
  assert.ok(paint && paint.color.g > paint.color.r * 1.5 && paint.color.g > paint.color.b);
  assert.ok(tan && tan.color.r > tan.color.g && tan.color.g > tan.color.b);
  for (const [part, name] of [
    ['wheel-fl', 'Boxster S II silver'],
    ['wheel-fr', 'Boxster S II silver'],
    ['wheel-rl', 'Boxster S II silver'],
    ['wheel-rr', 'Boxster S II silver'],
    ['side-inlet-details-1', 'Side intake satin silver'],
    ['side-inlet-details--1', 'Side intake satin silver'],
  ]) {
    let found = false;
    modelPart(scene, part).traverse((object) => {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;
      if (object.material.name !== name) return;
      assert.equal(object.material.color.getHexString(), '8f969c', `${part} matches the darker silver finish`);
      assert.equal(object.material.metalness, 0.58, part);
      assert.equal(object.material.roughness, 0.36, part);
      found = true;
    });
    assert.ok(found, `${part} retains the satin silver material`);
  }
  const dimensions = new Box3().setFromObject(scene).getSize(new Vector3());
  assert.ok(
    dimensions.x > 1.8 &&
      dimensions.x < 2.2 &&
      dimensions.y > 1.1 &&
      dimensions.y < 1.4 &&
      dimensions.z > 4.2 &&
      dimensions.z < 4.7,
    JSON.stringify(dimensions),
  );
});
test('the exported car names every part once and tells the looks what they treat in their own way', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  // A GLB begins with its description: twelve bytes of header, then the length of the JSON, its type and the JSON itself.
  const { nodes, materials } = JSON.parse(source.toString('utf8', 20, 20 + source.readUInt32LE(12))) as {
    nodes: { name?: string; extras?: { lamp?: Lamp } }[];
    materials: { extras?: { surface?: SurfaceKind } }[];
  };
  // The loader would rename the second of two, so the file itself has to be looked at.
  const names = nodes.flatMap(({ name }) => name ?? []);
  assert.deepEqual([...new Set(names.filter((name, i) => names.indexOf(name) < i))], []);
  const surfaces = new Set(materials.map(({ extras }) => extras?.surface));
  for (const kind of ['paint', 'lamp cover', 'pane', 'print'] satisfies SurfaceKind[])
    assert.ok(surfaces.has(kind), kind);
  for (const kind of ['head', 'day', 'tail'] satisfies Lamp[])
    assert.equal(nodes.filter(({ extras }) => extras?.lamp === kind).length, 2, `${kind} lamps on both sides`);
});
test('the exported car retains its dimensions and the reference side-profile landmarks', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const shell = modelPart(scene, 'body-shell');
  const body = new Box3().setFromObject(shell).getSize(new Vector3());
  const whole = new Box3().setFromObject(scene).getSize(new Vector3());
  const frontWheel = modelPart(scene, 'wheel-fl');
  const rearWheel = modelPart(scene, 'wheel-rl');
  const front = frontWheel.getWorldPosition(new Vector3());
  const rear = rearWheel.getWorldPosition(new Vector3());
  // Porsche's January 2010 UK brochure, pp. 126–127. The open car's height
  // must not be stretched to the catalogue height of the raised fabric roof.
  assert.ok(Math.abs(front.z - rear.z - 2.415) < 1e-6, 'Retain the actual axle spacing');
  assert.ok(Math.abs(whole.z - 4.342) < 0.015, `Overall length: ${whole.z}`);
  assert.ok(Math.abs(whole.x - 1.952) < 0.006, `Width with mirrors: ${whole.x}`);
  assert.ok(Math.abs(body.x - 1.801) < 0.006, `Body width: ${body.x}`);
  // Option 408 summer tyres have distinct 235/40 and 265/40 envelopes.
  for (const [wheel, width, diameter] of [
    [frontWheel, 0.235, 0.6452],
    [rearWheel, 0.265, 0.6692],
  ] as const) {
    const size = new Box3().setFromObject(wheel).getSize(new Vector3());
    assert.ok(Math.abs(size.x - width) < 0.002, `Tyre section: ${size.x}`);
    assert.ok(Math.abs(size.y - diameter) < 0.004, `Tyre diameter: ${size.y}`);
  }
  const throughWheel = (angle: number, radius: number, lateral = 0) =>
    new Raycaster(
      front
        .clone()
        .add(
          new Vector3(
            0.5,
            radius * Math.cos(angle) - lateral * Math.sin(angle),
            radius * Math.sin(angle) + lateral * Math.cos(angle),
          ),
        ),
      new Vector3(-1, 0, 0),
    ).intersectObject(frontWheel, true);
  // Openings in the shipped face expose the bolts and divide each spoke pair.
  for (let i = 0; i < 5; i++) {
    const boltAngle = (i * 2 * Math.PI) / 5;
    // Just off the bolt axis, where a ray would only graze the hexagon's centre vertex.
    const [bolt] = throughWheel(boltAngle, 0.063, 0.002);
    assert.ok(bolt && bolt.point.x - front.x < 0.08, `Recessed bolt ${i}`);
    const forkAngle = boltAngle + Math.PI / 5;
    assert.equal(throughWheel(forkAngle, 0.16).length, 0, `Open slot ${i}`);
    assert.ok(
      throughWheel(forkAngle, 0.16, -0.013).length && throughWheel(forkAngle, 0.16, 0.013).length,
      `Paired spokes ${i}`,
    );
  }
  // These broad silhouette bands are photo-guided modelling guards, not
  // factory fitting dimensions. Ray-sample the shipped mesh, not metadata.
  const shoulder = new Raycaster(new Vector3(0.78, 2, 0), new Vector3(0, -1, 0)).intersectObject(shell)[0];
  const rocker = new Raycaster(new Vector3(0.85, -1, 0), new Vector3(0, 1, 0)).intersectObject(shell)[0];
  assert.ok(shoulder && shoulder.point.y > 0.84 && shoulder.point.y < 0.87, 'Door shoulder height');
  assert.ok(rocker && rocker.point.y > 0.19 && rocker.point.y < 0.23, 'Outer sill steps above the underfloor');
  const glass = new Box3().setFromObject(modelPart(scene, 'curved-windscreen')).getSize(new Vector3());
  assert.ok(glass.z > 0.63 && glass.z < 0.69, `Windscreen fore/aft span: ${glass.z}`);
  const seat = new Box3().setFromObject(modelPart(scene, 'driver-seat'));
  const hoop = new Box3().setFromObject(modelPart(scene, 'roll-hoop-1'));
  const gap = seat.min.z - hoop.min.z;
  assert.ok(gap > 0.04 && gap < 0.11, `Hoop must sit closely behind the head restraint: ${gap}`);
});
test('the upper front bumper has a convex painted face without a recessed ring above the plate', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const shell = modelPart(scene, 'body-shell');
  const depth = (x: number, y: number) => {
    const hit = new Raycaster(new Vector3(x, y, 3), new Vector3(0, 0, -1)).intersectObject(shell)[0];
    assert.ok(hit, `Missing painted front-bumper surface at ${x}, ${y}`);
    return hit.point.z;
  };
  // The photos show a continuous convex panel between the bonnet and plate.
  // A reverse vertical curve here makes the studio reflection form a dented ring.
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) {
    for (const y of [0.47, 0.48, 0.49, 0.5, 0.51, 0.52, 0.53, 0.54, 0.55, 0.56, 0.57, 0.58]) {
      const indentation = (depth(x, y - 0.01) + depth(x, y + 0.01)) / 2 - depth(x, y);
      assert.ok(
        indentation < 0.0001,
        `Concave bumper at x=${x}, y=${y}: ${(indentation * 1000).toFixed(3)} mm behind its neighbours`,
      );
    }
  }
});
test('the bonnet forms an outward crown between the front wings', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const shell = modelPart(scene, 'body-shell');
  const height = (x: number, z: number) => {
    const hit = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0)).intersectObject(shell)[0];
    assert.ok(hit, `Missing bonnet surface at ${x}, ${z}`);
    return hit.point.y;
  };
  // Test the exported painted surface, rather than its authoring parameters or lighting.
  // The small tolerance allows mesh interpolation; this is not a factory dimension.
  for (const z of [0.95, 1.1, 1.35, 1.55]) {
    for (const x of [0.08, 0.16, 0.24]) {
      const indentation = (height(-x, z) + height(x, z)) / 2 - height(0, z);
      assert.ok(
        indentation < 0.0001,
        `Bonnet centre dips ${(indentation * 1000).toFixed(2)} mm below x=±${x} at z=${z}`,
      );
    }
  }
  for (const x of [-0.2, 0, 0.2]) {
    for (const z of [1.72, 1.8, 1.88, 1.96]) {
      const indentation = (height(x, z - 0.04) + height(x, z + 0.04)) / 2 - height(x, z);
      assert.ok(
        indentation < 0.0001,
        `Bonnet front reverses curvature by ${(indentation * 1000).toFixed(2)} mm at ${x}, ${z}`,
      );
    }
  }
});
test('the rear boot seam wraps down the rear shoulder with a straight lower edge and a crowned lid', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const seam = modelPart(scene, 'rear-boot-seam');
  const bounds = new Box3().setFromObject(seam);
  assert.ok(bounds.min.y < 0.745 && bounds.min.z < -1.92, 'The lid edge must wrap onto the rear face');
  const edge = new Box3();
  seam.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const positions = object.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const point = new Vector3().fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
      if (point.z < -1.9 && Math.abs(point.x) < 0.4) edge.expandByPoint(point);
    }
  });
  assert.ok(edge.getSize(new Vector3()).x > 0.65 && edge.getSize(new Vector3()).y < 0.015);
  const painted = [modelPart(scene, 'body-shell'), modelPart(scene, 'roof-compartment-cover')];
  const height = (x: number, z: number) => {
    const hit = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0)).intersectObjects(painted)[0];
    assert.ok(hit, `Missing painted rear deck at ${x}, ${z}`);
    return hit.point.y;
  };
  // The cover over the folded roof, and the lid behind the hollow of the brake lamp.
  for (const z of [-1.15, -1.2, -1.28, -1.6, -1.68, -1.75])
    for (const x of [0.12, 0.24, 0.4])
      assert.ok(height(0, z) >= (height(-x, z) + height(x, z)) / 2 - 0.0001, `Hollow rear deck at ${x}, ${z}`);
  for (const x of [-0.2, 0, 0.2])
    for (const z of [-1.72, -1.8, -1.88, -1.96])
      assert.ok(
        height(x, z) >= (height(x, z - 0.04) + height(x, z + 0.04)) / 2 - 0.0001,
        `Rear roll reverses at ${x}, ${z}`,
      );
});
test('the centre brake lamp stands in a step behind the roof cover and faces approaching traffic', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const shell = modelPart(scene, 'body-shell');
  const cover = modelPart(scene, 'roof-compartment-cover');
  const lens = modelPart(modelPart(scene, 'high-mounted-stop-lamp'), 'stop-lamp-lens');
  const bounds = new Box3().setFromObject(lens);
  const fromAbove = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0)).intersectObjects([shell, cover, lens])[0];
  // The lamp fills a step: the edge of the roof cover above it, the lid of the boot below.
  const lip = fromAbove(0, -1.28);
  const pocket = fromAbove(0, -1.3);
  assert.ok(lip?.object === cover && pocket?.object === shell);
  assert.ok(bounds.max.y < lip.point.y, 'The whole lens sits below the painted lip');
  assert.ok(lip.point.y - pocket.point.y > 0.045, 'The lid drops below the lip');
  for (let z = -1.3; z > -1.64; z -= 0.02)
    assert.ok(
      fromAbove(0, z - 0.02).point.y < fromAbove(0, z).point.y + 0.001,
      `The step runs out behind the lens without a rear wall at z=${z}`,
    );
  const width = bounds.getSize(new Vector3()).x;
  assert.ok(width > 0.39 && width < 0.46, 'The lens spans the centre of the lid');
  for (const x of [-0.16, 0, 0.16]) {
    // The eye height of a following driver, five metres behind the lamp.
    const rear = new Vector3(x, 1.25, bounds.min.z - 5);
    const middle = new Vector3(x, (bounds.min.y + bounds.max.y) / 2, (bounds.min.z + bounds.max.z) / 2);
    const visible = new Raycaster(rear, middle.sub(rear).normalize()).intersectObjects([shell, cover, lens])[0];
    assert.equal(visible?.object, lens, `The step leaves the lens visible from behind at x=${x}`);
    assert.ok((visible.normal?.z ?? 0) < -0.6, 'The lens wall faces rearward');
  }
});
test('roll hoops have rounded crowns, tan cabin faces and satin silver rear faces', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    const hoop = modelPart(scene, `roll-hoop-${side}`);
    const envelope = new Box3().setFromObject(hoop);
    const seat = new Box3().setFromObject(modelPart(scene, side > 0 ? 'driver-seat' : 'passenger-seat'));
    const clearance = envelope.max.y - seat.max.y;
    // Broad photo-guided bands, not Porsche fitting or safety dimensions.
    assert.ok(clearance > 0.06 && clearance < 0.11, `Hoop/headrest clearance: ${clearance}`);
    const shell = modelPart(hoop, `roll-hoop-shell-${side}`);
    const crown = new Box3();
    shell.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const position = object.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const point = new Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
        if (point.y > envelope.max.y - 0.012) crown.expandByPoint(point);
      }
    });
    const crownWidth = crown.getSize(new Vector3()).x;
    assert.ok(crownWidth > 0.1 && crownWidth < 0.17, `Rounded crown width: ${crownWidth}`);
    for (const [dx, y] of [
      [-0.058, envelope.max.y - 0.032],
      [0, envelope.max.y - 0.032],
      [0.058, envelope.max.y - 0.032],
      [-0.156, 1.03],
      [-0.142, 1.03],
      [0.142, 1.03],
      [0.156, 1.03],
    ]) {
      for (const [z, material] of [
        [0.4, 'Tan leather'],
        [-1.4, 'Satin silver rear hoop trim'],
      ] as const) {
        const [hit] = new Raycaster(
          new Vector3(side * seatCentre + dx, y, z),
          new Vector3(0, 0, -Math.sign(z)),
        ).intersectObject(shell, true);
        assert.ok(hit?.object instanceof Mesh, `Missing hoop cover at ${dx}, ${y}`);
        assert.equal(hit.object.material.name, material, `Cover finish at ${dx}, ${y} from z=${z}`);
      }
    }
    const screen = new Box3().setFromObject(modelPart(hoop, `roll-hoop-screen-${side}`));
    assert.ok(screen.max.y > seat.max.y + 0.01 && screen.max.y < envelope.max.y - 0.02);
  }
  const centre = modelPart(scene, 'centre-windbreak-pane');
  assert.ok(centre instanceof Mesh && !Array.isArray(centre.material));
  assert.ok(centre.material.transparent && centre.material.opacity < 0.4, 'The centre pane is clear, not mesh');
  assert.ok(new Box3().setFromObject(centre).max.y > 1.17, 'The centre pane meets the upper hoop region');
});
test('the shipped car has smooth lid centrelines and proportioned mirrored lamps and seat hoops', async () => {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const shell = modelPart(scene, 'body-shell');
  for (const [z, limit] of [
    [-1.93, 0.001],
    [1.95, 0.001],
    [-1.985, 0.0005],
    [2.005, 0.0005],
  ] as const) {
    const height = (x: number | undefined) => {
      const hit = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0)).intersectObject(shell)[0];
      assert.ok(hit, `Missing painted lid surface at ${x}, ${z}`);
      return hit.point.y;
    };
    assert.ok(Math.abs(height(0.02) - height(0)) < limit, `A sharp centre ridge returned at z=${z}`);
    // Both halves may each differ by the hundredth of a millimetre that the export allows.
    assert.ok(Math.abs(height(0.02) - height(-0.02)) < 2e-5, `The lid is not mirrored at z=${z}`);
  }
  const left = new Box3().setFromObject(modelPart(scene, 'headlamp-cover-1'));
  const right = new Box3().setFromObject(modelPart(scene, 'headlamp-cover--1'));
  assert.ok(Math.abs(left.min.x + right.max.x) < 1e-5 && Math.abs(left.max.x + right.min.x) < 1e-5);
  assert.ok(left.getSize(new Vector3()).distanceTo(right.getSize(new Vector3())) < 1e-5);
  for (const side of [-1, 1]) {
    const main = modelPart(scene, `projector-${side}`).getWorldPosition(new Vector3());
    const secondary = modelPart(scene, `high-beam-reflector-${side}`).getWorldPosition(new Vector3());
    assert.ok((main.x - secondary.x) * side > 0.08 && main.y - secondary.y > 0.05, 'Facelift optics sit diagonally');
  }
  const windscreen = new Box3().setFromObject(modelPart(scene, 'curved-windscreen'));
  for (const side of [-1, 1]) {
    const seat = new Box3().setFromObject(modelPart(scene, side > 0 ? 'driver-seat' : 'passenger-seat'));
    const hoop = new Box3().setFromObject(modelPart(scene, `roll-hoop-${side}`));
    assert.ok(!hoop.isEmpty(), 'The named hoop must retain its geometry after export batching');
    assert.ok(
      hoop.max.y > seat.max.y && hoop.max.y < windscreen.max.y + 0.06,
      'The hoop must stand above the head restraint, close to the windscreen height',
    );
    assert.ok(
      hoop.getSize(new Vector3()).x < seat.getSize(new Vector3()).x,
      'A hoop should fit behind the seat shoulders',
    );
  }
});
