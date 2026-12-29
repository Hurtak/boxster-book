// The painted body is one lofted surface through a net of measured points.
//
// Each station is a ring from the top centreline, over the wing crest, down the
// flank and under the sill. The first and last rings collapse onto the centre
// plane, so the bumpers belong to the same surface as the wings. Longitudinal
// and transverse interpolation are both cubic splines with continuous
// curvature; reflections flow across the panels without facets or flat spots.
//
// The points are photo measurements of one green 987.2, not factory dimensions
// (see README.md). The tail comes from a joint solution of thirteen photographs
// and the rest from an earlier one of eight. Scale is the published 2,415 mm
// wheelbase and the 520 mm plate. Everything behind the rear axle is lengthened
// by 5 %, because the photographs alone make the car shorter than published.
// The deck between the wings, from the tail lamps to the roof, comes from nine
// photographs of a blue 987.2, with the roof up and down. Those from the side
// show its height, which the others only see at a grazing angle. Its middle was
// then moved by up to 2.5 mm, so that the panels are crowned without a dip.
export const axles = [1.2075, -1.2075];

type Point = readonly [x: number, y: number, z: number];

// Lines of the net, from the top centreline outwards and down:
//   0 centre   1 mid lid   2 lid edge   3 wing crest   4 shoulder   5 waist
//   6 lower flank   7 ledge, inner corner   8 ledge, outer edge   9 skirt edge
const net: readonly (readonly Point[])[] = [
  // Tail, on the centre plane.
  [
    [0, 0.6881, -2.0781],
    [0, 0.6806, -2.0852],
    [0, 0.6648, -2.0967],
    [0, 0.6545, -2.1024],
    [0, 0.6292, -2.1125],
    [0, 0.5298, -2.1288],
    [0, 0.423, -2.105],
    [0, 0.392, -2.094],
    [0, 0.363, -2.114],
    [0, 0.242, -2.053],
  ],
  [
    [0, 0.714, -2.0478],
    [0.1058, 0.7074, -2.0482],
    [0.2088, 0.6876, -2.0569],
    [0.2736, 0.6674, -2.0635],
    [0.3025, 0.6246, -2.0919],
    [0.3186, 0.5328, -2.1074],
    [0.312, 0.424, -2.092],
    [0.312, 0.393, -2.084],
    [0.314, 0.362, -2.093],
    [0.306, 0.241, -2.032],
  ],
  [
    [0, 0.7657, -1.9587],
    [0.1958, 0.7596, -1.9518],
    [0.3704, 0.7241, -1.9606],
    [0.4824, 0.695, -1.9627],
    [0.5502, 0.6468, -1.9935],
    [0.5804, 0.5348, -2.0297],
    [0.574, 0.422, -2.023],
    [0.571, 0.391, -2.013],
    [0.577, 0.36, -2.028],
    [0.557, 0.235, -1.971],
  ],
  [
    [0, 0.82, -1.827],
    [0.245, 0.805, -1.831],
    [0.473, 0.764, -1.835],
    [0.614, 0.763, -1.849],
    [0.703, 0.68, -1.859],
    [0.745, 0.549, -1.898],
    [0.738, 0.422, -1.903],
    [0.735, 0.384, -1.895],
    [0.739, 0.353, -1.91],
    [0.707, 0.222, -1.871],
  ],
  [
    [0, 0.8715, -1.659],
    [0.263, 0.854, -1.661],
    [0.517, 0.825, -1.666],
    [0.676, 0.844, -1.689],
    [0.778, 0.729, -1.687],
    [0.838, 0.567, -1.719],
    [0.836, 0.425, -1.739],
    [0.827, 0.37, -1.738],
    [0.829, 0.345, -1.747],
    [0.788, 0.207, -1.713],
  ],
  [
    [0, 0.9155, -1.472],
    [0.272, 0.9025, -1.473],
    [0.546, 0.876, -1.478],
    [0.697, 0.887, -1.482],
    [0.835, 0.776, -1.488],
    [0.9005, 0.602, -1.502],
    [0.879, 0.427, -1.515],
    [0.869, 0.359, -1.515],
    [0.87, 0.336, -1.517],
    [0.826, 0.191, -1.508],
  ],
  [
    [0, 0.969, -1.23],
    [0.28, 0.9555, -1.23],
    [0.567, 0.912, -1.23],
    [0.698, 0.903, -1.23],
    [0.845, 0.803, -1.24],
    [0.903, 0.625, -1.25],
    [0.897, 0.439, -1.25],
    [0.883, 0.335, -1.25],
    [0.888, 0.318, -1.25],
    [0.845, 0.168, -1.25],
  ],
  [
    [0, 0.987, -0.99],
    [0.29, 0.981, -0.99],
    [0.605, 0.935, -0.99],
    [0.771, 0.87, -0.99],
    [0.853, 0.794, -0.98],
    [0.897, 0.625, -0.969],
    [0.89, 0.428, -0.96],
    [0.862, 0.31, -0.95],
    [0.88, 0.294, -0.95],
    [0.846, 0.147, -0.95],
  ],
  [
    [0, 0.952, -0.65],
    [0.3, 0.943, -0.65],
    [0.605, 0.923, -0.65],
    [0.752, 0.86, -0.65],
    [0.844, 0.787, -0.65],
    [0.877, 0.63, -0.65],
    [0.868, 0.424, -0.65],
    [0.844, 0.301, -0.65],
    [0.867, 0.286, -0.65],
    [0.842, 0.143, -0.65],
  ],
  [
    [0, 0.928, -0.25],
    [0.3, 0.92, -0.25],
    [0.602, 0.891, -0.25],
    [0.768, 0.8585, -0.25],
    [0.845, 0.7865, -0.25],
    [0.874, 0.625, -0.25],
    [0.857, 0.419, -0.25],
    [0.836, 0.296, -0.25],
    [0.86, 0.28, -0.25],
    [0.838, 0.149, -0.25],
  ],
  [
    [0, 0.914, 0.2],
    [0.3, 0.907, 0.2],
    [0.59, 0.876, 0.2],
    [0.752, 0.866, 0.2],
    [0.838, 0.783, 0.2],
    [0.869, 0.615, 0.2],
    [0.852, 0.415, 0.2],
    [0.829, 0.289, 0.2],
    [0.853, 0.273, 0.2],
    [0.832, 0.153, 0.2],
  ],
  [
    [0, 0.912, 0.6],
    [0.3, 0.906, 0.6],
    [0.6, 0.881, 0.6],
    [0.735, 0.855, 0.6],
    [0.832, 0.787, 0.6],
    [0.867, 0.605, 0.6],
    [0.85, 0.411, 0.6],
    [0.826, 0.284, 0.6],
    [0.848, 0.267, 0.6],
    [0.826, 0.159, 0.6],
  ],
  [
    [0, 0.9, 0.92],
    [0.3, 0.889, 0.92],
    [0.626, 0.855, 0.92],
    [0.726, 0.848, 0.92],
    [0.83, 0.797, 0.92],
    [0.873, 0.59, 0.92],
    [0.862, 0.401, 0.92],
    [0.838, 0.278, 0.921],
    [0.852, 0.263, 0.921],
    [0.826, 0.163, 0.921],
  ],
  [
    [0, 0.876, 1.2],
    [0.29, 0.859, 1.2],
    [0.599, 0.812, 1.2],
    [0.717, 0.84, 1.2],
    [0.826, 0.792, 1.2],
    [0.885, 0.57, 1.2],
    [0.875, 0.385, 1.2],
    [0.854, 0.272, 1.2],
    [0.857, 0.256, 1.2],
    [0.832, 0.164, 1.2],
  ],
  [
    [0, 0.835, 1.45],
    [0.265, 0.811, 1.45],
    [0.55, 0.756, 1.449],
    [0.7, 0.812, 1.438],
    [0.818, 0.75, 1.433],
    [0.869, 0.55, 1.42],
    [0.859, 0.375, 1.41],
    [0.85, 0.285, 1.4],
    [0.848, 0.2575, 1.4],
    [0.838, 0.164, 1.4],
  ],
  [
    [0, 0.775, 1.66],
    [0.234, 0.752, 1.659],
    [0.493, 0.699, 1.659],
    [0.667, 0.77, 1.636],
    [0.806, 0.695, 1.638],
    [0.862, 0.533, 1.606],
    [0.847, 0.364, 1.592],
    [0.8468, 0.285, 1.585],
    [0.8505, 0.2545, 1.587],
    [0.833, 0.164, 1.573],
  ],
  [
    [0, 0.709, 1.825],
    [0.189, 0.694, 1.822],
    [0.406, 0.648, 1.82],
    [0.587, 0.68, 1.787],
    [0.701, 0.622, 1.792],
    [0.803, 0.519, 1.8],
    [0.805, 0.354, 1.791],
    [0.793, 0.281, 1.784],
    [0.807, 0.239, 1.798],
    [0.794, 0.17, 1.743],
  ],
  [
    [0, 0.657, 1.94],
    [0.14, 0.648, 1.938],
    [0.3, 0.62, 1.929],
    [0.443, 0.621, 1.901],
    [0.539, 0.572, 1.93],
    [0.622, 0.493, 2.003],
    [0.633, 0.345, 2.014],
    [0.622, 0.275, 1.997],
    [0.638, 0.231, 2.015],
    [0.62, 0.174, 1.91],
  ],
  [
    [0, 0.61, 2.01],
    [0.08, 0.604, 2.012],
    [0.165, 0.588, 2.021],
    [0.238, 0.577, 2.03],
    [0.29, 0.537, 2.066],
    [0.32, 0.456, 2.137],
    [0.321, 0.342, 2.147],
    [0.32, 0.268, 2.142],
    [0.328, 0.2265, 2.176],
    [0.32, 0.173, 2.009],
  ],
  // Nose, on the centre plane.
  [
    [0, 0.594, 2.031],
    [0, 0.587, 2.04],
    [0, 0.573, 2.056],
    [0, 0.555, 2.075],
    [0, 0.522, 2.109],
    [0, 0.442, 2.17],
    [0, 0.338, 2.179],
    [0, 0.26, 2.18],
    [0, 0.226, 2.212],
    [0, 0.172, 2.05],
  ],
];
const flankLines = 8; // Lines 0–7 share one spline; the ledge below stays crisp.

