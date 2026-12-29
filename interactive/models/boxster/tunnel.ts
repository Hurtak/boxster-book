import * as THREE from 'three';
import { cylinder, group } from '../geometry.ts';
import type { Palette } from './surfaces';
import { line3, profile, rounded, seam, sheet } from './surfaces.ts';
import { legend, printed } from './switches.ts';

// Leather tunnel between the seats with the scoop beside the handbrake, the lever on its
// pivot cover and the armrest, measured in the photographs. x points towards the
// driver's side and z ahead of the car's origin.

type Point = readonly number[];
const { clamp, lerp, smoothstep } = THREE.MathUtils;

// Height of the leather along its middle. Behind the scoop it tilts towards the driver
// and ahead of it it is crowned.
const ridge = [
  [-0.11, 0.5155],
  [-0.07, 0.5085],
  [-0.034, 0.5003],
  [0, 0.4965],
  [0.05, 0.4917],
  [0.1, 0.4875],
  [0.134, 0.4847],
  [0.162, 0.4825],
  [0.19, 0.4785],
  [0.22, 0.4715],
  [0.26, 0.4635],
  [0.31, 0.45],
  [0.37, 0.4335],
  [0.44, 0.4145],
  [0.52, 0.398],
  [0.58, 0.384],
];
const tilt = [
  [-0.0725, -0.0115],
  [-0.03, 0],
  [0.01, 0.0035],
  [0.03, 0.0045],
];
const topAt = (x: number, z: number) =>
  profile(ridge, z) +
  profile(tilt, x) * smoothstep(-z, 0.01, 0.11) -
  0.0065 * (x / 0.07) ** 2 * smoothstep(z, 0.08, 0.17);
// Half widths on the driver's side and on the other one.
const ahead = [
  [0.16, 0.09],
  [0.25, 0.0945],
  [0.35, 0.097],
  [0.45, 0.1005],
  [0.58, 0.1025],
];
const leftHalf = [[-0.4, 0.0835], [-0.2, 0.0825], [0.05, 0.082], [0.11, 0.0835], ...ahead];
const rightHalf = [[-0.4, 0.0865], [0.05, 0.0858], ...ahead];
// Lip of the scoop beside the driver. The floor lies a little below it.
const lip = [
  [-0.4, 0.499],
  [-0.195, 0.4915],
  [-0.135, 0.487],
  [-0.08, 0.483],
  [-0.03, 0.475],
  [-0.01, 0.47],
  [0.005, 0.466],
  [0.03, 0.455],
  [0.06, 0.4465],
  [0.107, 0.4395],
  [0.134, 0.4385],
];
const scoopFloor = (z: number) => profile(lip, z) - 0.0035;
// Front edge of the scoop, by distance from the middle, and how far its wall sweeps back.
const brow = [
  [-0.0125, 0.1225],
  [0, 0.131],
  [0.03, 0.145],
  [0.06, 0.155],
  [0.08, 0.1635],
  [0.09, 0.167],
];
const edge = 0.145,
  sweep = 0.033;
const askew = (x: number, level: number) =>
  (profile(brow, x) - edge) * smoothstep(level, 0.06, 0.108) * (1 - smoothstep(level, 0.15, 0.205));
// Joint between the leather and the armrest, by distance from the middle, and the lower edge
// of the opening for its latch.
const joint = (x: number) => -0.1078 + 0.1227 * x;
const latchEdge = [
  [-0.4, 0.484],
  [-0.21, 0.4805],
  [-0.148, 0.4785],
  [-0.1395, 0.4798],
  [-0.133, 0.486],
  [-0.125, 0.4962],
  [-0.1175, 0.5035],
];
// Where the leather meets the carpet.
const hemAt = (z: number) => 0.398 - 0.016 * smoothstep(z, 0.42, 0.56),
  floor = 0.285;
// A quarter of a tall ellipse, from its flat end (0) to its steep one (1).
const bend = (share: number, power = 2) => 1 - (1 - clamp(share, 0, 1) ** power) ** (1 / power);

// Leather in and around the scoop. Its front wall and the one below the strip rise from the
// floor and meet in a rounded corner.
const wall = -0.0125;
const frontShare = (level: number) => bend((level - edge + sweep) / sweep),
  wallShare = (x: number) => bend((0.008 - x) / (0.008 - wall), 2.2);
const scoopAt = (x: number, z: number) =>
  lerp(
    scoopFloor(z),
    topAt(x, z) - 0.0025,
    Math.min(1, (frontShare(z - askew(x, z)) ** 6 + wallShare(x) ** 6) ** (1 / 6)),
  );
