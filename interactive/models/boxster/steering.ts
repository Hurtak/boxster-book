import * as THREE from 'three';
import { group, mesh } from '../geometry.ts';
import { crest } from './badges.ts';
import type { Palette } from './surfaces.ts';
import { line3, profile, rounded, sheet } from './surfaces.ts';
import { legend, printed } from './switches.ts';

// Steering wheel, and the column with its stalks behind it. Both are built in the wheel's own axes:
// +X towards the car's left, +Y up the wheel and -Z towards the driver. The wheel leans away from
// the driver, square to the column.
export const steeringCentre = [0.3315, 0.7895, 0.27] as const;
export const steeringTilt = 0.29;

const { clamp, lerp, smoothstep } = THREE.MathUtils;
type Point = readonly number[];

// Outer and inner edge of the rim, by the angle above the horizontal in degrees. It is thicker at
// the grips above the spokes and flattened at the bottom, where the inner edge runs straight.
const edges = [
  [-90, 0.1782, 0.1405],
  [-80, 0.1788, 0.1418],
  [-70, 0.1797, 0.1458],
  [-60, 0.1812, 0.1488],
  [-45, 0.1836, 0.1498],
  [-30, 0.184, 0.1501],
  [-12, 0.1848, 0.1503],
  [0, 0.186, 0.1522],
  [20, 0.1885, 0.1595],
  [30, 0.1893, 0.1541],
  [40, 0.1902, 0.1509],
  [52, 0.1908, 0.1545],
  [65, 0.1908, 0.157],
  [90, 0.189, 0.1574],
];
const [outerEdge, innerEdge] = [1, 2].map((i) => edges.map((row) => [row[0], row[i]]));
// Above each side spoke the leather widens inwards into a rest for the thumb.
const thumbRest = [
  [-3, 0.1522],
  [2, 0.1335],
  [15.3, 0.1335],
  [15.8, 0.1362],
  [16.3, 0.142],
  [17, 0.1488],
  [18, 0.1545],
  [19.6, 0.1583],
  [22, 0.1597],
];
// Half its thickness from front to back.
const rimDepth = 0.0148;
const rimAt = (around: number) => {
  const level = THREE.MathUtils.radToDeg(Math.asin(clamp(Math.sin(around), -1, 1))),
    outer = profile(outerEdge, level),
    inner = profile(innerEdge, level);
  const rest = level > -3 && level < 22 ? profile(thumbRest, level) : inner;
  return { middle: (outer + inner) / 2, outer, inner: Math.min(inner, rest) };
};
// Point on the rim: angle round its section (0 outside, a quarter turn at the back), then round
// the wheel.
function onRim(angle: number, around: number, lift = 0) {
  const { middle, outer, inner } = rimAt(around),
    out = Math.cos(angle);
  const r = middle + out * ((out > 0 ? outer - middle : middle - inner) + lift);
  return [r * Math.cos(around), r * Math.sin(around), (rimDepth + lift) * Math.sin(angle)];
}
// The same for the side towards the driver, at a place in the plane of the wheel.
function rimFront(x: number, y: number, lift = 0) {
  const { middle, outer, inner } = rimAt(Math.atan2(y, x)),
    r = Math.hypot(x, y),
    share = (r - middle) / (r > middle ? outer - middle : middle - inner);
  return [x, y, -(rimDepth + lift) * Math.sqrt(Math.max(0, 1 - share * share))];
}

// The airbag cover sits a little below the middle of the rim.
const hubAt = -0.0123;
// Fronts of the bell behind the cover and of the spokes, by distance from the middle of the cover.
// The spokes slope down from the lip round it, run level and rise again to lie on the rim.
const bellFront = [
    [0.0692, -0.0221],
    [0.0699, -0.021],
    [0.0706, -0.0205],
    [0.073, -0.0184],
    [0.0742, -0.017],
    [0.075, -0.015],
    [0.0752, -0.0122],
  ],
  flank = [
    [0.0688, -0.0212],
    [0.07, -0.0213],
    [0.0715, -0.0204],
    [0.0732, -0.0189],
    [0.0752, -0.017],
    [0.0775, -0.0148],
    [0.0803, -0.0125],
    [0.0837, -0.0107],
    [0.088, -0.0099],
    [0.093, -0.0097],
  ];