// Cubic spline with continuous curvature. A null end slope is a free end.
function spline(knots: readonly number[], values: readonly number[], start: number | null, end: number | null) {
  const n = knots.length;
  const lower = new Array<number>(n).fill(0),
    main = new Array<number>(n).fill(1),
    upper = new Array<number>(n).fill(0),
    rhs = new Array<number>(n).fill(0);
  const step = (i: number) => knots[i + 1] - knots[i];
  const rise = (i: number) => (values[i + 1] - values[i]) / step(i);
  for (let i = 1; i < n - 1; i++) {
    lower[i] = step(i - 1);
    main[i] = 2 * (step(i - 1) + step(i));
    upper[i] = step(i);
    rhs[i] = 6 * (rise(i) - rise(i - 1));
  }
  if (start !== null) {
    main[0] = 2 * step(0);
    upper[0] = step(0);
    rhs[0] = 6 * (rise(0) - start);
  }
  if (end !== null) {
    lower[n - 1] = step(n - 2);
    main[n - 1] = 2 * step(n - 2);
    rhs[n - 1] = 6 * (end - rise(n - 2));
  }
  for (let i = 1; i < n; i++) {
    const factor = lower[i] / main[i - 1];
    main[i] -= factor * upper[i - 1];
    rhs[i] -= factor * rhs[i - 1];
  }
  const bend = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) bend[i] = (rhs[i] - (i < n - 1 ? upper[i] * bend[i + 1] : 0)) / main[i];
  return (t: number) => {
    let i = 0;
    while (i < n - 2 && t > knots[i + 1]) i++;
    const h = step(i),
      a = (knots[i + 1] - t) / h,
      b = (t - knots[i]) / h;
    return a * values[i] + b * values[i + 1] + (((a ** 3 - a) * bend[i] + (b ** 3 - b) * bend[i + 1]) * h * h) / 6;
  };
}

