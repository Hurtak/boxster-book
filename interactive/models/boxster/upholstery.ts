import * as THREE from 'three';
import type { Palette } from './surfaces';
import { line3, profile, seam, sheet, smooth } from './surfaces.ts';

// Leather and shell of a seat, measured in the photographs. All positions are
// [outwards from the middle of the seat, height, forwards]. The door is on the
// positive side and the tunnel on the negative one; the other seat is a mirror image.

type Point = readonly number[];
type Place = [number, number, number];

const { lerp } = THREE.MathUtils;
// Rounded corner of a box, from one side (angle 0) to the next (a quarter turn).
const corner = (angle: number, power: number) => [
  Math.max(0, Math.cos(angle)) ** (2 / power),
  Math.max(0, Math.sin(angle)) ** (2 / power),
];

// Cross-sections of the backrest and its head restraint. A row starts with its
// height; then follow eight points, each outwards and forwards: from the middle over
// the bolster and round its side to the joint with the black shell.
const backRows: readonly Point[] = [
  [
    0.3, 0, -0.236, 0.0589, -0.2355, 0.1195, -0.2265, 0.1451, -0.2092, 0.1779, -0.2041, 0.2071, -0.2144, 0.2255,
    -0.2245, 0.2277, -0.236,
  ],
  [
    0.36, 0, -0.2555, 0.0612, -0.2525, 0.1238, -0.236, 0.1532, -0.209, 0.1859, -0.1916, 0.2183, -0.1982, 0.2361,
    -0.2154, 0.2338, -0.2372,
  ],
  [
    0.43, 0, -0.2935, 0.0629, -0.2905, 0.1249, -0.2655, 0.1585, -0.2225, 0.1949, -0.1882, 0.2293, -0.1877, 0.2457,
    -0.2126, 0.2427, -0.2352,
  ],
  [
    0.5, 0, -0.3399, 0.0636, -0.3384, 0.1213, -0.3103, 0.1586, -0.2534, 0.1975, -0.2086, 0.2316, -0.2026, 0.2494,
    -0.2313, 0.2491, -0.2551,
  ],
  [
    0.57, 0, -0.3773, 0.0627, -0.3798, 0.1158, -0.3654, 0.1558, -0.2968, 0.1966, -0.25, 0.2267, -0.2398, 0.2438,
    -0.2697, 0.2446, -0.2981,
  ],
  [
    0.64, 0, -0.4101, 0.0603, -0.4092, 0.1196, -0.4116, 0.1562, -0.3523, 0.1924, -0.3107, 0.2197, -0.3, 0.2359, -0.3228,
    0.2343, -0.3463,
  ],
  [
    0.7, 0, -0.4406, 0.0596, -0.4379, 0.1215, -0.4416, 0.1492, -0.3994, 0.1808, -0.3677, 0.2079, -0.3621, 0.2309,
    -0.3725, 0.2334, -0.393,
  ],
  [
    0.76, 0, -0.4701, 0.0498, -0.4678, 0.1034, -0.4643, 0.1328, -0.4385, 0.1633, -0.4195, 0.1952, -0.4145, 0.2249,
    -0.4186, 0.2246, -0.4409,
  ],
  [
    0.82, 0, -0.496, 0.0454, -0.4923, 0.0853, -0.4776, 0.1132, -0.4654, 0.1516, -0.4576, 0.182, -0.4625, 0.2059,
    -0.4703, 0.2056, -0.489,
  ],
  [
    0.85, 0, -0.5005, 0.0417, -0.4935, 0.0785, -0.4785, 0.1092, -0.471, 0.151, -0.4735, 0.1757, -0.4838, 0.1941,
    -0.4981, 0.1917, -0.5205,
  ],
  [
    0.87, 0, -0.4945, 0.0402, -0.487, 0.0752, -0.4765, 0.1073, -0.4745, 0.1488, -0.4815, 0.17, -0.4938, 0.185, -0.5126,
    0.181, -0.5382,
  ],
  [
    0.888, 0, -0.486, 0.0412, -0.4775, 0.0732, -0.4755, 0.1053, -0.476, 0.1422, -0.4866, 0.1622, -0.498, 0.1754,
    -0.5199, 0.1703, -0.5478,
  ],
  [
    0.9, 0, -0.4785, 0.0426, -0.4753, 0.0722, -0.4755, 0.1039, -0.477, 0.1364, -0.489, 0.156, -0.4989, 0.1685, -0.5228,
    0.1627, -0.552,
  ],
  [
    0.912, 0, -0.4745, 0.0437, -0.4743, 0.0713, -0.4756, 0.1024, -0.4783, 0.131, -0.491, 0.1505, -0.4995, 0.1621,
    -0.5251, 0.1557, -0.5555,
  ],
  [
    0.93, 0, -0.4735, 0.045, -0.4738, 0.0701, -0.476, 0.1002, -0.4805, 0.1232, -0.4937, 0.1426, -0.5001, 0.153, -0.5278,
    0.1456, -0.5597,
  ],
  [
    0.99, 0, -0.4755, 0.04, -0.4765, 0.0652, -0.479, 0.0911, -0.4842, 0.11, -0.4974, 0.1287, -0.5006, 0.1359, -0.5307,
    0.1246, -0.562,
  ],
  [
    1.05, 0, -0.4825, 0.0365, -0.4835, 0.0606, -0.485, 0.084, -0.4867, 0.0978, -0.4998, 0.1158, -0.5057, 0.1226,
    -0.5339, 0.1103, -0.5548,
  ],
  [
    1.09, 0, -0.4893, 0.0333, -0.4902, 0.056, -0.491, 0.0717, -0.4925, 0.0782, -0.5039, 0.1, -0.5117, 0.1079, -0.5386,
    0.0922, -0.5383,
  ],
];
// Beside the tunnel the bolster is slimmer. By height, how much further out and forwards
// (negative: in and back) the points 3 to 6 of the section lie there.
const tunnelRows: readonly Point[] = [
  [0.3, -0.004, -0.002, -0.0045, -0.004, -0.003, -0.002, -0.004, -0.003],
  [0.36, -0.0044, -0.0023, -0.0049, -0.0055, -0.0038, -0.002, -0.0041, -0.0034],
  [0.44, -0.0062, -0.0019, -0.005, -0.0048, -0.0075, -0.0059, -0.0062, -0.0056],
  [0.52, -0.0123, 0, -0.0063, -0.0063, -0.0079, -0.0083, -0.0046, -0.0064],
  [0.6, -0.022, -0.001, -0.0076, -0.0098, -0.0125, -0.0112, -0.012, -0.0098],
  [0.68, -0.028, -0.022, -0.003, -0.02, -0.0081, -0.01, -0.0108, -0.008],
  [0.76, -0.0095, -0.016, -0.0032, -0.011, -0.0045, -0.0072, -0.0056, -0.0053],
  [0.86, -0.002, -0.004, -0.001, -0.003, -0.001, -0.002, -0.0015, -0.002],
  [0.9, 0, 0, 0, 0, 0, 0, 0, 0],
];
const tunnelAxes = Array.from({ length: 8 }, (_, index) => {
  const line = tunnelRows.map((row) => [row[0], row[index + 1]]);
  return (y: number) => profile(line, y);
});
// Numbers of the last point of a section and of the middle of its back.
const joint = 7,
  behind = 10;