const towardsRim = [
  [0.132, 0],
  [0.14, -0.0008],
  [0.148, -0.0026],
  [0.155, -0.0041],
  [0.1617, -0.006],
];
// Close to the hub the edge of a spoke can blend into the bell.
function spokeFace(x: number, y: number, blend = 0) {
  const r = Math.hypot(x, y - hubAt),
    beyond = clamp(8 * (r - 0.0752), 0, 0.0102);
  return lerp(profile(flank, r), profile(bellFront, r) + beyond + 0.0004, blend * (1 - smoothstep(r, 0.078, 0.09)));
}
// The spokes begin on this circle, which lies under the lip.
const lipRadius = 0.0688;
// Upper and lower edge of the side spokes, by distance from the middle.
const upperEdge = [
    [0, 0.0655],
    [0.0275, 0.064],
    [0.0413, 0.0624],
    [0.055, 0.0599],
    [0.0688, 0.0561],
    [0.0826, 0.0519],
    [0.095, 0.0477],
    [0.1088, 0.0428],
    [0.12, 0.0398],
    [0.13, 0.0378],
    [0.1355, 0.0348],
    [0.14, 0.0292],
    [0.146, 0.0225],
    [0.1535, 0.0165],
    [0.162, 0.0121],
    [0.17, 0.0092],
    [0.178, 0.007],
    [0.19, 0.006],
  ],
  lowerEdge = [
    [0.0688, -0.0165],
    [0.0735, -0.0148],
    [0.0765, -0.0128],
    [0.08, -0.0115],
    [0.084, -0.0108],
    [0.09, -0.0104],
    [0.105, -0.0102],
    [0.13, -0.0112],
    [0.15, -0.0117],
    [0.19, -0.012],
  ];
// Rounded sides of a spoke: [distance in from its edge, distance back].
const sides = [
  [0, 0.011],
  [0, 0.0032],
  [0.0009, 0.0012],
  [0.003, 0],
];
function acrossSpoke(i: number, steps: number, from: number, to: number) {
  const end = Math.min(i, steps - i);
  if (end < sides.length) return [i === end ? from + sides[end][0] : to - sides[end][0], sides[end][1]];
  return [lerp(from + 0.003, to - 0.003, (i - sides.length + 1) / (steps - 2 * (sides.length - 1))), 0];
}

