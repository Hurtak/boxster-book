import * as THREE from 'three';
import {
  annulus,
  assembly,
  beam,
  box,
  cylinder,
  materials,
  mesh,
  part,
  sphere,
  tube,
} from '../../../../interactive/three/component-geometry.ts';
import type { ExplorerConfig } from '../../../../interactive/types';

import { steeringCentre, steeringTilt, steeringWheel } from '../../../../interactive/models/boxster/steering.ts';
import { palette } from '../../../../interactive/models/boxster/surfaces.ts';
import { roadRim, roadTyre } from '../../../../interactive/models/boxster/wheel.ts';

export const config: ExplorerConfig = {
  id: 'steering-explorer',
  title: 'From the car to the steering',
  location:
    'The steering gear sits across the front axle region. The column reaches it in this left-hand-drive layout; hydraulic lines run to the engine-driven pump behind the seats. UK right-hand-drive gear and line variants differ.',
  overview:
    'The column turns the pinion, the rack moves both track rods, and the front carriers steer. The pump assists that mechanical path. The rim supports the tyre at its bead seats; the tyre meets the road.',
  assembled:
    'The rack, joints and steering arms form a continuous mechanical connection. Supply and return lines add hydraulic assistance; the wheel rotates in its carrier while the carrier sets its direction.',
  exploded:
    'The display separates steering, assistance and the front-left rolling assembly. Rim and tyre move apart to expose their bead-seat relationship; these offsets are not steering movement or a removal sequence.',
  focus: 'rack',
  hideCarParts: ['chassis', 'wheel-fl', 'tan-steering-wheel', 'steering-column-context'],
  direction: [1.35, 1, 1.25],
  note: 'Factory parts relationships: PET 403-000/001/003/005, 401-005 and 601-000. Rack cutaway, belt segment and fluid paths are schematic. The front-left wheel is the standard one, 7J×17 ET55 with a 205/55 ZR17 tyre; the car’s other wheels are the optional 18-inch design. Cooler, brakes, suspension arms and optional TPM are omitted; small fittings and tread are illustrative.',
  connections: [
    { from: 'column', to: 'rack', label: 'Column rotation drives the pinion', kind: 'mechanical' },
    {
      from: 'pump',
      to: 'hydraulic-lines',
      label: 'Pump supplies fluid and receives the return',
      kind: 'fluid',
    },
    {
      from: 'hydraulic-lines',
      to: 'rack',
      label: 'Pressure and return connect the steering assistance circuit',
      kind: 'fluid',
    },
    {
      from: 'rack',
      to: 'left-link',
      label: 'Rack travel moves the left track rod and steering arm',
      kind: 'mechanical',
    },
    {
      from: 'rack',
      to: 'right-link',
      label: 'Rack travel moves the right track rod and steering arm',
      kind: 'mechanical',
    },
    {
      from: 'left-link',
      to: 'rim',
      label: 'The hub supports and locates the bolted wheel',
      kind: 'mechanical',
    },
    { from: 'rim', to: 'tyre', label: 'Tyre beads seat against the rim', kind: 'structure' },
  ],
};

function ballJoint(
  parent: THREE.Object3D,
  position: readonly number[],
  surface: THREE.MeshStandardMaterial,
  black: THREE.Material<THREE.MaterialEventMap> | THREE.Material<THREE.MaterialEventMap>[],
) {
  sphere(parent, 0.022, surface, position);
  cylinder(parent, 0.014, 0.045, black, [position[0], position[1] + 0.018, position[2]], [0, 0, 0]);
}

function frontLink(root: THREE.Object3D, side: number, m: ReturnType<typeof materials>) {
  const label = side > 0 ? 'Left rod and carrier' : 'Right rod and carrier';
  const name = side > 0 ? 'left-link' : 'right-link';
  const base = [side * 0.6, 0.329, 1.2075];
  const object = part(
    root,
    name,
    label,
    base,
    [side * 0.3, 0.04, 0.2],
    'The inner joint under the protective bellows joins the rack to the threaded rod; the outer ball-jointed end turns the carrier through its steering arm. The carrier locates the bearing; the hub and wheel rotate within it. PET 403-000 items 2/6/8 and 401-005 items 1/2/9 identify these parts. Suspension arms and the brake are omitted.',
  );
  const local = ([x, y, z]: readonly number[]) => [x - base[0], y - base[1], z - base[2]];
  const inner = [side * 0.43, 0.33, 1.095],
    outer = [side * 0.675, 0.33, 1.09];
  beam(object, local(inner), local(outer), 0.012, m.metal);
  // PET 403-000 item 6: an articulated inner connection, protected by item 2.
  sphere(object, 0.021, m.dark, local([side * 0.435, 0.33, 1.095]));
  for (let i = 0; i < 7; i++) {
    const x = side * (0.425 + i * 0.011);
    cylinder(object, 0.032 - i * 0.0015, 0.009, m.black, local([x, 0.33, 1.095]));
  }
  ballJoint(object, local(outer), m.metal, m.black);
  cylinder(object, 0.018, 0.025, m.warm, local([side * 0.575, 0.33, 1.092]));
  const bearing = local([side * 0.74, 0.329, 1.2075]);
  annulus(object, 0.083, 0.045, 0.065, m.metal, bearing);
  cylinder(object, 0.041, 0.105, m.dark, local([side * 0.765, 0.329, 1.2075]));
  annulus(object, 0.073, 0.033, 0.018, m.metal, local([side * 0.806, 0.329, 1.2075]));
  beam(object, local(outer), local([side * 0.715, 0.34, 1.17]), 0.022, m.green);
  beam(object, local([side * 0.72, 0.29, 1.21]), local([side * 0.69, 0.48, 1.2]), 0.028, m.green);
  annulus(object, 0.047, 0.029, 0.07, m.green, local([side * 0.69, 0.48, 1.2])).rotation.set(Math.PI / 2, 0, 0);
  for (const y of [0.29, 0.37]) box(object, [0.07, 0.025, 0.035], m.green, local([side * 0.71, y, 1.15]));
  return object;
}

