import * as THREE from 'three';
import {
  assembly,
  beam,
  box,
  materials,
  mesh,
  part,
  sphere,
} from '../../../../interactive/three/component-geometry.ts';
import type { ExplorerConfig } from '../../../../interactive/types';

import { palette } from '../../../../interactive/models/boxster/surfaces.ts';
import { windscreenFrame, windscreenPoint } from '../../../../interactive/models/boxster/windscreen.ts';

export const config: ExplorerConfig = {
  id: 'body-explorer',
  title: 'From the car to the body shell',
  location:
    'The 2010 2.9 carries its occupants within a joined shell between the axles. The sills run below the door openings; the floor and tunnel connect the open passenger compartment.',
  overview:
    'Follow the lower shell, seat-support frames, bulkheads and reinforced windscreen frame. The rear cabin wall has a separate engine-access cover behind its trim; the fabric hood and luggage lids are other closures.',
  assembled:
    'The formed floor and raised tunnel connect the sills. A seat-support frame sits on each side of the tunnel. The front bulkhead and rear cabin wall complete the cabin boundaries; a small removable cover closes a service opening in the rear wall.',
  exploded:
    'The floor, tunnel, reinforced sills, seat supports and bulkheads are joined body regions. The separate rear-wall access cover is a service part. Offsets distinguish these relationships without specifying cuts, joints or removal order.',
  focus: 'floor',
  hideCarParts: ['chassis', 'windscreen-frame'],
  direction: [1.2, 1.05, 1.5],
  note: 'PET-backed assembly identities; shapes and positions are illustrative. Glazing, trim, outer closures and roof mechanism are omitted. The rear-wall service cover is shown separately. No seam map, cutting sequence or structural performance prediction.',
  connections: [
    {
      from: 'floor',
      to: 'left-sill',
      label: 'Floor and transverse members join the left side structure',
      kind: 'structure',
    },
    {
      from: 'floor',
      to: 'right-sill',
      label: 'Floor and transverse members join the right side structure',
      kind: 'structure',
    },
    {
      from: 'floor',
      to: 'tunnel',
      label: 'Formed centre region connects the two floor areas',
      kind: 'structure',
    },
    {
      from: 'front-bulkhead',
      to: 'left-sill',
      label: 'Front cabin region joins the left sill',
      kind: 'structure',
    },
    {
      from: 'front-bulkhead',
      to: 'right-sill',
      label: 'Front cabin region joins the right sill',
      kind: 'structure',
    },
    {
      from: 'rear-bulkhead',
      to: 'floor',
      label: 'Rear cabin wall joins the lower shell',
      kind: 'structure',
    },
    {
      from: 'windscreen-frame',
      to: 'front-bulkhead',
      label: 'Reinforced frame continues into the front cabin structure',
      kind: 'structure',
    },
    {
      from: 'tunnel',
      to: 'front-bulkhead',
      label: 'Centre tunnel meets the front transverse region',
      kind: 'structure',
    },
    {
      from: 'rear-bulkhead',
      to: 'left-sill',
      label: 'Rear transverse region joins the side structure',
      kind: 'structure',
    },
    {
      from: 'rear-bulkhead',
      to: 'right-sill',
      label: 'Rear transverse region joins the side structure',
      kind: 'structure',
    },
    {
      from: 'seat-supports',
      to: 'floor',
      label: 'Left and right seat-support frames join the floor beside the tunnel',
      kind: 'structure',
    },
    {
      from: 'rear-service-cover',
      to: 'rear-bulkhead',
      label: 'Removable cover closes the rear-wall service opening behind the cabin trim',
      kind: 'mechanical',
    },
  ],
};

// The shell fits below the carpet and between the trim and the outer skin, so that the closed car
// hides it. The sills, floor and tunnel share this length along the car and its middle.
const shellLength = 1.48,
  shellMiddle = 0.07;