// Roll over the passenger's edge: [distance in, drop].
const shoulder = [
  [0, 0.013],
  [0.0028, 0.0058],
  [0.0085, 0.0018],
  [0.018, 0],
];

export function tunnel(root: THREE.Object3D, p: Palette) {
  leather(root, p);
  carpets(root, p);
  strip(root, p);
  roofSwitch(root, p);
  pivotCover(root, p);
  handbrake(root, p);
  armrest(root, p);
}

// One skin from hem to hem: up the driver's side, over the lip, through the scoop, up its
// wall and across the top to the other side.
function leather(root: THREE.Object3D, p: Palette) {
  // Side: [distance out, share of its height].
  const side = [
    [0.005, 0],
    [0.0035, 0.35],
    [0.0014, 0.75],
    [0.0004, 0.93],
  ];
  // Roll over the outer edges: [distance in, drop].
  const crown = [
      [0, 0.012],
      [0.0022, 0.0052],
      [0.0068, 0.0014],
      [0.0105, 0.0005],
      [0.0145, 0],
      [0.018, 0],
    ],
    lipRoll = [
      [0, 0.0045],
      [0.0018, 0.0009],
      [0.004, 0],
      [0.007, 0.0012],
      [0.0105, 0.0028],
      [0.0145, 0.0035],
    ],
    broadShoulder = [
      [0, 0.012],
      [0.0022, 0.0052],
      [0.0068, 0.0014],
      [0.014, 0],
    ];
  // Points across the scoop and up its wall.
  const across = [
    0.064,
    0.057,
    0.049,
    0.041,
    0.033,
    0.025,
    0.018,
    0.012,
    0.007,
    0.0025,
    -0.0015,
    -0.005,
    -0.0078,
    -0.0098,
    -0.0112,
    -0.012,
    -0.0124,
    wall,
  ];
  const strip = [0.0008, 0.0025, 0.005];
  const count = 2 * side.length + crown.length + across.length + strip.length + 3 + shoulder.length;
  // Distances ahead of the origin, before the front edge of the scoop is set askew.
  const rows = [
    ...Array.from({ length: 23 }, (_, i) => 0.578 - 0.0183 * i),
    ...[0.16, 0.153, 0.149, 0.1472, 0.146, 0.1453, edge],
    ...[0.1449, 0.1444, 0.1432, 0.1412, 0.138, 0.134, 0.129, 0.1235, 0.118, 0.112],
    ...[0.1, 0.088, 0.075, 0.062, 0.048, 0.034, 0.02, 0.006, -0.005, -0.015, -0.025, -0.035, -0.045, -0.055, -0.0605],
    ...[-0.0622, -0.075, -0.088, -0.098, -0.1035],
  ];
  // They run through the joint in front of the armrest: [distance from its front edge, drop].
  const drops = [
    [0.0012, 0],
    [0.0004, 0.0004],
    [0, 0.0016],
    [-0.0002, 0.004],
    [-0.0004, 0.045],
  ];
  const behind = [-0.0095, -0.013, -0.0165, -0.0205, -0.025, -0.032, -0.06, -0.1, -0.17, -0.23, -0.292];
  const last = rows.length + drops.length + behind.length - 1;
  // Inner edge of the leather beside the switch, and under the cover behind it.
  const inner = (z: number) => {
    if (z < -0.0615) return 0.03;
    return z > -0.013 ? wall : lerp(wall, 0.0045, ((-0.013 - z) / 0.0475) ** 1.25);
  };
  sheet(
    root,
    'tan-tunnel',
    (u, v) => {
      const row = Math.round(v * last),
        joined = row - rows.length;
      const gap = joined >= 0 ? (drops[joined] ?? [behind[joined - drops.length], 0.045]) : undefined;
      let column = Math.round(u * (count - 1));
      const level = gap ? gap[0] : rows[row];
      // Rows along the joint fan out to straight ones further back.
      const at = (x: number) => {
        if (!gap) return level + askew(x, level) + (joint(x) - joint(0)) * smoothstep(-level, 0.035, 0.1035);
        return level + lerp(joint(x), joint(0), smoothstep(-level, 0.01, 0.1));
      };
      const wide = smoothstep(level, 0.08, 0.17);
      const place = (x: number, y: number) => [x, y, at(x)];

      // The driver's side with the lip.
      if (column < side.length + crown.length) {
        const half = profile(leftHalf, at(leftHalf[2][1])),
          z = at(half - 0.004),
          front = smoothstep(level, 0.135, 0.147);
        const rise = frontShare(level),
          edgeHeight = lerp(profile(lip, z), topAt(half - 0.018, z) - 0.0025, rise);
        const roll = (i: number) => {
          const inset = lerp(lipRoll[i][0], crown[i][0], front),
            x = half - inset;
          return [x, lerp(edgeHeight - lipRoll[i][1], topAt(x, z) - crown[i][1], front)];
        };
        if (column >= side.length) {
          const [x, y] = roll(column - side.length);
          return place(x, y);
        }
        const [out, share] = side[column],
          hem = hemAt(z);
        return place(half + out, lerp(hem, Math.max(roll(0)[1], hem + 0.002), share));
      }
      column -= side.length + crown.length;
      // The scoop, its wall and the leather beside it.
      const start = inner(level),
        end = -(profile(rightHalf, level) - lerp(shoulder[3][0], broadShoulder[3][0], wide));
      const low = gap ? gap[1] : 0;
      if (column < across.length + strip.length + 3) {
        const step = column - across.length;
        let x = start + ((across[Math.max(0, column)] - wall) * (0.064 - start)) / (0.064 - wall);
        if (step >= 0) x = start - (strip[step] ?? 0);
        if (step >= strip.length) x = lerp(start - 0.005, end, (step - strip.length + 1) / 4);
        const z = at(x),
          apart = Math.hypot(Math.max(0, level - edge), Math.max(0, start - x)),
          top = topAt(x, z) - (level < 0.1 && step < 0 ? 0 : 0.0025 * Math.max(0, 1 - apart / 0.004) ** 2);
        if (step >= 0) return place(x, top - low);
        if (low > 0.01) return place(x, Math.min(topAt(x, z) - low, scoopFloor(z) - 0.012));
        const share = Math.min(1, (frontShare(level) ** 6 + wallShare(across[column]) ** 6) ** (1 / 6));
        return place(x, level >= edge ? top - low : lerp(scoopFloor(z), topAt(x, z) - 0.0025, share) - low);
      }
      column -= across.length + strip.length + 3;
      // The other side. Below the armrest it ends at the opening for the latch.
      const half = profile(rightHalf, level);
      const roll = (i: number) => {
        // From the top over the edge.
        const [plain, broad] = [shoulder[3 - i], broadShoulder[3 - i]],
          x = -(half - lerp(plain[0], broad[0], wide)),
          z = at(x),
          y = topAt(x, z) - lerp(plain[1], broad[1], wide);
        if (!gap) return [x, y, z];
        const cut = profile(latchEdge, z) - [0.006, 0, 0.0005, 0.0022][i];
        return [x, Math.min(y, cut), z];
      };
      if (column < shoulder.length) return roll(column);
      const [out, share] = side[side.length - 1 - (column - shoulder.length)],
        x = -(half + out),
        hem = hemAt(level);
      return place(x, lerp(hem, Math.max(roll(shoulder.length - 1)[1], hem + 0.002), share));
    },
    count - 1,
    last,
    p.tan,
  );
  // Covers of the two screws in its sides.
  for (const x of [-0.0888, 0.0852]) cylinder(root, 0.0018, 0.001, p.black, [x, 0.43, -0.015], [0, 0, Math.PI / 2]);
}