// Standard three-spoke wheel.
export function steeringWheel(parent: THREE.Object3D, p: Palette) {
  const wheel = group('tan-steering-wheel', parent, [...steeringCentre]);
  wheel.rotation.x = steeringTilt;
  wheel.userData.carPart = true;
  leatherRim(wheel, p);
  sideSpokes(wheel, p);
  lowerSpoke(wheel, p);
  const turned = (parentOf: THREE.Object3D, name: string, section: readonly Point[], material: THREE.Material) =>
    sheet(
      parentOf,
      name,
      (u, v) => {
        const [r, z] = section[Math.round(v * (section.length - 1))],
          angle = u * 2 * Math.PI;
        return [r * Math.cos(angle), r * Math.sin(angle), z];
      },
      144,
      section.length - 1,
      material,
      true,
    );
  // Bright lip round the cover. It runs back into the bell that joins the wheel to its column.
  turned(
    wheel,
    'steering-wheel-back',
    [
      [0.0664, -0.018],
      [0.0666, -0.0212],
      [0.0673, -0.0223],
      [0.0682, -0.0226],
      ...bellFront,
      [0.0752, 0.008],
      [0.0744, 0.017],
      [0.0722, 0.0232],
      [0.0685, 0.0266],
      [0.06, 0.0275],
    ],
    p.spoke,
  ).position.y = hubAt;
  rearShell(wheel, p);
  // Airbag cover: a shallow leather dome that lies in the metal, in a thin dark joint. Its middle is
  // pressed in a little.
  const hub = group('steering-wheel-cover', wheel, [0, hubAt, 0]);
  const cover = [
    ...[0, 0.01, 0.02, 0.03, 0.04, 0.047, 0.051, 0.0525, 0.0533, 0.0541, 0.0549, 0.056, 0.058, 0.06, 0.0615],
    ...[0.0628, 0.0638, 0.0645, 0.065, 0.0655],
  ];
  turned(
    hub,
    'steering-wheel-hub',
    cover.map((r) => {
      const share = r / 0.0655,
        drop = 0.0032 * Math.max(0, (share - 0.94) / 0.06) ** 2,
        pressed = 0.0017 * (1 - smoothstep(r, 0.053, 0.055));
      return [r, -0.0297 + 0.0061 * share * share + drop + pressed];
    }),
    p.tan,
  );
  mesh(hub, new THREE.RingGeometry(0.064, 0.0668, 144), p.black, [0, 0, -0.02], [0, Math.PI, 0]);
  const badge = group('', hub, [0, 0.0005, -0.0283]);
  badge.rotation.y = Math.PI;
  crest(badge, '', 0.041);
  return wheel;
}

function leatherRim(wheel: THREE.Object3D, p: Palette) {
  // The columns crowd together where the thumb rests begin.
  const levels = [
    ...Array.from({ length: 22 }, (_, i) => -90 + 4 * i),
    -3,
    0,
    2,
    6,
    10.5,
    14.5,
    ...Array.from({ length: 14 }, (_, i) => 15.3 + 0.2 * i),
    18.6,
    19.6,
    20.8,
    22,
    24,
    ...Array.from({ length: 17 }, (_, i) => 26 + 4 * i),
  ];
  const turns = [...levels, ...levels.map((level) => 180 - level).reverse()].map(THREE.MathUtils.degToRad);
  sheet(
    wheel,
    'steering-wheel-rim',
    (u, v) => onRim(u * 2 * Math.PI, turns[Math.round(v * (turns.length - 1))]),
    28,
    turns.length - 1,
    p.tan,
    true,
  );
  // Stitching along the inside, between the spokes.
  const inside = Math.PI + 0.24;
  for (const [from, to] of [
    [23, 157],
    [187, 260],
    [280, 353],
  ])
    line3(
      wheel,
      Array.from({ length: 40 }, (_, i) => onRim(inside, THREE.MathUtils.degToRad(lerp(from, to, i / 39)), 0.0001)),
      0.0005,
      p.seam,
    );
  // Nearly level joints in the leather above the grips.
  for (const side of [-1, 1])
    line3(
      wheel,
      Array.from({ length: 17 }, (_, i) => {
        const angle = -Math.PI + (Math.PI * i) / 16,
          height = 0.1135 - 0.0035 * Math.cos(angle),
          around = Math.asin(height / (0.1702 + 0.0195 * Math.cos(angle)));
        return onRim(angle, side > 0 ? around : Math.PI - around, 0.0001);
      }),
      0.0008,
      p.seam,
    );
}

