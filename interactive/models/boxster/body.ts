import * as THREE from 'three';
import { group, mesh } from '../geometry.ts';
import { crest } from './badges.ts';
import { beltEdge, beltOpening, beltRegions, beltSeams } from './belt.ts';
import { bumperRegions, frontDetails, rearDetails } from './bumpers.ts';
import { satinSilverFinish } from './finishes.ts';
import { fogLamp, headlamp, lampRegions, sideRepeater, tailLamp } from './lights.ts';
import { mirror } from './mirror.ts';
import {
  bonnetTrace,
  doorSeam,
  frontWingSeam,
  fuelFlap,
  handleOpenings,
  handleTrace,
  lampBonnetSeam,
  lampLidSeam,
  mirrored,
  rearWingSeam,
  sideIntakeBlades,
  sideIntakeLip,
  sideIntakeTrace,
  wheelOpenings,
  whole,
} from './outlines.ts';
import { rearDeck, rearDeckRegions, rearDeckReliefs, rearDeckSeams } from './rear-deck.ts';
import { axles } from './shape.ts';
import {
  around,
  buildShell,
  frame,
  onSurface,
  planFrame,
  planOutline,
  rolledEdge,
  sdf,
  sideFrame,
  smoothOutline,
  traced,
  type ShellFeatures,
  type ShellRegion,
  type ShellRelief,
  type ShellSurface,
} from './shell.ts';
import type { Palette } from './surfaces';
import { sheet } from './surfaces.ts';

// Middle of the door lock [height, distance ahead].
const lockCentre = [0.6975, -0.502] as const;
const lockDepth = 0.0045;
// A line around a wheel opening in side view as [z, y]. It drops straight to the
// road from hub height; the part below the sills only closes the outline.
function wheelOpening(axle: number, line: 'edge' | 'crease') {
  const measured = wheelOpenings[axle > 0 ? 'front' : 'rear'][line];
  const foot = ([ahead]: readonly [number, number], heights: number[]) => heights.map((y) => [ahead, y] as const);
  return [
    ...foot(measured[0], [-0.05, 0.08, 0.2]),
    ...measured,
    ...foot(measured[measured.length - 1], [0.2, 0.08, -0.05]),
  ].map(([ahead, y]) => [axle + ahead, y] as const);
}

// Front of the cabin, up to the dashboard. Beside and behind it the belt line takes over.
const cabinOutline = planOutline([
  [0, 0.8],
  [0.2, 0.782],
  [0.4, 0.724],
  [0.55, 0.65],
  [0.64, 0.57],
  [0.672, 0.47],
  [0.676, 0.25],
  [0.676, -0.2],
  [0.66, -0.45],
  [0.5, -0.5],
  [0, -0.5],
]);
const cowlOutline = planOutline([
  [0, 0.926],
  [0.16, 0.914],
  [0.333, 0.877],
  [0.5, 0.816],
  [0.6, 0.766],
  [0.66, 0.7],
  [0.695, 0.61],
  [0.7, 0.54],
  [0.64, 0.5],
  [0.4, 0.6],
  [0, 0.68],
]);