export function createAssembly() {
  const root = assembly('steering-and-front-wheel');
  const m = materials();
  const column = part(
    root,
    'column',
    'Wheel and column',
    [0, 0, 0],
    [0.2, 0.32, -0.1],
    'The driver turns a shaft through the steering column and articulated intermediate shaft. PET 403-005 items 1/2 identify the standard manual-car assembly; 403-004 treats optional PDK wheel controls separately. This left-hand-drive illustration reaches the pinion mechanically; the column is not an electric-assistance unit.',
  );
  steeringWheel(column, palette());
  // The upper shaft runs along the axis of the wheel.
  const [x, y, z] = steeringCentre,
    onAxis = (ahead: number) => [x, y - Math.tan(steeringTilt) * ahead, z + ahead];
  const joints = [[...steeringCentre], onAxis(0.42), [0.2, 0.375, 1.06]];
  for (let i = 1; i < joints.length; i++) {
    beam(column, joints[i - 1], joints[i], 0.018, m.metal);
    sphere(column, 0.025, m.dark, joints[i]);
  }
  box(column, [0.08, 0.06, 0.13], m.dark, onAxis(0.2), [steeringTilt, 0, 0]);

  const rack = part(
    root,
    'rack',
    'Rack and assistance',
    [0, 0.33, 1.095],
    [0, -0.12, 0.36],
    'The pinion converts column rotation into transverse rack travel. A fluid-pressure difference across the rack piston supplies assistance. The open half casing exposes that principle rather than Porsche’s exact internal machining.',
  );
  // Central rack shaft; smooth hydraulic piston section (-0.26..-0.02) stays strictly
  // separated from the toothed pinion-engagement section (+0.04..+0.26).
  cylinder(rack, 0.018, 0.87, m.metal);
  for (const x of [-0.34, 0.34]) {
    annulus(rack, 0.055, 0.023, 0.14, m.dark, [x, 0, 0]);
    annulus(rack, 0.065, 0.053, 0.024, m.metal, [x + Math.sign(x) * 0.05, 0, 0]);
    box(rack, [0.055, 0.04, 0.095], m.green, [x, -0.052, 0]);
  }
  // Smooth sealed hydraulic power cylinder (-0.26..-0.02) with bulkhead seals and piston.
  mesh(
    rack,
    new THREE.CylinderGeometry(0.052, 0.052, 0.24, 32, 1, true, 0, Math.PI),
    m.metal,
    [-0.14, 0, 0],
    [0, 0, Math.PI / 2],
  );
  for (const x of [-0.26, -0.02]) annulus(rack, 0.054, 0.02, 0.016, m.dark, [x, 0, 0]);
  cylinder(rack, 0.046, 0.026, m.blue, [-0.14, 0, 0]);
  annulus(rack, 0.048, 0.044, 0.008, m.black, [-0.14, 0, 0]);
  // Separate toothed pinion-engagement region (+0.04..+0.26) under the pinion.
  mesh(
    rack,
    new THREE.CylinderGeometry(0.048, 0.048, 0.24, 32, 1, true, 0, Math.PI),
    m.dark,
    [0.15, 0, 0],
    [0, 0, Math.PI / 2],
  );
  for (const x of [0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.225, 0.25])
    box(rack, [0.014, 0.015, 0.024], m.metal, [x, 0.02, 0]);
  cylinder(rack, 0.043, 0.1, m.dark, [0.2, 0.045, -0.035], [0.9, 0, 0]);
  // Two hydraulic chamber ports flanking the piston routed back to the rotary valve.
  for (const x of [-0.22, -0.06]) {
    cylinder(rack, 0.011, 0.042, m.warm, [x, 0.052, -0.022], [0, 0, 0]);
    tube(
      rack,
      [
        [x, 0.068, -0.022],
        [x, 0.078, -0.06],
        [0.2, 0.072, -0.072],
      ],
      0.0055,
      m.warm,
    );
  }

  const pump = part(
    root,
    'pump',
    'Pump and reservoir',
    [0.25, 0.6, -0.628],
    [0.32, 0.2, -0.25],
    'An engine-driven belt turns the hydraulic pump. The reservoir mounts directly above it, with a cover and sealed connection; PET 403-003 identifies these separately from the pulley and support. Pressure and return lines connect the rear power unit to the front steering gear. The belt shown is only a drive indication.',
  );
  cylinder(pump, 0.055, 0.11, m.metal, [0, 0, 0], [Math.PI / 2, 0, 0]);
  cylinder(pump, 0.075, 0.018, m.black, [0, 0, 0.073], [Math.PI / 2, 0, 0]);
  for (const z of [0.064, 0.069, 0.074, 0.079]) cylinder(pump, 0.076, 0.002, m.dark, [0, 0, z], [Math.PI / 2, 0, 0]);
  // Broad reservoir over a narrower connection follows PET 403-003 item 1.
  box(pump, [0.16, 0.065, 0.13], m.black, [0, 0.11, -0.025]);
  cylinder(pump, 0.027, 0.055, m.black, [0, 0.055, -0.025], [0, 0, 0]);
  cylinder(pump, 0.028, 0.035, m.dark, [0.018, 0.156, 0.005], [0, 0, 0]);
  cylinder(pump, 0.036, 0.013, m.black, [0.018, 0.18, 0.005], [0, 0, 0]);
  for (const x of [-0.065, 0.065]) box(pump, [0.025, 0.09, 0.04], m.metal, [x, -0.045, -0.02]);
  tube(
    pump,
    [
      [-0.068, 0.03, 0.083],
      [-0.09, -0.1, 0.083],
      [-0.11, -0.18, 0.083],
    ],
    0.009,
    m.black,
  );
  tube(
    pump,
    [
      [0.067, 0.03, 0.083],
      [0.05, -0.1, 0.083],
      [0.03, -0.18, 0.083],
    ],
    0.009,
    m.black,
  );

  const lines = part(
    root,
    'hydraulic-lines',
    'Supply and return',
    [0, 0.3, 0.25],
    [0, -0.18, 0],
    'PET 403-001 separates the long pressure/return sections, flexible engine-end sections, holders and a pump-to-heat-exchanger return connection. Orange denotes pressure supply and blue return. The heat exchanger is omitted; line bends and locations are schematic, and UK right-hand-drive listings differ.',
    [0.18, -0.06, 0.15],
  );
  tube(
    lines,
    [
      // Down behind the wall of the cabin, then below its floor.
      [0.182, 0.33, -0.8],
      [0.2, 0.08, -0.77],
      [0.18, -0.06, -0.68],
      [0.18, -0.06, 0.5],
      [0.21, 0.045, 0.78],
      [0.22, 0.09, 0.8],
    ],
    0.012,
    m.warm,
  );
  tube(
    lines,
    [
      [0.16, 0.09, 0.8],
      [0.06, 0.02, 0.68],
      [-0.12, -0.06, 0.45],
      [-0.12, -0.06, -0.68],
      [-0.1, 0.05, -0.77],
      [0.14, 0.2, -0.88],
      [0.317, 0.33, -0.8],
    ],
    0.012,
    m.blue,
  );
  for (const z of [-0.3, 0.1, 0.5])
    for (const x of [-0.12, 0.18]) cylinder(lines, 0.017, 0.035, m.metal, [x, -0.06, z], [Math.PI / 2, 0, 0]);

  frontLink(root, 1, m);
  frontLink(root, -1, m);

  const rim = part(
    root,
    'rim',
    '17-inch front rim',
    [0.76, 0.329, 1.2075],
    [0.52, 0.06, 0.15],
    'The standard front rim is 7J×17 ET55: 7 inches between flange faces, a 17-inch bead-seat diameter and a mounting face 55 mm outboard of its centre plane. PET 601-000 lists the wheel, valve and balance weights separately. The hub centre locates the wheel; five wheel bolts clamp it to the hub. The spokes follow Porsche’s brochure photograph of the Boxster III wheel; their depth, the valve and the balance weight are illustrative. Optional TPM sensor hardware is not shown.',
    [0.097, 0.2, -0.1],
  );
  roadRim(rim, 'standardFront', m.metal);
  // An adhesive balance weight (item 3) inside the barrel.
  box(rim, [0.018, 0.01, 0.035], m.dark, [-0.055, -0.2005, 0]);

  const tyre = part(
    root,
    'tyre',
    'Front tyre and beads',
    [0.76, 0.329, 1.2075],
    [0.95, 0.06, 0.15],
    'The nominal 205/55 front tyre seats on a 17-inch rim. Reinforced beads locate its inner edges; the sidewall flexes and the tread meets the road. This unladen geometric model does not predict loaded radius, grip or an exact footprint.',
    [0.08, 0.12, -0.3],
  );
  // Outer and inner skins meet around each bead; the air cavity is open towards the rim, not filled rubber.
  roadTyre(tyre, 'standardFront', undefined, true);
  return root;
}
