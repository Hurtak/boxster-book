import * as THREE from 'three';
import {
  borderPlace,
  clothAt,
  foot,
  rearCloth,
  seamColumn,
  windowAt,
  windowRim,
} from '../../../../interactive/models/boxster/roof-shape.ts';
import { mappedShape, profile, sheet, smooth } from '../../../../interactive/models/boxster/surfaces.ts';
import { group, mesh } from '../../../../interactive/models/geometry.ts';
import { railCover } from './frame.ts';
import {
  at,
  bar,
  grown,
  joined,
  mirror,
  oblong,
  pair,
  pipe,
  placed,
  rowBehind,
  run,
  smoothPath,
  under,
  type Flat,
} from './shapes.ts';
import { railBend } from './well.ts';

// The headlining below the frame, as photographs of a complete roof show it from the cabin.

// How far it hangs below the cloth: low where a bow runs above it, and a little slack between.
const hang = [
  [0.8, 0.0118],
  [0.95, 0.0131],
  [1.06, 0.0165],
  [1.2, 0.0178],
  [1.5, 0.0168],
  [2.2, 0.0165],
  [4, 0.0195],
  [5.8, 0.0215],
  [6.6, 0.0285],
  [7, 0.0315],
  [7.4, 0.0285],
  [7.8, 0.0215],
  [8.4, 0.0225],
  [8.75, 0.0255],
  [9, 0.027],
  [9.2, 0.0245],
  [10, 0.0175],
  [12, 0.0155],
];
function lined(row: number, column: number, lift = 0) {
  // The rear corners have a few soft folds.
  const corner = smooth(6.9, 7.8, row) * smooth(2.6, 4.2, Math.abs(column)) * (1 - smooth(9.4, 10.6, row));
  const folds =
    0.0022 * corner * Math.sin(5.2 * row + 2.4 * Math.abs(column)) * Math.sin(3.1 * Math.abs(column) - 2 * row);
  // In front the seams lie lower, over the ends of the front frame's cover.
  const low = 0.0075 * smooth(3.2, 4, Math.abs(column)) * (1 - smooth(1.5, 2.3, row));
  return under(row, column, profile(hang, row) + folds + low + lift);
}
const front = rowBehind(0.158);

// Round the window the lining keeps a little away from the moulding: the gap between them, from
// the middle of the top to the lower corner, where the edge turns away.
const gap = [
  [0, 0.0345],
  [0.1, 0.0325],
  [0.145, 0.0325],
  [0.165, 0.0285],
  [0.18, 0.0235],
  [0.2, 0.0215],
  [0.225, 0.0225],
  [0.245, 0.0265],
  [0.258, 0.0325],
  [0.265, 0.0415],
  [0.27, 0.056],
];
const lowest = 0.27;
/**
 * The lining on the car's left at a place `around` the window, as on the cloth: by the share of
 * the way from that edge to the seam or the rear bow.
 */