const backAxes = Array.from({ length: joint + 1 }, (_, point) =>
  [1, 2].map((axis) => {
    const line = backRows.map((row) => [row[0], row[2 * point + axis]]);
    return (y: number) => profile(line, y);
  }),
);
// The head restraint closes in an arch above the last section.
const brow = 1.09,
  arch = 0.0415,
  ridge = -0.538;
const backTop = brow + arch;
const above = (y: number) => Math.min(1, Math.max(0, (y - brow) / arch));
const flatter = (z: number, y: number) => ridge + (z - ridge) * (1 - 0.67 * above(y) ** 1.5);

const sections = [new Map<number, Point[]>(), new Map<number, Point[]>()];
function backSection(y: number, side = 1) {
  const kept = sections[side < 0 ? 1 : 0];
  let known = kept.get(y);
  if (!known) {
    const across = (1 - above(y) ** 2.4) ** (1 / 2.4);
    known = backAxes.map(([out, ahead], point) => {
      const shift = side < 0 && point > 2 && point < joint ? 2 * (point - 3) : -1;
      const [a, b] = shift < 0 ? [0, 0] : [tunnelAxes[shift](y), tunnelAxes[shift + 1](y)];
      return [(out(y) + a) * across, flatter(ahead(y) + b, y)];
    });
    kept.set(y, known);
  }
  return known;
}
// Rear faces of the leather, where it wraps round the head restraint, and of the shell.
const leatherBack = [
  [0.9, -0.571],
  [0.95, -0.5735],
  [1, -0.5725],
  [1.05, -0.568],
  [1.09, -0.557],
];
const shellBack = [
  [0.3, -0.3],
  [0.36, -0.33],
  [0.43, -0.365],
  [0.6, -0.455],
  [0.7, -0.503],
  [0.8, -0.545],
  [0.86, -0.5645],
  [0.9, -0.573],
  [0.95, -0.579],
  [1, -0.5785],
  [1.05, -0.574],
  [1.11, -0.558],
];