// Two spokes in one piece that arches over the cover. Their ends curl round the outside of the rim.
function sideSpokes(wheel: THREE.Object3D, p: Palette) {
  // Half way across the rim, and its size with the metal on it.
  const seat = 0.1691,
    wide = 0.0193,
    deep = 0.017;
  // From the middle outwards: along the circle under the lip, then straight on.
  const flat = [
    ...Array.from({ length: 29 }, (_, i) => lipRadius * Math.sin((i / 28) * (Math.PI / 2))),
    ...[0.0705, 0.0722, 0.0738, 0.0752, 0.0766, 0.0782, 0.08, 0.082, 0.0843, 0.087, 0.09],
    ...Array.from({ length: 30 }, (_, i) => lerp(0.0925, 0.1617, i / 29)),
  ];
  // Then round the rim's section: [angle, how far it has sunk in].
  const curl = [
    ...Array.from({ length: 13 }, (_, i) => [lerp(112, -4, i / 12), 0]),
    [-5.2, 0.0005],
    [-6, 0.0016],
    [-6.2, 0.0045],
  ];
  const half = flat.length + curl.length,
    rows = 24;
  sheet(
    wheel,
    'steering-wheel-spokes',
    (u, v) => {
      const at = Math.round(u * (2 * half - 2)) - half + 1,
        side = Math.sign(at) || 1,
        i = Math.abs(at),
        row = Math.round(v * rows);
      if (i < flat.length) {
        const x = flat[i],
          from = x > lipRadius ? profile(lowerEdge, x) : hubAt + Math.sqrt(lipRadius * lipRadius - x * x),
          [y, back] = acrossSpoke(row, rows, from, profile(upperEdge, x));
        // Its edge is square under the lip and shallow where it lies on the leather.
        const settled = x > lipRadius || row > sides.length - 1 || !row ? 1 - 0.7 * smoothstep(x, 0.14, 0.16) : 0,
          blend = 1 - smoothstep(y, -0.0145, -0.0085);
        return [side * x, y, spokeFace(x, y, blend) + profile(towardsRim, Math.hypot(x, y)) + back * settled];
      }
      const [degrees, sunk] = curl[i - flat.length],
        angle = THREE.MathUtils.degToRad(degrees);
      const x = seat + wide * Math.cos(angle),
        [y, back] = acrossSpoke(row, rows, profile(lowerEdge, x), profile(upperEdge, x));
      const lower = 0.3 * back + sunk;
      return [side * (seat + (wide - lower) * Math.cos(angle)), y, -(deep - lower) * Math.sin(angle)];
    },
    2 * half - 2,
    rows,
    p.spoke,
  );
  // Fine joint that marks off the outer end of each face.
  const joint = [
    [0.1255, -0.0102],
    [0.1212, 0],
    [0.1203, 0.012],
    [0.123, 0.024],
    [0.1192, 0.034],
    [0.1165, 0.0402],
  ];
  // Dark edge between the metal and the leather, round the end of each spoke.
  const beside = (edge: readonly Point[], gap: number, angle: number) => {
    let y = profile(edge, seat) + gap,
      point = onRim(angle, y / seat, 0.0002);
    for (let i = 0; i < 6; i++) {
      y = profile(edge, point[0]) + gap;
      point = onRim(angle, Math.asin(y / Math.hypot(point[0], point[1])), 0.0002);
    }
    return point;
  };
  const steps = (from: number, to: number, count: number) =>
    Array.from({ length: count }, (_, i) => lerp(from, to, i / (count - 1)));
  const border = [
    ...[0.1335, 0.136, 0.14, 0.146, 0.1535, 0.162].map((x) => rimFront(x, profile(upperEdge, x) + 0.0004, 0.0002)),
    ...steps(-1.5, 0.08, 9).map((angle) => beside(upperEdge, 0.0004, angle)),
    ...steps(0.08, -Math.PI + 0.35, 15).map((angle) => beside(lowerEdge, -0.0004, angle)),
  ];
  for (const side of [-1, 1]) {
    line3(
      wheel,
      joint.map(([x, y]) => [side * x, y, spokeFace(x, y) + 0.0001]),
      0.00035,
      p.trim,
    );
    line3(
      wheel,
      border.map(([x, y, z]) => [side * x, y, z]),
      0.0006,
      p.black,
    );
  }
}

