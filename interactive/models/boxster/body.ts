import * as THREE from 'three';
import { group, mesh } from '../geometry.ts';
import { centreIntakeOutline, frontDetails, frontIntakeOutline, frontLampOutline, rearDetails } from './bumpers.ts';
import { satinSilverFinish } from './finishes.ts';
import {
  headlamp,
  headlampFrame,
  headlampOutline,
  tailLamp,
  tailLampBandOutline,
  tailLampLedOutline,
  tailLampOutline,
} from './lights.ts';
import { archRadius, axles } from './shape.ts';
import { rearDeck, stopLampRegions } from './rear-deck.ts';
import type { ShellSurface, SurfaceFrame } from './shell';
import { buildShell, frame, sdf } from './shell.ts';
import type { Palette } from './surfaces';
import { ellipsoid, line3, patch, rounded, smooth2 } from './surfaces.ts';

function arch(axle: number) {
  const r = archRadius(axle);
  return (a: number, b: number) => (b > 0.329 ? Math.hypot(a - axle, b - 0.329) - r : Math.abs(a - axle) - r);
}

// Inner wheel-house wall so the arches never show daylight through the car.
function wheelHouse(parent: THREE.Object3D, p: Palette, side: number, axle: number) {
  const r = archRadius(axle) + 0.01;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0.16 - 0.329);
  shape.lineTo(-r, 0);
  shape.absarc(0, 0, r, Math.PI, 0, true);
  shape.lineTo(r, 0.16 - 0.329);
  shape.closePath();
  mesh(parent, new THREE.ShapeGeometry(shape, 24), p.rubber, [side * 0.5, 0.329, axle], [0, Math.PI / 2, 0]);
  mesh(
    parent,
    new THREE.CylinderGeometry(r, r, 0.34, 48, 1, true, 0, Math.PI),
    p.rubber,
    [side * 0.67, 0.329, axle],
    [0, 0, Math.PI / 2],
  );
}

// Outline given as approximate 3D points, projected into a frame.
const outline = (f: SurfaceFrame, points: number[][]) =>
  sdf.polygon(points.map((point) => f.to(new THREE.Vector3(...point))));
const frontFrame = frame([0, 0, 0], [0, 0, 1]);
const rearFrame = frame([0, 0, 0], [0, 0, -1]);
const sideFrame = (side: number) => frame([0, 0, 0], [side, 0, 0]);
const planFrame = frame([0, 0, 0], [0, 1, 0], new THREE.Vector3(0, 0, -1));
const leftDiffuser = sdf.roundedBox(-0.58, 0.245, 0.3, 0.052, 0.033);
const rightDiffuser = sdf.roundedBox(0.58, 0.245, 0.3, 0.052, 0.033);
// Side elevation [z, y]. The swept scoop follows the door seam and rear arch.
const sideInlet = [
  [-0.758, 0.618],
  [-0.742, 0.634],
  [-0.65, 0.634],
  [-0.556, 0.628],
  [-0.532, 0.612],
  [-0.498, 0.538],
  [-0.456, 0.448],
  [-0.408, 0.354],
  [-0.422, 0.336],
  [-0.478, 0.338],
  [-0.532, 0.376],
  [-0.606, 0.454],
  [-0.682, 0.534],
  [-0.738, 0.59],
];

