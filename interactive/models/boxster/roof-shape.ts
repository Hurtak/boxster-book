import * as THREE from 'three';
import { profile, smooth } from './surfaces.ts';

// The closed roof, measured on ten photographs of one 987.2 and, for the frame, on
// photographs of a complete roof out of the car (see README.md). Metres, car axes.
type Point = readonly [x: number, y: number, z: number];

// Outer face of the cloth on the car's left side. Rows run from the front edge to the
// foot, columns from the middle to the outer edge. The cloth bends over the main bow at
// row 7 and over the rear bow at row 9. Column 4 is the sewn seam.
const net: readonly (readonly Point[])[] = [
  [
    [0, 1.236, 0.205],
    [0.137, 1.234, 0.201],
    [0.274, 1.227, 0.192],
    [0.409, 1.213, 0.176],
    [0.541, 1.189, 0.157],
    [0.574, 1.173, 0.155],
    [0.606, 1.157, 0.154],
    [0.623, 1.137, 0.161],
  ],
  [
    [0, 1.267, 0.024],
    [0.135, 1.264, 0.025],
    [0.27, 1.256, 0.028],
    [0.405, 1.24, 0.033],
    [0.539, 1.217, 0.041],
    [0.573, 1.203, 0.026],
    [0.587, 1.192, 0.02],
    [0.599, 1.18, 0.026],
  ],
  [
    [0, 1.281, -0.112],
    [0.132, 1.278, -0.11],
    [0.265, 1.269, -0.106],
    [0.397, 1.255, -0.099],
    [0.529, 1.234, -0.091],
    [0.566, 1.213, -0.12],
    [0.586, 1.201, -0.15],
    [0.597, 1.192, -0.183],
  ],
  [
    [0, 1.286, -0.217],
    [0.129, 1.283, -0.216],
    [0.259, 1.274, -0.213],
    [0.387, 1.259, -0.208],
    [0.515, 1.238, -0.202],
    [0.559, 1.21, -0.257],
    [0.582, 1.185, -0.315],
    [0.594, 1.162, -0.377],
  ],
  [
    [0, 1.286, -0.313],
    [0.126, 1.283, -0.313],
    [0.252, 1.275, -0.313],
    [0.378, 1.259, -0.312],
    [0.502, 1.236, -0.309],
    [0.556, 1.184, -0.368],
    [0.591, 1.135, -0.434],
    [0.615, 1.087, -0.5],
  ],
  [
    [0, 1.283, -0.396],
    [0.123, 1.28, -0.396],
    [0.247, 1.271, -0.398],
    [0.369, 1.256, -0.403],
    [0.491, 1.233, -0.407],
    [0.563, 1.158, -0.451],
    [0.616, 1.076, -0.496],
    [0.656, 0.996, -0.543],
  ],
  [
    [0, 1.278, -0.459],
    [0.121, 1.276, -0.46],
    [0.242, 1.267, -0.466],
    [0.363, 1.252, -0.473],
    [0.483, 1.23, -0.489],
    [0.573, 1.138, -0.513],
    [0.637, 1.02, -0.531],
    [0.69, 0.886, -0.541],
  ],
  [
    [0, 1.274, -0.508],
    [0.119, 1.271, -0.508],
    [0.238, 1.262, -0.511],
    [0.359, 1.248, -0.516],
    [0.481, 1.229, -0.519],
    [0.587, 1.124, -0.567],
    [0.663, 1.002, -0.588],
    [0.696, 0.884, -0.602],
  ],
  [
    [0, 1.245, -0.624],
    [0.118, 1.242, -0.626],
    [0.235, 1.231, -0.629],
    [0.352, 1.213, -0.635],
    [0.468, 1.186, -0.644],
    [0.571, 1.104, -0.67],
    [0.631, 1.003, -0.686],
    [0.675, 0.901, -0.7],
  ],
  [
    [0, 1.204, -0.744],
    [0.117, 1.202, -0.743],
    [0.234, 1.194, -0.741],
    [0.35, 1.18, -0.738],
    [0.466, 1.159, -0.734],
    [0.537, 1.09, -0.759],
    [0.581, 1.003, -0.776],
    [0.656, 0.913, -0.773],
  ],
  // Columns 0 to 3 of these two rows lie on the rear window.
  [
    [0, 1.075, -0.905],
    [0.12, 1.073, -0.904],
    [0.24, 1.064, -0.9],
    [0.362, 1.052, -0.892],
    [0.479, 1.045, -0.856],
    [0.543, 1.007, -0.826],
    [0.588, 0.963, -0.801],
    [0.653, 0.916, -0.785],
  ],
  [
    [0, 1.008, -0.985],
    [0.123, 1.006, -0.982],
    [0.247, 1.001, -0.974],
    [0.372, 0.995, -0.962],
    [0.494, 0.988, -0.922],
    [0.551, 0.965, -0.876],
    [0.6, 0.94, -0.831],
    [0.65, 0.917, -0.793],
  ],
  [
    [0, 0.987, -1.049],
    [0.127, 0.987, -1.046],
    [0.254, 0.983, -1.038],
    [0.382, 0.974, -1.018],
    [0.513, 0.957, -0.976],
    [0.566, 0.947, -0.942],
    [0.615, 0.934, -0.883],
    [0.648, 0.918, -0.802],
  ],
];
export const mainBow = 7,
  rearBow = 9,
  foot = 12,
  seamColumn = 4,
  outerColumn = 7;
