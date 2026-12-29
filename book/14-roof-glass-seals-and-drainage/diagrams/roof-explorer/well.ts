import * as THREE from 'three';
import { roofOpening, roofRim, type Trace } from '../../../../interactive/models/boxster/outlines.ts';
import { mappedShape, profile, sheet, smooth } from '../../../../interactive/models/boxster/surfaces.ts';
import { group } from '../../../../interactive/models/geometry.ts';
import type { MechanismFinishes } from './finishes.ts';
import {
  at,
  bar,
  bolt,
  hole,
  oblong,
  pair,
  pin,
  placed,
  plate,
  raised,
  rounding,
  run,
  strip,
  type Flat,
} from './shapes.ts';

// The compartment for the folded roof, after PET 811-013 and photographs of a half-open roof.
// Both edges of its cover run from the middle of the car round to the corner behind the left door.
const curve = (trace: Trace) =>
  new THREE.CatmullRomCurve3(
    trace.map((point) => at(...point)),
    false,
    'centripetal',
  );
const outer = curve(roofOpening),
  inner = curve(roofRim);
const shares = run(0, 1, 400).map((share) => ({ share, point: outer.getPointAt(share) }));
// Each value becomes the average of its neighbours, fewer of them towards both ends.
const evened = <T>(list: readonly T[], reach: number, average: (some: readonly T[]) => T) =>
  list.map((_, i) => {
    const near = Math.min(reach, i, list.length - 1 - i);
    return average(list.slice(i - near, i + near + 1));
  });
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
interface InsideLine {
  curve: THREE.CatmullRomCurve3;
  /** How far along the curve each share of the edge's way lies. */
  ways: readonly number[];
}
const insideLines = new Map<number, InsideLine>();
// That edge moved inwards. The loops that its corners would leave are cut off and rounded.
function insideLine(inside: number): InsideLine {
  const known = insideLines.get(inside);
  if (known) return known;
  const smoothCurve = (points: THREE.Vector3[]) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    curve.arcLengthDivisions = 1200;
    return curve;
  };
  const line = shares.map(({ share, point }) => {
    const along = outer.getTangentAt(share);
    return point.clone().addScaledVector(at(-along.z, 0, along.x).normalize(), inside);
  });
  const tight = line.map(({ x, z }) =>
    shares.every(({ point }) => Math.hypot(point.x - x, point.z - z) > inside - 0.0008),
  );
  let result: InsideLine = { curve: smoothCurve(line), ways: shares.map(({ share }) => share) };
  if (tight.includes(false)) {
    const kept = line.filter((_, i) => tight[i]),
      lengths = [0];
    for (let i = 1; i < kept.length; i++) lengths.push(lengths[i - 1] + kept[i].distanceTo(kept[i - 1]));
    let last = -1;
    const ways = tight.map((fits) => {
      if (fits) last++;
      return lengths[Math.max(0, last)] / lengths.at(-1)!;
    });
    result = {
      curve: smoothCurve(
        evened(smoothCurve(kept).getSpacedPoints(400), 8, (some) =>
          at(mean(some.map(({ x }) => x)), mean(some.map(({ y }) => y)), mean(some.map(({ z }) => z))),
        ),
      ),
      ways: evened(ways, 12, mean),
    };
  }
  insideLines.set(inside, result);
  return result;
}
/**
 * A share of the way along the opening's edge, metres inside it and below the paint.
 * Negative shares lead along the car's right.
 */
export function besideOpening(share: number, inside: number, below: number) {
  const { curve, ways } = insideLine(inside),
    place = Math.min(1, Math.abs(share)) * (ways.length - 1),
    i = Math.min(ways.length - 2, Math.floor(place));
  const { x, y, z } = curve.getPoint(ways[i] + (ways[i + 1] - ways[i]) * (place - i));
  return at(share < 0 ? -x : x, y - below, z);
}
// Shares of that way at places along the car's side.
export const openingAt = (z: number) =>
  shares
    .filter(({ point }) => point.x > 0.69)
    .reduce((best, one) => (Math.abs(one.point.z - z) < Math.abs(best.point.z - z) ? one : best)).share;