function carpets(root: THREE.Object3D, p: Palette) {
  for (const side of [-1, 1]) {
    const half = side > 0 ? leftHalf : rightHalf;
    sheet(
      root,
      `tunnel-carpet-${side}`,
      (u, v) => {
        const z = 0.575 - 0.975 * v,
          out = profile(half, z) + 0.003,
          top = hemAt(z) + 0.004;
        return [side * (out + (0.128 - out) * u ** 1.5), top + (floor - top) * u, z];
      },
      6,
      24,
      p.carpet,
    );
    // Ahead of the leather the carpet covers the whole side of the footwell. Its rear edge turns
    // in behind the cheek.
    sheet(
      root,
      '',
      (u, v) => {
        const y = 0.575 + (floor - 0.575) * u,
          turned = Math.min(1, v * 14);
        return [side * (0.119 + 0.012 * u - 0.03 * (1 - turned) ** 2), y, 0.568 + 0.232 * v];
      },
      12,
      28,
      p.carpet,
    );
  }
}

// Lidded strip between the scoop and the passenger, with a hollow for the fingers in the
// wall below it, and the outline of the mat on the floor of the scoop.
function strip(root: THREE.Object3D, p: Palette) {
  const front = 0.122,
    rear = -0.034;
  const over = (x: number, z: number) => [x, topAt(x, z) + 0.0003, z];
  const along = (from: Point, to: Point, count = 8) =>
    Array.from({ length: count + 1 }, (_, i) => over(lerp(from[0], to[0], i / count), lerp(from[1], to[1], i / count)));
  line3(root, along([-0.0155, front], [-0.056, front]), 0.0009, p.seam);
  line3(root, along([-0.0145, rear], [-0.058, rear]), 0.0009, p.seam);
  line3(root, along([-0.056, front], [-0.058, rear], 14), 0.0009, p.seam);
  line3(
    root,
    [
      [-0.004, 0.0052],
      [0.03, 0.0052],
      [0.062, 0.0054],
      [0.066, 0.0062],
      [0.0715, 0.0105],
      [0.079, 0.0158],
      [0.088, 0.0177],
      [0.1, 0.0179],
      [0.108, 0.0174],
      [0.1135, 0.015],
      [0.1165, 0.0108],
      [0.1185, 0.0045],
    ].map(([z, down]) => {
      // On the wall at that height, just proud of it.
      const y = topAt(wall, z) - down,
        low = scoopFloor(z),
        rise = clamp((y - low) / (topAt(wall, z) - 0.0025 - low), 0, 1);
      return [0.008 - (0.008 - wall) * (1 - (1 - rise) ** 2.2) ** (1 / 2.2) + 0.0002, y, z];
    }),
    0.0007,
    p.seam,
  );
  const mat = [
    [0.055, -0.006],
    [0.0575, 0.018],
    [0.062, 0.035],
    [0.064, 0.065],
    [0.065, 0.095],
    [0.0652, 0.114],
    [0.063, 0.1255],
    [0.057, 0.1335],
    [0.0485, 0.1355],
    [0.0405, 0.131],
    [0.034, 0.1205],
    [0.0305, 0.106],
    [0.0285, 0.085],
    [0.0255, 0.064],
    [0.018, 0.042],
    [0.0145, 0.018],
    [0.0135, 0.002],
  ];
  const outline = new THREE.CatmullRomCurve3(
    mat.map(([x, z]) => new THREE.Vector3(x, z, 0)),
    false,
    'centripetal',
  );
  line3(
    root,
    outline.getSpacedPoints(48).map(({ x, y: z }) => {
      return [x, scoopAt(x, z) + 0.0003, z];
    }),
    0.0006,
    p.seam,
  );
}