function features(p: Palette, surface: ShellSurface): ShellFeatures {
  const regions: ShellRegion[] = [],
    reliefs: ShellRelief[] = rearDeckReliefs();
  const seams = [...rearDeckSeams(surface), ...beltSeams(surface)];
  for (const side of [-1, 1]) {
    regions.push(...lampRegions(p, side));
    const f = sideFrame(side);
    // The side frame runs along -z on the left and +z on the right of the car.
    const inSide = (distance: (z: number, y: number) => number) => (a: number, b: number) => distance(-side * a, b);
    for (const axle of axles) {
      const [opening, crease] = (['edge', 'crease'] as const).map((line) =>
        inSide(sdf.outline(smoothOutline(wheelOpening(axle, line), 260))),
      );
      const bounds = new THREE.Box3(
        new THREE.Vector3(side > 0 ? 0.5 : -1, 0, axle - 0.5),
        new THREE.Vector3(side > 0 ? 1 : -0.5, 0.86, axle + 0.5),
      );
      regions.push({
        name: `wheel-arch-${side}-${axle > 0 ? 'front' : 'rear'}`,
        frame: f,
        sdf: opening,
        bounds,
        material: null,
        edge: rolledEdge(0.0035, 0.0025),
        recess: { depth: 0.05, walls: p.black },
      });
      // The lip turns inwards from a narrow crease: slightly beside the wheel, a
      // little more above it, where the wing leans out, and most below the ledge.
      const soft = 0.003;
      const fold = (y: number) =>
        0.2 + 0.1 * THREE.MathUtils.smoothstep(y, 0.5, 0.7) + 0.2 * (1 - THREE.MathUtils.smoothstep(y, 0.27, 0.39));
      reliefs.push({
        frame: f,
        sdf: crease,
        bounds,
        levels: [soft + 0.002, soft, 0, -soft, -0.012],
        direction: new THREE.Vector3(-side, 0, 0),
        depth: (a, b) => {
          const s = soft - crease(a, b);
          return s <= 0 ? 0 : fold(b) * (s < 2 * soft ? (s * s) / (4 * soft) : s - soft);
        },
      });
    }
    const intake = mirrored(side, sideIntakeTrace);
    regions.push({
      name: `side-intake-${side}`,
      frame: f,
      sdf: sdf.outline(traced(f, intake)),
      bounds: around(intake),
      material: null,
      edge: rolledEdge(0.005, 0.0035),
      recess: { depth: 0.075, walls: p.shadow, floor: p.shadow },
    });
    for (const [name, opening] of Object.entries(handleOpenings)) {
      const points = mirrored(side, opening);
      regions.push({
        name: `door-handle-${name}-${side}`,
        frame: f,
        sdf: sdf.outline(traced(f, points)),
        bounds: around(points),
        material: null,
        edge: rolledEdge(0.0035, 0.0025),
        recess: { depth: 0.03, walls: p.rubber, floor: p.shadow },
      });
    }
    // The lock lies at the bottom of a shallow dimple.
    const lock = new THREE.Vector3(side * 0.868, ...lockCentre);
    regions.push({
      name: `door-lock-${side}`,
      frame: f,
      sdf: inSide((z, y) => Math.hypot(z - lock.z, y - lock.y) - 0.0122),
      bounds: around([lock.toArray()]),
      material: null,
      edge: rolledEdge(0.0015, 0.001),
      recess: {
        depth: lockDepth,
        walls: p.paint,
        floor: p.silver,
        project: (point) =>
          new THREE.Vector3(-side * lockDepth, 0, 0)
            .add(point)
            .lerp(lock.clone().setX(point.x - side * lockDepth), 0.2),
      },
    });
    // Between the two openings the plate swells into a rounded pull.
    const pull = inSide((z, y) => y - 0.6973 + 0.0123 * (z + 0.47));
    reliefs.push({
      frame: f,
      sdf: pull,
      bounds: new THREE.Box3(
        new THREE.Vector3(side > 0 ? 0.8 : -0.95, 0.672, -0.5),
        new THREE.Vector3(side > 0 ? 0.95 : -0.8, 0.722, -0.32),
      ),
      levels: [-0.0145, -0.0115, -0.0075, -0.0025, 0.0025, 0.0075, 0.0115, 0.0145],
      depth: (a, b) => {
        const { smoothstep } = THREE.MathUtils,
          z = -side * a,
          t = Math.abs(pull(a, b)),
          radius = 0.0188,
          reach = 0.0175;
        const ends = smoothstep(z, -0.484, -0.446) * (1 - smoothstep(z, -0.354, -0.33));
        const round = radius - Math.sqrt(radius ** 2 - Math.min(t, reach) ** 2) - 0.003;
        return ends * round * (1 - smoothstep(t, reach, reach + 0.004));
      },
    });
    seams.push(
      { name: `door-seam-${side}`, points: onSurface(surface, mirrored(side, doorSeam), 0.012), width: 0.0024 },
      {
        name: `door-handle-seam-${side}`,
        points: onSurface(surface, mirrored(side, handleTrace), 0.004, true),
        closed: true,
        width: 0.0012,
      },
      {
        name: `front-wing-seam-${side}`,
        points: onSurface(surface, mirrored(side, frontWingSeam), 0.01),
        width: 0.0014,
      },
      { name: `rear-wing-seam-${side}`, points: onSurface(surface, mirrored(side, rearWingSeam), 0.01), width: 0.0014 },
      { name: `lamp-lid-seam-${side}`, points: onSurface(surface, mirrored(side, lampLidSeam), 0.01), width: 0.0014 },
      {
        name: `lamp-bonnet-seam-${side}`,
        points: onSurface(surface, mirrored(side, lampBonnetSeam), 0.01),
        width: 0.0014,
      },
    );
  }
  const cabin = sdf.outline(cabinOutline);
  regions.push(
    ...bumperRegions(p),
    {
      name: 'cockpit',
      frame: planFrame,
      sdf: (a, b) => Math.min(cabin(a, b), beltOpening(a, b)),
      bounds: new THREE.Box3(new THREE.Vector3(-0.78, 0.6, -1.1), new THREE.Vector3(0.78, 1.1, 0.86)),
      material: null,
      edge: beltEdge,
      recess: { depth: 0.27, walls: p.black },
    },
    {
      name: 'windscreen-cowl',
      frame: planFrame,
      sdf: sdf.outline(cowlOutline),
      bounds: new THREE.Box3(new THREE.Vector3(-0.76, 0.6, 0.45), new THREE.Vector3(0.76, 1.1, 0.97)),
      material: p.black,
      edge: rolledEdge(0.004, 0.003),
      inset: {
        // Starts where the rolled edge of the paint ends, so the joint is closed.
        depth: (s) => 0.003 + 0.013 * Math.min(1, -s / 0.03),
        slope: (s) => (s > -0.0299 ? -0.013 / 0.03 : 0),
        levels: [-0.03],
      },
    },
    ...beltRegions(p),
    ...rearDeckRegions(p),
  );
  seams.push({ name: 'bonnet-seam', points: onSurface(surface, whole(bonnetTrace), 0.006, true), closed: true });
  const flapFrame = frame(fuelFlap.centre, fuelFlap.outward),
    inward = flapFrame.n.clone().negate().toArray();
  const flap = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * 2 * Math.PI;
    const point = flapFrame.from(fuelFlap.halfLength * Math.cos(a), fuelFlap.halfHeight * Math.sin(a));
    return surface.requireHit(point.toArray(), inward).point;
  });
  seams.push({ name: 'fuel-flap-seam', points: flap, closed: true, width: 0.0016 });
  return { regions, reliefs, seams, gap: p.rubber, floor: p.shadow };
}