const floorLevel = 0.69,
  shelfLevel = 0.8,
  ledgeLevel = 0.735,
  wallInside = 0.045,
  // Where the ledge ends and the shelves over the wheel housings begin.
  ledgeEnd = 0.487;
const wallCurve = insideLine(wallInside).curve,
  wallLength = wallCurve.getLength();
/** A place on the rear wall: metres along it from the middle of the car, and below its top. */
function onWall(along: number, down: number) {
  const { x, y, z } = wallCurve.getPointAt(Math.min(1, Math.abs(along) / wallLength));
  return at(along < 0 ? -x : x, y - 0.033 - down, z);
}
// Metres along the wall to its first place that fits.
const wallTo = (fits: (point: THREE.Vector3) => boolean) =>
  run(0, wallLength, 1500).find((along) => fits(onWall(along, 0)))!;
// How far back the wall stands beside the middle of the car.
const wallBehind = run(0, 0.52, 40).map((along): Flat => {
  const { x, z } = onWall(along, 0);
  return [x, z];
});
// How the rail that ends the lining below the window bends forwards at the sides, and the floor under it.
export const railBend = (x: number) => 0.03 * (x / 0.47) ** 2;

function floor(parent: THREE.Object3D, metal: THREE.Material) {
  // Its section along the car: front flange, a step, the deep part and the ledge for the motor.
  const length: Flat[] = [
    [-0.64, shelfLevel],
    [-0.662, shelfLevel],
    [-0.669, 0.797],
    [-0.673, 0.789],
    [-0.676, 0.764],
    [-0.679, 0.754],
    [-0.687, 0.749],
    [-0.72, 0.748],
    [-0.765, 0.748],
    [-0.775, 0.7465],
    [-0.781, 0.741],
    [-0.784, 0.732],
    [-0.7875, 0.705],
    [-0.791, 0.696],
    [-0.8, 0.692],
    [-0.83, floorLevel],
    [-0.9045, floorLevel],
    [-0.9055, floorLevel],
    [-1.1, floorLevel],
    [-1.11, 0.692],
    [-1.116, 0.697],
    [-1.119, 0.705],
    [-1.122, 0.722],
    [-1.126, 0.731],
    [-1.134, ledgeLevel],
    [-1.18, ledgeLevel],
    [-1.243, ledgeLevel],
  ];
  // Its section across the car, as places from the middle and heights above the floor.
  const half: Flat[] = [
    ...run(0, 0.44, 11).map((x): Flat => [x, 0]),
    [0.456, 0.0008],
    [0.4655, 0.004],
    [0.4715, 0.0095],
    [0.4745, 0.018],
  ];
  const wall: Flat[] = [
    [0.4765, 0.786],
    [0.4785, 0.794],
    [0.483, 0.7985],
    [0.487, shelfLevel],
    [0.501, shelfLevel],
  ];
  const across = [...half, ...wall],
    n = across.length - 1;
  sheet(
    parent,
    'well-floor',
    (u, v) => {
      const k = Math.round(u * 2 * n) - n,
        [z, level] = length[Math.round(v * (length.length - 1))],
        i = Math.abs(k),
        [x, height] = across[i];
      const y =
        i < half.length
          ? Math.min(shelfLevel, level + height)
          : Math.max(height, Math.min(shelfLevel, level + half.at(-1)![1]));
      const forwards = railBend(Math.min(x, 0.47)) * smooth(-0.7, -0.765, z) * (1 - smooth(-0.83, -1, z));
      // Its rear edge meets the wall, its sides the shelves over the wheel housings.
      const rear = z < -1.134 ? ((z + 1.134) / (1.134 - 1.243)) * (profile(wallBehind, x) + 1.243) : 0;
      return [Math.sign(k) * (z < -0.905 ? Math.min(x, ledgeEnd) : x), y, z + forwards + rear];
    },
    2 * n,
    length.length - 1,
    metal,
  );
}