// Switch of the folding roof, sunk into the rear end of the scoop.
function roofSwitch(root: THREE.Object3D, p: Palette) {
  const outline = [
    [-0.0118, 0.004],
    [-0.0118, -0.005],
    [-0.0118, -0.0135],
    [-0.0092, -0.027],
    [-0.0065, -0.036],
    [-0.0028, -0.046],
    [-0.0002, -0.0525],
    [0.0022, -0.0568],
    [0.0048, -0.0592],
    [0.0082, -0.0605],
    [0.0125, -0.0606],
    [0.0185, -0.0592],
    [0.0235, -0.055],
    [0.026, -0.045],
    [0.0268, -0.032],
    [0.026, -0.02],
    [0.0235, -0.0095],
    [0.0195, -0.001],
    [0.0135, 0.0032],
    [0.004, 0.0045],
  ];
  const middle = [0.0075, -0.03];
  // The panel falls from the leather to the floor of the scoop.
  const rim = (x: number, z: number) => lerp(topAt(x, -0.0605) - 0.002, 0.4642, clamp((z + 0.0605) / 0.0635, 0, 1));
  const steps = [
    [1.03, -0.03],
    [1.03, -0.001],
    [1.01, 0],
    [0.95, 0],
    [0.92, -0.0012],
    [0.86, -0.012],
    [0.6, -0.0135],
    [0.3, -0.014],
    [0, -0.014],
  ];
  sheet(
    root,
    'roof-switch-recess',
    (u, v) => {
      const [x, z] = outline[Math.round(u * outline.length) % outline.length],
        [share, lift] = steps[Math.round(v * (steps.length - 1))];
      const px = lerp(middle[0], x, share),
        pz = lerp(middle[1], z, share);
      return [px, Math.max(rim(px, pz) + lift, share < 1 ? scoopAt(px, pz) + 0.0008 : 0), pz];
    },
    outline.length,
    steps.length - 1,
    p.black,
    true,
  );
  const rocker = group('roof-switch', root, [0.0072, 0.4758, -0.0225]);
  rocker.rotation.set(0.58, -0.14, 0, 'YXZ');
  rounded(rocker, [0.0265, 0.013, 0.037], p.key, [0, 0, 0], 0.003);
  const face = group('', rocker, [0, 0.0066, -0.005]);
  face.rotation.x = Math.PI / 2;
  printed(face, legend('car', 0, 0, 0.0085), 0.0002, p.white);
}