function besideWindow(around: number) {
  const straight = windowLining(around),
    besideFold = [0.168, 0.184, 0.216, 0.232];
  if (Math.abs(around - 0.2) >= 0.016) return straight;
  // The cloth has a fold where the bow meets the seam. The lining's edge passes it smoothly.
  const lines = besideFold.map(windowLining);
  return (share: number) => {
    if (share > 0.99) return straight(share);
    const across = new THREE.CatmullRomCurve3(
      lines.map((line) => line(share)),
      false,
      'centripetal',
    );
    const smoothed = across.getPoint((1 + (around - 0.184) / 0.032) / 3);
    return straight(share).lerp(smoothed, 1 - smooth(0.55, 0.99, share));
  };
}
function windowLining(around: number) {
  const length = rearCloth(around, 0).distanceTo(rearCloth(around, 1)),
    from = Math.min(0.94, profile(gap, around) / length),
    h = 0.004;
  const lowered = (o: number, depth: number) => {
    const along = rearCloth(around + h, o).sub(rearCloth(around - h, o)),
      across = rearCloth(around, Math.min(1, o + h)).sub(rearCloth(around, o - h));
    const normal = along.cross(across).normalize();
    if (normal.y < 0) normal.negate();
    return rearCloth(around, o).addScaledVector(normal, -depth);
  };
  const [row, column] = borderPlace(around),
    deep = profile(hang, row),
    edge = 0.0135 + 0.011 * (1 - smooth(0.15, 0.19, around));
  // What it lacks there to meet the next panel.
  const rest = lined(row, column, 0.0002).at.sub(lowered(1, deep));
  return (share: number) => {
    // The last bit lies over the next panel, so that no crack opens between them.
    if (share > 1.001) {
      const back = 0.09 * (1 - smooth(0.2, 0.206, around)),
        aside = 0.12 * smooth(0.18, 0.2, around);
      return lined(row - back, column + aside, 0.0003).at;
    }
    const out = from + (1 - from) * share,
      depth = edge + (deep - edge) * smooth(0, 1, share);
    return lowered(out, depth).addScaledVector(rest, smooth(0.1, 1, share));
  };
}
// Beside the seam it leads to the cover of the side member. Behind the door it hangs inside the
// frame as a flap: it hides the leg of the main bow and the ends of the arches, and its hem stays
// just above the bearing. The rows give its distance from the middle of the car at places along
// the car, in five equal steps from a line just above the seam down to its foot. It clears the
// frame by 3 mm and meets the seam within 1 mm.
const flapRows = [
  [-0.92, 0.486, 0.511, 0.54, 0.577, 0.613, 0.643],
  [-0.85, 0.466, 0.502, 0.536, 0.571, 0.604, 0.627],
  [-0.8, 0.452, 0.498, 0.536, 0.567, 0.592, 0.612],
  [-0.755, 0.449, 0.495, 0.535, 0.563, 0.584, 0.604],
  [-0.71, 0.447, 0.495, 0.535, 0.566, 0.588, 0.606],
  [-0.665, 0.446, 0.498, 0.544, 0.575, 0.596, 0.61],
  [-0.62, 0.447, 0.503, 0.553, 0.584, 0.6, 0.615],
  [-0.575, 0.45, 0.505, 0.563, 0.586, 0.602, 0.62],
  [-0.53, 0.46, 0.502, 0.562, 0.585, 0.605, 0.625],
  [-0.485, 0.469, 0.511, 0.566, 0.587, 0.609, 0.631],
];
const flapColumns = run(1, 6, 5).map((i) => flapRows.map((row) => [row[0], row[i]]));
const flapFoot = 0.875,
  flapTop = [
    [-0.95, 0.948],
    [-0.9, 0.988],
    [-0.85, 1.036],
    [-0.8, 1.085],
    [-0.75, 1.127],
    [-0.7, 1.158],
    [-0.65, 1.18],
    [-0.6, 1.196],
    [-0.54, 1.209],
    [-0.48, 1.217],
  ];
const seamEnd = 9 + 30 * (lowest - 0.2),
  seamLine = run(seamEnd + 0.2, front, 260).map((row) => lined(row, seamColumn, 0.0002).at),
  seamAcross = seamLine.map(({ x, z }) => [z, x]),
  seamHeight = seamLine.map(({ y, z }) => [z, y]);