// Plastic liner behind each opening, so the arches never show daylight. It
// stands clear of the paint's edge, ends just inside the wing and reaches down to
// the floor on both sides of the wheel.
function wheelHouse(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number, axle: number) {
  const inboard = 0.5,
    clear = 0.012;
  const opening = wheelOpening(axle, 'edge').filter(([, y]) => y > 0.3);
  const [front, back] = [opening[0], opening[opening.length - 1]].map(
    ([z]) => [z, surface.requireHit([side * 0.78, 0, z], [0, 1, 0]).point.y] as const,
  );
  const rim = new THREE.CatmullRomCurve3(
    [front, ...opening, back].map(([z, y]) => new THREE.Vector3(0, y, z)),
    false,
    'centripetal',
  );
  const steps = 64;
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const point = rim.getPointAt(i / steps),
      along = rim.getTangentAt(i / steps);
    point.add(new THREE.Vector3(0, -along.z, along.y).multiplyScalar(clear));
    const skin = surface.requireHit([side * 1.1, point.y, point.z], [-side, 0, 0]);
    return { point, reach: Math.min(0.86, Math.abs(skin.point.x) - 0.03) };
  });
  mesh(
    parent,
    new THREE.ShapeGeometry(new THREE.Shape(line.map(({ point }) => new THREE.Vector2(-point.z, point.y)))),
    p.rubber,
    [side * inboard, 0, 0],
    [0, Math.PI / 2, 0],
  );
  sheet(
    parent,
    `wheel-arch-liner-${axle > 0 ? 'f' : 'r'}${side > 0 ? 'l' : 'r'}`,
    (u, v) => {
      const { point, reach } = line[Math.round(u * steps)];
      return [side * THREE.MathUtils.lerp(inboard, reach, v), point.y, point.z];
    },
    steps,
    1,
    p.rubber,
  );
}

// The shell itself forms the door handle and its lock; only the keyhole is added.
function doorKeyhole(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const { point, normal } = surface.requireHit([side * 1.1, ...lockCentre], [-side, 0, 0]);
  const keyhole = mesh(parent, new THREE.PlaneGeometry(0.0085, 0.0016), p.rubber, point.toArray());
  keyhole.name = `door-keyhole-${side}`;
  keyhole.position.x -= side * (lockDepth - 0.0002);
  keyhole.lookAt(keyhole.position.clone().add(normal));
}