// Dark saddle over the pivot of the lever. A tapering hollow runs along its side.
function pivotCover(root: THREE.Object3D, p: Palette) {
  // On the driver's side, by distance ahead: upper edge, upper edge of the hollow, its
  // inner and its outer lower edge, each measured from the lip.
  const upper = [
      [-0.2, 0],
      [-0.1867, 0.0025],
      [-0.1776, 0.0068],
      [-0.1665, 0.0128],
      [-0.1519, 0.0196],
      [-0.1297, 0.0275],
      [-0.1068, 0.0343],
      [-0.083, 0.0416],
      [-0.0666, 0.047],
      [-0.0232, 0.0545],
    ],
    hollowTop = [
      [-0.186, 0.0005],
      [-0.174, 0.0023],
      [-0.1662, 0.0071],
      [-0.1565, 0.0122],
      [-0.1453, 0.0174],
      [-0.1303, 0.0229],
      [-0.115, 0.0277],
      [-0.0994, 0.0325],
      [-0.092, 0.0345],
      [-0.02, 0.048],
    ],
    hollowInner = [
      [-0.176, 0.0003],
      [-0.1615, 0.0032],
      [-0.1467, 0.0076],
      [-0.1316, 0.0123],
      [-0.1162, 0.0176],
      [-0.1119, 0.0215],
      [-0.108, 0.0285],
      [-0.1, 0.0318],
      [-0.092, 0.0342],
      [-0.02, 0.03],
    ],
    hollowOuter = [
      [-0.176, 0],
      [-0.1551, 0.0001],
      [-0.1475, 0.0021],
      [-0.1324, 0.0068],
      [-0.1169, 0.0115],
      [-0.1058, 0.0157],
      [-0.1, 0.0195],
      [-0.0964, 0.025],
      [-0.0935, 0.0315],
      [-0.091, 0.0338],
      [-0.02, 0.012],
    ];
  // Its front edge is hollowed out: distance ahead by height above the lip.
  const front = [
    [0, -0.026],
    [0.0108, -0.033],
    [0.0206, -0.0385],
    [0.0285, -0.039],
    [0.0387, -0.034],
    [0.0481, -0.0275],
    [0.0545, -0.023],
  ];
  const out = (up: number, z: number) => 0.0768 - 0.0165 * clamp(up / Math.max(0.002, profile(upper, z)), 0, 1);
  const rows = 46;
  sheet(
    root,
    'handbrake-cover',
    (u, v) => {
      const column = Math.round(u * 9),
        z = lerp(-0.019, -0.198, v ** 1.15);
      const high = profile(upper, z),
        limit = (value: number) => clamp(value, 0, high);
      const [top, inside, outside] = [hollowTop, hollowInner, hollowOuter].map((line) => limit(profile(line, z)));
      const sunk = 0.0042 * smoothstep(-z, 0.0935, 0.108) * smoothstep(z, -0.19, -0.168);
      const [up, depth] = [
        [-0.004, 0],
        [0, 0],
        [outside / 2, 0],
        [outside, 0],
        [Math.min(inside, top), sunk],
        [lerp(Math.min(inside, top), top, 0.9), sunk],
        [top, 0],
        [lerp(top, high, 0.6), 0],
        [high, 0],
        [high + 0.0004, 0.006],
      ][column];
      const ahead = Math.min(z, profile(front, up));
      return [out(up, z) - depth, profile(lip, ahead) - 0.0008 + up, ahead];
    },
    9,
    rows,
    p.trim,
  );
  // The passenger's side: [distance ahead, upper edge x and y, foot x].
  const flank = [
    [-0.0205, 0.0275, 0.5195, 0.0265],
    [-0.0335, 0.0258, 0.5228, 0.0232],
    [-0.049, 0.023, 0.5262, 0.0195],
    [-0.06, 0.0207, 0.5268, 0.0172],
    [-0.083, 0.0178, 0.5222, 0.0125],
    [-0.1086, 0.014, 0.5185, 0.008],
  ];
  const read = (column: number, z: number) =>
    profile(flank.map((row) => [row[0], row[column]]).reverse(), Math.min(z, flank[0][0]));
  sheet(
    root,
    '',
    (u, v) => {
      // Its front edge sweeps back towards the foot.
      const z = Math.min(lerp(-0.0205, -0.1085, v), lerp(-0.0205, -0.0375, u ** 0.8)),
        x = lerp(read(1, z), read(3, z), u);
      const foot = topAt(x, z) - 0.002 - 0.012 * smoothstep(z, -0.06, -0.035);
      return [x - 0.0025 * Math.sin(Math.PI * u), lerp(read(2, z), foot, u), z];
    },
    6,
    22,
    p.trim,
  );
  // Its open front below the lever.
  sheet(
    root,
    '',
    (u, v) => {
      const up = 0.0545 * v,
        left = profile(front, up) - 0.0012,
        right = lerp(-0.0375, -0.0205, v) - 0.0012;
      const y = profile(lip, -0.03) - 0.004 + up;
      return [lerp(out(up, -0.03) - 0.0012, 0.0225 + 0.005 * v, u), y, lerp(left, right, u)];
    },
    2,
    8,
    p.black,
  );
}