function regions(p: Palette, surface: ShellSurface) {
  const list = stopLampRegions(p, planFrame);
  const lampBacking = p.silver.clone();
  lampBacking.color.set('#5a6268');
  lampBacking.roughness = 0.38;
  lampBacking.metalness = 0.52;
  for (const side of [-1, 1]) {
    const lamp = headlampFrame(surface, side);
    list.push({
      name: `headlamp-cover-${side}`,
      frame: lamp,
      sdf: headlampOutline(side),
      applies: (q: { z: number; x: number; y: number }) => q.z > 1.2 && q.x * side > 0.3 && q.y > 0.45,
      // The lamp factory supplies the curved, closed cover in this opening.
      material: null,
      // Leave clearance for the road-facing reflectors under the sloping lens.
      recess: { depth: 0.207, walls: p.black, floor: lampBacking },
    });
    const tail = frame([side * 0.7, 0.74, -1.85], [side * 0.55, 0.3, -0.8]);
    const tailOutline = outline(tail, tailLampOutline(side));
    const inLamp =
      (inner: {
        (a: number, b: number): number;
        (a: number, b: number): number;
        (arg0: number, arg1: number): number;
      }) =>
      (a: number, b: number) =>
        Math.max(tailOutline(a, b), inner(a, b));
    list.push({
      name: `tail-lamp-clear-${side}`,
      frame: tail,
      sdf: inLamp(outline(tail, tailLampBandOutline(side))),
      applies: (q: { z: number; x: number; y: number }) => q.z < -1.45 && q.x * side > 0.35 && q.y > 0.6,
      material: p.tailClear,
    });
    list.push({
      name: `tail-lamp-led-${side}`,
      frame: tail,
      sdf: inLamp(outline(tail, tailLampLedOutline(side))),
      applies: (q: { z: number; x: number; y: number }) => q.z < -1.45 && q.x * side > 0.35 && q.y > 0.6,
      material: p.tailLed,
    });
    list.push({
      name: `tail-lamp-${side}`,
      frame: tail,
      sdf: tailOutline,
      applies: (q: { z: number; x: number; y: number }) => q.z < -1.45 && q.x * side > 0.35 && q.y > 0.6,
      material: p.red,
    });
    for (const axle of axles)
      list.push({
        name: `wheel-arch-${side}-${axle > 0 ? 'front' : 'rear'}`,
        frame: sideFrame(side),
        sdf: (a: number, b: number) => arch(axle)(-side * a, b),
        applies: (q: { x: number; y: number }) => q.x * side > 0.42 && q.y < 0.8,
        material: null,
        recess: { depth: 0.06, walls: p.rubber },
      });
    const intake = sideFrame(side);
    list.push({
      name: `side-intake-${side}`,
      frame: intake,
      sdf: outline(
        intake,
        sideInlet.map(([z, y]) => [side, y, z]),
      ),
      applies: (q: { x: number; y: number }) => q.x * side > 0.6 && q.y > 0.3 && q.y < 0.7,
      material: null,
      recess: { depth: 0.045, walls: p.black, floor: p.rubber },
    });
    // The lamp claims its faces first; its walls lean up so they never coincide
    // with the intake walls below it.
    list.push({
      name: `front-lamp-${side}`,
      frame: frontFrame,
      sdf: outline(frontFrame, frontLampOutline(side)),
      applies: (q: { z: number; y: number }) => q.z > 1.8 && q.y > 0.3 && q.y < 0.5,
      material: p.lens,
      recess: { depth: 0.03, walls: p.chrome, floor: p.silver, direction: [0, 0.2, -1] },
    });
    list.push({
      name: `front-intake-${side}`,
      frame: frontFrame,
      sdf: outline(frontFrame, frontIntakeOutline(side)),
      applies: (q: { z: number; y: number }) => q.z > 1.8 && q.y < 0.5,
      material: null,
      recess: { depth: 0.06, walls: p.black, floor: p.rubber },
    });
  }
  list.push(
    {
      name: 'front-centre-intake',
      frame: frontFrame,
      sdf: outline(frontFrame, centreIntakeOutline()),
      applies: (q: { z: number; y: number }) => q.z > 1.9 && q.y < 0.4,
      material: null,
      recess: { depth: 0.06, walls: p.black, floor: p.rubber },
    },
    {
      name: 'front-lower-valance',
      frame: frontFrame,
      sdf: (x: number, y: number) => y - (0.179 + 0.022 * (x / 0.841) ** 4),
      applies: (q: { z: number }) => q.z > 1.66,
      material: p.black,
    },
    {
      name: 'cockpit',
      frame: planFrame,
      sdf: sdf.roundedBox(0, 0.03, 0.655, 0.69, 0.16),
      applies: (q: { y: number }) => q.y > 0.62,
      material: null,
      recess: { depth: 0.32, walls: p.black },
    },
    {
      name: 'rear-plate-recess',
      frame: rearFrame,
      sdf: sdf.polygon([
        [-0.343, 0.552],
        [-0.258, 0.569],
        [0.258, 0.569],
        [0.343, 0.552],
        [0.342, 0.514],
        [0.306, 0.411],
        [0.235, 0.394],
        [-0.235, 0.394],
        [-0.306, 0.411],
        [-0.342, 0.514],
      ]),
      applies: (q: { z: number; y: number }) => q.z < -1.9 && q.y < 0.65,
      material: null,
      recess: { depth: 0.035, walls: p.paint, floor: p.paint },
    },
    {
      name: 'exhaust-opening',
      frame: rearFrame,
      sdf: sdf.roundedBox(0, 0.285, 0.145, 0.068, 0.06),
      applies: (q: { z: number; y: number }) => q.z < -1.9 && q.y < 0.4,
      material: null,
      recess: { depth: 0.12, walls: p.black, floor: p.rubber },
    },
    {
      name: 'rear-diffuser',
      frame: rearFrame,
      sdf: (a: number, b: number) => Math.min(b - 0.2, leftDiffuser(a, b), rightDiffuser(a, b)),
      applies: (q: { z: number }) => q.z < -1.7,
      material: p.black,
    },
  );
  return list;
}

