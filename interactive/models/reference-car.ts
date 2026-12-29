import * as THREE from 'three';
import { exterior } from './boxster/body.ts';
import { hoseEnd, wheelBrake } from './boxster/brake.ts';
import { cabin } from './boxster/cabin.ts';
import { palette } from './boxster/surfaces.ts';
import { windscreen } from './boxster/windscreen.ts';
import { box, cylinder, group, material, mesh, tube, wheel } from './geometry.ts';
import { ownMaterials } from './own-materials.ts';

// Original photo-guided mesh. Metres; +Z is the front, +Y up, so +X is the car's
// left: the driver's side of this left-hand-drive car.
export function referenceCar() {
  const car = group('reference-car');
  car.userData = {
    units: 'metres',
    kind: 'photo-guided educational model',
    reference: '2010 Boxster 2.9',
    paint: 'deep metallic green',
    interior: 'tan',
    revision: 10,
  };
  const p = palette();
  const body = exterior(car, p);
  windscreen(body, p);
  cabin(car, p);
  const chassis = group('chassis', car);
  // The floor plate is narrower between the wheel housings.
  const plate = [
    [0.48, 1.66],
    [0.48, 0.81],
    [0.64, 0.81],
    [0.64, -0.79],
    [0.48, -0.79],
    [0.48, -1.66],
  ];
  mesh(
    chassis,
    new THREE.ExtrudeGeometry(
      new THREE.Shape([...plate, ...plate.map(([x, z]) => [-x, z]).reverse()].map(([x, z]) => new THREE.Vector2(x, z))),
      { depth: 0.055, bevelEnabled: false },
    ),
    p.black,
    [0, 0.2725, 0],
    [Math.PI / 2, 0, 0],
  );
  for (const z of [-1.2075, 1.2075]) {
    box(chassis, [1.42, 0.045, 0.08], p.silver, [0, 0.31, z]);
    for (const side of [-1, 1] as const) {
      // On its own, so that a tour can replace the chassis and still show brakes behind the wheels.
      const brake = wheelBrake(
        car,
        `brake-${z > 0 ? 'f' : 'r'}${side > 0 ? 'l' : 'r'}`,
        side,
        z > 0 ? 'front' : 'rear',
      );
      brake.position.set(side * 0.76, 0.329, z);
      tube(
        chassis,
        [
          [side * 0.3, 0.28, z - 0.16],
          [side * 0.52, 0.25, z - 0.11],
          [side * 0.73, 0.32, z],
        ],
        0.015,
        p.silver,
      );
      tube(
        chassis,
        [
          [side * 0.65, 0.33, z],
          // Up into the wheel housing, so that no cut end shows in the arch.
          [side * 0.558, 0.722, z - 0.069],
        ],
        0.022,
        p.black,
      );
    }
  }
  // Both wheels on an axle are the same casting, so they share one geometry.
  for (const [axle, z] of [
    ['front', 1.2075],
    ['rear', -1.2075],
  ] as const) {
    const left = wheel(car, `wheel-${axle[0]}l`, [0.76, 0.329, z], p.silver, axle);
    const right = left.clone();
    right.traverse((object) => (object.name = object.name.replace(`wheel-${axle[0]}l`, `wheel-${axle[0]}r`)));
    right.position.x = -0.76;
    right.rotation.y = Math.PI;
    car.add(right);
  }
  // A placeholder for the tours; it stays behind the carpet at the back of the cabin.
  const engine = group('engine', car, [0, 0.52, -0.86]);
  box(engine, [0.62, 0.25, 0.54], p.silver, [0, 0, -0.04]);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) cylinder(engine, 0.075, 0.22, p.silver, [side * 0.36, 0, -0.24 + i * 0.19]);
  const gearbox = group('gearbox', car, [0, 0.4, -1.48]);
  cylinder(gearbox, 0.13, 0.55, p.silver, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const lines = group('hydraulics', car),
    blue = material('#1d5fbf', 0.1, 0.4);
  // Ahead of the pedals, with every line running below the cabin floor.
  const master = group('master-cylinder', lines, [0.28, 0.59, 0.94]);
  cylinder(master, 0.045, 0.25, blue, [0, 0, 0], [Math.PI / 2, 0, 0]);
  box(master, [0.11, 0.08, 0.12], material('#e5e9e9'), [0, 0.08, 0]);
  const outlet = [
    [0.28, 0.59, 0.94],
    [0.22, 0.4, 0.96],
  ];
  for (const [axle, z, way] of [
    ['rear', -1.2075, [...outlet, [0.14, 0.24, 0.84], [0.12, 0.205, 0.5], [0.12, 0.205, -0.7], [0.12, 0.28, -1.08]]],
    ['front', 1.2075, [...outlet, [0.2, 0.33, 1.08]]],
  ] as const)
    for (const side of [1, -1] as const) {
      const [x, y, along] = hoseEnd(side, axle);
      const line = new THREE.CatmullRomCurve3(
        // Up to the bracket on the body where the wheel's hose begins.
        [...way, [side * 0.46, 0.345, z], [side * 0.76 + x, 0.329 + y, z + along]].map((point) =>
          new THREE.Vector3().fromArray(point),
        ),
      );
      // It is one line that forks: each branch begins where it leaves the others.
      const fork = side < 0 ? way.length - 1 : axle === 'front' ? 1 : 0;
      const from = fork / (line.points.length - 1);
      const branch = Array.from({ length: 33 }, (_, i) => line.getPoint(from + (1 - from) * (i / 32)).toArray());
      tube(lines, branch, 0.009, blue, [fork ? 48 : 140, 12]);
    }
  // The book fades complete subsystems independently. Do not share their materials.
  for (const subsystem of car.children) ownMaterials(subsystem);
  return car;
}