// Hollow formed section. This teaches section depth, not Porsche's exact profile.
function sillSection(
  parent: THREE.Object3D<THREE.Object3DEventMap>,
  surface: THREE.Material<THREE.MaterialEventMap> | THREE.Material<THREE.MaterialEventMap>[],
) {
  const outline = [
    [-0.069, -0.08],
    [0.069, -0.08],
    [0.082, 0.05],
    [0.042, 0.11],
    [-0.042, 0.11],
    [-0.082, 0.05],
  ];
  const shape = new THREE.Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const opening = new THREE.Path();
  [...outline]
    .reverse()
    .forEach(([x, y], i) => (i ? opening.lineTo(x * 0.65, y * 0.65) : opening.moveTo(x * 0.65, y * 0.65)));
  opening.closePath();
  shape.holes.push(opening);
  const section = new THREE.ExtrudeGeometry(shape, { depth: shellLength, steps: 1, bevelEnabled: false });
  section.translate(0, 0, -shellLength / 2);
  mesh(parent, section, surface);
  // Joining flange and an inner longitudinal reinforcement remain visible.
  for (const x of [-0.07, 0.07]) box(parent, [0.026, 0.018, shellLength], surface, [x, -0.065, 0]);
}

// The rear access cover has a lower clearance notch in PET 807-005, item 10.
// Its outline here preserves that distinction without copying factory dimensions.
function accessOutline(target: THREE.Path, inset = 0) {
  target.moveTo(-0.26 + inset, 0.025);
  target.lineTo(-0.1, 0.025);
  target.quadraticCurveTo(-0.1, 0.15, 0, 0.15);
  target.quadraticCurveTo(0.1, 0.15, 0.1, 0.025);
  target.lineTo(0.26 - inset, 0.025);
  target.lineTo(0.26 - inset, 0.29);
  target.lineTo(0.2, 0.35 - inset);
  target.lineTo(-0.2, 0.35 - inset);
  target.lineTo(-0.26 + inset, 0.29);
  target.closePath();
}