// Point of the leather at a height. The place counts the points of the sections:
// 0 in the middle, 7 at the joint and 10 at the middle of the back; negative on
// the tunnel side.
export function onBack(place: number, y: number): Place {
  const side = Math.sign(place) || 1,
    at = Math.abs(place),
    points = backSection(y, side);
  if (at > joint) {
    const [out, back] = corner(((at - joint) / (behind - joint)) * (Math.PI / 2), 3.5);
    const [x, z] = points[joint];
    // It stays behind the hollows of the front.
    const hidden = Math.min(lerp(z, profile(shellBack, y), 0.5), points[0][1] - 0.015),
      rear = lerp(hidden, flatter(profile(leatherBack, y), y), smooth(0.85, 0.92, y));
    return [side * x * out, y, lerp(z, Math.min(z, rear), back)];
  }
  const i = Math.min(joint - 1, Math.floor(at)),
    t = at - i;
  const point = (k: number) => {
    if (k < 0) return [-points[1][0], points[1][1]];
    return k > joint ? points[joint].map((v, axis) => 2 * v - points[joint - 1][axis]) : points[k];
  };
  const [a, b, c, d] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
  const [x, z] = [0, 1].map(
    (axis) =>
      0.5 *
      (2 * b[axis] +
        (c[axis] - a[axis]) * t +
        (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t +
        (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3),
  );
  return [side * x, y, z];
}
// The same point lifted off the surface.
export function overBack(place: number, y: number, lift: number) {
  const step = 0.004,
    high = Math.min(y, backTop - 2 * step);
  const along = (a: Point, b: Point) =>
    new THREE.Vector3(...onBack(a[0], a[1])).sub(new THREE.Vector3(...onBack(b[0], b[1])));
  const outwards = along([place + 0.1, high], [place - 0.1, high])
    .cross(along([place, high + step], [place, high - step]))
    .normalize();
  return new THREE.Vector3(...onBack(place, y)).addScaledVector(outwards, lift);
}
// The leather ends above the hinges, and in the middle on the cushion.
const backFoot = (place: number) =>
  profile(
    [
      [2.2, 0.294],
      [3.2, 0.318],
      [4, 0.336],
      [5, 0.354],
      [6, 0.365],
      [7, 0.362],
    ],
    Math.abs(place),
  );

// Black moulded back. Up to the shoulders it starts at the joint; from there up it
// lies on the back of the head restraint and leaves the leather a rim.
const shellTop = 1.104,
  shellPower = 4;
function shellSection(y: number) {
  const [x, z] = backSection(y)[joint],
    head = smooth(0.875, 0.955, y),
    round = (1 - Math.min(1, Math.max(0, (y - 1.03) / (shellTop - 1.03))) ** 2.4) ** (1 / 2.4);
  return {
    // At the joint it stands a little proud of the leather.
    half: (x + 0.001) * lerp(1, 0.82, head) * round,
    start: lerp(z - 0.001, profile(leatherBack, y) + 0.004, head),
    rear: profile(shellBack, y),
  };
}
// On the side of the shell, so far behind the joint.
function onShell(y: number, back: number): Place {
  const { half, start, rear } = shellSection(y);
  const share = Math.min(1, back / (start - rear));
  return [half * (1 - share ** shellPower) ** (1 / shellPower), y, start - back];
}
function backShell(parent: THREE.Object3D, p: Palette) {
  const from = 0.3;
  sheet(
    parent,
    'seat-back-shell',
    (u, v) => {
      const y = from + (shellTop - from) * (1 - (1 - v) ** 1.35),
        { half, start, rear } = shellSection(y);
      const angle = Math.PI * u,
        [out, back] = corner(Math.min(angle, Math.PI - angle), shellPower);
      return [(u < 0.5 ? 1 : -1) * half * out, y, lerp(start, rear, back)];
    },
    48,
    78,
    p.black,
  );
}
// Lever set into the shell beside each shoulder. It lets the backrest fold.
function releaseLever(parent: THREE.Object3D, p: Palette, side: number) {
  const at = (y: number, back: number) => new THREE.Vector3(...onShell(y, back)),
    [middle, behind] = side < 0 ? [0.799, 0.037] : [0.812, 0.023];
  sheet(
    parent,
    '',
    (u, v) => {
      const across = u * 2 - 1,
        along = v * 2 - 1;
      const y = middle - 0.027 * along,
        back = behind + 0.0115 * (1 - 0.25 * along ** 6) * across;
      const outwards = at(y - 0.002, back)
        .sub(at(y + 0.002, back))
        .cross(at(y, back + 0.002).sub(at(y, back - 0.002)))
        .normalize();
      const lift = 0.0062 * Math.sqrt((1 - across ** 4) * (1 - along ** 8)) - 0.0012;
      const { x, y: height, z } = at(y, back).addScaledVector(outwards, lift);
      return [side * x, height, z];
    },
    14,
    24,
    p.silver,
  );
}

// Rows of the cushion from the backrest to the tips of its bolsters: how far forward
// they lie; the seam beside the middle panel, the welt on the outer edge and the hem
// of the side panel, each outwards and up; the height of the middle; and how far the
// bolster swells over the straight line from seam to welt.
const cushionRows: readonly Point[] = [
  [-0.236, 0.1107, 0.2965, 0.2321, 0.3017, 0.2649, 0.318, 0.3003, -0.0074],
  [-0.19, 0.1107, 0.2936, 0.2252, 0.3244, 0.2671, 0.32, 0.3077, 0.0066],
  [-0.145, 0.1095, 0.2878, 0.2289, 0.3659, 0.2711, 0.3243, 0.315, 0.0211],
  [-0.1, 0.1339, 0.3001, 0.2375, 0.3901, 0.2738, 0.3314, 0.3208, 0.0278],
  [-0.045, 0.1526, 0.3214, 0.2409, 0.4144, 0.2708, 0.347, 0.3286, 0.027],
  [0.02, 0.1576, 0.3497, 0.242, 0.4352, 0.2602, 0.3666, 0.3431, 0.0276],
  [0.085, 0.1723, 0.3773, 0.2429, 0.4462, 0.2476, 0.3765, 0.3685, 0.0281],
  [0.14, 0.1775, 0.4009, 0.239, 0.442, 0.2412, 0.3736, 0.3917, 0.0293],
  [0.185, 0.1814, 0.4182, 0.2312, 0.4309, 0.2403, 0.3688, 0.4107, 0.027],
  [0.215, 0.1846, 0.4261, 0.2234, 0.4292, 0.2397, 0.3715, 0.424, 0.0215],
  [0.235, 0.1924, 0.424, 0.217, 0.4272, 0.2378, 0.3731, 0.4335, 0.0074],
  [0.2475, 0.1978, 0.4258, 0.1978, 0.4258, 0.2242, 0.3809, 0.4406, 0],
];
// On the tunnel side the welt runs a little further out near the front, and the
// side panel turns in below it.
const tunnelWelt = [
  [0.085, 0],
  [0.14, 0.0075],
  [0.185, 0.0125],
  [0.215, 0.011],
  [0.235, 0.004],
  [0.2475, 0],
];
const tunnelHem = [
  [-0.165, 0.213],
  [-0.05, 0.213],
  [0.1, 0.207],
  [0.2, 0.199],
  [0.2475, 0.183],
];
const rearRow = cushionRows[0][0],
  tipRow = cushionRows.at(-1)![0];
// The bolsters end in blunt tips, so rows are read by the square root of their
// distance from it.
const toTip = (z: number) => -Math.sqrt(Math.max(0, (tipRow - z) / (tipRow - rearRow)));
const column = (index: number) => {
  const points = cushionRows.map((row) => [toTip(row[0]), row[index]]);
  return (z: number) => profile(points, toTip(z));
};
const [seamOut, seamUp, weltOut, weltUp, hemOut, hemUp, middleUp, swell] = [1, 2, 3, 4, 5, 6, 7, 8].map(column);
const seamAt = (z: number): Place => [seamOut(z), seamUp(z), z];
const weltAt = (z: number, side: number): Place => [weltOut(z) + (side < 0 ? profile(tunnelWelt, z) : 0), weltUp(z), z];
const hemAt = (z: number, side: number): Place => [side < 0 ? profile(tunnelHem, z) : hemOut(z), hemUp(z), z];

// Seam down the front corner, from the tip (0) to the hem (1).
const bow = 0.007;
function cornerAt(share: number, side: number): Place {
  const [tip, hem] = [seamAt(tipRow), hemAt(tipRow, side)],
    out = Math.sin(Math.PI * Math.sqrt(share));
  return [
    lerp(tip[0], hem[0], share) + 0.4 * bow * out,
    lerp(tip[1], hem[1], share),
    tipRow + bow * out + 0.003 * share,
  ];
}
// Front edge of the middle panel: how far forward it lies in the middle, the depth
// and height of its roll and how far the face below it leans back.
const front = { edge: 0.2728, depth: 0.0373, drop: 0.0465, lean: 0.01, turn: 0.62 };
// Middle panel: across from -1 to 1 between the seams, along a row.
function onCushion(across: number, z: number): Place {
  const share = Math.abs(across),
    [x, y] = seamAt(z),
    middle = lerp(rearRow, front.edge - front.depth, (z - rearRow) / (tipRow - rearRow));
  return [across * x, lerp(middleUp(z), y, share ** 1.9), lerp(middle, z, share ** 2.6)];
}
// It rolls over the front edge and runs down to the hem (0 to 1).
function onFront(across: number, down: number): Place {
  const share = Math.abs(across),
    side = across < 0 ? -1 : 1,
    { edge, drop, lean, turn } = front;
  const [, y, z] = onCushion(across, tipRow),
    end = cornerAt(down, side),
    hem = hemAt(tipRow, side);
  const angle = Math.min(1, down / turn) * (Math.PI / 2),
    below = Math.max(0, (down - turn) / (1 - turn));
  const middle = [
    share * lerp(seamAt(tipRow)[0], hem[0], down),
    down < turn ? y - drop * (1 - Math.cos(angle) ** 0.8) : lerp(y - drop, hem[1], below),
    lerp(z, lerp(edge, tipRow + bow, share ** 2.6), Math.sin(angle) ** 0.8) - lean * below,
  ];
  const [a, b, c] = middle.map((value, axis) => lerp(value, end[axis], share ** 5));
  return [side * a, b, c];
}
// Top of a bolster, from the seam (0) to the welt (1).
function onBolster(out: number, z: number, side: number): Place {
  const [a, b] = [seamAt(z), weltAt(z, side)],
    [dx, dy] = [b[0] - a[0], b[1] - a[1]],
    length = Math.hypot(dx, dy) || 1;
  const lift = swell(z) * (4 * out * (1 - out)) ** 0.7;
  return [lerp(a[0], b[0], out) - (dy / length) * lift, lerp(a[1], b[1], out) + (dx / length) * lift, z];
}
// Side panel, from the welt (0) to the hem (1).
function onSide(down: number, z: number, side: number): Place {
  const [a, b, end] = [weltAt(z, side), hemAt(z, side), cornerAt(down, side)],
    near = Math.max(0, 1 + 5 * toTip(z)) ** 2,
    out = (side < 0 ? 0.008 : 0.0145) * Math.sin(Math.PI * Math.min(1, 0.96 * down + 0.04));
  return [
    lerp(lerp(a[0], b[0], down) + out * (1 - near), end[0], near),
    lerp(lerp(a[1], b[1], down), end[1], near),
    lerp(z, end[2], near),
  ];
}
// Rows get closer towards the tip. The bolsters end behind it in front of the hinge,
// at the welt earlier than at the seam.
const between = (from: number, share: number) => tipRow - (tipRow - from) * (1 - share) ** 2;
const bolsterRow = (out: number, share: number) => between(lerp(rearRow, -0.165, out ** 1.5), share);

// Piece of leather that swells out of its own seam, drawn as rings round its middle.
function panel(
  parent: THREE.Object3D,
  name: string,
  outline: readonly Point[],
  middle: Point,
  at: (a: number, b: number, lift: number) => Point,
  material: THREE.Material,
  height: number,
  rings = 20,
) {
  sheet(
    parent,
    name,
    (u, v) => {
      const [a, b] = outline[Math.round(u * outline.length) % outline.length],
        reach = 1 - (1 - v) ** 2.2;
      const lift = height * Math.sqrt(Math.max(0, 1 - reach ** 8)) - 0.0024 * smooth(0.95, 1, reach);
      return at(lerp(middle[0], a, reach), lerp(middle[1], b, reach), lift);
    },
    outline.length,
    rings,
    material,
    true,
  );
}
// Evenly spaced points along a smooth line in two coordinates. The first one is
// drawn to a scale of its own.
function spaced(points: readonly Point[], count: number, scale = 1, closed = false) {
  const path = new THREE.CatmullRomCurve3(
    points.map(([a, b]) => new THREE.Vector3(a * scale, b, 0)),
    closed,
    'centripetal',
  );
  return path.getSpacedPoints(count).map(({ x, y }) => [x / scale, y]);
}
// Metres between the points of a section of the backrest, roughly.
const place = 0.045;

// One side of the egg-shaped insert, from its top to its foot.
const insertSide = [
  [0, 0.8415],
  [0.5, 0.8385],
  [1, 0.829],
  [1.3, 0.8175],
  [1.6, 0.803],
  [1.83, 0.785],
  [1.95, 0.764],
  [1.97, 0.742],
  [1.96, 0.713],
  [1.97, 0.687],
  [2, 0.66],
  [2.01, 0.633],
  [2, 0.612],
  [1.94, 0.592],
  [1.77, 0.578],
  [1.49, 0.5655],
  [1.16, 0.555],
  [0.74, 0.546],
  [0, 0.54],
];
// Seams of the backrest: down from the insert beside the middle panel, over the
// shoulder, from the insert up to the head restraint, on from there to the shell,
// round the front of the head restraint, and up the edge of the bolster beside the tunnel.
const backSeams = {
  side: [
    [2, 0.607],
    [2, 0.55],
    [2, 0.45],
    [2, 0.37],
    [2, 0.3],
  ],
  shoulder: [
    [2.05, 0.602],
    [2.25, 0.616],
    [2.5, 0.6335],
    [2.82, 0.6525],
    [3.2, 0.669],
    [3.6, 0.684],
    [4.07, 0.698],
    [4.6, 0.708],
    [5.2, 0.712],
    [5.8, 0.711],
    [6.4, 0.705],
    [6.95, 0.697],
  ],
  collar: [
    [1.9, 0.783],
    [2.5, 0.794],
    [3.05, 0.808],
    [3.45, 0.821],
    [3.72, 0.836],
    [3.95, 0.848],
    [4.1, 0.856],
  ],
  shell: [
    [4.1, 0.856],
    [4.7, 0.8585],
    [5.3, 0.86],
    [6, 0.857],
    [6.95, 0.8505],
  ],
  head: [
    [4.1, 0.856],
    [4.02, 0.875],
    [4, 0.92],
    [4, 0.98],
    [4, 1.03],
    [3.98, 1.058],
    [3.85, 1.078],
    [3.5, 1.0915],
    [2.7, 1.1],
    [1.4, 1.105],
    [0, 1.106],
  ],
  tunnel: [
    [4.36, 0.385],
    [4.35, 0.42],
    [4.38, 0.46],
    [4.46, 0.51],
    [4.55, 0.555],
    [4.6, 0.605],
    [4.55, 0.655],
    [4.55, 0.707],
  ],
} satisfies Record<string, readonly Point[]>;

function backrest(root: THREE.Object3D, p: Palette) {
  // The leather is closed at the back.
  const places = [
    ...Array.from({ length: 2 * joint * 5 }, (_, i) => i / 5 - joint),
    ...Array.from({ length: 18 }, (_, i) => joint + i / 3).map((at) => (at <= behind ? at : at - 2 * behind)),
  ];
  const heights = [
    ...Array.from({ length: 104 }, (_, i) => lerp(0.3, brow, i / 104)),
    ...Array.from({ length: 15 }, (_, i) => brow + arch * Math.sin((i / 14) * (Math.PI / 2))),
  ];
  sheet(
    root,
    'integrated-seat-back',
    (u, v) => {
      const at = places[Math.round(u * places.length)],
        y = heights[Math.round(v * (heights.length - 1))];
      return onBack(at, y < 0.46 ? lerp(backFoot(at), 0.46, (y - 0.3) / 0.16) : y);
    },
    places.length,
    heights.length - 1,
    p.tan,
    true,
  );
  backShell(root, p);
  // Coat hook behind the head restraint.
  line3(
    root,
    [
      [-0.0195, 0.988, 0],
      [-0.0185, 1.012, 0.008],
      [-0.0125, 1.033, 0.008],
      [0, 1.0395, 0.008],
      [0.0125, 1.033, 0.008],
      [0.0185, 1.012, 0.008],
      [0.0195, 0.988, 0],
    ].map(([x, y, out]) => [x, y, profile(shellBack, y) - out]),
    0.0045,
    p.gloss,
  );
  const insert = spaced(
    [
      ...insertSide,
      ...insertSide
        .slice(1, -1)
        .map(([at, y]) => [-at, y])
        .reverse(),
    ],
    92,
    place,
    true,
  ).slice(0, -1);
  panel(
    root,
    'contoured-seat-insert',
    insert,
    [0, 0.69],
    (at, y, lift) => overBack(at, y, lift).toArray(),
    p.insert,
    0.008,
  );
  line3(
    root,
    insert.map(([at, y]) => onBack(at, y)),
    0.0013,
    p.seam,
    true,
  );
  for (const side of [-1, 1]) {
    releaseLever(root, p, side);
    const line = (name: keyof typeof backSeams, count: number) =>
      spaced(backSeams[name], count, place).map(([at, y]) => onBack(side * at, y));
    seam(root, line('side', 40), [0, 0.35, 0.94], p, [], 0.0012);
    seam(root, line('shoulder', 40), [side * 0.25, 0.25, 0.93], p, [0.004, -0.004], 0.0008);
    seam(root, line('collar', 20), [0, 0.1, 1], p, [0.004], 0.0008);
    seam(root, line('shell', 14), [side * 0.8, 0.15, 0.6], p, [], 0.0008);
    seam(root, line('head', 70), [side * 0.55, 0.12, 0.83], p, [0.0042, -0.0042], 0.0008);
    if (side < 0) seam(root, line('tunnel', 44), [-0.2, 0.45, 0.87], p, [0.0052, -0.0052], 0.0008);
  }
}

// Row of the cushion whose middle panel passes a point.
function rowThrough(x: number, z: number) {
  let [from, to] = [rearRow, tipRow];
  for (let i = 0; i < 20; i++) {
    const at = (from + to) / 2,
      across = Math.min(1, Math.abs(x) / seamAt(at)[0]);
    if (onCushion(across, at)[2] < z) from = at;
    else to = at;
  }
  return from;
}
// The part you sit on lies between a cross seam near the backrest and an arc that
// follows the front edge.
function centrePanel(root: THREE.Object3D, p: Palette) {
  const over = (x: number, z: number, lift: number): Point => {
    const row = rowThrough(x, z);
    const [px, y, pz] = onCushion(Math.min(1, Math.max(-1, x / seamAt(row)[0])), row);
    return [px, y + lift, pz];
  };
  const arc = spaced(
    [
      [0.1557, 0.029],
      [0.14, 0.047],
      [0.116, 0.0605],
      [0.063, 0.0825],
      [0, 0.091],
      [-0.063, 0.0825],
      [-0.116, 0.0605],
      [-0.14, 0.047],
      [-0.1557, 0.029],
    ],
    36,
  );
  const cross = spaced(
    [
      [-0.1095, -0.145],
      [-0.053, -0.138],
      [0, -0.1335],
      [0.053, -0.138],
      [0.1095, -0.145],
    ],
    22,
  );
  const side = Array.from({ length: 15 }, (_, i) => seamAt(lerp(-0.145, 0.029, (i + 1) / 16)));
  const outline = [...cross, ...side.map(([x, , z]) => [x, z]), ...arc, ...side.map(([x, , z]) => [-x, z]).reverse()];
  panel(root, 'seat-cushion-insert', outline, [0, -0.03], over, p.insert, 0.0055);
  const line = (points: readonly Point[]) => points.map(([x, z]) => over(x, z, 0));
  seam(root, line(arc), [0, 1, 0], p, [0.0045, 0.0095]);
  seam(root, line(cross), [0, 1, 0], p, [], 0.0009);
}

// Top and side of one bolster with its seams, and the black cover of its hinge.
function bolster(root: THREE.Object3D, p: Palette, side: number) {
  const mirror = ([x, y, z]: Point) => [side * x, y, z];
  const rows = 40,
    down = 9;
  sheet(root, '', (u, v) => mirror(onBolster(u, bolsterRow(u, v), side)), 14, rows, p.tan);
  // The side is turned in at its rear end and below the hem.
  sheet(
    root,
    '',
    (u, v) => {
      const step = u * (down + 1),
        row = Math.max(0, v * (rows + 1) - 1) / rows;
      const [x, y, z] = onSide(Math.min(1, step / down), bolsterRow(1, row), side);
      return mirror([x - (step > down ? 0.016 : 0) - (v ? 0 : 0.03), y + (step > down ? 0.004 : 0), z]);
    },
    down + 1,
    rows + 1,
    p.tan,
  );
  const along = (at: (z: number) => Point, from: number, count: number) =>
    Array.from({ length: count + 1 }, (_, i) => mirror(at(between(from, i / count))));
  seam(root, along(seamAt, rearRow, 54), [0, 1, 0], p, []);
  seam(
    root,
    along((z) => weltAt(z, side), -0.165, 54),
    [side * 0.55, 0.83, 0],
    p,
    [0.0045, -0.0045],
    0.0009,
  );
  seam(
    root,
    Array.from({ length: 17 }, (_, i) => mirror(cornerAt(i / 16, side))),
    [side * 0.55, 0, 0.83],
    p,
    [],
    0.0008,
  );
  const hinge = [
    [-0.325, 0.395],
    [-0.3, 0.391],
    [-0.27, 0.381],
    [-0.246, 0.363],
    [-0.224, 0.35],
    [-0.198, 0.343],
    [-0.176, 0.336],
    [-0.168, 0.312],
    [-0.178, 0.288],
    [-0.232, 0.283],
    [-0.296, 0.299],
    [-0.33, 0.33],
  ];
  // Black lining between the end of the bolster, the backrest and the cover.
  sheet(
    root,
    '',
    (u, v) => {
      const [x, y, z] = onBolster(u, bolsterRow(u, 0), side);
      return mirror([x, lerp(y - 0.003, 0.3, v), lerp(z, -0.3, v)]);
    },
    14,
    4,
    p.black,
  );
  const base = side < 0 ? 0.236 : 0.245;
  panel(
    root,
    '',
    spaced(hinge, 40, 1, true).slice(0, -1),
    [-0.245, 0.325],
    (z, y, lift) => mirror([base + lift, y, z]),
    p.black,
    0.012,
    9,
  );
}

// Black base between the hem and the floor.
function skirt(root: THREE.Object3D, p: Palette) {
  const floor = 0.287,
    count = 26;
  const hem = (side: number) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const [x, y, z] = hemAt(lerp(-0.29, tipRow - 0.006, i / count), side);
      return [side * x, y, z];
    });
  const ahead = Array.from({ length: 15 }, (_, i) => onFront((i + 1) / 8 - 1, 1));
  const outline = [...hem(-1), ...ahead, ...hem(1).reverse()];
  sheet(
    root,
    'seat-base',
    (u, v) => {
      const [x, y, z] = outline[Math.round(u * outline.length) % outline.length],
        inset = 0.012 + 0.012 * v;
      return [
        Math.sign(x) * Math.max(0, Math.abs(x) - inset),
        lerp(y + 0.003, floor, v),
        z - inset * smooth(0.18, 0.25, z),
      ];
    },
    outline.length,
    4,
    p.black,
    true,
  );
}

export function upholstery(root: THREE.Object3D, p: Palette) {
  backrest(root, p);
  // One panel in the middle of the cushion reaches from under the backrest over the
  // front edge. The bolsters join it at the seams.
  const rows = 40,
    face = 14;
  sheet(
    root,
    'seat-cushion',
    (u, v) => {
      const across = 2 * u - 1,
        step = v * (rows + face + 2) - 1;
      if (step < 0) {
        const [x, y, z] = onCushion(across, rearRow);
        return [x, y - 0.006, z - 0.03];
      }
      if (step <= rows) return onCushion(across, between(rearRow, step / rows));
      const [x, y, z] = onFront(across, Math.min(1, (step - rows) / face));
      // Turned in below the hem.
      return step > rows + face ? [x * 0.96, y + 0.004, z - 0.016] : [x, y, z];
    },
    44,
    rows + face + 2,
    p.tan,
  );
  centrePanel(root, p);
  for (const side of [-1, 1]) bolster(root, p, side);
  skirt(root, p);
}