// Oval lever with a push button. A fairing of the same leather carries its line back to the
// armrest.
function handbrake(root: THREE.Object3D, p: Palette) {
  const path = new THREE.CatmullRomCurve3(
    [
      [0.0388, 0.5265, -0.048],
      [0.038, 0.5445, -0.004],
      [0.0375, 0.5607, 0.041],
      [0.0368, 0.5735, 0.0815],
      [0.0365, 0.5782, 0.0975],
    ].map((point) => new THREE.Vector3(...point)),
    false,
    'centripetal',
  );
  // Point on the leather, by angle from the driver's side over the top. Both ends are cut at
  // a slant.
  const over = (angle: number, t: number, size = 1, shift = 0) => {
    const at = path.getPoint(t),
      along = path.getTangent(t),
      full = smoothstep(t, 0, 0.6);
    const wide = lerp(0.0205, 0.0146, full) * size * Math.cos(angle),
      up = lerp(0.016, 0.0174, full) * size * Math.sin(angle),
      slant = 1 - smoothstep(t, 0, 0.25) + 0.57 * smoothstep(t, 0.8, 1);
    return at
      .addScaledVector(new THREE.Vector3(0, along.z, -along.y), up)
      .addScaledVector(along, shift - slant * up)
      .add(new THREE.Vector3(wide, 0, 0))
      .toArray();
  };
  // Along the lever: [share of its length, size]. The leather turns in at both ends.
  const rows = [
    [0.004, 0.9],
    [0.001, 0.97],
    [0.012, 1],
    ...Array.from({ length: 19 }, (_, i) => [0.05 + (0.93 * i) / 18, 1]),
    [0.99, 0.99],
    [0.998, 0.95],
    [1, 0.86],
    [0.996, 0.74],
    [0.98, 0.64],
  ];
  sheet(
    root,
    'handbrake-lever',
    (u, v) => {
      const [t, size] = rows[Math.round(v * (rows.length - 1))];
      return over(2 * Math.PI * u, t, size);
    },
    26,
    rows.length - 1,
    p.tan,
    true,
  );
  sheet(root, '', (u, v) => over(2 * Math.PI * u, 0.982, 0.66 * v), 20, 1, p.shadow, true);
  // Dark joint where it leaves the fairing.
  sheet(root, '', (u, v) => over(2 * Math.PI * u, 0, 0.955, 0.003 - 0.009 * v), 26, 1, p.shadow, true);
  // A double-stitched seam on either side.
  for (const side of [-1, 1])
    seam(
      root,
      Array.from({ length: 24 }, (_, i) => over(side < 0 ? 3.04 : 0.1, 0.03 + 0.0415 * i, 1.004)),
      [side, 0.2, 0],
      p,
      [0.0028, -0.0028],
      0.0008,
    );
  const button = group('handbrake-button', root, [0.0354, 0.5822, 0.0982]);
  button.rotation.x = -0.33;
  rounded(button, [0.0142, 0.0138, 0.0222], p.chrome, [0, 0, 0], 0.0036);

  // Sections of the fairing, from the joint to its tail: the foot on the driver's side, the
  // crest and the foot on the other one, each [x, y, z].
  const sections = [
    [0, Math.PI / 2, Math.PI].flatMap((angle) => over(angle, 0, 1.01, -0.0016)),
    [0.0605, 0.5278, -0.066, 0.0395, 0.5335, -0.0815, 0.0178, 0.5255, -0.066],
    [0.0608, 0.5243, -0.085, 0.04, 0.5305, -0.0965, 0.0172, 0.521, -0.086],
    [0.061, 0.5195, -0.107, 0.0405, 0.5268, -0.1125, 0.0185, 0.5165, -0.107],
    [0.0615, 0.5135, -0.132, 0.0415, 0.5218, -0.1345, 0.0235, 0.509, -0.131],
    [0.064, 0.5065, -0.1555, 0.0445, 0.5155, -0.158, 0.0275, 0.505, -0.156],
    [0.0685, 0.4995, -0.1735, 0.0515, 0.508, -0.178, 0.033, 0.502, -0.177],
    [0.0745, 0.4925, -0.187, 0.062, 0.4995, -0.194, 0.0455, 0.499, -0.1935],
    [0.0795, 0.4888, -0.198, 0.072, 0.4935, -0.207, 0.0605, 0.495, -0.206],
    [0.0812, 0.4878, -0.2085, 0.0785, 0.4885, -0.2135, 0.073, 0.4895, -0.2145],
  ];
  const lines = Array.from({ length: 9 }, (_, axis) => sections.map((row, i) => [i, row[axis]]));
  sheet(
    root,
    'handbrake-fairing',
    (u, v) => {
      const at = v * (sections.length - 1),
        [ax, ay, az, bx, by, bz, cx, cy, cz] = lines.map((line) => profile(line, at));
      const angle = Math.PI * u,
        [x, y, z] = angle < Math.PI / 2 ? [ax, ay, az] : [cx, cy, cz];
      // Round where it meets the lever, and flatter behind it.
      const soft = lerp(1, 0.8, clamp(at, 0, 1)),
        outwards = Math.abs(Math.cos(angle)) ** soft,
        up = Math.sin(angle) ** soft;
      return [lerp(bx, x, outwards), lerp(y, by, up), lerp(z, bz, up)];
    },
    20,
    27,
    p.tan,
  );
  // Dark gap between it and the armrest.
  const [, , , , , , footX, footY, footZ] = lines;
  sheet(
    root,
    '',
    (u, v) => {
      const at = 2.6 + 6.4 * v,
        x = profile(footX, at) + 0.002;
      return [x - 0.012 * u, profile(footY, at) - 0.0015 - 0.003 * u, profile(footZ, at) + 0.002 * u];
    },
    1,
    20,
    p.shadow,
  );
}