/** The seam on the car's left, by the place along the car. */
const seamAt = (z: number) => at(profile(seamAcross, z), profile(seamHeight, z), z);
function onFlap(z: number, y: number) {
  const top = profile(flapTop, z),
    across = flapColumns.map((column, i) => [i / 5, profile(column, z)]);
  return at(profile(across, (top - y) / (top - flapFoot)), y, z);
}
function flapFacing([z, y]: Flat) {
  const h = 0.002;
  const along = onFlap(z + h, y).sub(onFlap(z - h, y)),
    up = onFlap(z, y + h).sub(onFlap(z, y - h));
  return along.cross(up).normalize();
}
/** The flap on the car's left, by the place along the car and the height, and `lift` off its face. */
function flapAt([z, y]: Flat, lift = 0) {
  const point = onFlap(z, y);
  return lift ? point.addScaledVector(flapFacing([z, y]), lift) : point;
}
// Its corners as places along the car and heights: at an ear on the main bow, two at the cut
// corner in front, at the press stud near the foot of the cloth and at the end of the seam. The
// edge from each of them bends a little.
const { y: seamFoot, z: seamBack } = lined(seamEnd, seamColumn, 0.0002).at;
const bowEar: Flat = [-0.547, 1.078];
const flapCorners: readonly (readonly [z: number, y: number, bend: number])[] = [
  [...bowEar, 0.0125],
  [-0.592, 0.936, 0],
  [-0.6445, 0.901, -0.0055],
  [-0.853, 0.919, 0.003],
  [seamBack, seamFoot, 0],
];
const flapEdge = flapCorners.slice(0, -1).flatMap(([z, y, bend], i): Flat[] => {
  const [endZ, endY] = flapCorners[i + 1],
    length = Math.hypot(endZ - z, endY - y),
    corner = 0.0045 / length;
  return run(i ? corner : 0, i < 3 ? 1 - corner : 1, Math.ceil(length / 0.0115)).map((t) => {
    const away = (4 * t * (1 - t) * bend) / length;
    return [z + (endZ - z) * t + (endY - y) * away, y + (endY - y) * t - (endZ - z) * away];
  });
});
// The border ends at a seam from there up to the bow.
const borderEnd = -0.52,
  borderShares = [0.124, 0.735] as const;
const alongBow = (across: number): Flat => {
  const top = seamAt(borderEnd).y;
  return [borderEnd + (bowEar[0] - borderEnd) * across, top + (bowEar[1] - top) * across];
};
function straightBorder(along: number) {
  const leaves = 0.88,
    [first, last] = borderShares;
  const edge = railCover(first + (last - first) * Math.min(1, along / leaves), 0.0015);
  const start = edge.z + (borderEnd - edge.z) * smooth(leaves - 0.1, 1, along);
  if (along > leaves) edge.lerp(flapAt(bowEar), (along - leaves) / (1 - leaves));
  const seam = seamAt(start);
  return (across: number) => seam.clone().lerp(edge, across);
}
const lastBorder = straightBorder(1);
/** The border at a place along it, by the share of the way across from the seam. */
function border(along: number) {
  const straight = straightBorder(along),
    bent = smooth(0.6, 1, along);
  return (across: number) => straight(across).addScaledVector(flapAt(alongBow(across)).sub(lastBorder(across)), bent);
}