// Row at which the strip beside the cloth ends on the belt line.
export const stripFoot = 6;
// Rows over which the cloth rounds each bow, before and behind it.
const bends = [
  { row: mainBow, before: 0.42, behind: 0.19 },
  { row: rearBow, before: 0.3, behind: 0.18 },
];

const vector = ([x, y, z]: readonly number[]) => new THREE.Vector3(x, y, z);

// The strip over the door glass, from the windscreen pillar to the belt line. Its upper
// edge meets the cloth, its lower one the glass.
const stripCurves = {
  upper: [
    [0.623, 1.137, 0.161],
    [0.607, 1.163, 0.091],
    [0.598, 1.182, 0.017],
    [0.598, 1.19, -0.06],
    [0.598, 1.193, -0.136],
    [0.596, 1.19, -0.213],
    [0.594, 1.182, -0.289],
    [0.594, 1.166, -0.364],
    [0.599, 1.136, -0.435],
    [0.614, 1.091, -0.496],
    [0.64, 1.03, -0.536],
    [0.672, 0.96, -0.545],
    [0.69, 0.885, -0.541],
  ],
  lower: [
    [0.637, 1.102, 0.18],
    [0.622, 1.134, 0.115],
    [0.612, 1.156, 0.043],
    [0.61, 1.167, -0.031],
    [0.606, 1.171, -0.106],
    [0.598, 1.169, -0.181],
    [0.592, 1.16, -0.255],
    [0.595, 1.144, -0.329],
    [0.604, 1.118, -0.402],
    [0.625, 1.075, -0.465],
    [0.651, 1.007, -0.489],
    [0.675, 0.937, -0.495],
    [0.695, 0.866, -0.496],
  ],
};
const stripCurve = (points: readonly (readonly number[])[]) =>
  new THREE.CatmullRomCurve3(points.map(vector), false, 'centripetal');
const upperEdge = stripCurve(stripCurves.upper),
  lowerEdge = stripCurve(stripCurves.lower);

// Shares of the four nodes around a place on a smooth curve, from the one before it on.
// The curve runs straight on beyond its first and its last node.
function shares(first: number, last: number, value: number) {
  const i = Math.min(last - 1, Math.max(first, Math.floor(value))),
    t = value - i;
  const w =
    t < 0
      ? [-t / 2, 1, t / 2, 0]
      : t > 1
        ? [0, (1 - t) / 2, 1, (t - 1) / 2]
        : [
            (-(t ** 3) + 2 * t * t - t) / 2,
            (3 * t ** 3 - 5 * t * t + 2) / 2,
            (-3 * t ** 3 + 4 * t * t + t) / 2,
            (t ** 3 - t * t) / 2,
          ];
  if (i === first) [w[0], w[1], w[2]] = [0, w[1] + 2 * w[0], w[2] - w[0]];
  if (i === last - 1) [w[1], w[2], w[3]] = [w[1] - w[3], w[2] + 2 * w[3], 0];
  return { from: i - 1, w };
}

