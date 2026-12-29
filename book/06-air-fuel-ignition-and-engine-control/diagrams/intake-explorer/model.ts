import { Group, Vector3 } from 'three';
import {
  annulus,
  assembly,
  beam,
  box,
  cylinder,
  materials,
  part,
  sphere,
  tube,
} from '../../../../interactive/three/component-geometry.ts';
import type { ExplorerConfig } from '../../../../interactive/types';

export const config: ExplorerConfig = {
  id: 'intake-explorer',
  title: 'From the car to the intake',
  location:
    'On the 2010 2.9, combustion air enters through the left side opening and reaches the engine behind the seats. The two banks receive air through the intake above them.',
  overview:
    'Follow air from the side opening through filtration, measurement and the throttle. The controller separately commands the port injectors and individual ignition coils.',
  assembled:
    'Three intake runners serve each bank. Two vacuum units operate the tuning flaps. A connected fuel-pipe assembly supplies six sealed port injectors; the coils and plugs ignite the charge inside the cylinders. Air, fuel and electrical links perform different jobs.',
  exploded:
    'The intake, fuel-metering and ignition parts separate for inspection. The offsets expose their relationships; they do not show operating travel or a removal sequence.',
  focus: 'plenum-runners',
  hideCarParts: ['engine'],
  reuseCarParts: { 'left-inlet': ['side-inlet-details-1'] },
  finishInstallation(model) {
    const inlet = model.getObjectByName('left-inlet')!,
      p = materials();
    model.updateMatrixWorld(true);
    // The duct starts behind the dark floor of the opening, which stays with the body.
    const points = [
      [0.77, 0.545, -0.6],
      [0.72, 0.53, -0.64],
      [0.64, 0.535, -0.7],
    ];
    tube(
      inlet,
      points.map((point: number[]) => inlet.worldToLocal(new Vector3(...point)).toArray()),
      0.055,
      p.dark,
    );
  },
  direction: [1.3, 1.1, 1.6],
  note: 'The 2.9 port-injection system is shown. The cylindrical filter, air-guide sleeve, vacuum units and connected fuel pipes follow factory parts drawings; their dimensions and routing remain schematic. Controller position and separation distances are approximate. The front-tank feed, exhaust feedback and other sensors are omitted; no S-model high-pressure injection hardware is fitted here.',
  connections: [
    { from: 'left-inlet', to: 'air-cleaner', label: 'Outside air reaches the filter', kind: 'air' },
    {
      from: 'air-cleaner',
      to: 'maf',
      label: 'Filtered air reaches the measuring tube',
      kind: 'air',
    },
    { from: 'maf', to: 'throttle', label: 'Metered air reaches the throttle', kind: 'air' },
    {
      from: 'throttle',
      to: 'plenum-runners',
      label: 'The butterfly controls the intake restriction',
      kind: 'air',
    },
    {
      from: 'plenum-runners',
      to: 'ports-injectors',
      label: 'Six runners supply the cylinders’ inlet ports',
      kind: 'air',
    },
    { from: 'maf', to: 'dme', label: 'Air-mass information goes to the DME', kind: 'signal' },
    {
      from: 'dme',
      to: 'throttle',
      label: 'Throttle commands coordinate the air charge',
      kind: 'signal',
    },
    {
      from: 'dme',
      to: 'plenum-runners',
      label: 'Change-over valves control vacuum at the two tuning actuators',
      kind: 'signal',
    },
    {
      from: 'dme',
      to: 'ports-injectors',
      label: 'Electrical commands meter port-injected fuel',
      kind: 'signal',
    },
    {
      from: 'dme',
      to: 'coils-plugs',
      label: 'Individual coil commands set spark timing',
      kind: 'signal',
    },
  ],
};

