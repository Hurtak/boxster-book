import * as THREE from 'three';
import { group } from '../geometry.ts';
import { centreConsole } from './console.ts';
import { dashboard } from './dashboard.ts';
import { doorTrim, pillarRows } from './doors.ts';
import { centreWindbreak, crossBarTop, rollHoop, seat } from './seats.ts';
import type { Palette } from './surfaces';
import { line3, profile, rounded, sheet, smooth } from './surfaces.ts';

const floor = 0.285;
const { lerp } = THREE.MathUtils;

// The wall behind the seats by height, up to the ledge below the roll-over bar. Behind the
// armrest it stands further forward.
const wallRows = [
  [floor, -0.45],
  [0.45, -0.465],
  [0.55, -0.492],
  [0.7, -0.54],
  [0.784, -0.567],
  [0.79, -0.585],
  [0.798, -0.613],
];
const wallMiddle = [
  [floor, -0.4],
  [0.52, -0.4],
  [0.6, -0.45],
  [0.7, -0.525],
  [0.784, -0.567],
  [0.79, -0.585],
  [0.798, -0.613],
];
// Inner corner of the black cover on each door pillar, where it meets the wall.
const pillarCorner = 0.583;
const wallAt = (x: number, y: number) => {
  const out = Math.abs(x),
    side = profile(wallRows, y),
    beside = Math.min(side, profile(pillarRows, Math.min(y, 0.838)) - 0.004);
  return lerp(
    lerp(profile(wallMiddle, y), side, smooth(0.1, 0.16, out)),
    beside,
    smooth(0.5, pillarCorner - 0.003, out),
  );
};

// Panel across the car that follows a side-view profile [distance ahead, height,
// half width]. Rows without their own half width use the panel's.
function crossPanel(
  parent: THREE.Object3D,
  name: string,
  points: readonly (readonly number[])[],
  half: number,
  material: THREE.Material,
) {
  const last = points.length - 1;
  sheet(
    parent,
    name,
    (u, v) => {
      const at = v * last,
        i = Math.min(last - 1, Math.floor(at)),
        t = at - i;
      const near = points[i][2] ?? half,
        far = points[i + 1][2] ?? half;
      return [
        (u * 2 - 1) * (near + (far - near) * t),
        points[i][1] + (points[i + 1][1] - points[i][1]) * t,
        points[i][0] + (points[i + 1][0] - points[i][0]) * t,
      ];
    },
    2,
    last,
    material,
  );
}

// Trim between the seat and the door opening: the ribbed cover of the pillar, which the
// belt enters from above, and a leather panel on the wall beside it.
function besideSeat(parent: THREE.Object3D, p: Palette, side: number) {
  const outer = 0.672,
    top = 0.838;
  const face = [
    [pillarCorner, -0.05],
    [pillarCorner, -0.004],
    [pillarCorner + 0.004, 0],
    ...Array.from({ length: 4 }, (_, i) => 0.602 + 0.016 * i).flatMap((x) => [
      [x - 0.002, 0],
      [x, -0.0015],
      [x + 0.002, 0],
    ]),
    [outer, 0],
  ];
  // Its rim turns in at the top and closes in front of the belt.
  const rows = [
    ...Array.from({ length: 15 }, (_, i) => [lerp(floor, top - 0.003, i / 14), 0]),
    [top, -0.003],
    [top, -0.006],
    [0.8, -0.008],
    [0.8, -0.075],
  ];
  sheet(
    parent,
    `pillar-cover-${side}`,
    (u, v) => {
      const [x, ahead] = face[Math.round(u * (face.length - 1))],
        [y, back] = rows[Math.round(v * (rows.length - 1))];
      return [side * x, y, profile(pillarRows, y) + ahead * (back < -0.007 ? 0 : 1) + back];
    },
    face.length - 1,
    rows.length - 1,
    p.black,
  );
  // The panel stands off the wall towards its outer upper corner, like an open pocket.
  // Its inner border by height:
  const border = [
    [0.7045, 0.547],
    [0.7065, 0.524],
    [0.714, 0.508],
    [0.727, 0.5035],
    [0.742, 0.507],
    [0.76, 0.515],
    [0.775, 0.5175],
    [0.803, 0.52],
  ];
  const on = (x: number, y: number, back = 0) => {
    const open = 0.011 * ((x - 0.5) / 0.083) ** 2 * smooth(0.7, 0.81, y);
    return [side * x, y, wallAt(x, Math.min(y, 0.784)) + 0.005 + open - back];
  };
  sheet(
    parent,
    `rear-side-trim-${side}`,
    (u, v) => {
      const y = lerp(0.7045, 0.803, v);
      return on(lerp(profile(border, y), pillarCorner, u), y);
    },
    14,
    18,
    p.tan,
  );
  const edge = [[0.7045, pillarCorner], ...border, ...[0.535, 0.55, 0.565, pillarCorner].map((x) => [0.803, x])];
  line3(
    parent,
    edge.map(([y, x]) => on(x, y, 0.0012)),
    0.0016,
    p.tan,
  );
}