function sides(parent: THREE.Object3D, m: MechanismFinishes, metal: THREE.Material) {
  const front = openingAt(-0.64);
  // The flange that carries the double seal, round to the corner behind the door.
  const flange: Flat[] = [
    [0.004, 0.0105],
    [0.006, 0.019],
    [0.0095, 0.0245],
    [0.015, 0.0265],
    [0.039, 0.0275],
    [0.0435, 0.0288],
    [wallInside, 0.033],
  ];
  pair(parent, 'well-flange', (side) =>
    sheet(
      side,
      'well-flange',
      (u, v) => besideOpening(u * front, ...flange[Math.round(v * (flange.length - 1))]).toArray(),
      110,
      flange.length - 1,
      metal,
    ),
  );
  // Below it the rear wall, which runs on round both corners.
  const corner = wallTo(({ x }) => x > ledgeEnd),
    bendStart = 0.53;
  const rows = [
    ...run(-bendStart, -corner, 3),
    ...run(-corner + 0.0005, corner - 0.0005, 70),
    ...run(corner, bendStart, 3),
  ];
  const foot = (along: number) => onWall(along, 0).y - (Math.abs(along) < corner ? ledgeLevel : shelfLevel);
  const outline = [
    ...rows.map((along): Flat => [along, 0]),
    ...[...rows].reverse().map((along): Flat => [along, foot(along)]),
  ];
  // Its openings: a large one to the right of the middle, a round one and small ones on both sides.
  const openings = [
    hole(0.2, 0.062, 0.0185, 26),
    ...[
      [0.115, 0.095],
      [0.094, 0.12],
      [0.137, 0.12],
      [0.115, 0.145],
    ].map(([x, y]) => hole(x, y, 0.0058, 16)),
    rounding(
      [
        [0.3, 0.05],
        [0.41, 0.06],
        [0.425, 0.115],
        [0.375, 0.135],
        [0.305, 0.115],
      ],
      0.016,
    ),
    hole(-0.165, 0.042, 0.0185, 26),
    rounding(
      [
        [-0.058, 0.074],
        [-0.135, 0.083],
        [-0.31, 0.098],
        [-0.33, 0.112],
        [-0.31, 0.128],
        [-0.205, 0.14],
        [-0.155, 0.16],
        [-0.058, 0.165],
      ],
      0.014,
    ),
    rounding(
      [
        [-0.385, 0.05],
        [-0.432, 0.055],
        [-0.432, 0.115],
        [-0.385, 0.11],
      ],
      0.008,
    ),
  ];
  // Laid out from the car's right, so that the wall faces the compartment.
  const flat = (list: readonly Flat[]) => list.map(([a, b]) => new THREE.Vector2(-a, b));
  mappedShape(parent, 'well-rear-wall', flat(outline), openings.map(flat), (a, b) => onWall(-a, b).toArray(), metal, {
    longest: 0.045,
  });
  // Their turned edges, and the dark space behind.
  const behind = 0.012;
  for (const list of openings) {
    sheet(
      parent,
      'well-opening-edge',
      (u, v) => {
        const [a, b] = list[Math.round(u * list.length) % list.length];
        return onWall(a, b)
          .add(at(0, 0, -behind * v))
          .toArray();
      },
      list.length,
      1,
      metal,
      true,
    );
    const back = (a: number, b: number) =>
      onWall(-a, b)
        .add(at(0, 0, -behind))
        .toArray();
    mappedShape(parent, 'well-opening', flat(list), [], back, m.dark, { longest: 1 });
  }
  // A post stands in the middle, behind the motor.
  const post = [onWall(0, 0.004), onWall(0, 0.186)];
  bar(parent, 'well-post', placed(post, at(0, 0, 1)), oblong(0.052, 0.014, 0.005), metal);

  pair(parent, 'well-side', (side) => {
    // The wall on round the corner. Ahead of the wheel housing it ends above the drip pan,
    // with a turned edge.
    const edge: Flat[] = [
      [0, 0],
      [0.0008, 0.0038],
      [0.0034, 0.006],
      [0.0125, 0.0064],
    ];
    const level = 0.795,
      end = wallTo(({ x, z }) => x > 0.6 && z > -0.645);
    const alongAt = (u: number) => bendStart + (end - bendStart) * u;
    sheet(
      side,
      'well-side-wall',
      (u, v) => {
        const top = onWall(alongAt(u), 0);
        return top.setY(top.y + (level - top.y) * v).toArray();
      },
      90,
      1,
      metal,
    );
    sheet(
      side,
      'well-side-edge',
      (u, v) => {
        const [out, down] = edge[Math.round(v * 3)],
          way = wallCurve.getTangentAt(alongAt(u) / wallLength);
        return onWall(alongAt(u), 0)
          .setY(level - down)
          .addScaledVector(at(way.z, 0, -way.x).normalize(), out)
          .toArray();
      },
      90,
      3,
      metal,
    );
  });
  pair(parent, 'well-shelf', (side) => {
    // Level shelves over the wheel housings, with the tops of the suspension towers. Beside the
    // towers they are open for the levers and rods, which reach down to the gearboxes.
    const line = run(
      wallTo(({ x }) => x > ledgeEnd + 0.0002),
      wallTo(({ x, z }) => x > 0.6 && z > -1.083),
      50,
    );
    const opening: Flat[] = [
      [0.6165, -1.083],
      [0.6165, -1.013],
      [0.589, -0.985],
      [0.584, -0.9035],
      [ledgeEnd, -0.9035],
    ];
    // Just short of the wall, which hides its edge.
    const round = line.map((along) => {
      const way = wallCurve.getTangentAt(along / wallLength);
      return onWall(along, 0).addScaledVector(at(-way.z, 0, way.x).normalize(), 0.0006);
    });
    mappedShape(
      side,
      'well-shelf',
      [
        new THREE.Vector2(ledgeEnd, round[0].z),
        ...round.map(({ x, z }) => new THREE.Vector2(x, z)),
        ...opening.map(([x, z]) => new THREE.Vector2(x, z)),
      ],
      [],
      (x, z) => [x, shelfLevel, z],
      metal,
      { longest: 0.2 },
    );
    const tower = { x: 0.556, z: -1.045, level: shelfLevel + 0.0095 };
    raised(
      side,
      'suspension-tower',
      hole(tower.x, tower.z, 0.059, 48),
      [
        [0, -0.0006],
        [0.0032, 0.0006],
        [0.0062, 0.0036],
        [0.0092, 0.0076],
        [0.0132, 0.0095],
      ],
      (x, z, lift) => at(x, shelfLevel + lift, z),
      metal,
      0.2,
    );
    const cap = strip([tower.x - 0.011, tower.z], [tower.x + 0.011, tower.z], 0.0165, 12);
    raised(
      side,
      'tower-cap',
      cap,
      [
        [0, -0.004],
        [0.0006, 0.0012],
        [0.003, 0.0026],
      ],
      (x, z, lift) => at(x, tower.level + lift, z),
      m.moulded,
    );
    // Its edges there and in front are turned down.
    const edge = [new THREE.Vector2(round.at(-1)!.x, -1.083), ...opening.map(([x, z]) => new THREE.Vector2(x, z))];
    sheet(
      side,
      'well-shelf-edge',
      (u, v) => {
        const { x, y: z } = edge[Math.round(u * (edge.length - 1))];
        return [x, shelfLevel - 0.0075 * v, z];
      },
      edge.length - 1,
      1,
      metal,
    );
  });
}