function sideInlet(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const inlet = group(`side-inlet-details-${side}`, parent);
  inlet.userData.carPart = true;
  const trim = p.silver.clone();
  trim.setValues({ ...satinSilverFinish, name: 'Side intake satin silver' });
  const inward = [-side, 0, 0];
  const at = (z: number, y: number, lift: number) =>
    new THREE.Vector3(...(surface.on([side * 1.1, y, z], inward, lift) as [number, number, number]));
  const deeper = (point: THREE.Vector3, depth: number) => point.setX(point.x - side * depth).toArray();
  const loop = (points: readonly (readonly number[])[]) =>
    new THREE.CatmullRomCurve3(
      points.map(([y, z]) => new THREE.Vector3(0, y, z)),
      true,
      'centripetal',
    );
  // The silver frame stands a few millimetres inside the paint. Its lip runs down
  // to the blades; from there the walls lead straight into the black duct.
  const outline = loop(sideIntakeTrace.map(([, y, z]) => [y, z])),
    lip = loop(sideIntakeLip);
  const ring = (from: number, to: number, material: THREE.Material) =>
    sheet(
      inlet,
      '',
      (u, v) => {
        const edge = outline.getPoint(u),
          end = lip.getPoint(u),
          along = outline.getTangent(u);
        const across = new THREE.Vector3(0, along.z, -along.y);
        if (across.dot(end.clone().sub(edge)) < 0) across.negate();
        const crest = edge.clone().addScaledVector(across, 0.0058);
        const forward = THREE.MathUtils.smoothstep(end.distanceTo(edge), 0.009, 0.0145);
        const drop = THREE.MathUtils.lerp(0.004, 0.014, forward),
          duct = THREE.MathUtils.lerp(0.05, 0.057, forward);
        const rim = (inside: number, depth: number) => [edge.addScaledVector(across, inside), depth] as const,
          slope = (t: number) => [crest.lerp(end, t), 0.0008 + (drop - 0.0008) * t ** 0.9] as const,
          wall = (depth: number) => [end, depth] as const;
        const [point, depth] = [
          () => rim(0.0045, 0.03),
          () => rim(0.0039, 0.003),
          () => rim(0.0046, 0.0013),
          () => slope(0),
          () => slope(0.33),
          () => slope(0.7),
          () => slope(0.97),
          () => wall(drop + 0.004),
          () => wall((drop + duct) / 2),
          () => wall(duct),
        ][Math.round(THREE.MathUtils.lerp(from, to, v))]();
        return deeper(at(point.z, point.y, -Math.min(depth, drop)), Math.max(0, depth - drop));
      },
      152,
      to - from,
      material,
      true,
    );
  // The outer side of the frame only shows as a dark gap beside the paint.
  ring(0, 1, p.shadow);
  ring(1, 9, trim);
  // Level blades with a rounded silver edge, thickest at the tip. Behind the edge
  // they are as dark as the duct.
  const columns = 26;
  for (const [y, rear, front] of sideIntakeBlades) {
    const section = (from: number, to: number, material: THREE.Material) =>
      sheet(
        inlet,
        '',
        (u, v) => {
          const along = (Math.round(u * columns) / columns) ** 1.7,
            tip = Math.min(1, along / 0.045),
            round = Math.sqrt(1 - (1 - tip) ** 2);
          const half = THREE.MathUtils.lerp(0.0044, 0.0027, along ** 0.8) * round;
          const nose = [-90, -60, -30, 0, 30, 60, 90].map((angle) => {
            const a = THREE.MathUtils.degToRad(angle);
            return [half * (1 - Math.cos(a)), half * Math.sin(a)];
          });
          const points = [
            [0.042, 0],
            [0.012, -0.6 * half],
            [0.007, -0.92 * half],
            ...nose,
            [0.007, 0.98 * half],
            [0.012, 0.8 * half],
            [0.042, 0.003],
          ];
          const [back, up] = points[Math.round(THREE.MathUtils.lerp(from, to, v))];
          const edge = at(THREE.MathUtils.lerp(front, rear, along), y, -0.013 - 0.0044 * (1 - round));
          return deeper(edge.setY(y + up), back);
        },
        columns,
        to - from,
        material,
      );
    section(1, 11, trim);
    section(0, 1, p.shadow);
    section(11, 12, p.shadow);
  }
  return inlet;
}

export function exterior(parent: THREE.Object3D, p: Palette) {
  const body = group('body', parent);
  const surface = buildShell(body, p.paint, (shell) => features(p, shell));
  for (const side of [-1, 1]) {
    for (const axle of axles) wheelHouse(body, p, surface, side, axle);
    headlamp(body, p, surface, side);
    tailLamp(body, p, surface, side);
    fogLamp(body, p, surface, side);
    sideRepeater(body, p, surface, side);
    doorKeyhole(body, p, surface, side);
    sideInlet(body, p, surface, side);
    mirror(body, p, side);
  }
  rearDeck(body, p, surface);
  const at = surface.requireHit([0, 0.651, 1.948], [0, -0.6, -1]);
  const badge = crest(body, 'bonnet-crest', 0.054, at.point.addScaledVector(at.normal, 0.001).toArray());
  badge.lookAt(badge.position.clone().add(at.normal));
  frontDetails(body, p, surface);
  rearDetails(body, p, surface);
  return body;
}