export function headlining(
  parent: THREE.Object3D,
  {
    lining,
    stitch,
    piping,
    stud,
    webbing,
  }: Record<'lining' | 'stitch' | 'piping' | 'stud' | 'webbing', THREE.Material>,
) {
  const root = group('headlining', parent);
  const rows = [...run(front, 6.4, 40), ...run(6.5, 9, 32)];
  joined(root, 'headlining-cloth', lining, (cloth) => {
    sheet(
      cloth,
      '',
      (u, v) => lined(rows[Math.round(v * (rows.length - 1))], (2 * u - 1) * seamColumn).at.toArray(),
      72,
      rows.length - 1,
      lining,
    );
    // Its rear edge round the window, from one lower corner to the other. Both halves are alike.
    const half = run(0, lowest, 75).map((around) => run(0, 13 / 12, 13).map(besideWindow(around))),
      last = half.length - 1;
    sheet(
      cloth,
      '',
      (u, v) => {
        const along = Math.round(2 * v * last) - last;
        return mirror(half[Math.abs(along)][Math.round(u * 13)], along < 0 ? -1 : 1).toArray();
      },
      13,
      2 * last,
      lining,
    );
  });
  const line = (
    parent: THREE.Object3D,
    name: string,
    points: readonly THREE.Vector3[],
    radius = 0.0006,
    material = stitch,
  ) => pipe(parent, name, points, radius, material, { steps: Math.min(280, points.length * 2), around: 6 });
  // Seams across it at the bows.
  for (const row of [2.02, 6.58, 7.42, 8.72])
    line(
      root,
      'headlining-seam',
      run(-seamColumn, seamColumn, 46).map((column) => lined(row, column, 0.0006).at),
    );
  pair(root, 'headlining-side', (side) => {
    const steps = 12;
    joined(side, 'headlining-side', lining, (cloth) => {
      const across = run(0, 1, steps),
        borders = run(0, 1, 72).map((along) => across.map(border(along)));
      sheet(cloth, '', (u, v) => borders[Math.round(v * 72)][Math.round(u * steps)].toArray(), steps, 72, lining);
      const seam = [...run(seamEnd, 9, 20), ...rows.slice(0, -1).reverse()].flatMap((row): Flat[] => {
        const { y, z } = lined(row, seamColumn, 0.0002).at;
        return z < borderEnd - 0.001 ? [[z, y]] : [];
      });
      const outline = [...flapEdge, ...seam.slice(1), ...run(0, 1 - 1 / steps, steps - 1).map(alongBow)];
      mappedShape(
        cloth,
        '',
        outline.map(([z, y]) => new THREE.Vector2(z, y)),
        [],
        (z, y) => flapAt([z, y]).toArray(),
        lining,
        { longest: 0.02 },
      );
    });
    // Seams along the border and down the main bow.
    const seams = seamLine.map(({ x, y, z }) => at(z < borderEnd ? Math.min(x, flapAt([z, y]).x) : x, y - 0.0004, z));
    line(side, 'headlining-border', seams, 0.0007);
    line(
      side,
      'headlining-seam',
      run(0, 1, 14).map((across) => flapAt(alongBow(across), 0.0004)),
    );
    // Piping along its free edges, with a line of stitches beside it.
    line(
      side,
      'lining-piping',
      [...run(0.04, 1, 6).map(border(0)), ...run(0.02, 0.36, 20).map((along) => border(along)(1))],
      0.0014,
      piping,
    );
    const window = run(lowest - 0.001, 0, 70);
    line(
      side,
      'lining-piping',
      [
        ...run(0.89, 0.99, 4).map((along) => border(along)(1)),
        ...flapEdge.map((place) => flapAt(place)),
        ...run(0.8, 0.2, 3).map(besideWindow(lowest)),
        ...window.map((around) => besideWindow(around)(0)),
      ],
      0.0016,
      piping,
    );
    const closed = [...flapEdge, [borderEnd, seamAt(borderEnd).y] as const];
    line(
      side,
      'lining-hem',
      grown(closed, -0.0065)
        .slice(1, flapEdge.length - 1)
        .map((place) => flapAt(place, 0.0004)),
    );
    line(
      side,
      'lining-hem',
      window.slice(3).map((around) => besideWindow(around)(0.2).add(at(0, -0.0006, 0))),
    );
    // Press studs hold its rear corners.
    for (const place of [
      [-0.8515, 0.9305],
      [seamBack + 0.0105, seamFoot + 0.0005],
    ] as const) {
      const face = flapAt(place),
        out = flapFacing(place);
      for (const [radius, height, lift] of [
        [0.0066, 0.0022, 0.0008],
        [0.0038, 0.0018, 0.0026],
      ]) {
        const button = mesh(
          side,
          new THREE.CylinderGeometry(radius * 0.82, radius, height, 22),
          stud,
          face.clone().addScaledVector(out, lift).toArray(),
        );
        button.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
        button.name = 'lining-stud';
      }
    }
    // A tapering strap draws the front corner towards the end of the side member.
    const strap = smoothPath(
      [
        flapAt([-0.6, 0.9385], -0.0016),
        flapAt([-0.585, 0.9285], -0.001),
        at(0.6065, 0.9125, -0.556),
        at(0.61, 0.8985, -0.5265),
      ],
      16,
    );
    bar(
      side,
      'lining-strap',
      placed(strap, at(-1, 0, 0)),
      (share) => oblong(0.021 - 0.0125 * share, 0.0013, 0.0005),
      webbing,
    );
  });
}