// The double seal round the opening, with the pieces that end it behind the doors.
export function openingSeal(parent: THREE.Object3D, rubber: THREE.Material, m: MechanismFinishes) {
  const root = group('compartment-seal', parent),
    end = openingAt(-0.665);
  const section: Flat[] = [
    [-0.0125, 0],
    [-0.0128, 0.0045],
    [-0.0122, 0.0102],
    [-0.0098, 0.0128],
    [-0.0066, 0.0118],
    [-0.0046, 0.0078],
    [-0.0014, 0.0058],
    [0.0016, 0.0078],
    [0.0036, 0.0112],
    [0.0066, 0.0121],
    [0.0092, 0.0098],
    [0.0104, 0.0048],
    [0.0104, 0],
  ];
  const line = run(-end, end, 190).map((share) => besideOpening(share, 0.0235, 0.0262));
  bar(root, 'compartment-seal', placed(line, at(0, 1, 0)), section, rubber, 0.9);
  pair(root, 'seal-end', (side) => {
    const path = run(end - 0.004, openingAt(-0.62), 12).map((share) => besideOpening(share, 0.0235, 0.0255));
    bar(
      side,
      'seal-end',
      placed(path, at(0, 1, 0)),
      (share) => {
        const wide = 1 - 0.35 * smooth(0.55, 1, share),
          tall = 1 - 0.7 * smooth(0.35, 1, share);
        return section.map(([a, b]): Flat => [a * 1.16 * wide, b * 1.12 * tall - 0.0006]);
      },
      m.moulded,
      0.9,
    );
    for (const share of [0.3, 0.62]) {
      const point = path[Math.round(share * 12)].clone().add(at(-0.0115, 0.0062, 0));
      bolt(side, point, at(-1, 0.4, 0), 0.0036, m.zinc, { length: 0.004, sides: 18 });
    }
  });
}