// A smooth curve through points at uneven distances, by the number of the point. It runs
// straight on beyond its ends.
function curve(points: readonly THREE.Vector3[]) {
  const last = points.length - 1;
  const steps = points.slice(1).map((point, i) => point.clone().sub(points[i])),
    lengths = steps.map((step) => step.length());
  const slopes = points.map((_, i) => {
    const k = Math.min(last - 1, Math.max(1, i)),
      total = lengths[k - 1] + lengths[k];
    const slope = steps[k - 1]
      .clone()
      .multiplyScalar(lengths[k] / lengths[k - 1] / total)
      .addScaledVector(steps[k], lengths[k - 1] / lengths[k] / total);
    if (i === k) return slope;
    const end = i ? last - 1 : 0;
    return steps[end]
      .clone()
      .multiplyScalar(2 / lengths[end])
      .sub(slope);
  });
  return (value: number) => {
    const i = Math.min(last - 1, Math.max(0, Math.floor(value))),
      t = value - i;
    if (t < 0) return points[0].clone().addScaledVector(slopes[0], t * lengths[0]);
    if (t > 1) return points[last].clone().addScaledVector(slopes[last], (t - 1) * lengths[last - 1]);
    return points[i]
      .clone()
      .multiplyScalar(2 * t ** 3 - 3 * t * t + 1)
      .addScaledVector(slopes[i], (t ** 3 - 2 * t * t + t) * lengths[i])
      .addScaledVector(points[i + 1], -2 * t ** 3 + 3 * t * t)
      .addScaledVector(slopes[i + 1], (t ** 3 - t * t) * lengths[i]);
  };
}
const mirrored = (point: THREE.Vector3) => point.clone().setX(-point.x);
// Every row of the net. The panel between the seams and those beside it meet in a slight edge.
const rowCurves = net.map((row) => {
  const left = row.map(vector),
    top = left.slice(0, seamColumn + 1);
  return { middle: curve([...top.slice(1).reverse().map(mirrored), ...top]), side: curve(left.slice(seamColumn)) };
});
function acrossRow(row: number, column: number) {
  const beside = Math.abs(column) - seamColumn;
  if (beside <= 0) return rowCurves[row].middle(column + seamColumn);
  const point = rowCurves[row].side(beside);
  return column < 0 ? mirrored(point) : point;
}
function onNet(row: number, column: number) {
  const [first, last] =
    row <= mainBow ? [0, mainBow] : row <= rearBow ? [mainBow, rearBow] : ([rearBow, foot] as const);
  const { from, w } = shares(first, last, row);
  const point = new THREE.Vector3();
  w.forEach((share, i) => {
    if (share) point.addScaledVector(acrossRow(from + i, column), share);
  });
  return point;
}

// Beside a strip the cloth ends along its upper edge: shares of the strip by the row.
const stripRows = net.slice(0, stripFoot + 1).map((row, i) => {
  const end = vector(row[outerColumn]);
  const shareOf = (k: number) => k / 400;
  let nearest = 0;
  for (let k = 1; k <= 400; k++)
    if (upperEdge.getPointAt(shareOf(k)).distanceTo(end) < upperEdge.getPointAt(shareOf(nearest)).distanceTo(end))
      nearest = k;
  return [i, shareOf(nearest)];
});
/** The place along the strip beside a row of the net. */
export const stripShare = (row: number) => profile(stripRows, row);

// The net with a sharp fold over each bow.
function folded(row: number, column: number) {
  const point = onNet(row, column),
    beside = smooth(seamColumn + 1, outerColumn, Math.abs(column));
  if (!beside || row >= stripFoot) return point;
  const away = upperEdge.getPointAt(stripShare(row)).sub(onNet(row, outerColumn));
  return point.addScaledVector(column < 0 ? mirrored(away) : away, beside);
}

const bend = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number) =>
  a
    .clone()
    .multiplyScalar((1 - t) ** 2)
    .addScaledVector(b, 2 * t * (1 - t))
    .addScaledVector(c, t * t);