// The lower spoke runs straight down to a crease. From there it lies across the front of the rim
// and folds round its outer side.
function lowerSpoke(wheel: THREE.Object3D, p: Palette) {
  const { middle, outer } = rimAt(-Math.PI / 2),
    wide = outer - middle + 0.0022,
    deep = rimDepth + 0.003;
  // Down the middle: [distance below the centre, distance ahead].
  const level = [
    ...[0.0811, 0.0835, 0.0853, 0.0865, 0.0875, 0.0878, 0.0881, 0.0884, 0.0888, 0.0893, 0.0898, 0.0908],
    ...[0.0923, 0.0945, 0.0975, 0.101, 0.106, 0.112, 0.118, 0.124, 0.13, 0.1345, 0.139],
  ];
  const path = [
    ...level.map((down) => [down, spokeFace(0, -down)]),
    [0.1402, -0.0098],
    [0.1414, -0.0104],
    [0.1468, -0.0135],
    [0.1522, -0.0166],
    [0.154, -0.0174],
    ...Array.from({ length: 13 }, (_, i) => {
      const angle = THREE.MathUtils.degToRad(lerp(97, -14, i / 12));
      return [middle + wide * Math.cos(angle), -deep * Math.sin(angle)];
    }),
  ];
  // Half the width of its face. It meets the bell behind the lip in two small fillets.
  const halfWidth = [
    [0.0853, 0.048],
    [0.0875, 0.045],
    [0.0881, 0.0405],
    [0.0888, 0.0375],
    [0.0898, 0.0352],
    [0.0923, 0.034],
    [0.098, 0.0327],
    [0.106, 0.0309],
    [0.113, 0.0294],
    [0.131, 0.0272],
    [0.14, 0.0259],
    [0.1475, 0.0243],
    [0.154, 0.0232],
    [0.16, 0.0234],
    [0.2, 0.0236],
  ];
  // Direction into the wheel: straight back, and square to the path from the crease on.
  const inwards = path.map((_, i) => {
    if (i < level.length) return [0, 1];
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
  });
  const across = 40,
    ending = [0.0045, 0.0014, 0.0004];
  sheet(
    wheel,
    'steering-wheel-lower-spoke',
    (u, v) => {
      const i = Math.round(v * (path.length - 1)),
        [down, z] = path[i],
        half = profile(halfWidth, i > path.length - 13 ? 0.17 : down);
      const [x, back] = acrossSpoke(Math.round(u * across), across, -half, half);
      // Its sides are shallow where they lie on the leather, and the end sinks into it.
      const lower = back * (1 - 0.68 * smoothstep(down, 0.14, 0.15)) + (ending[path.length - 1 - i] ?? 0);
      if (i >= level.length) return [x, -(down + lower * inwards[i][0]), z + lower * inwards[i][1]];
      // Rows close to the hub are arcs round it. The sides start inside the bell and then lean
      // outwards a little.
      const r = down + hubAt,
        arc = (r - Math.sqrt(r * r - x * x)) * (1 - smoothstep(r, 0.085, 0.115)),
        inside = 0.2 * (1 - smoothstep(down, 0.0882, 0.092)),
        lean = back * (0.24 * smoothstep(down, 0.09, 0.107) * (1 - smoothstep(down, 0.122, 0.142)) - inside);
      return [
        x + Math.sign(x) * lean,
        arc - down,
        spokeFace(x, arc - down, smoothstep(Math.abs(x), 0.03, 0.046)) + lower,
      ];
    },
    across,
    path.length - 1,
    p.spoke,
  );
  // Dark joint against the leather on both sides.
  for (const side of [-1, 1])
    line3(
      wheel,
      Array.from({ length: 16 }, (_, i) => {
        const angle = -Math.PI + 0.35 + (i / 15) * (Math.PI - 0.1),
          x = side * 0.024;
        const [, y, z] = onRim(angle, -Math.PI / 2 + Math.asin(x / 0.16), 0.0002);
        return [x, y, z];
      }),
      0.0006,
      p.black,
    );
  // Raised lettering on the part between the crease and the rim's front.
  const plate = group('', wheel, [0, -0.1469, -0.0137]);
  plate.rotation.x = Math.atan2(0.0062, 0.0108);
  printed(plate, legend('AIRBAG', 0, 0, 0.0024), 0.0002, p.trim, 0.00035);
}