// The rear side of that wall, which shows through the rear window of the closed roof: carpet
// from the roll-over bar down to the ledge of the roof compartment. Its section is given as
// distances ahead and heights in the middle of the car. A black channel stands in the middle.
const rearSlope = new THREE.CatmullRomCurve3(
  [
    [-0.634, 0.9275],
    [-0.65, 0.929],
    [-0.661, 0.9288],
    [-0.668, 0.9262],
    [-0.6745, 0.9195],
    [-0.6805, 0.911],
    [-0.686, 0.9],
    [-0.6905, 0.884],
    [-0.6945, 0.862],
    [-0.698, 0.84],
    [-0.7025, 0.821],
    [-0.711, 0.805],
    [-0.7245, 0.792],
    [-0.744, 0.78],
    [-0.765, 0.7685],
    [-0.773, 0.762],
    [-0.777, 0.7545],
    [-0.7775, 0.7485],
  ].map(([z, y]) => new THREE.Vector3(0, y, z)),
  false,
  'centripetal',
);
function belowRollBar(parent: THREE.Object3D, p: Palette) {
  const length = rearSlope.getLength(),
    half = 0.464,
    // The edges of the carpet, and the radius of its corners beside the channel.
    [top, side, corner] = [0.0255, 0.0264, 0.011];
  // A place on it: metres to the left, down the slope and out of its surface. Its upper part
  // follows the bar.
  const on = (x: number, down: number, lift: number) => {
    const { y, z } = rearSlope.getPointAt(down / length),
      along = rearSlope.getTangentAt(down / length);
    return [x, y - (crossBarTop(0) - crossBarTop(x)) * smooth(0.8, 0.9, y) - along.z * lift, z + along.y * lift];
  };
  const channel = [
    [half, -0.004],
    [0.3, -0.004],
    [0.15, -0.004],
    [0.06, -0.004],
    [0.031, -0.004],
    [0.0292, -0.0012],
    [0.0268, -0.0004],
    [0.0248, -0.0012],
    [0.0186, -0.0106],
    [0.0166, -0.0122],
    [0.012, -0.0126],
    [0, -0.0126],
  ];
  const across = [
    ...channel,
    ...channel
      .slice(0, -1)
      .reverse()
      .map(([x, lift]) => [-x, lift]),
  ];
  sheet(
    parent,
    'cross-bar-support',
    (u, v) => {
      const [x, lift] = across[Math.round(u * (across.length - 1))];
      return on(x, length * v, lift);
    },
    across.length - 1,
    40,
    p.black,
  );
  // Both pieces of carpet are turned in along their edges.
  const turned = [
    [0, -0.0045],
    [0.0006, -0.0016],
    [0.0026, 0],
  ];
  const ends = (count: number) => [
    ...turned.map(([inside, lift]) => ({ share: 0, inside, lift })),
    ...Array.from({ length: count }, (_, i) => ({ share: (i + 1) / (count + 1), inside: 0, lift: 0 })),
    ...[...turned].reverse().map(([inside, lift]) => ({ share: 1, inside: -inside, lift })),
  ];
  const rows = ends(26),
    columns = ends(12);
  for (const left of [1, -1])
    sheet(
      parent,
      `rear-panel-trim-${left}`,
      (u, v) => {
        const row = rows[Math.round(v * (rows.length - 1))],
          i = Math.round(u * (columns.length - 1)),
          column = columns[left > 0 ? i : columns.length - 1 - i];
        const down = lerp(top, length, row.share) + row.inside,
          short = Math.max(0, corner - (down - top));
        const inner = side + corner - Math.sqrt(corner ** 2 - short ** 2);
        return on(left * (lerp(half, inner, column.share) - column.inside), down, Math.min(row.lift, column.lift));
      },
      columns.length - 1,
      rows.length - 1,
      p.carpet,
    );
}