// The fold is crisp where the seam crosses the rear bow, and gets wider on its way down
// the side.
const spread = (row: number, column: number) => {
  const from = Math.abs(column) - seamColumn;
  return (row === rearBow ? 0.02 + 0.98 * smooth(0, 0.7, Math.abs(from)) : 1) * (1 + 1.3 * smooth(0.3, 2.4, from));
};

// Across the rounded fold over a bow: 0 before it, 1 behind it.
function overBow(bow: (typeof bends)[number], column: number, t: number) {
  const wide = spread(bow.row, column),
    behind = bow.behind * wide;
  const beyond =
    bow.row === rearBow && Math.abs(column) < seamColumn
      ? belowRearBow(column, behind)
      : folded(bow.row + behind, column);
  return bend(folded(bow.row - bow.before * wide, column), folded(bow.row, column), beyond, t);
}

/** Outer face of the cloth. Between the seams it ends at the rear bow, where `rearCloth` goes on. */
export function clothAt(row: number, column: number) {
  for (const bow of bends) {
    const wide = spread(bow.row, column),
      away = row - bow.row;
    if (away > -bow.before * wide && away < bow.behind * wide)
      return overBow(bow, column, 0.5 + away / (away < 0 ? bow.before : bow.behind) / wide / 2);
  }
  return folded(row, column);
}

/** Outward direction of the cloth. */
export function clothNormal(row: number, column: number) {
  const h = 0.02;
  // Beside the foot of the strip the net folds back under it. Only the cloth behind that shows.
  const from = row < stripFoot ? row - h : Math.max(row - h, stripFoot);
  const along = clothAt(row + h, column).sub(clothAt(from, column)),
    across = clothAt(row, column + h).sub(clothAt(row, column - h));
  return across.cross(along).normalize();
}

// The rear window is slightly curved. `x` runs across the car, `s` down the slope.
const slope = Math.SQRT1_2;
export function windowAt(x: number, s: number, lift = 0) {
  const d = 1.4115 + 0.133 * s - 0.1778 * x * x - 0.1235 * x * x * s + lift;
  return new THREE.Vector3(x, slope * (d - s), -slope * (d + s));
}
// Outer edge of its rubber moulding, from the middle of the top to the middle below.
const windowHalf = [
  [0, -0.2818],
  [0.08, -0.2824],
  [0.155, -0.2827],
  [0.22, -0.2819],
  [0.282, -0.2791],
  [0.342, -0.2726],
  [0.3935, -0.2535],
  [0.4295, -0.2105],
  [0.4445, -0.1655],
  [0.4483, -0.121],
  [0.4442, -0.0785],
  [0.4295, -0.044],
  [0.4095, -0.0235],
  [0.3818, -0.0088],
  [0.35, 0.0008],
  [0.316, 0.0056],
  [0.2528, 0.0097],
  [0.19, 0.0116],
  [0.125, 0.0123],
  [0.062, 0.0125],
  [0, 0.0125],
];
const windowEdge = new THREE.CatmullRomCurve3(
  [
    ...windowHalf,
    ...windowHalf
      .slice(1, -1)
      .reverse()
      .map(([x, s]) => [-x, s]),
  ].map(([x, s]) => new THREE.Vector3(x, s, 0)),
  true,
  'centripetal',
);
windowEdge.arcLengthDivisions = 1200;
/** A place on that edge, or so far inside it: around from the middle of the top, by the car's left. */
export function windowRim(around: number, inside = 0) {
  const u = ((around % 1) + 1) % 1;
  const { x, y } = windowEdge.getPointAt(u),
    along = windowEdge.getTangentAt(u);
  return [x - along.y * inside, y + along.x * inside] as const;
}
/** How far the moulding's outer edge lies below the glass. */
export const rimDepth = 0.0035;