export function createAssembly() {
  const root = assembly('2.9-intake-fuel-and-ignition');
  const p = materials();
  const inlet = part(
    root,
    'left-inlet',
    'Left side inlet',
    [0.84, 0.67, -0.56],
    [0.42, 0, 0.18],
    'The left rear-side opening supplies engine induction air. The opposite side opening has a different engine-bay ventilation job. The internal duct is simplified.',
  );
  box(inlet, [0.025, 0.16, 0.25], p.black);
  for (let i = 0; i < 4; i++) box(inlet, [0.04, 0.018, 0.23], p.metal, [0.018, -0.055 + i * 0.037, 0]);
  tube(
    inlet,
    [
      [-0.02, 0, 0],
      [-0.12, -0.025, -0.1],
      [-0.22, -0.025, -0.26],
    ],
    0.055,
    p.dark,
  );

  const cleaner = part(
    root,
    'air-cleaner',
    'Air cleaner',
    [0.63, 0.67, -0.8],
    [0.52, 0.18, -0.2],
    'The factory drawing shows a cylindrical pleated element inside the side airbox, with a separate cover and retaining plate. The cutaway exposes that element before the MAF; the housing is simplified, not drawn in a service position.',
    [0, 0.06, 0],
  );
  // The airbox leans over the front of the wheel housing: its own +Z points forwards and down.
  const housing = new Group();
  housing.rotation.x = (50 * Math.PI) / 180;
  cleaner.add(housing);
  box(housing, [0.25, 0.06, 0.3], p.black, [0, -0.085, 0]);
  for (const x of [-0.115, 0.115]) box(housing, [0.018, 0.13, 0.3], p.dark, [x, -0.025, 0]);
  box(housing, [0.25, 0.13, 0.025], p.dark, [0, -0.025, -0.1375]);
  // PET 106-000 item 8 is cylindrical, rather than a flat panel filter.
  annulus(housing, 0.068, 0.043, 0.2, p.tan).rotation.set(0, 0, 0);
  for (let i = 0; i < 40; i++) {
    const angle = (i * Math.PI * 2) / 40;
    box(housing, [0.011, 0.004, 0.19], p.tan, [Math.cos(angle) * 0.069, Math.sin(angle) * 0.069, 0], [0, 0, angle]);
  }
  for (const z of [-0.1, 0.1]) annulus(housing, 0.076, 0.043, 0.014, p.dark, [0, 0, z]).rotation.set(0, 0, 0);
  // The outlet duct leads filtered air inboard and back (-Z) to the MAF and throttle snout.
  tube(
    cleaner,
    [
      [-0.06, 0.077, -0.064],
      [-0.13, 0.1, -0.12],
      [-0.2, 0.06, -0.25],
      [-0.25, -0.01, -0.36],
    ],
    0.055,
    p.black,
  );

  const maf = part(
    root,
    'maf',
    'Air-mass sensor',
    [0.3, 0.66, -1.16],
    [0.14, 0.66, -0.24],
    'A hot-film sensor measures incoming air mass and sends an electrical signal to the DME. Its measuring tube connects to the airbox through a seal and to the throttle through a flexible air guide with clamps.',
    [0, 0.05, 0],
  );
  annulus(maf, 0.074, 0.056, 0.14, p.dark);
  tube(
    maf,
    [
      [-0.07, 0, 0],
      [-0.125, 0.01, 0],
      [-0.175, 0.02, 0],
    ],
    0.055,
    p.black,
  );
  for (const [x, y] of [
    [-0.08, 0.002],
    [-0.165, 0.018],
  ] as const)
    annulus(maf, 0.062, 0.055, 0.012, p.metal, [x, y, 0]);
  for (let i = 0; i < 4; i++) annulus(maf, 0.061, 0.054, 0.007, p.dark, [-0.1 - i * 0.016, 0.005 + i * 0.003, 0]);
  box(maf, [0.05, 0.045, 0.06], p.black, [0, 0.081, 0]);
  box(maf, [0.012, 0.085, 0.012], p.metal, [0, 0.015, 0]);
  box(maf, [0.035, 0.025, 0.035], p.blue, [0.01, 0.105, 0]);

  const throttle = part(
    root,
    'throttle',
    'Electronic throttle',
    [0.085, 0.68, -1.16],
    [-0.24, 0.72, -0.42],
    'An electric actuator turns the butterfly, changing the restriction to incoming air. Throttle position is controlled and monitored; it is not a mechanical extension of the accelerator pedal.',
    [0, 0.05, 0],
  );
  annulus(throttle, 0.082, 0.062, 0.085, p.metal);
  cylinder(throttle, 0.06, 0.007, p.warm, [0, 0, 0], [0, 0.55, Math.PI / 2]);
  beam(throttle, [0, -0.076, 0], [0, 0.076, 0], 0.006, p.metal);
  box(throttle, [0.065, 0.07, 0.085], p.black, [0, 0.096, -0.015]);
  box(throttle, [0.035, 0.025, 0.035], p.blue, [0, 0.138, -0.015]);

  const plenums = part(
    root,
    'plenum-runners',
    'Plenums + runners',
    [0, 0.67, -0.85],
    [-0.14, 0.34, 0.14],
    'Three runners serve each cylinder bank. Rubber sleeves and clamps join the bank distributors to the centre tube. Two vacuum units, controlled through change-over valves, operate the tuning flaps. Their positions, hose paths and flap angles are illustrative.',
    [0.12, 0.1, 0.02],
  );
  for (const side of [-1, 1]) {
    sphere(plenums, 0.135, p.dark, [side * 0.27, 0.035, 0], [0.86, 0.65, 1.95]);
    for (const z of [-0.2, 0, 0.2]) {
      tube(
        plenums,
        [
          [side * 0.29, 0.03, z],
          [side * 0.37, 0.015, z],
          [side * 0.44, -0.12, z],
        ],
        0.043,
        p.dark,
      );
      cylinder(plenums, 0.055, 0.014, p.metal, [side * 0.44, -0.13, z], [0, 0, 0]);
    }
  }
  // Ribbed dual-passage centre distributor (PET 107-010) with oval sleeve/clamp joints.
  tube(
    plenums,
    [
      [-0.25, 0.04, 0.085],
      [0, 0.06, 0.085],
      [0.25, 0.04, 0.085],
    ],
    0.052,
    p.dark,
  );
  tube(
    plenums,
    [
      [-0.25, 0.04, -0.085],
      [0, 0.06, -0.085],
      [0.25, 0.04, -0.085],
    ],
    0.056,
    p.dark,
  );
  box(plenums, [0.36, 0.065, 0.21], p.dark, [0, 0.055, 0]);
  for (const rx of [-0.14, -0.07, 0, 0.07, 0.14]) box(plenums, [0.014, 0.122, 0.265], p.black, [rx, 0.06, 0]);
  for (const side of [-1, 1]) {
    const sleeve = cylinder(plenums, 0.07, 0.055, p.black, [side * 0.195, 0.055, 0]);
    sleeve.scale.set(1, 1, 2.0);
    for (const x of [0.175, 0.215]) {
      const clamp = cylinder(plenums, 0.074, 0.011, p.metal, [side * x, 0.055, 0]);
      clamp.scale.set(1, 1, 2.02);
    }
  }
  // Curved rear (-Z, gearbox-end) intake snout meeting the electronic throttle.
  tube(
    plenums,
    [
      [0, 0.055, -0.1],
      [0, 0.045, -0.22],
      [0.02, 0.02, -0.295],
      [0.055, 0.01, -0.31],
    ],
    0.048,
    p.black,
  );
  annulus(plenums, 0.064, 0.048, 0.016, p.dark, [0.05, 0.01, -0.31]);
  // Two vacuum units and change-over valves on the front (+Z) side of the distributor.
  for (const [x, zFlap] of [
    [-0.06, 0.085],
    [0.07, -0.085],
  ] as const) {
    cylinder(plenums, 0.036, 0.006, p.warm, [x, 0.055, zFlap]);
    cylinder(plenums, 0.034, 0.024, p.metal, [x, 0.075, 0.175], [Math.PI / 2, 0, 0]);
    beam(plenums, [x, 0.075, 0.16], [x, 0.055, 0.11], 0.004, p.metal);
    box(plenums, [0.024, 0.032, 0.03], p.black, [x + 0.045, 0.085, 0.165]);
    tube(
      plenums,
      [
        [x + 0.045, 0.085, 0.165],
        [x + 0.025, 0.115, 0.19],
        [x, 0.088, 0.19],
      ],
      0.005,
      p.black,
    );
  }

  const injectors = part(
    root,
    'ports-injectors',
    'Ports + injectors',
    [0, 0.56, -0.85],
    [-0.32, 0.02, 0.22],
    'One connected fuel collection-pipe assembly supplies all six EV14 port injectors. Each injector has a retaining clip and seals at its fuel-pipe and inlet-port ends. The pipes and feed stub are schematic; the 2.9 has no engine-driven DFI high-pressure pump.',
    [0.44, 0.06, 0.2],
  );
  // Front (+Z) crossover and inboard feed stub (PET 107-007), clear of the left intake air duct.
  tube(
    injectors,
    [
      [-0.44, 0.08, 0.26],
      [-0.3, 0.07, 0.3],
      [0.3, 0.07, 0.3],
      [0.44, 0.08, 0.26],
    ],
    0.013,
    p.warm,
  );
  tube(
    injectors,
    [
      [0.24, 0.07, 0.3],
      [0.24, -0.02, 0.35],
      [0.24, -0.1, 0.37],
    ],
    0.012,
    p.warm,
  );
  for (const side of [-1, 1]) {
    beam(injectors, [side * 0.44, 0.08, -0.26], [side * 0.44, 0.08, 0.26], 0.019, p.warm);
    for (const z of [-0.2, 0, 0.2]) {
      cylinder(injectors, 0.048, 0.023, p.metal, [side * 0.44, -0.02, z], [0, 0, 0]);
      cylinder(injectors, 0.018, 0.085, p.warm, [side * 0.44, 0.025, z], [0, 0, 0]);
      for (const y of [-0.008, 0.061])
        annulus(injectors, 0.022, 0.017, 0.008, p.black, [side * 0.44, y, z]).rotation.set(Math.PI / 2, 0, 0);
      box(injectors, [0.045, 0.008, 0.033], p.metal, [side * 0.44, 0.072, z]);
      box(injectors, [0.031, 0.03, 0.033], p.blue, [side * 0.465, 0.034, z]);
    }
  }

  const ignition = part(
    root,
    'coils-plugs',
    'Coils + plugs',
    [0, 0.47, -0.85],
    [-0.38, -0.24, 0.3],
    'Each cylinder has its own coil directly at its spark plug. The plug acts in the combustion chamber after the inlet charge has entered; it is not an injector or part of the air passage.',
    [0.42, 0.01, 0.2],
  );
  for (const side of [-1, 1]) {
    for (const z of [-0.2, 0, 0.2]) {
      cylinder(ignition, 0.025, 0.12, p.black, [side * 0.42, 0, z]);
      cylinder(ignition, 0.013, 0.065, p.metal, [side * 0.33, 0, z]);
      cylinder(ignition, 0.018, 0.035, p.tan, [side * 0.36, 0, z]);
      box(ignition, [0.032, 0.043, 0.043], p.blue, [side * 0.485, 0.007, z]);
    }
  }

  const controller = part(
    root,
    'dme',
    'DME controller',
    [0.49, 0.67, -1.56],
    [0.32, 0.06, -0.58],
    'Bosch ME 7.8.2 combines sensor information with driver and system requests. It commands throttle, injection and ignition. The rear-left electronics region is shown approximately; no connector pinout or bracket position is specified.',
    [0, 0, 0.02],
  );
  box(controller, [0.27, 0.16, 0.045], p.metal);
  for (let i = 0; i < 9; i++) box(controller, [0.012, 0.135, 0.014], p.dark, [-0.108 + i * 0.027, 0, 0.028]);
  for (const x of [-0.07, 0.07]) box(controller, [0.075, 0.04, 0.04], p.black, [x, -0.09, 0]);
  return root;
}