const chord = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const accumulate = (steps: number[]) => steps.reduce((sum, step) => [...sum, sum[sum.length - 1] + step], [0]);
// Knots follow the mean distance between neighbouring rings and lines.
const alongKnots = accumulate(
  net.slice(1).map((ring, s) => {
    const outer = [3, 4, 5, 6];
    return outer.reduce((sum, i) => sum + chord(ring[i], net[s][i]), 0) / outer.length;
  }),
);
const acrossKnots = accumulate(
  Array.from({ length: flankLines - 1 }, (_, i) => {
    const rings = net.slice(4, -4);
    return rings.reduce((sum, ring) => sum + chord(ring[i], ring[i + 1]), 0) / rings.length;
  }),
);
const lines = net[0].map((_, i) =>
  [0, 1, 2].map((axis) =>
    spline(
      alongKnots,
      net.map((ring) => ring[i][axis]),
      // Both end rings meet their mirror image without a ridge.
      axis === 0 ? null : 0,
      axis === 0 ? null : 0,
    ),
  ),
);

// The painted flank between the centreline and the ledge, one curve per axis.
const flankCurve = (at: number[][]) =>
  [0, 1, 2].map((axis) =>
    spline(
      acrossKnots,
      at.slice(0, flankLines).map((point) => point[axis]),
      // Meet the other half of the lid with a level tangent.
      axis === 0 ? null : 0,
      null,
    ),
  );