function formedWall(
  parent: THREE.Object3D<THREE.Object3DEventMap>,
  surface: THREE.Material<THREE.MaterialEventMap> | THREE.Material<THREE.MaterialEventMap>[],
  width: number,
  height: number,
  // The lower outer corners make room for the wheel housings: [half width, height]. Without them
  // this is the rear wall with its service opening.
  corner?: readonly [number, number],
) {
  const foot = corner ? 2 * corner[0] : width;
  if (corner) {
    const wall = new THREE.Shape(
      [
        [-corner[0], 0],
        [corner[0], 0],
        [corner[0], corner[1] - 0.05],
        [width / 2, corner[1]],
        [width / 2, height],
        [-width / 2, height],
        [-width / 2, corner[1]],
        [-corner[0], corner[1] - 0.05],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    mesh(parent, new THREE.ExtrudeGeometry(wall, { depth: 0.022, bevelEnabled: false }), surface, [0, 0, -0.011]);
  } else {
    const wall = new THREE.Shape();
    wall.moveTo(-width / 2, 0);
    wall.lineTo(width / 2, 0);
    wall.lineTo(width / 2, height);
    wall.lineTo(-width / 2, height);
    wall.closePath();
    const opening = new THREE.Path();
    accessOutline(opening, 0.012);
    wall.holes.push(opening);
    mesh(parent, new THREE.ExtrudeGeometry(wall, { depth: 0.022, bevelEnabled: false }), surface);
  }
  box(parent, [foot, 0.055, 0.09], surface, [0, 0, -0.025]);
  box(parent, [width, 0.07, 0.085], surface, [0, height, -0.025]);
  for (const x of [-0.46, -0.23, 0.23, 0.46]) {
    if (!corner && Math.abs(x) < 0.3) continue;
    box(parent, [0.028, height * 0.78, 0.042], surface, [x, height / 2, -0.028]);
  }
}

export function createAssembly() {
  const root = assembly('body-shell');
  const m = materials();
  const floor = part(
    root,
    'floor',
    'Floor and crossmembers',
    [0, 0.205, shellMiddle],
    [0, -0.28, 0],
    'PET 801-020 separates the formed floor from the left and right seat-support frames. Its raised centre is the tunnel, shown separately here to explain the section. Ribs, dimensions and seams remain illustrative rather than a factory pressing or weld map.',
    [0.38, 0.02, 0.38],
  );
  for (const side of [-1, 1]) {
    box(floor, [0.56, 0.025, shellLength], m.metal, [side * 0.4, 0, 0]);
    box(floor, [0.02, 0.065, shellLength], m.green, [side * 0.668, 0.025, 0]);
    for (const x of [0.23, 0.38, 0.53]) box(floor, [0.022, 0.018, 1.28], m.metal, [side * x, 0.022, 0.015]);
  }
  for (const z of [-0.68, 0.68]) {
    box(floor, [1.32, 0.055, 0.065], m.green, [0, 0.03, z]);
    box(floor, [1.33, 0.014, 0.095], m.metal, [0, 0.063, z]);
  }
  const supports = part(
    root,
    'seat-supports',
    'Seat-support frames',
    [0, 0.225, 0.1],
    [0, 0.24, 0.1],
    'PET 801-020, item 2, identifies separate left and right formed seat-support frames beside the centre tunnel. Their open shapes support the seat mounting regions above the floor. They are joined body parts; the separation here does not imply bolt-on removal.',
    [0.38, 0.055, -0.18],
  );
  for (const side of [-1, 1]) {
    const centre = side * 0.38;
    for (const x of [-0.225, 0.225]) {
      box(supports, [0.045, 0.065, 1.02], m.warm, [centre + x, 0.025, 0]);
      // Lower floor-mounting flange rails visually tie the support frame to the floor pan.
      box(supports, [0.072, 0.012, 1.06], m.metal, [centre + x, -0.008, 0]);
    }
    for (const z of [-0.49, 0.03, 0.49]) {
      box(supports, [0.49, 0.065, 0.055], m.warm, [centre, 0.025, z]);
      box(supports, [0.49, 0.012, 0.08], m.metal, [centre, -0.008, z]);
    }
  }
  const left = part(
    root,
    'left-sill',
    'Left sill',
    [0.745, 0.29, shellMiddle],
    [0.43, 0, 0],
    'The left sill contains more than an outer skin: PET 801-050 distinguishes the sill and its inner reinforcement. Its floor and pillar connections share loads around the open roof. This hollow section and inner web illustrate those layers without specifying their production profiles.',
  );
  sillSection(left, m.green);
  box(left, [0.014, 0.14, shellLength - 0.07], m.metal, [0, 0.015, 0]);
  const right = part(
    root,
    'right-sill',
    'Right sill',
    [-0.745, 0.29, shellMiddle],
    [-0.43, 0, 0],
    'The right sill forms the corresponding lower side of the shell. The floor and transverse connections join it to the opposite side; neither sill acts as an isolated beam.',
  );
  sillSection(right, m.green);
  box(right, [0.014, 0.14, shellLength - 0.07], m.metal, [0, 0.015, 0]);
  const tunnel = part(
    root,
    'tunnel',
    'Centre tunnel',
    [0, 0.235, shellMiddle],
    [0, 0.3, 0],
    'The raised centre tunnel is a formed region of the lower shell. It joins the floor areas and transverse regions; it is not a separate ladder chassis. Trim above it is not represented.',
    [0, 0.165, -0.22],
  );
  box(tunnel, [0.15, 0.025, shellLength], m.green, [0, 0.145, 0]);
  for (const side of [-1, 1]) {
    box(tunnel, [0.025, 0.15, shellLength], m.green, [side * 0.087, 0.07, 0], [0, 0, side * 0.2]);
    box(tunnel, [0.055, 0.015, shellLength], m.metal, [side * 0.12, 0, 0]);
  }
  for (const z of [-0.5, -0.15, 0.2, 0.55]) box(tunnel, [0.15, 0.016, 0.03], m.metal, [0, 0.162, z]);
  const front = part(
    root,
    'front-bulkhead',
    'Front bulkhead region',
    [0, 0.235, 0.85],
    [0, 0.12, 0.4],
    'Ahead of the footwells, the front bulkhead region joins the lower cabin, the side structures and the base of the windscreen frame. Its transverse connection is part of the shell rather than a luggage lid.',
  );
  formedWall(front, m.warm, 1.42, 0.37, [0.49, 0.3]);
  // Subtle crossmember relief and footwell stiffening ribs along the cabin face.
  box(front, [1.34, 0.032, 0.028], m.metal, [0, 0.29, -0.02]);
  box(front, [0.96, 0.026, 0.026], m.green, [0, 0.145, -0.022]);
  // Two toe boards rise from the floor to the wall, just below the car's carpet.
  for (const side of [-1, 1]) {
    box(front, [0.49, 0.024, 0.28], m.metal, [side * 0.36, 0.099, -0.104], [-0.98, 0, 0]);
    for (const dx of [-0.12, 0.12])
      box(front, [0.022, 0.012, 0.24], m.warm, [side * 0.36 + dx, 0.107, -0.116], [-0.98, 0, 0]);
  }
  const rear = part(
    root,
    'rear-bulkhead',
    'Rear cabin wall',
    [0, 0.235, -0.675],
    [0, 0.15, -0.42],
    'The rear cabin wall meets the floor and side structure. PET 807-005 distinguishes its rear-panel trim, crossmember trim and small engine-access cover from the larger cover above the engine. The opening and stiffeners are simplified; the wall is not a removable engine cover.',
  );
  formedWall(rear, m.warm, 1.42, 0.52);
  const service = part(
    root,
    'rear-service-cover',
    'Rear-wall service cover',
    [0, 0.235, -0.642],
    [-0.12, 0.56, 0.28],
    'The separate rear-wall engine-access cover is PET 807-005, item 10, behind cabin trim items 11 and 12. It is different from the top engine cover, item 5, and its seal, item 7. The lower notch and stiffening ribs are schematic; no removal sequence or seal specification is inferred.',
    [0, 0.24, 0.018],
  );
  const cover = new THREE.Shape();
  accessOutline(cover);
  mesh(service, new THREE.ExtrudeGeometry(cover, { depth: 0.018, bevelEnabled: false }), m.metal);
  for (const side of [-1, 1]) {
    beam(service, [side * 0.16, 0.07, 0.025], [side * 0.13, 0.27, 0.025], 0.012, m.green);
  }
  const frame = part(
    root,
    'windscreen-frame',
    'Windscreen frame',
    [0, 0, 0],
    [0, 0.38, 0.1],
    'The windscreen frame contains a reinforced steel element and continues into the front cabin structure. Its outer shape is shared with the car; the internal steel reinforcement is not separately sectioned. Glass stays with the fading car context. This is not a folding roof bow.',
    [0, 1.202, 0.112],
  );
  windscreenFrame(frame, palette());
  for (const side of [-1, 1]) {
    const base = new THREE.Vector3().fromArray(windscreenPoint(side < 0 ? 0 : 1, 0)),
      elbow = [side * 0.72, 0.52, 0.8];
    // Continue each pillar into the sill/bulkhead junction, without moving glass.
    // It is slim at the top, where the wing covers it.
    const down = new THREE.Vector3().fromArray(elbow).sub(base);
    const [neck, shoulder] = [0.03, 0.2].map((share) => base.clone().addScaledVector(down, share));
    const taper = mesh(
      frame,
      new THREE.CylinderGeometry(0.036, 0.014, neck.distanceTo(shoulder), 24),
      m.green,
      neck.clone().add(shoulder).multiplyScalar(0.5).toArray(),
    );
    taper.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), down.normalize());
    beam(frame, shoulder.toArray(), elbow, 0.036, m.green);
    beam(frame, elbow, [side * 0.735, 0.34, 0.72], 0.04, m.green);
    sphere(frame, 0.04, m.green, elbow);
    beam(front, [side * 0.72, 0.325, -0.05], [side * 0.57, 0.375, -0.135], 0.032, m.metal);
  }
  beam(front, [-0.57, 0.375, -0.135], [0.57, 0.375, -0.135], 0.034, m.green);
  return root;
}