function seam(
  surface: ShellSurface,
  parent: THREE.Object3D,
  points: number[][],
  direction: number[],
  material: THREE.Material,
  radius = 0.0018,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((point) => new THREE.Vector3(...point)),
    false,
    'centripetal',
  );
  line3(
    parent,
    curve.getPoints(points.length * 10).map((point) => surface.on(point.toArray(), direction, 0.0012)),
    radius,
    material,
  );
}

function sideDetails(body: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const inward = [-side, 0, 0];
  const onSide = (z: number, y: number) => [side * 1.2, y, z];
  seam(
    surface,
    body,
    [
      [0.705, 0.867],
      [0.712, 0.73],
      [0.708, 0.5],
      [0.69, 0.38],
      [0.65, 0.315],
      [0.55, 0.292],
      [-0.2, 0.292],
      [-0.29, 0.315],
      [-0.36, 0.38],
      [-0.43, 0.48],
      [-0.48, 0.59],
      [-0.52, 0.71],
      [-0.56, 0.82],
      [-0.575, 0.867],
    ].map(([z, y]) => onSide(z, y)),
    inward,
    p.black,
  );
  // The rocker has a shallow painted lower ledge that fades into the arches.
  patch(
    body,
    '',
    (u, v) => {
      const z = -0.827 + 1.651 * u;
      const bevel = Math.sin(Math.PI * u) ** 0.55;
      const y = 0.255 + 0.047 * v;
      return surface.on(onSide(z, y), inward, 0.009 * bevel * Math.sin(Math.PI * v) - 0.002);
    },
    64,
    6,
    p.paint,
  );
  // Flush handle in a shallow dished recess.
  const at = surface.requireHit(onSide(-0.42, 0.72), inward);
  const handle = group(`door-handle-${side}`, body, at.point.toArray());
  handle.lookAt(at.point.clone().add(at.normal));
  ellipsoid(handle, [0.12, 0.028, 0.012], p.black, [0, 0, -0.004]);
  rounded(handle, [0.2, 0.026, 0.02], p.paint, [0, 0, 0.006], 0.012);
  ellipsoid(handle, [0.012, 0.012, 0.004], p.silver, [side * 0.085, 0, 0.016]);
  // Clear side indicator in the front bumper ahead of the wheel.
  const repeater = surface.requireHit(onSide(1.635, 0.51), inward);
  const marker = group(`clear-side-repeater-${side}`, body, repeater.point.toArray());
  marker.lookAt(repeater.point.clone().add(repeater.normal));
  rounded(marker, [0.17, 0.026, 0.012], p.chrome, [0, 0, 0], 0.012);
  rounded(marker, [0.16, 0.02, 0.014], p.lens, [0, 0, 0.004], 0.009);
  const inlet = group(`side-inlet-details-${side}`, body);
  inlet.userData.carPart = true;
  const trim = p.silver.clone();
  trim.setValues({ ...satinSilverFinish, name: 'Side intake satin silver' });
  line3(
    inlet,
    smooth2(sideInlet, 160).map(({ x: z, y }) => surface.on(onSide(z, y), inward, 0.001)),
    0.0035,
    trim,
    true,
  );
  // The inner cheek slopes in from the forward edge of the scoop.
  patch(
    inlet,
    '',
    (u, v) => surface.on(onSide(-0.532 + 0.116 * u - 0.015 * v, 0.61 - 0.26 * u), inward, -0.006 - 0.026 * v),
    24,
    5,
    trim,
  );
  for (const [y, rear, front] of [
    [0.576, -0.728, -0.514],
    [0.51, -0.664, -0.484],
    [0.442, -0.598, -0.452],
  ]) {
    patch(
      inlet,
      '',
      (u, v) => surface.on(onSide(rear + (front - rear) * u, y + 0.008 * v - 0.003 * u), inward, -0.01 - 0.026 * v),
      20,
      4,
      trim,
    );
  }
  // Mirror on the door top; stalk, painted shell and a dark glass face.
  const mirror = group(`mirror-${side}`, body, [side * 0.84, 0.914, 0.38]);
  ellipsoid(mirror, [0.081, 0.031, 0.054], p.black, [-side * 0.04, -0.044, 0.017], [0, 0, side * 0.31]);
  ellipsoid(mirror, [0.103, 0.046, 0.091], p.paint, [side * 0.033, 0, 0], [0, -side * 0.2, 0]);
  ellipsoid(mirror, [0.087, 0.036, 0.006], p.chrome, [side * 0.042, 0, -0.081], [0, -side * 0.14, 0]);
}

