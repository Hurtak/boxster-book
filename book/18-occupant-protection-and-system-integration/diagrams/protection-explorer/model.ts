import * as THREE from 'three';
import {
  assembly,
  beam,
  box,
  cylinder,
  group,
  materials,
  mesh,
  part,
  tube,
} from '../../../../interactive/three/component-geometry.ts';
import type { ExplorerConfig } from '../../../../interactive/types';

import { steeringCentre, steeringTilt, steeringWheel } from '../../../../interactive/models/boxster/steering.ts';
import { beltGuide, hoopDepth, hoopOutline, seat, seatCentre } from '../../../../interactive/models/boxster/seats.ts';
import { palette } from '../../../../interactive/models/boxster/surfaces.ts';
import { windscreenFrame } from '../../../../interactive/models/boxster/windscreen.ts';

export const config: ExplorerConfig = {
  id: 'protection-explorer',
  title: 'From the car to occupant protection',
  location:
    'The 2010 2.9 places its occupants between the reinforced windscreen frame and two fixed rear bars. Belts, seat and door modules surround the two seats; front modules sit in the wheel and dashboard.',
  overview:
    'Follow structural supports and the three-point belt anchorages, then distinguish two front, two seat-thorax and two door-head airbag modules. The bags stay folded inside their housings.',
  assembled:
    'The seats locate the occupants within the fixed structure. Upper belt guides attach to the joined rear-bar assembly; outer lower anchors attach to the body and inboard buckles mount to the seats. Airbag modules occupy separate front, seat and door positions.',
  exploded:
    'The display separates structural, belt and module groups to reveal their locations. The offsets are not deployment motion or a removal sequence; the rear bars remain fixed members and all six bags stay stowed.',
  focus: 'belt-system',
  hideCarParts: [
    'driver-seat',
    'passenger-seat',
    'seat-belt-1',
    'seat-belt--1',
    'roll-hoop-1',
    'roll-hoop--1',
    'windscreen-frame',
    'tan-steering-wheel',
    'chassis',
  ],
  direction: [1.3, 1.05, 1.65],
  note: 'The pictured front-module layout is left-hand drive; UK right-hand-drive positions are reversed. Housings, connectors and mount positions are schematic; trim is cut away. No crash, deployment threshold, belt load or rollover clearance is predicted. The rear bars have no pop-up movement.',
  connections: [
    {
      from: 'passenger-cell',
      to: 'windscreen-frame',
      label: 'Metal frame continues into the front passenger-cell structure',
      kind: 'structure',
    },
    {
      from: 'passenger-cell',
      to: 'rear-bars',
      label: 'Fixed rear supports join the body behind the seats',
      kind: 'structure',
    },
    {
      from: 'passenger-cell',
      to: 'seats',
      label: 'Seat runners transmit support loads into the floor',
      kind: 'structure',
    },
    {
      from: 'passenger-cell',
      to: 'belt-system',
      label: 'Outer lower anchors and retractor supports carry belt loads into the body',
      kind: 'structure',
    },
    {
      from: 'seats',
      to: 'belt-system',
      label: 'Inboard belt buckles mount to the seat structure',
      kind: 'structure',
    },
    {
      from: 'rear-bars',
      to: 'belt-system',
      label: 'The upper belt anchorage points attach to the bars',
      kind: 'structure',
    },
    {
      from: 'passenger-cell',
      to: 'front-modules',
      label: 'Steering-wheel and dashboard supports carry the front modules',
      kind: 'structure',
    },
    {
      from: 'seats',
      to: 'seat-modules',
      label: 'Outer backrest bolsters carry the thorax modules',
      kind: 'structure',
    },
    {
      from: 'passenger-cell',
      to: 'door-modules',
      label: 'Door structures carry the head modules beside the occupants',
      kind: 'structure',
    },
  ],
};

// The anchorage of a belt is at the place of the car's own guide.
const anchorage = (side: number, behind = 0) => [
  side * (seatCentre + beltGuide[0]),
  beltGuide[1],
  beltGuide[2] - behind,
];

function ribbon(
  parent: THREE.Object3D<THREE.Object3DEventMap>,
  start: number[],
  end: number[],
  surface: THREE.MeshStandardMaterial,
  width = 0.037,
) {
  const a = new THREE.Vector3(...start),
    b = new THREE.Vector3(...end);
  const along = b.clone().sub(a).normalize();
  const across = along
    .clone()
    .cross(new THREE.Vector3(0, 0, 1))
    .normalize();
  const normal = across.clone().cross(along).normalize();
  const result = mesh(
    parent,
    new THREE.BoxGeometry(width, a.distanceTo(b), 0.004),
    surface,
    a.clone().add(b).multiplyScalar(0.5).toArray(),
  );
  result.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, along, normal));
  return result;
}