// Columns across the half ring. They stand closer together wherever any ring
// bends more, so the flat facets never cut far below the curved surface.
const facetDepth = 0.00022;
const widestColumn = 0.026;
const flankSamples = (() => {
  const last = acrossKnots[flankLines - 1],
    slices = 260,
    step = last / slices;
  const rings = Array.from({ length: 80 }, (_, k) => {
    const t = (alongKnots[net.length - 1] * (k + 0.5)) / 80;
    return flankCurve(lines.map((line) => line.map((axis) => axis(t))));
  });
  const needed = Array.from({ length: slices }, (_, i) => {
    const v = Math.min(last - step, Math.max(step, (i + 0.5) * step));
    const bend = Math.max(
      ...rings.map((flank) => {
        const along = flank.map((axis) => (axis(v + step) - axis(v - step)) / (2 * step)),
          turn = flank.map((axis) => (axis(v + step) - 2 * axis(v) + axis(v - step)) / step ** 2);
        const share =
          along.reduce((sum, value, axis) => sum + value * turn[axis], 0) /
          along.reduce((sum, value) => sum + value ** 2, 0);
        return Math.hypot(...turn.map((value, axis) => value - share * along[axis]));
      }),
    );
    return Math.max(1 / widestColumn, Math.sqrt(bend / (8 * facetDepth)));
  });
  // Even out the density, so neighbouring columns never differ much in width.
  const reach = Math.round(0.04 / step);
  const density = needed.map((_, i) => {
    const near = needed.slice(Math.max(0, i - reach), i + reach + 1);
    return near.reduce((sum, value) => sum + value, 0) / near.length;
  });
  const sums = accumulate(density.map((value) => value * step)),
    total = sums[slices],
    count = Math.ceil(total);
  let slice = 0;
  return Array.from({ length: count + 1 }, (_, i) => {
    if (i === count) return last;
    const target = (total * i) / count;
    while (sums[slice + 1] < target) slice++;
    return step * (slice + (target - sums[slice]) / (sums[slice + 1] - sums[slice]));
  });
})();
const ledgeSteps = [0.12, 0.25, 0.38, 0.51, 0.64, 0.77, 0.89, 1];
const skirtSteps = [0.04, 0.1, 0.2, 0.32, 0.45, 0.58, 0.7, 0.81, 0.91, 1];
// Close columns around half the width give the wheel arches a clean inner edge.
const floorSteps = [0.06, 0.2, 0.34, 0.385, 0.43, 1];
// The last columns close the floor under the skirt.
export const floorColumns = floorSteps.length;
export const columns = flankSamples.length + ledgeSteps.length + skirtSteps.length + floorSteps.length;