// Leather-coloured shell that closes the back of the side spokes.
function rearShell(wheel: THREE.Object3D, p: Palette) {
  const back = [
    [0, 0.03],
    [0.04, 0.0295],
    [0.07, 0.026],
    [0.09, 0.0205],
    [0.11, 0.0145],
    [0.125, 0.008],
    [0.135, 0.003],
  ];
  // Round the section: [share of the depth, further forwards, distance in from the edge].
  const rounding = [
    [0, -0.0003, 0.001],
    [0.5, 0, 0.0006],
    [1, 0.0065, 0.0012],
    [1, 0.002, 0.0036],
    [1, 0, 0.0095],
  ];
  sheet(
    wheel,
    'steering-wheel-shell',
    (u, v) => {
      const x = lerp(-0.132, 0.132, v),
        away = Math.abs(x),
        deep = profile(back, away);
      const upper = profile(upperEdge, away),
        low = lerp(hubAt, profile(lowerEdge, away), smoothstep(away, 0.07, 0.083));
      const i = Math.round(u * 9),
        [share, forward, inset] = rounding[Math.min(i, 9 - i)],
        limit = Math.min(inset, (upper - low) / 2 - 0.0002);
      return [x, i < 5 ? upper - limit : low + limit, Math.max(0, deep * share - Math.min(forward, 0.6 * deep))];
    },
    9,
    48,
    p.tan,
  );
}

// Shroud, drum and stalks behind the wheel, in the axes of the wheel.
export function steeringColumn(parent: THREE.Object3D, p: Palette) {
  const column = group('steering-column-context', parent, [...steeringCentre]);
  column.rotation.x = steeringTilt;
  column.userData.carPart = true;
  const middle = -0.0145;
  // A drum in the colour of the leather behind the wheel, then a slimmer black shroud: [distance
  // ahead, half width, half height, squareness].
  const drum = [
      [0.028, 0.069, 0.069, 2],
      [0.031, 0.0725, 0.0725, 2],
      [0.098, 0.0735, 0.0735, 2],
      [0.1035, 0.0725, 0.0725, 2],
      [0.1075, 0.069, 0.069, 2],
      [0.1077, 0.05, 0.05, 2],
    ],
    shroud = [
      [0.107, 0.057, 0.0655, 3.4],
      [0.1085, 0.0545, 0.0635, 4],
      [0.16, 0.0535, 0.063, 4],
      [0.236, 0.0535, 0.063, 4],
    ];
  const round = (n: number, square: number) => Math.sign(n) * Math.abs(n) ** (2 / square);
  for (const [casing, material] of [
    [drum, p.tan],
    [shroud, p.black],
  ] as const)
    sheet(
      column,
      '',
      (u, v) => {
        const [z, half, tall, square] = casing[Math.round(v * (casing.length - 1))],
          angle = u * 2 * Math.PI;
        // The upper half of the drum is flatter: it does not show above the wheel's hub.
        const rise = casing === drum && angle < Math.PI ? 0.91 : 1;
        return [half * round(Math.cos(angle), square), middle + rise * tall * round(Math.sin(angle), square), z];
      },
      56,
      casing.length - 1,
      material,
      true,
    );
  // Joint between the upper and lower halves of the shroud.
  for (const side of [-1, 1])
    line3(
      column,
      [
        [side * 0.0544, 0.007, 0.1095],
        [side * 0.0535, 0.007, 0.16],
      ],
      0.0006,
      p.shadow,
    );
  for (const side of [-1, 1]) {
    // Both stalks rise from round wells in one upright plate: [half width, distance ahead].
    const plate = [
        [0.0245, 0.215],
        [0.0245, 0.1605],
        [0.0239, 0.1586],
        [0.0226, 0.158],
        [0.0214, 0.1588],
        [0, 0.1588],
      ],
      wells = [0.006, -0.036];
    sheet(
      column,
      '',
      (u, v) => {
        const [r, z] = plate[Math.round(v * (plate.length - 1))],
          angle = u * 2 * Math.PI,
          end = Math.sin(angle) >= 0 ? wells[0] : wells[1];
        return [side * 0.078 + r * Math.cos(angle), end + r * Math.sin(angle), z];
      },
      40,
      plate.length - 1,
      p.black,
      true,
    );
    for (const y of wells)
      mesh(
        column,
        new THREE.CircleGeometry(0.0158, 32),
        p.shadow,
        [side * 0.0785, y, 0.1585],
        [0, Math.PI, 0],
      ).scale.x = 1.18;
    // Middle of each stalk, from its well to its end: [distance out, height, distance ahead].
    for (const path of [
      [
        [0.079, 0.006, 0.166],
        [0.0905, 0.0135, 0.146],
        [0.1055, 0.0235, 0.1275],
        [0.1205, 0.0315, 0.112],
        [0.131, 0.035, 0.0975],
        [0.136, 0.036, 0.0815],
      ],
      [
        [0.079, -0.036, 0.166],
        [0.0875, -0.0395, 0.145],
        [0.098, -0.044, 0.1255],
        [0.1085, -0.0478, 0.11],
        [0.115, -0.0497, 0.096],
        [0.117, -0.0503, 0.082],
      ],
    ])
      stalk(
        column,
        p,
        path.map(([out, y, z]) => [side * out, y, z]),
      );
  }
  // Lever that frees the column for adjustment.
  line3(
    column,
    [
      [0.04, -0.074, 0.215],
      [0.048, -0.0905, 0.198],
      [0.056, -0.101, 0.18],
    ],
    0.004,
    p.black,
  );
  rounded(column, [0.036, 0.0075, 0.026], p.black, [0.057, -0.1022, 0.1775], 0.0035, [-0.39, 0, 0]);
}