// How far the paint of the cover stands above a straight line between its two edges, in
// millimetres: shares of the way along it, then three places across it.
const crown = [
  [0, 3.7, 5.3, 2.2],
  [0.1, 4.6, 6.3, 3],
  [0.2, 5.6, 7.5, 3.2],
  [0.3, 5.2, 6.1, 0.8],
  [0.4, 4.2, 2.8, -2.1],
  [0.5, 1.3, -5.4, -4.5],
  [0.55, 1.6, -2.8, -1.3],
  [0.6, 3.4, 2.7, 3.4],
  [0.7, 2, 2.7, 2.6],
  [0.85, 3.5, 2.3, 1],
  [1, 0, 1, 1],
] as const;
const coverEnd = openingAt(-0.603);
// Across the cover from its inner to its outer edge.
function onCover(share: number, across: number, below: number) {
  const from = inner.getPointAt(share),
    to = outer.getPointAt(share * coverEnd);
  const [a, b, c] = [1, 2, 3].map((k) =>
    profile(
      crown.map((row) => [row[0], row[k]]),
      share,
    ),
  );
  const lift = profile(
    [
      [0, 0],
      [0.15, a],
      [0.5, b],
      [0.85, c],
      [1, 0],
    ],
    across,
  );
  return from.lerp(to, across).add(at(0, lift / 1000 - below, 0));
}
/** Stands in for the car's own cover until the assembly is installed in the car. */
export function plainCover(parent: THREE.Object3D, paint: THREE.Material) {
  pair(parent, 'plain-cover', (side) => sheet(side, 'plain-cover', (u, v) => onCover(u, v, 0).toArray(), 40, 8, paint));
}