// Around the window the cloth spans from the moulding to its own border: the rear bow, both
// seams and the foot. Shares of half the way round, on the border and on the moulding.
const borderCorners = [0.4, 0.6];
const facing = [
  [0, 0],
  [0.257, 0.281],
  [0.4, 0.4],
  [0.473, 0.508],
  [0.547, 0.594],
  [0.6, 0.652],
  [0.7, 0.708],
  [0.8, 0.768],
  [1, 1],
];
/** Place on that border as [row, column], around from the middle of the rear bow. */
export function borderPlace(around: number): readonly [number, number] {
  const u = ((around % 1) + 1) % 1,
    side = u > 0.5 ? -1 : 1,
    half = u > 0.5 ? 2 - 2 * u : 2 * u;
  const [top, bottom] = borderCorners;
  if (half <= top) return [rearBow, (side * seamColumn * half) / top];
  if (half < bottom) return [rearBow + ((foot - rearBow) * (half - top)) / (bottom - top), side * seamColumn];
  return [foot, (side * seamColumn * (1 - half)) / (1 - bottom)];
}
function windowFacing(around: number) {
  const u = ((around % 1) + 1) % 1,
    half = u > 0.5 ? 2 - 2 * u : 2 * u,
    met = profile(facing, half) / 2;
  const [x, s] = windowRim(u > 0.5 ? 1 - met : met);
  return windowAt(x, s, -rimDepth);
}
// The cloth a little way below the rear bow, before that fold is rounded.
function belowRearBow(column: number, rows: number) {
  const bow = folded(rearBow, column),
    reach = folded(rearBow + rows, seamColumn).distanceTo(folded(rearBow, seamColumn));
  const window = windowFacing((column / seamColumn) * (borderCorners[0] / 2));
  return bow.clone().addScaledVector(window.sub(bow).normalize(), reach);
}

/** The cloth around the window: `around` as on its border, `out` from the moulding to that border. */
export function rearCloth(around: number, out: number) {
  const [row, column] = borderPlace(around);
  const inner = windowFacing(around),
    outer = folded(row, column),
    span = outer.clone().sub(inner),
    length = span.length();
  if (row === rearBow) {
    // Straight up to the rounded fold.
    const bow = bends[1];
    const reach = belowRearBow(column, bow.behind * spread(rearBow, column)).distanceTo(outer) / length;
    return out > 1 - reach ? overBow(bow, column, 0.5 + (1 - out) / reach / 2) : inner.lerp(outer, out);
  }
  // Beside the window it runs smoothly into the side panel.
  const h = 0.05,
    side = Math.sign(column) || 1;
  const across = folded(row, side * (seamColumn + h))
    .sub(folded(row, side * seamColumn))
    .normalize()
    .multiplyScalar(length);
  const beside = row < foot ? 1 : smooth(2.6, 4, Math.abs(column));
  const t = out,
    end = span.clone().lerp(across, beside);
  return inner
    .multiplyScalar(2 * t ** 3 - 3 * t * t + 1)
    .addScaledVector(span, t ** 3 - 2 * t * t + t)
    .addScaledVector(outer, -2 * t ** 3 + 3 * t * t)
    .addScaledVector(end, t ** 3 - t * t);
}

/** Both edges of the side strip on the car's left. Below their last points they run straight on. */
export const stripEdges = (along: number) => {
  const at = (edge: THREE.Curve<THREE.Vector3>) =>
    along <= 1
      ? edge.getPointAt(along)
      : edge.getPointAt(1).addScaledVector(edge.getTangentAt(1), (along - 1) * edge.getLength());
  return { upper: at(upperEdge), lower: at(lowerEdge) };
};
/** Where a gap between its two pieces crosses it, above and below. */
export const stripJoint = { upper: 0.483, lower: 0.503 };

// When the roof opens, its front panel travels back level and comes to rest behind the
// seats, tilted slightly: the front corner of the cloth moves from the first place to the
// second. Two photographs of folded roofs agree with that within 3 mm.
const [closedCorner, foldedCorner] = [vector([0, 1.137, 0.161]), vector([0, 0.8732, -0.7071])];
export const foldedPlace = new THREE.Matrix4()
  .makeTranslation(foldedCorner)
  .multiply(new THREE.Matrix4().makeRotationX(-0.126))
  .multiply(new THREE.Matrix4().makeTranslation(closedCorner.negate()));

/** Foot of the cloth on the car's left, from behind the side strip to the middle of the rear. */
export function footLine(samples = 60) {
  const side = Array.from({ length: samples }, (_, i) => clothAt(6 + (6 * i) / samples, outerColumn));
  const back = Array.from({ length: samples + 1 }, (_, i) => clothAt(foot, outerColumn * (1 - i / samples)));
  return [...side, ...back];
}