export function cabin(parent: THREE.Object3D, p: Palette) {
  const interior = group('interior', parent);
  rounded(interior, [1.345, 0.03, 1.44], p.carpet, [0, floor - 0.015, 0.08], 0.01).name = 'cabin-floor';
  crossPanel(
    interior,
    'toe-board',
    [
      [0.55, floor],
      [0.7, floor + 0.03],
      [0.79, 0.45],
      [0.8, 0.58],
    ],
    0.65,
    p.carpet,
  );
  // Close columns where the wall turns, close rows at the ledge.
  const columns = [
    0, 0.09, 0.1, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16, 0.17, 0.3, 0.49, 0.5, 0.515, 0.53, 0.545, 0.56, 0.58, 0.655,
  ];
  const across = [
    ...columns
      .slice(1)
      .reverse()
      .map((x) => -x),
    ...columns,
  ];
  const up = [...Array.from({ length: 21 }, (_, i) => lerp(floor, 0.784, i / 20)), 0.787, 0.79, 0.794, 0.798];
  sheet(
    interior,
    'rear-carpet',
    (u, v) => {
      const x = across[Math.round(u * (across.length - 1))],
        y = up[Math.round(v * (up.length - 1))];
      return [x, y, wallAt(x, y)];
    },
    across.length - 1,
    up.length - 1,
    p.carpet,
  );
  // The black panel above it stays below the bar and the rear deck.
  sheet(
    interior,
    'rear-bulkhead',
    (u, v) => {
      const x = 0.655 * (2 * u - 1);
      return [x, 0.798 + (Math.min(crossBarTop(x) - 0.02, 1.37 - 0.75 * Math.abs(x)) - 0.798) * v, -0.613 - 0.012 * v];
    },
    40,
    2,
    p.black,
  );
  belowRollBar(interior, p);
  for (const side of [-1, 1]) {
    seat(interior, p, side);
    doorTrim(interior, p, side);
    rollHoop(interior, p, side);
    besideSeat(interior, p, side);
    // Loose mat, narrower towards the pedals and cut away at the door.
    const corners = [
      [0.135, -0.06],
      [0.137, 0.2],
      [0.158, 0.4],
      [0.196, 0.62],
      [0.215, 0.655],
      [0.25, 0.668],
      [0.4, 0.668],
      [0.445, 0.655],
      [0.51, 0.56],
      [0.52, 0.53],
      [0.52, -0.06],
    ];
    sheet(
      interior,
      `floor-mat-${side}`,
      (u, v) => {
        const [x, z] = corners[Math.round(u * corners.length) % corners.length],
          [share, y] = [
            [1, 0],
            [1, 0.0055],
            [0.985, 0.0085],
            [0, 0.0085],
          ][Math.round(v * 3)];
        // Its front end lies up against the toe board.
        const rise = 0.2 * Math.max(0, z - 0.55);
        return [side * (0.33 + (x - 0.33) * share), floor + y + rise * share, 0.3 + (z - 0.3) * share];
      },
      corners.length,
      3,
      p.rubber,
      true,
    );
    // Trim beside the footwell, ahead of the door.
    sheet(
      interior,
      '',
      (u, v) => {
        const y = floor + 0.29 * u,
          rear = 0.552 + 0.24 * (y - 0.361);
        return [side * (0.662 - 0.02 * v), y, rear + (0.8 - rear) * v];
      },
      8,
      6,
      p.carpet,
    );
  }
  // Clutch, brake and accelerator. The car with PDK has no clutch pedal.
  const clutch = group('clutch-pedal', interior);
  clutch.userData.carPart = true;
  for (const [parent, x, y, width, height] of [
    [clutch, 0.41, 0.42, 0.05, 0.058],
    [interior, 0.325, 0.42, 0.054, 0.058],
    [interior, 0.225, 0.4, 0.046, 0.13],
  ] as const) {
    rounded(parent, [width, height, 0.012], p.black, [x, y, 0.655], 0.005, [0.5, 0, 0]);
    rounded(parent, [0.014, 0.2, 0.012], p.rubber, [x, y + 0.095, 0.715], 0.004, [0.3, 0, 0]);
  }
  centreWindbreak(interior, p);
  dashboard(interior, p);
  centreConsole(interior, p);
  return interior;
}