// Padded lid over the rear box. Its front corner beside the driver makes room for the
// fairing, and below its other edge a dark opening holds the latch.
function armrest(root: THREE.Object3D, p: Palette) {
  // Crown along the car, and across it: [distance from the middle, drop below the crown].
  const height = [
    [-0.402, 0.5365],
    [-0.3, 0.5325],
    [-0.25, 0.5305],
    [-0.2, 0.5285],
    [-0.15, 0.526],
    [-0.13, 0.5242],
    [-0.115, 0.5218],
  ];
  const fall = [
    [-0.0755, 0.017],
    [-0.064, 0.0125],
    [-0.048, 0.0068],
    [-0.03, 0.0022],
    [-0.012, 0],
    [0.004, 0.0012],
    [0.02, 0.0072],
    [0.036, 0.0142],
    [0.048, 0.0205],
    [0.06, 0.0262],
    [0.069, 0.033],
    [0.076, 0.0372],
    [0.0825, 0.0405],
  ];
  // The passenger's side of it: [drop, distance from the middle].
  const side = [
    [0.017, -0.0755],
    [0.019, -0.081],
    [0.0216, -0.0842],
    [0.026, -0.086],
    [0.031, -0.0868],
    [0.05, -0.0872],
  ];
  // Its lower edge, which rises over the latch, and the driver's edge with the step behind
  // the fairing.
  const lower = [
      [-0.4, 0.4845],
      [-0.2135, 0.481],
      [-0.209, 0.4835],
      [-0.2035, 0.4905],
      [-0.1965, 0.5005],
      [-0.19, 0.5068],
      [-0.183, 0.5093],
      [-0.15, 0.508],
      [-0.115, 0.5055],
    ],
    drivers = [
      [-0.216, 0.0828],
      [-0.2105, 0.0755],
      [-0.2075, 0.066],
      [-0.204, 0.0565],
      [-0.1975, 0.0445],
      [-0.1915, 0.0355],
      [-0.186, 0.0295],
      [-0.178, 0.0245],
      [-0.17, 0.0215],
      [-0.16, 0.0185],
      [-0.146, 0.0172],
      [-0.131, 0.0155],
      [-0.108, 0.0135],
    ];
  // Rows: distance behind the front edge and how far the edge has rolled down.
  const rows = [
    [0, 0.02],
    [0, 0.0036],
    [0.0006, 0.0017],
    [0.0018, 0.0005],
    [0.004, 0],
    ...[0.012, 0.03, 0.05, 0.058, 0.064, 0.069, 0.073, 0.077, 0.081, 0.085, 0.089, 0.093, 0.097, 0.1005, 0.105],
    ...[0.13, 0.17, 0.21, 0.25, 0.276],
    [0.2825, 0.0008],
    [0.287, 0.003],
    [0.2895, 0.0068],
    [0.2905, 0.022],
  ].map((row) => (typeof row === 'number' ? [row, 0] : row));
  // Shares of the drop to the lower edge, then of the way across to the driver's edge, which
  // turns down: [distance from it, drop].
  const down = [1, 1, 0.8, 0.6, 0.4, 0.2, 0],
    crossing = [0.12, 0.25, 0.38, 0.5, 0.61, 0.71, 0.8, 0.88, 0.95],
    turn = [
      [0.0065, 0],
      [0.0032, 0.0008],
      [0.001, 0.0026],
      [0, 0.0058],
      [0, 0.026],
    ];
  const columns = down.length + crossing.length + turn.length;
  sheet(
    root,
    'armrest-lid',
    (u, v) => {
      const [behind, rolled] = rows[Math.round(v * (rows.length - 1))],
        column = Math.round(u * (columns - 1)),
        level = joint(0) - 0.0026 - behind;
      const edge = profile(drivers, level),
        near = 1 - smoothstep(behind, 0.004, 0.05);
      // The front edge follows the joint and rounds the two corners.
      const at = (x: number) => {
        const corner =
          0.006 * clamp((-0.071 - x) / 0.0155, 0, 1) ** 2 + 0.005 * clamp((x - edge + 0.009) / 0.009, 0, 1) ** 2;
        return level + (joint(x) - joint(0) - corner) * near;
      };
      if (column < down.length) {
        const z = at(-0.082),
          top = profile(height, z),
          drop = lerp(side[0][0], top - profile(lower, z), down[column]);
        // It ends in a thin edge above the latch.
        const x = profile(side, drop) + (column ? 0 : 0.006);
        return [x, top - drop - Math.min(rolled, 0.0036), at(x)];
      }
      const last = turn[column - down.length - crossing.length],
        x = last ? edge - last[0] : lerp(side[0][1], edge - turn[0][0], crossing[column - down.length]),
        z = at(x);
      const roll = Math.min(rolled, lerp(0.0036, 0.02, smoothstep(x, -0.07, -0.05)));
      return [x, profile(height, z) - profile(fall, x) - (last?.[1] ?? 0) - roll, z];
    },
    columns - 1,
    rows.length - 1,
    p.tan,
  );
  // Below it the dark opening for the latch, which runs on into the joint in front of the lid.
  sheet(
    root,
    'armrest-recess',
    (u, v) => {
      const z = lerp(-0.1155, -0.213, u);
      const cut = profile(latchEdge, z) + 0.0005,
        head = Math.max(cut + 0.0005, profile(lower, z) + 0.001);
      const [x, y] = [
        [0.0815, cut],
        [0.078, cut],
        [0.0705, lerp(cut, head, 0.12)],
        [0.068, lerp(cut, head, 0.5)],
        [0.069, head - 0.0006],
        [0.0715, head - 0.0004],
      ][Math.round(v * 5)];
      const natural = topAt(-x, z) - profile(shoulder, profile(rightHalf, z) - x);
      return [-x, Math.min(y, z > -0.128 ? natural + 0.0004 : y), z];
    },
    30,
    5,
    p.black,
  );
  sheet(
    root,
    '',
    (u, v) => {
      const x = lerp(0.014, -0.074, u),
        z = joint(x) + lerp(0.0002, -0.0046, v);
      return [x, topAt(x, z) - 0.0042, z];
    },
    12,
    1,
    p.shadow,
  );
  line3(
    root,
    [-0.212, -0.25, -0.3, -0.35, -0.398].map((z) => [-0.0868, profile(latchEdge, z) + 0.0004, z]),
    0.0009,
    p.seam,
  );
  const latch = group('armrest-latch', root, [-0.0775, 0.5005, -0.1615]);
  latch.rotation.set(0.03, -0.05, 0);
  rounded(latch, [0.0085, 0.0055, 0.043], p.gloss, [0, 0, 0], 0.0022);
}