const smoothstep = (value: number, from: number, to: number) => {
  const s = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const heading = (from: readonly number[], to: readonly number[]) => {
  const step = from.map((value, axis) => to[axis] - value),
    length = Math.hypot(...step) || 1;
  return step.map((value) => value / length);
};
// How far the rear bumper has tucked under at a given share of its height. It
// swells a little below the ledge before it rolls towards the road, most of all
// beside the tailpipe.
function roll(x: number, s: number) {
  const beside = 1 - smoothstep(x, 0.125, 0.185),
    swell = 0.1 + 0.32 * beside;
  return (1 + swell) * s ** (2.2 + 0.2 * beside) - swell * s;
}
const rollFade = [alongKnots[3], alongKnots[5]];
// The lip under the nose runs back almost to the front wheels, where it fades out.
const lipEnd = [13, 14, 15.05, 15.5].map((ring) => {
  const s = Math.floor(ring);
  return alongKnots[s] + (alongKnots[s + 1] - alongKnots[s]) * (ring - s);
});

function ringPoints(t: number): number[][] {
  const at = lines.map((line) => line.map((axis) => axis(t)));
  const flank = flankCurve(at);
  const points = flankSamples.map((v) => flank.map((axis) => axis(v)));
  const [inner, outer, skirt] = at.slice(7);
  const mix = (a: number[], b: number[], s: number) => a.map((value, axis) => value + (b[axis] - value) * s);
  const tail = 1 - smoothstep(t, rollFade[0], rollFade[1]),
    nose = smoothstep(t, lipEnd[0], lipEnd[1]);
  // The skirt bows slightly outwards before it turns under the floor. Behind the
  // rear wheels it is a full roll instead.
  const under = (s: number) => {
    const point = mix(outer, skirt, s),
      rolled = mix(outer, skirt, roll(outer[0], s));
    const bow = 0.012 * Math.sin(Math.PI * Math.min(1, s * 1.15)) * (1 - s * 0.4);
    const reach = Math.hypot(point[0], 0.6) || 1;
    point[0] += (bow * point[0]) / reach;
    return [mix(point, rolled, tail)[0], point[1], mix(point, rolled, tail)[2]];
  };
  // At both ends the flank hollows out into the ledge, without a corner.
  const last = acrossKnots[flankLines - 1],
    down = heading(
      flank.map((axis) => axis(last - 0.004)),
      inner,
    );
  const hollow = 0.028 * tail + 0.04 * nose;
  const over = (s: number) =>
    mix(inner, outer, s).map(
      (value, axis) => value + s * (1 - s) * ((tail + nose) * (inner[axis] - outer[axis]) + hollow * down[axis]),
    );
  // The ledge itself is a soft edge: a parabola replaces its corner.
  const soft = 0.009 * tail,
    before = heading(outer, over(0.85)),
    after = heading(outer, under(0.05));
  const eased = (point: number[]) => {
    const gap = Math.hypot(...point.map((value, axis) => value - outer[axis]));
    if (gap >= soft) return point;
    const above = point[1] > outer[1] ? gap : -gap,
      u = (soft - above) / (2 * soft);
    return outer.map((value, axis) => value + soft * ((1 - u) ** 2 * before[axis] + u ** 2 * after[axis]));
  };
  // Beside the front wheels the flank curves straight on to the skirt edge.
  const bare = nose - smoothstep(t, lipEnd[2], lipEnd[3]),
    height = inner[1] - skirt[1];
  const plain = (point: number[]) => {
    const s = (inner[1] - point[1]) / height;
    const middle = inner.map((value, axis) => value - (down[axis] / down[1]) * (height / 2));
    const bend = inner.map(
      (value, axis) => (1 - s) ** 2 * value + 2 * s * (1 - s) * middle[axis] + s ** 2 * skirt[axis],
    );
    return mix(point, bend, bare);
  };
  for (const s of ledgeSteps) points.push(plain(eased(over(s))));
  for (const s of skirtSteps) points.push(plain(eased(under(s))));
  // The floor climbs behind the rear bumper, so the car is hollow underneath there.
  const climb = 0.05 - 0.038 * smoothstep(t, alongKnots[3], alongKnots[4]);
  for (const s of floorSteps) points.push([skirt[0] * (1 - s), skirt[1] + climb * Math.min(1, s * 2), skirt[2]]);
  for (const point of points) point[0] = Math.max(0, point[0]);
  return points;
}

// Least-squares fit of a height over two directions, mirrored across the first.
function smoothPatch(samples: readonly (readonly [a: number, b: number, height: number])[]) {
  const terms = (a: number, b: number) => [1, b, b ** 2, b ** 3, b ** 4, a ** 2, a ** 2 * b, a ** 2 * b ** 2, a ** 4];
  const size = terms(0, 0).length;
  const matrix = Array.from({ length: size }, () => new Array<number>(size + 1).fill(0));
  for (const [a, b, height] of samples) {
    const row = [...terms(a, b), height];
    for (let i = 0; i < size; i++) for (let j = 0; j <= size; j++) matrix[i][j] += row[i] * row[j];
  }
  // The system is symmetric and positive, so it needs no pivoting.
  for (let i = 0; i < size; i++)
    for (let k = 0; k < size; k++) {
      if (k === i) continue;
      const factor = matrix[k][i] / matrix[i][i];
      for (let j = i; j <= size; j++) matrix[k][j] -= factor * matrix[i][j];
    }
  const weights = matrix.map((row, i) => row[size] / row[i]);
  return (a: number, b: number) => terms(a, b).reduce((sum, term, i) => sum + term * weights[i], 0);
}
// An end row and the centreline meet at a slight angle, which would leave a dimple.
// A smooth patch through the surface around that point replaces it.
function fairEnd(rows: number[][][], end: number, step: number) {
  const inner = 0.012,
    outer = 0.06,
    pole = [...rows[end][0]];
  const away = (point: number[]) => Math.hypot(...point.map((value, axis) => value - pole[axis]));
  const above = rows.map((_, k) => rows[end + step * k]?.[0]).find((point) => point && away(point) > outer)!,
    below = rows[end].find((point) => away(point) > outer)!;
  const [, up, ahead] = heading(above, below);
  const near: { point: number[]; a: number; b: number; height: number; reach: number }[] = [];
  for (let k = 0; away(rows[end + step * k][0]) < 0.1; k++)
    for (const point of rows[end + step * k].slice(0, flankSamples.length)) {
      const y = point[1] - pole[1],
        z = point[2] - pole[2];
      const a = point[0] / outer,
        b = (y * up + z * ahead) / outer;
      near.push({ point, a, b, height: z * up - y * ahead, reach: outer * Math.hypot(a, b) });
    }
  const patch = smoothPatch(
    near.filter(({ reach }) => reach > inner && reach < 1.3 * outer).map(({ a, b, height }) => [a, b, height]),
  );
  for (const { point, a, b, height, reach } of near) {
    const move = (patch(a, b) - height) * (1 - smoothstep(reach, inner, outer));
    point[1] -= move * ahead;
    point[2] += move * up;
  }
}

// Rings from the tail to the nose, closer together where the plan view turns.
export function grid() {
  const rows: number[][][] = [];
  const ends = [4, net.length - 5];
  for (let s = 0; s < net.length - 1; s++) {
    const length = alongKnots[s + 1] - alongKnots[s];
    const spacing = s < ends[0] || s >= ends[1] ? 0.019 : 0.028;
    const steps = Math.ceil(length / spacing);
    for (let k = 0; k < steps; k++) rows.push(ringPoints(alongKnots[s] + (length * k) / steps));
  }
  rows.push(ringPoints(alongKnots[net.length - 1]));
  for (const row of [rows[0], rows[rows.length - 1]]) for (const point of row) point[0] = 0;
  fairEnd(rows, 0, 1);
  fairEnd(rows, rows.length - 1, -1);
  return rows;
}