// Below the window the cloth and its lining run on into the well, down to a rail on the body.
const railLine = (x: number) => at(x, 0.716 + 0.012 * (x / 0.47) ** 2, -0.812 + railBend(x));
export function rearLining(
  parent: THREE.Object3D,
  { lining, stitch, rail }: Record<'lining' | 'stitch' | 'rail', THREE.Material>,
) {
  const root = group('rear-lining', parent);
  const lowest = (x: number) => {
    // Lower edge of the window at a place across the car.
    const list = run(0.27, 0.73, 120).map((u) => windowRim(u, 0.004));
    const [, s] = list.reduce((best, point) => (Math.abs(point[0] - x) < Math.abs(best[0] - x) ? point : best));
    return windowAt(x, s, -0.012);
  };
  const across = run(-0.47, 0.47, 44);
  const curves = across.map((x) => {
    const top = lowest(x * 0.86),
      end = railLine(x);
    return smoothPath(
      [
        top,
        top
          .clone()
          .lerp(end, 0.3)
          .add(at(0, -0.012, -0.05)),
        top
          .clone()
          .lerp(end, 0.68)
          .add(at(0, -0.03, -0.045)),
        end,
      ],
      20,
    );
  });
  sheet(root, 'rear-lining-cloth', (u, v) => curves[Math.round(u * 44)][Math.round(v * 20)].toArray(), 44, 20, lining);
  for (const step of [1, 19])
    pipe(
      root,
      'rear-lining-seam',
      curves.map((curve) => curve[step].clone().add(at(0, 0.0006, 0.0008))),
      0.0006,
      stitch,
      { steps: 90, around: 6 },
    );
  for (const curve of [curves[0], curves.at(-1)!]) {
    const inwards = -0.005 * Math.sign(curve[0].x);
    pipe(
      root,
      'rear-lining-hem',
      curve.map((point) => point.clone().add(at(inwards, 0.0006, 0.0008))),
      0.0006,
      stitch,
      { steps: 40, around: 6 },
    );
  }
  // Rail with two slots at its lower end.
  const places = placed(across.map(railLine), at(0, 0.45, 1));
  const section: Flat[] = [
    [0.004, 0.0035],
    [-0.0055, 0.0035],
    [-0.0055, 0.0012],
    [-0.009, 0.0012],
    [-0.009, 0.0035],
    [-0.0175, 0.0035],
    [-0.0175, 0.0012],
    [-0.021, 0.0012],
    [-0.021, 0.0035],
    [-0.025, 0.0035],
    [-0.025, -0.0035],
    [0.004, -0.0035],
  ];
  bar(root, 'rear-lining-rail', places, section, rail, 0.4);
}

// The outer cloth below its foot, out of sight under the compartment cover. Its ends hang free
// and draw in between the foot and the rail.
export function clothSkirt(parent: THREE.Object3D, material: THREE.Material) {
  const across = [...run(-4.6, -3.7, 20), ...run(-3.6, 3.6, 36), ...run(3.7, 4.6, 20)],
    last = across.length - 1;
  const curves = across.map((column) => {
    const top = clothAt(foot, column).add(at(0, -0.006, 0.004)),
      end = railLine(top.x * 0.86).add(at(0, -0.004, -0.004));
    return smoothPath(
      [
        top,
        top
          .clone()
          .lerp(end, 0.3)
          .add(at(0, -0.03, -0.035)),
        top
          .clone()
          .lerp(end, 0.68)
          .add(at(0, -0.042, -0.042)),
        end,
      ],
      24,
    ).map((point, i) => {
      const free = smooth(3.5, 4.6, Math.abs(column)) * Math.sin((Math.PI * i) / 24),
        fold = Math.sin(7.5 * (4.6 - Math.abs(column)) + 0.6);
      return point.add(at(-0.034 * Math.sign(column) * free, 0, 0.0075 * free * fold));
    });
  });
  sheet(
    parent,
    'roof-cloth-skirt',
    (u, v) => curves[Math.round(u * last)][Math.round(v * 24)].toArray(),
    last,
    24,
    material,
  );
  for (const curve of [curves[0], curves[last]])
    pipe(parent, 'roof-cloth-skirt-hem', curve, 0.0013, material, { steps: 48, around: 8 });
}