export function exterior(parent: THREE.Object3D, p: Palette) {
  const body = group('body', parent);
  const surface = buildShell(body, p.paint, (surface: ShellSurface) => regions(p, surface));
  for (const side of [-1, 1]) {
    for (const axle of axles) wheelHouse(body, p, side, axle);
    headlamp(body, p, headlampFrame(surface, side), side, surface);
    tailLamp(body, p, surface, side);
    sideDetails(body, p, surface, side);
  }
  const down = [0, -1, 0];
  const plan = (x: number, z: number) => [x, 1.5, z];
  // Bonnet: front edge above the bumper, sides along the inner wing edges.
  seam(
    surface,
    body,
    [
      [-0.6, 0.75],
      [-0.585, 1.2],
      [-0.55, 1.6],
      [-0.47, 1.86],
      [-0.4, 1.97],
      [-0.25, 2.018],
      [0, 2.035],
      [0.25, 2.018],
      [0.4, 1.97],
      [0.47, 1.86],
      [0.55, 1.6],
      [0.585, 1.2],
      [0.6, 0.75],
    ].map(([x, z]) => plan(x, z)),
    down,
    p.black,
  );
  rearDeck(body, p, surface);
  // Fuel flap on the right front wing (-X; +X is the car's left).
  const fuel = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    fuel.push(surface.on([-1.2, 0.7 + 0.045 * Math.sin(a), 1.04 + 0.085 * Math.cos(a)], [1, 0, 0], 0.0012));
  }
  line3(body, fuel, 0.0016, p.black, true);
  const crest = surface.requireHit(plan(0, 1.955), down);
  const badge = group('bonnet-crest', body, crest.point.toArray());
  badge.up.set(0, 0, -1);
  badge.lookAt(crest.point.clone().add(crest.normal));
  const shield = new THREE.Shape([
    new THREE.Vector2(-0.018, 0.025),
    new THREE.Vector2(0.018, 0.025),
    new THREE.Vector2(0.014, -0.009),
    new THREE.Vector2(0, -0.025),
    new THREE.Vector2(-0.014, -0.009),
  ]);
  mesh(
    badge,
    new THREE.ShapeGeometry(shield),
    new THREE.MeshStandardMaterial({ color: '#b69a52', metalness: 0.65, roughness: 0.28 }),
    [0, 0, 0.002],
  );
  frontDetails(body, p, surface);
  rearDetails(body, p, surface);
  return body;
}