// Curved stalk with a flat end and a silver band just short of it.
function stalk(parent: THREE.Object3D, p: Palette, path: readonly (readonly number[])[]) {
  const curve = new THREE.CatmullRomCurve3(
      path.map((point) => new THREE.Vector3().fromArray(point)),
      false,
      'centripetal',
    ),
    long = curve.getLength();
  // By distance from the end: half width, half height.
  const size = [
    [0, 0.0062, 0.0092],
    [0.0006, 0.0069, 0.0099],
    [0.002, 0.0074, 0.0104],
    [0.026, 0.0074, 0.0104],
    [0.045, 0.0071, 0.0099],
    [0.08, 0.0076, 0.0095],
    [0.12, 0.0088, 0.0092],
  ];
  const [half, tall] = [1, 2].map((i) => size.map((row) => [row[0], row[i]]));
  const skin = (from: readonly number[], material: THREE.Material, lift = 0) =>
    sheet(
      parent,
      '',
      (u, v) => {
        const away = from[Math.round(v * (from.length - 1))],
          at = Math.max(0, away),
          share = 1 - at / long;
        const along = curve.getTangentAt(share),
          up = new THREE.Vector3(0, 1, 0).addScaledVector(along, -along.y).normalize(),
          across = up.clone().cross(along);
        const angle = u * 2 * Math.PI,
          soft = (n: number) => Math.sign(n) * Math.abs(n) ** 0.6,
          fill = away < 0 ? 0 : 1;
        return curve
          .getPointAt(share)
          .addScaledVector(across, fill * (profile(half, at) + lift) * soft(Math.cos(angle)))
          .addScaledVector(up, fill * (profile(tall, at) + lift) * soft(Math.sin(angle)))
          .toArray();
      },
      24,
      from.length - 1,
      material,
      true,
    );
  const steps = (from: number, to: number, count: number) =>
    Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
  skin([-1, 0, 0.0006, 0.002, 0.0062], p.key);
  skin([0.0062, 0.0065, 0.0227, 0.023], p.hoop, 0.0002);
  skin(steps(0.023, long, 14), p.black);
}