function foldedModule(
  parent: THREE.Object3D,
  surface: THREE.Material,
  frame: THREE.Material,
  position: readonly number[],
  dimensions: readonly number[],
  internalInflator = true,
) {
  const [width, height, depth] = dimensions;
  const module = group('stowed-airbag-module', parent, position);
  module.userData.kind = 'stowed-airbag-module';
  // Open-sided housing exposes a small folded pack, never an inflated cushion.
  box(module, [width, height, 0.012], frame, [0, 0, -depth / 2]);
  for (const side of [-1, 1]) box(module, [0.012, height, depth], frame, [(side * width) / 2, 0, 0]);
  for (let i = 0; i < 5; i++)
    box(module, [width * 0.75, height * 0.12, depth * 0.65], surface, [0, (i - 2) * height * 0.14, 0]);
  if (internalInflator)
    cylinder(module, Math.min(width, height) * 0.18, width * 0.7, frame, [0, -height * 0.36, depth * 0.18]);
  // Connector identifies the separate electrical interface, without a pinout.
  box(module, [0.018, 0.018, 0.022], frame, [0, -height * 0.55, -depth * 0.35]);
}

export function createAssembly() {
  const root = assembly('occupant-protection-assembly');
  const p = materials();
  const cell = part(
    root,
    'passenger-cell',
    'Body supports',
    [0, 0.28, 0.1],
    [0, -0.26, 0],
    'Floor, side and transverse structures carry the seats, restraint anchorages and cabin hardware. This open support view omits most sheet metal and trim; it is not a factory joint or repair map.',
  );
  // Main cabin floor/sills stop behind the front wheel wells; front footwell tapers inside |x| < 0.48.
  // Everything lies below the carpet and between the trim and the outer skin.
  box(cell, [1.3, 0.024, 1.15], p.metal, [0, -0.032, -0.055]);
  box(cell, [0.92, 0.024, 0.24], p.metal, [0, -0.032, 0.6]);
  for (const side of [-1, 1]) {
    box(cell, [0.1, 0.14, 1.24], p.green, [side * 0.73, 0.03, -0.1]);
    tube(
      cell,
      [
        [side * 0.73, 0.04, 0.44],
        [side * 0.715, 0.045, 0.56],
        [side * 0.66, 0.055, 0.655],
        [side * 0.45, 0.06, 0.665],
      ],
      0.034,
      p.green,
    );
    beam(cell, [side * 0.715, 0.06, -0.5], [side * 0.7, 0.23, 0.52], 0.023, p.green);
    box(cell, [0.07, 0.05, 0.08], p.metal, [side * 0.7, 0.075, -0.54]);
  }
  for (const z of [-0.68, -0.2, 0.24]) box(cell, [1.4, 0.055, 0.075], p.green, [0, -0.0265, z]);
  box(cell, [0.92, 0.055, 0.075], p.green, [0, 0.05, 0.69]);
  box(cell, [1.22, 0.06, 0.11], p.dark, [0, 0.42, 0.55]);

  const frame = part(
    root,
    'windscreen-frame',
    'Reinforced windscreen frame',
    [0, 0, 0],
    [0, 0.55, 0.32],
    'A steel reinforcement is integrated into the windscreen frame. The shared outer envelope locates this fixed support. Its internal reinforcement and trim layers are not separately sectioned; the glass stays with the fading car context.',
  );
  windscreenFrame(frame, palette());

  const bars = part(
    root,
    'rear-bars',
    'Fixed rear bars',
    [0, 0, 0],
    [0, 0.3, -0.4],
    'The two high-strength steel hoops and their cross-member form one fixed roll-bar assembly, bolted to the body behind the seats. Upper belt guides and retractor supports attach to its outer sides. It is separate from decorative covers and has no sensor-triggered extension.',
  );
  beam(bars, [-0.56, 0.65, hoopDepth(0.745) + 0.002], [0.56, 0.65, hoopDepth(0.745) + 0.002], 0.026, p.green);
  // Shaped dipped centre join connecting the two inner hoop legs (PET 812-000 item 1).
  tube(
    bars,
    [
      [-0.15, 0.91, hoopDepth(0.91)],
      [-0.126, 0.857, hoopDepth(0.857)],
      [0, 0.828, hoopDepth(0.828)],
      [0.126, 0.857, hoopDepth(0.857)],
      [0.15, 0.91, hoopDepth(0.91)],
    ],
    0.018,
    p.green,
  );
  tube(
    bars,
    [
      [-0.144, 0.785, hoopDepth(0.785)],
      [0, 0.752, hoopDepth(0.752)],
      [0.144, 0.785, hoopDepth(0.785)],
    ],
    0.014,
    p.green,
  );
  for (const side of [-1, 1]) {
    const x = side * seatCentre;
    tube(
      bars,
      hoopOutline.map(([dx, y]) => [x + dx, y, hoopDepth(y)]),
      0.018,
      p.green,
    );
    for (const dx of [-0.19, 0.19]) {
      beam(bars, [x + dx, 0.65, hoopDepth(0.745) + 0.002], [x + dx, 0.86, hoopDepth(0.86)], 0.018, p.green);
      box(bars, [0.09, 0.04, 0.1], p.metal, [x + dx, 0.65, hoopDepth(0.745) + 0.002]);
    }
    box(bars, [0.035, 0.25, 0.1], p.green, [side * 0.537, 0.78, hoopDepth(0.78)]);
    // Bracket of the upper belt guide, beside the outer leg.
    box(bars, [0.05, 0.065, 0.025], p.metal, [side * 0.545, 0.89, -0.622]);
    cylinder(bars, 0.024, 0.024, p.warm, anchorage(side, 0.014), [Math.PI / 2, 0, 0]);
  }

  const seats = part(
    root,
    'seats',
    'Seats and runners',
    [0, 0, 0],
    [0, 0.04, 0.14],
    'Seat frames and runners support and position both occupants. Their backrests carry the thorax airbag modules; cushion, backrest and floor relationships determine where the belts lie relative to the body.',
  );
  for (const side of [-1, 1]) {
    seat(seats, palette(), side, { belt: false });
    for (const dx of [-0.18, 0.18])
      box(seats, [0.035, 0.0465, 0.445], p.dark, [side * seatCentre + dx, 0.28175, -0.0625]);
  }

  const belts = part(
    root,
    'belt-system',
    'Three-point belts',
    [0, 0, 0],
    [0, 0.28, 0.26],
    'Each belt runs from its retractor through the rear-bar upper guide, diagonally to a seat-mounted inner buckle and across the pelvis to the lower outer body anchorage. The separate latch stalk follows the seat. Pretensioning and force limiting are functions of the restraint system; their hidden internals are not modelled.',
    [0.42, 0.9, -0.27], // Foreground (+X) diagonal shoulder-belt ribbon surface.
  );
  for (const side of [-1, 1]) {
    const upper = anchorage(side);
    const buckle = [side * 0.107, 0.415, -0.13];
    // Over the lap of an occupant, then down between the seat and the door.
    const lap = [side * seatCentre, 0.505, -0.1];
    const outer = [side * 0.602, 0.415, -0.155];
    const lower = [side * 0.6, 0.45, -0.65];
    ribbon(belts, lower, upper, p.dark);
    // The guide is behind the backrest. Bring the shoulder run forward over
    // the shoulder, then across the occupant-facing surface towards the buckle.
    const shoulder = [side * 0.48, 0.98, -0.34];
    const chest = [side * 0.31, 0.77, -0.17];
    ribbon(belts, upper, shoulder, p.dark);
    ribbon(belts, shoulder, chest, p.dark);
    const latch = [buckle[0], buckle[1] + 0.035, buckle[2]];
    ribbon(belts, chest, latch, p.dark);
    ribbon(belts, latch, lap, p.dark);
    ribbon(belts, lap, outer, p.dark);
    ribbon(belts, outer, [side * 0.628, 0.31, -0.18], p.dark);
    box(belts, [0.027, 0.066, 0.046], p.black, buckle);
    box(belts, [0.018, 0.012, 0.034], p.red, [buckle[0], buckle[1] + 0.03, buckle[2]]);
    // The stalk ends at the inner side of the seat frame.
    const foot = [side * 0.142, 0.305, -0.135];
    beam(belts, foot, [buckle[0], buckle[1] - 0.03, buckle[2]], 0.009, p.dark);
    cylinder(belts, 0.016, 0.02, p.metal, foot);
    box(belts, [0.1, 0.12, 0.08], p.metal, lower);
    cylinder(belts, 0.035, 0.074, p.dark, lower);
    cylinder(belts, 0.02, 0.016, p.warm, upper, [Math.PI / 2, 0, 0]);
  }

  const fronts = part(
    root,
    'front-modules',
    'Two front modules',
    [0, 0, 0],
    [0, 0.14, 0.72],
    'The steering-wheel centre carries one front airbag, with the steering contact unit behind it. A bracket on the dashboard support carries the passenger module. This left-hand-drive schematic reverses the two positions relative to a UK right-hand-drive car. Both packs stay folded; separation is not deployment.',
  );
  // The wheel's two covers are cut away to show the driver's pack and, behind it, the
  // contact ring. Both share the wheel's axis, and the open side of the pack faces the driver.
  const wheel = steeringWheel(fronts, palette());
  for (const name of ['steering-wheel-cover', 'steering-wheel-back']) wheel.getObjectByName(name)!.visible = false;
  const hub = group('driver-module', fronts, [...steeringCentre]);
  hub.rotation.x = steeringTilt;
  mesh(hub, new THREE.TorusGeometry(0.05, 0.013, 8, 28), p.black, [0, -0.0138, 0.024]);
  const pack = group('', hub, [0, -0.0138, -0.033]);
  pack.rotation.y = Math.PI;
  foldedModule(pack, p.tan, p.metal, [0, 0, 0], [0.1, 0.08, 0.034]);
  // The passenger's pack lies under the leather of the dashboard top.
  foldedModule(fronts, p.tan, p.metal, [-0.35, 0.783, 0.545], [0.26, 0.13, 0.11]);
  for (const x of [-0.44, -0.26]) {
    beam(fronts, [x, 0.718, 0.545], [x, 0.683, 0.595], 0.012, p.metal);
    cylinder(fronts, 0.011, 0.025, p.dark, [x, 0.718, 0.545]);
  }
  box(fronts, [0.3, 0.05, 0.02], p.metal, [-0.35, 0.683, 0.601]);

  const thorax = part(
    root,
    'seat-modules',
    'Two thorax modules',
    [0, 0.735, -0.448],
    [0, 0.47, -0.06],
    'Each thorax airbag is a separate module with a carrier and fasteners on the outer backrest frame, beneath the bolster covering. A dedicated seat wire set supplies its electrical connection. The compact packs remain folded. Sports bucket seats use their own module variants; this view shows ordinary seats.',
  );
  for (const side of [-1, 1]) {
    // Each module leans with the outer edge of its backrest.
    const bolster = group('', thorax, [side * (seatCentre + 0.178), 0, 0]);
    bolster.rotation.x = -0.56;
    foldedModule(bolster, p.tan, p.metal, [0, 0, 0], [0.05, 0.15, 0.05]);
    box(bolster, [0.02, 0.165, 0.03], p.dark, [side * 0.01, 0, -0.012]);
    for (const y of [-0.06, 0.06])
      cylinder(bolster, 0.009, 0.022, p.metal, [side * 0.01, y, -0.024], [Math.PI / 2, 0, 0]);
  }

  const heads = part(
    root,
    'door-modules',
    'Two door head modules',
    [0, 0.745, 0.06],
    [0, 0.24, 0],
    'A separate head airbag is carried in each door. Together with the two seat-thorax bags, these four modules are the airbag part of POSIP; the doors also have side-impact protection elements. This view cuts away the door trim; it does not substitute roof curtains or predict which side deploys.',
    [0.71, 0.04, 0.08], // Foreground (+X) door head module surface.
  );
  for (const side of [-1, 1]) {
    box(heads, [0.028, 0.22, 0.54], p.green, [side * 0.735, -0.055, 0]);
    foldedModule(heads, p.tan, p.metal, [side * 0.71, 0.01, 0], [0.07, 0.15, 0.3], false);
    // PET 403-006 item 6 shows a long pack and a separate cylindrical inflator.
    cylinder(heads, 0.021, 0.2, p.metal, [side * 0.69, -0.1, -0.01], [Math.PI / 2, 0, 0]);
    tube(
      heads,
      [
        [side * 0.69, -0.1, 0.09],
        [side * 0.69, -0.06, 0.15],
        [side * 0.71, 0.01, 0.15],
      ],
      0.007,
      p.metal,
    );
    for (const z of [-0.17, 0.17]) box(heads, [0.08, 0.025, 0.04], p.metal, [side * 0.7, -0.09, z]);
  }
  return root;
}