// How steeply the body rises from the paint's inner edge towards the cabin.
const rise: Flat[] = [
  [0, 0],
  [0.3, 0],
  [0.4, 0.05],
  [0.5, 0.12],
  [0.7, 0.23],
  [0.8, 0.42],
  [1, 0.34],
];
/** What the open cover shows from below. */
export function coverUnderside(parent: THREE.Object3D, m: MechanismFinishes, shaded: THREE.Material) {
  const depth: Flat[] = [
    [0.02, 0.0022],
    [0.05, 0.0085],
    [0.1, 0.0128],
    [0.22, 0.0136],
    [0.3, 0.0105],
    [0.38, 0.0136],
    [0.62, 0.0136],
    [0.7, 0.0105],
    [0.78, 0.0136],
    [0.9, 0.0128],
    [0.955, 0.0085],
    [0.985, 0.0042],
  ];
  // The carrier of the satin trim and the seal along its inner edge: metres inside the paint
  // and below the trim.
  const carrier: Flat[] = [
    [-0.005, 0.0082],
    [-0.001, 0.0056],
    [0.0165, 0.0046],
    [0.0212, 0.0044],
    [0.0232, 0.0056],
    [0.0236, 0.0078],
    [0.0224, 0.0104],
    [0.017, 0.0126],
    [0.006, 0.0132],
    [-0.004, 0.0124],
  ];
  pair(parent, 'cover-underside', (side) => {
    sheet(
      side,
      'trim-carrier',
      (u, v) => {
        const share = u * 0.984,
          along = inner.getTangentAt(share),
          [inside, below] = carrier[Math.round(v * (carrier.length - 1))];
        return inner
          .getPointAt(share)
          .addScaledVector(at(-along.z, 0, along.x).normalize(), inside)
          .add(at(0, Math.max(0, inside) * profile(rise, share) - below, 0))
          .toArray();
      },
      80,
      carrier.length - 1,
      m.rubber,
    );
    const inset = (across: number) => 0.012 + 0.95 * across;
    const down = run(0, 1, 44).map((t) => depth[0][0] + (depth.at(-1)![0] - depth[0][0]) * t);
    // The paint is folded round its outer edge.
    const fold: Flat[] = [
      [0.0062, 0.0048],
      [0.0068, 0.0084],
    ];
    sheet(
      side,
      'cover-inner-panel',
      (u, v) => {
        const k = Math.round(v * 46),
          across = down[k];
        if (k > 44) return besideOpening(u * 0.985 * coverEnd, ...fold[k - 45]).toArray();
        return onCover(u * 0.985, inset(across), profile(depth, across)).toArray();
      },
      72,
      46,
      shaded,
    );
    // A row of long holes between its two pressed beads.
    for (const share of [0.05, 0.13, 0.21, 0.29, 0.37, 0.53, 0.6, 0.67, 0.74, 0.81]) {
      const middle = onCover(share, inset(0.5), 0.0142),
        along = onCover(share + 0.01, inset(0.5), 0.0142)
          .sub(onCover(share - 0.01, inset(0.5), 0.0142))
          .normalize();
      const out = at(0, -1, 0).projectOnPlane(along).normalize();
      plate(
        side,
        'cover-hole',
        { at: middle, across: along, down: out.clone().cross(along) },
        strip([-0.008, 0], [0.008, 0], 0.0062),
        [],
        0.0007,
        m.dark,
      );
    }
    // Edge protection along its outer edge, from the front round the rear corner.
    const from = openingAt(-0.655),
      to = openingAt(-1.17) - 0.16;
    const line = run(from, to, 70).map((share) => besideOpening(share, 0.0155, 0.0088));
    bar(
      side,
      'edge-protection',
      placed(line, at(0, -1, 0)),
      [
        [-0.0085, -0.003],
        [-0.0088, 0.003],
        [-0.0068, 0.0082],
        [-0.0026, 0.0106],
        [0.0026, 0.0106],
        [0.0068, 0.0082],
        [0.0088, 0.003],
        [0.0085, -0.003],
      ],
      m.rubber,
      0.9,
    );
    for (const z of [-0.74, -1.02]) {
      const share = openingAt(z);
      const clip = run(share - 0.0045, share + 0.0045, 2).map((s) => besideOpening(s, 0.0155, 0.0088));
      const section = oblong(0.0192, 0.0152, 0.0065).map(([a, b]): Flat => [a, b + 0.0042]);
      bar(side, 'edge-clip', placed(clip, at(0, -1, 0)), section, m.bright, 0.9);
    }
    // Centring journal, which drops into a cup on the body.
    const root = besideOpening(openingAt(-0.985), 0.039, 0.011),
      low = (distance: number) => root.clone().add(at(0, -distance, 0));
    pin(side, 'cover-journal', low(-0.002), low(0.004), 0.0118, m.zinc, 6);
    pin(side, 'cover-journal', low(0.004), low(0.023), [0.0092, 0.0064], m.moulded, 24);
    pin(side, 'cover-journal', low(0.023), low(0.0268), [0.0064, 0.0034], m.moulded, 24);
  });
}

/** The leaf-shaped covers that the guide arms hold beside the folded roof. */
export function leafCovers(parent: THREE.Object3D, m: MechanismFinishes) {
  // Narrow in front, where the rod to the main bow passes, and broad beside the folded roof.
  const outline = rounding(
    [
      [0.606, -0.651],
      [0.6275, -0.656],
      [0.6285, -0.72],
      [0.627, -0.751],
      [0.599, -0.766],
      [0.598, -0.86],
      [0.592, -0.918],
      [0.55, -0.936],
      [0.51, -0.917],
      [0.484, -0.868],
      [0.494, -0.8],
      [0.532, -0.76],
      [0.588, -0.739],
      [0.603, -0.7],
    ],
    0.03,
  );
  const level = (x: number, z: number) =>
    0.862 - 0.9 * Math.max(0, 0.57 - x) ** 2 - 0.35 * Math.max(0, z + 0.7) - 1.6 * Math.max(0, -0.84 - z) ** 2;
  pair(parent, 'leaf-cover', (side) => {
    raised(
      side,
      'leaf-cover',
      outline,
      [
        [0.0025, -0.0105],
        [0.0004, -0.0072],
        [0, -0.002],
        [0.0012, 0.0008],
        [0.004, 0.0021],
        [0.0085, 0.0027],
      ],
      (x, z, lift) => at(x, level(x, z) + lift, z),
      m.moulded,
      0.02,
    );
    // Two holders that grip the truss of the arm.
    for (const [z, foot] of [
      [-0.68, 0.767],
      [-0.739, 0.781],
    ])
      bar(
        side,
        'leaf-cover-holder',
        placed([at(0.62, level(0.62, z) + 0.0005, z), at(0.629, 0.832, z), at(0.6335, foot, z)], at(0, 0, 1)),
        (share) => oblong(0.0085 + 0.0035 * share, 0.022 - 0.004 * share, 0.003),
        m.moulded,
      );
  });
}

// The cover over the engine closes the floor (PET 807-005): carpet with a raised middle, held
// by four catches that turn.
function engineCover(parent: THREE.Object3D, m: MechanismFinishes) {
  const half: Flat[] = [
    [0, -0.8015],
    [0.13, -0.8035],
    [0.2, -0.8135],
    [0.29, -0.822],
    [0.405, -0.8125],
    [0.4585, -0.8225],
    [0.4615, -0.9],
    [0.455, -1.03],
    [0.42, -1.084],
    [0.31, -1.094],
    [0.2, -1.1055],
    [0, -1.1065],
  ];
  const outline = rounding(
    [
      ...half,
      ...half
        .slice(1, -1)
        .reverse()
        .map(([x, z]): Flat => [-x, z]),
    ],
    0.04,
  );
  const on = (x: number, z: number, lift: number) =>
    at(x, floorLevel + 0.0035 + 0.006 * (1 - (x / 0.46) ** 2) + lift, z);
  raised(
    parent,
    'engine-cover-trim',
    outline,
    [
      [-0.003, -0.0035],
      [-0.0016, 0.0002],
      [0.001, 0.0026],
      [0.0046, 0.0038],
    ],
    on,
    m.carpet,
    0.05,
  );
  // The middle rises over a soft shoulder, with round corners.
  raised(
    parent,
    'engine-cover-middle',
    rounding(
      [
        [-0.226, -1.074],
        [0.226, -1.074],
        [0.226, -0.832],
        [-0.226, -0.832],
      ],
      0.085,
    ),
    run(0, 1, 8).map((share): Flat => [0.04 * share, 0.0036 + 0.0125 * smooth(0, 1, share)]),
    on,
    m.carpet,
    0.05,
  );
  pair(parent, 'engine-cover-catches', (side) => {
    for (const [x, z, turn] of [
      [0.352, -0.868, 0.5],
      [0.336, -1.038, -0.35],
    ]) {
      const up = (lift: number) => on(x, z, 0.0034 + lift);
      const across = at(Math.cos(turn), 0, Math.sin(turn));
      pin(side, 'catch-ring', up(0), up(0.0022), [0.0178, 0.0162], m.moulded, 30);
      pin(side, 'catch', up(0.0022), up(0.0058), [0.0128, 0.0118], m.moulded, 26);
      const wing = run(0, Math.PI, 14).map((angle): Flat => [0.0112 * Math.cos(angle), -0.0142 * Math.sin(angle)]);
      plate(side, 'catch-wing', { at: up(0.0052), across, down: at(0, -1, 0) }, wing, [], 0.0046, m.moulded);
    }
  });
}

/** The compartment in the body, with a cup for each journal of the cover. */
export function stowageWell(parent: THREE.Object3D, m: MechanismFinishes, metal: THREE.Material) {
  const root = group('stowage-well', parent);
  floor(root, metal);
  engineCover(root, m);
  sides(root, m, metal);
  pair(root, 'journal-cup', (side) => {
    const root = besideOpening(openingAt(-0.985), 0.039, 0.0275),
      up = (distance: number) => root.clone().add(at(0, distance, 0));
    pin(side, 'journal-cup', up(0), up(0.0022), 0.0168, m.zinc, 30);
    pin(side, 'journal-cup', up(0.0022), up(0.0118), 0.0138, m.sheet, 6);
    pin(side, 'journal-cup-opening', up(0.0116), up(0.0121), 0.0096, m.dark, 24);
  });
}
