import * as THREE from 'three';
import { box, group, mesh } from '../geometry.ts';
import { manualGearLever } from './gear-levers.ts';
import { bandPath, bandTop, creaseAt, onSide, openingTowards, surroundTop } from './gear-plinth.ts';
import { consoleTilt, fascia, panel, panelHalf, radioUnit, stackTop } from './radio.ts';
import type { Palette } from './surfaces';
import { profile, sheet } from './surfaces.ts';
import { keys, legend, printed } from './switches.ts';
import { tunnel } from './tunnel.ts';

// Lower edge of the dark band around the plinth, and how far it stands out from the upper one.
const bandFoot = [
  [0.165, 0.4828],
  [0.19, 0.4749],
  [0.22, 0.4655],
  [0.26, 0.4561],
  [0.31, 0.4416],
  [0.37, 0.4251],
  [0.43, 0.4133],
  [0.48, 0.405],
  [0.52, 0.397],
  [0.572, 0.385],
];
const bandLean = [
  [0.165, 0.0085],
  [0.2, 0.0023],
  [0.25, -0.0001],
  [0.34, -0.0077],
];
export function centreConsole(parent: THREE.Object3D, p: Palette) {
  const root = group('centre-console', parent);
  root.userData.carPart = true;
  tunnel(root, p);
  gearSurround(root, p);
  centreStack(root, p);
  radioUnit(root, { metal: p.silver, dark: p.key, black: p.panel, blue: p.display, light: p.white, gap: p.shadow });
  manualGearLever(parent, p);
  return root;
}

// Raised plinth of the gear lever with the dark band that sweeps round behind it.
function gearSurround(root: THREE.Object3D, p: Palette) {
  const band = bandPath(110, 0.572);
  // [distance out as a share of its lean, plus, share of its height from the top]
  const across = [
    [0, -0.0025, 0],
    [0, -0.0004, 0.02],
    [0.3, 0.0011, 0.28],
    [0.7, 0.0011, 0.72],
    [1, -0.0004, 0.98],
    [1, -0.003, 1],
  ];
  sheet(
    root,
    'gear-surround-band',
    (u, v) => {
      const at = band[Math.round(u * 110)],
        [share, plus, down] = across[Math.round(v * 5)];
      const out = profile(bandLean, at.z) * share + plus;
      return [
        at.x + at.outX * out,
        THREE.MathUtils.lerp(profile(bandTop, at.z), profile(bandFoot, at.z), down),
        at.z + at.outZ * out,
      ];
    },
    110,
    5,
    p.trim,
  );
  // Leather plinth: a gentle slope at the rear, steep sides, a soft crease and a level top around
  // the opening for the lever. Its front edge rolls down into the pocket [drop, distance ahead]
  // and reaches further forward beside the cheeks.
  const middle = 0.3375,
    front = 0.3485,
    path = bandPath(84, front),
    around = [path[0], ...path, path[84]],
    roll = [
      [0.035, 0.006],
      [0.02, 0.0056],
      [0.01, 0.005],
      [0.0045, 0.0042],
      [0.0022, 0.0031],
      [0.0012, 0.0024],
      [0.0004, 0.0012],
      [0, 0],
    ],
    ahead = [0.06, 0.0598, 0.0594, 0.0588, 0.0582, 0.0576, 0.057, 0.054, 0.046, 0.034, 0.017, 0],
    edges = [...ahead.map((x) => -x), ...ahead.slice(0, -1).reverse()],
    rise = roll.length - 1,
    flat = 7,
    columns = around.length + edges.length;
  sheet(
    root,
    'gear-surround',
    (u, v) => {
      const column = Math.round(u * columns) % columns,
        row = Math.round(v * (rise + flat + 1)),
        at = around[column];
      const x = edges[column - around.length] ?? 0,
        crease = at
          ? creaseAt(at)
          : [x, THREE.MathUtils.lerp(middle, front, THREE.MathUtils.smoothstep(Math.abs(x), 0.0568, 0.06))];
      if (row <= rise) {
        if (at) return onSide(at, row / rise);
        return [x, surroundTop(x, crease[1]) - roll[row][0], crease[1] + roll[row][1]];
      }
      // On the way to the opening the parts beside the cheeks first draw level with the middle of
      // the front edge. The last row turns down inside.
      const first = !at && crease[1] > middle ? 1 : 0,
        from = first ? [x, middle] : crease,
        last = row > rise + flat,
        to = openingTowards(from[0], from[1], last ? 0.965 : 1),
        share = Math.min(1, (row - rise - first) / (flat - first));
      const [px, pz] = from.map((n, i) => THREE.MathUtils.lerp(n, to[i], share));
      return [px, surroundTop(px, pz) - (last ? 0.005 : 0), pz];
    },
    columns,
    rise + flat + 1,
    p.tan,
    true,
  );
  // Below the cheeks its sides carry on towards the footwells.
  for (const side of [-1, 1]) {
    const rest = band.filter(({ x, z }) => x * side > 0 && z > front + 0.004).sort((a, b) => a.z - b.z);
    rest.unshift(path[path[0].x * side > 0 ? 0 : 84]);
    sheet(
      root,
      '',
      (u, v) => {
        const at = rest[Math.round(u * (rest.length - 1))],
          foot = profile(bandTop, at.z),
          tall = surroundTop(...(creaseAt(at) as [number, number])) - foot;
        return onSide(at, v * Math.min(1, (cheekFoot(at.z) + 0.008 - foot) / tall / 1.12) ** (1 / 0.95));
      },
      rest.length - 1,
      5,
      p.tan,
    );
  }
}

// Outer half width of the cheeks beside the centre stack by height, the height of the leather
// above the panel by distance down it, and the lower edge of their sides.
const cheekOut = [
  [0.43, 0.0885],
  [0.45, 0.0905],
  [0.486, 0.0945],
  [0.505, 0.0969],
  [0.525, 0.1017],
  [0.545, 0.1056],
  [0.565, 0.1092],
  [0.585, 0.112],
  [0.605, 0.115],
  [0.645, 0.118],
  [0.684, 0.1201],
  [0.713, 0.1213],
  [0.743, 0.122],
];
const cheekHeight = [
  [0, 0.0115],
  [0.04, 0.0135],
  [0.07, 0.0148],
  [0.11, 0.016],
  [0.15, 0.015],
  [0.185, 0.0125],
  [0.21, 0.0112],
  [0.24, 0.0102],
  [0.2695, 0.0085],
];
const cheekFoot = (z: number) => 0.4776 - 0.19 * (z - 0.352) - 0.1 * (z - 0.352) ** 2;

function centreStack(root: THREE.Object3D, p: Palette) {
  const stack = group('centre-stack', root, [0, stackTop[0], stackTop[1]]);
  stack.rotation.x = consoleTilt;
  // The radio fills the opening between these two strips.
  const joint = 0.0005,
    edge = 0.2365;
  panel(
    stack,
    '',
    [
      [-0.012, 0],
      [fascia[0] - joint - 0.0006, 0],
      [fascia[0] - joint, -0.0006],
      [fascia[0] - joint, -0.012],
    ],
    p.panel,
  );
  panel(
    stack,
    'centre-stack-panel',
    [
      [fascia[1] + joint, -0.012],
      [fascia[1] + joint, -0.0008],
      [fascia[1] + joint + 0.0008, 0],
      [0.1617, 0],
      [0.1625, -0.0014],
      [0.1633, 0],
      [0.1633, 0],
      [0.2125, 0],
      [0.2155, 0.0019],
      [0.2175, 0.0016],
      [0.2175, 0.0016],
      [0.234, 0],
      [0.2362, -0.0016],
      [edge, -0.02],
    ],
    p.panel,
  );
  box(stack, [0.2, fascia[1] - fascia[0], 0.002], p.shadow, [0, -(fascia[0] + fascia[1]) / 2, 0.06]);
  // Open pocket below the controls. Its opening follows the cheeks from the edge of the panel to
  // the floor under the front edge of the plinth: [half width, height, distance ahead].
  const opening = [
    [panelHalf(edge), stackTop[0] - edge * Math.cos(consoleTilt), stackTop[1] - edge * Math.sin(consoleTilt)],
    ...cheekLine(28)
      .filter(({ s }) => s > edge && s < 1)
      .map(({ y, z, outY, outZ, tall, inner }) => [inner - 0.0004, y - outY * tall, z - outZ * tall]),
  ];
  opening.push([opening[opening.length - 1][0], 0.474, 0.35]);
  const loop = [...opening, ...opening.map(([x, y, z]) => [-x, y, z]).reverse()];
  sheet(
    root,
    'console-pocket',
    (u, v) => {
      const [x, y, z] = loop[Math.round(u * loop.length) % loop.length];
      return [x, y - 0.012 * v, THREE.MathUtils.lerp(z, 0.44, v)];
    },
    loop.length,
    2,
    p.shadow,
    true,
  );
  mesh(root, new THREE.PlaneGeometry(0.17, 0.08), p.shadow, [0, 0.5, 0.439], [0, Math.PI, 0]);
  for (const side of [-1, 1]) cheek(root, p, side);
  switches(stack, p);
}

// Controls under the radio. x: towards the driver's side, s: distance down the face.
function switches(stack: THREE.Object3D, p: Palette) {
  const down = [0.1473, 0.1624] as const,
    ends = [0.091, 0.0701, 0.0504, 0.0304];
  // One row of switches with a plain curved strip and the sensor grille in its middle.
  keys(
    stack,
    [0, 1, 2].flatMap((i) => {
      const [out, inner] = [ends[i] - 0.0003, ends[i + 1] + 0.0003],
        cut = i ? 0 : 0.0033;
      return [
        { x: [out, inner] as const, s: down, cut: [cut, 0] as const },
        { x: [-inner, -out] as const, s: down, cut: [0, cut] as const },
      ];
    }),
    p.key,
    p.shadow,
  );
  const bulge = (share: number) => 0.0026 * Math.sin(Math.PI * Math.min(1, 0.06 + share)) ** 0.7 - 0.0004;
  sheet(stack, '', (u, v) => [0.0301 * (1 - 2 * u), -(down[0] + (down[1] - down[0]) * v), -bulge(v)], 1, 14, p.key);
  for (let i = 0; i < 5; i++) {
    const s = 0.1505 + 0.0021 * i;
    box(stack, [0.0168, 0.0011, 0.003], p.shadow, [0, -s, 0.0014 - bulge((s - down[0]) / (down[1] - down[0]))]);
  }
  // Climate panel: the display between two rockers with a bright bar, then the air keys.
  box(stack, [0.091, 0.0172, 0.002], p.display, [0, -0.1816, 0]).name = 'climate-display';
  const rocker = [
    [0.1724, -0.001],
    [0.1724, 0.0022],
    [0.1724, 0.0022],
    [0.178, 0.0055],
    [0.1783, 0.0048],
    [0.1788, 0.006],
    [0.1862, 0.0102],
    [0.1862, 0.0102],
    [0.1889, 0.0098],
    [0.1912, 0.0045],
    [0.193, -0.001],
  ];
  for (const side of [1, -1]) {
    // Sides of the rocker and of the glossy piece that tapers towards the display:
    // [distance from the middle, share of its height].
    const block = (across: readonly (readonly number[])[], material: THREE.Material) =>
      sheet(
        stack,
        '',
        (u, v) => {
          const [x, share] = across[Math.round((side > 0 ? u : 1 - u) * (across.length - 1))],
            [s, out] = rocker[Math.round(v * (rocker.length - 1))];
          return [side * x, -(s - 0.012 * (1 - share) * Math.max(0, (s - 0.18) / 0.013)), share ? -out * share : 0.001];
        },
        across.length - 1,
        rocker.length - 1,
        material,
      );
    block(
      [
        [0.0873, 0],
        [0.087, 1],
        [0.087, 1],
        [0.0602, 1],
        [0.0602, 1],
        [0.0599, 0],
      ],
      p.key,
    );
    block(
      [
        [0.0598, 0.95],
        [0.056, 0.88],
        [0.052, 0.72],
        [0.048, 0.5],
        [0.0455, 0.33],
        [0.0452, 0],
      ],
      p.gloss,
    );
    box(stack, [0.0262, 0.0024, 0.003], p.hoop, [side * 0.0736, -0.1876, -0.0098]);
    const slope = group('', stack, [side * 0.0736, -0.1826, -0.0083]);
    slope.rotation.x = 0.517;
    printed(slope, legend(side > 0 ? 'TEMP' : 'fan', 0, 0, side > 0 ? 0.0027 : 0.0048), 0.0002, p.white);
    // Hollow for the fingers below it.
    printed(
      stack,
      [
        [
          [0.0436, 0.1905],
          [0.0505, 0.1958],
          [0.058, 0.2008],
          [0.066, 0.2034],
          [0.0765, 0.2039],
          [0.092, 0.2028],
        ].map(([x, s]) => [-side * x, -s] as const),
      ],
      0.0002,
      p.shadow,
      0.0009,
    );
  }
  // The air keys stand on a ledge that slopes up from the display.
  const ledge = [
    [0.1902, 0, 0.0475],
    [0.1972, 0.0046, 0.0452],
    [0.1978, 0.0048, 0.0448],
    [0.1978, 0.0048, 0.0448],
    [0.2106, 0.0048, 0.0435],
    [0.2106, 0.0048, 0.0435],
    [0.2128, 0, 0.0428],
  ];
  sheet(
    stack,
    '',
    (u, v) => {
      const [s, out, half] = ledge[Math.round(v * 6)],
        across = [1.04, 1, 1, -1, -1, -1.04][Math.round(u * 5)];
      return [half * across, -s, Math.abs(across) > 1 ? 0.001 : -out];
    },
    5,
    6,
    p.panel,
  );
  const raised = group('', stack, [0, 0, -0.0048]);
  keys(
    raised,
    [0.0406, 0.0203, 0, -0.0203].map((x) => ({
      x: [x - 0.0003, x - 0.02] as const,
      s: [0.1984, 0.21] as const,
    })),
    p.key,
    p.shadow,
  );
  const low = group('', stack, [0, 0, -0.0016]);
  keys(
    low,
    [
      { x: [0.0685, 0.0488], s: [0.2196, 0.2312] },
      { x: [-0.0488, -0.0685], s: [0.2196, 0.2312] },
    ],
    p.key,
    p.shadow,
  );
  printed(
    low,
    [
      ...legend('roof', 0.0587, 0.2235, 0.0042),
      ...legend('PSM', -0.0587, 0.2219, 0.0021),
      ...legend('OFF', -0.0587, 0.2248, 0.0021),
    ],
    0.0011,
    p.white,
    0.0005,
  );
  const row = 0.1522;
  printed(
    stack,
    [
      ...legend('seat', 0.0835, row, 0.0055),
      ...legend('windscreen', 0.0602, row, 0.0055),
      ...legend('rear window', 0.0404, row, 0.0055),
      ...legend('AC', -0.0404, row - 0.0017, 0.0026),
      ...legend('OFF', -0.0404, row + 0.0017, 0.0026),
      ...legend('recirculate', -0.0602, row, 0.0055),
      ...legend('seat', -0.0835, row, 0.0055),
    ],
    0.0011,
    p.white,
    0.0005,
  );
  printed(
    raised,
    [
      ...legend('AC', 0.0342, 0.2022, 0.0021),
      ...legend('MAX', 0.0277, 0.2022, 0.0021),
      ...legend('air up', 0.0101, 0.2022, 0.0052),
      ...legend('air ahead', -0.0101, 0.2022, 0.0052),
      ...legend('air down', -0.0304, 0.2022, 0.0052),
    ],
    0.0011,
    p.white,
    0.0005,
  );
}

// Crest of the cheeks in side view: distance down the panel, height, distance ahead, outward
// direction, height above the panel and half width of the panel. It turns round the lower corner
// and then, beyond the panel, runs forwards along the foot.
function cheekLine(steps: number) {
  const cos = Math.cos(consoleTilt),
    sin = Math.sin(consoleTilt),
    round = 0.0183,
    last = 0.2695;
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const s = -0.012 + ((last + 0.012) * i) / steps,
      tall = profile(cheekHeight, s);
    return {
      s,
      y: stackTop[0] - s * cos + tall * sin,
      z: stackTop[1] - s * sin - tall * cos,
      outY: sin,
      outZ: -cos,
      tall,
      inner: panelHalf(s),
    };
  });
  const end = line[steps],
    centre = [end.y - round * end.outY, end.z - round * end.outZ],
    from = Math.atan2(end.outZ, end.outY) + 2 * Math.PI,
    to = Math.atan2(-0.19, -1) + 2 * Math.PI;
  for (let i = 1; i <= 12; i++) {
    const angle = from + ((to - from) * i) / 12,
      outY = Math.cos(angle),
      outZ = Math.sin(angle);
    line.push({ ...end, y: centre[0] + round * outY, z: centre[1] + round * outZ, outY, outZ });
  }
  const corner = line[line.length - 1],
    settle = corner.y - cheekFoot(corner.z);
  for (let i = 1; i <= 10; i++) {
    const z = corner.z + ((0.585 - corner.z) * i) / 10;
    line.push({ ...corner, s: 1 + i, y: cheekFoot(z) + settle * (1 - i / 10), z });
  }
  return line;
}

// Leather cheek beside the stack: a half-round roll that follows the panel, turns round its
// lower corner and runs forwards above the plinth, with a flat side behind it.
function cheek(root: THREE.Object3D, p: Palette, side: number) {
  const crest = cheekLine(28),
    corners = crest.findIndex(({ s }) => s > 1);
  const face = (y: number, z: number) =>
    profile(cheekOut, y) + 0.05 * Math.max(0, z - 0.38) * THREE.MathUtils.clamp((0.6 - y) / 0.15, 0, 1);
  // Section of the roll, from its flat side over the crest to the panel.
  const arch = 12,
    rows = arch + 2;
  const point = (i: number, row: number) => {
    const at = crest[i],
      angle = THREE.MathUtils.clamp((row - 1) / arch, 0, 1) * Math.PI;
    // Its two ends carry on into the console.
    const under = row === 0 ? 0.008 : row === rows ? 0.012 : 0,
      depth = at.tall * (1 - Math.sin(angle)) + under;
    const y = at.y - at.outY * depth,
      z = at.z - at.outZ * depth;
    return [side * THREE.MathUtils.lerp(at.inner, face(y, z), (1 + Math.cos(angle)) / 2), y, z];
  };
  sheet(
    root,
    `centre-stack-cheek-${side}`,
    (u, v) => point(Math.round(u * (crest.length - 1)), Math.round(v * rows)),
    crest.length - 1,
    rows,
    p.tan,
  );
  sheet(
    root,
    '',
    (u, v) => {
      // It starts a little outside the end of the roll, so that the two overlap.
      const { y: y0, z: z0, outY, outZ, tall } = crest[Math.round(u * (corners - 1))],
        lap = tall + 0.004;
      const y = THREE.MathUtils.lerp(y0 - outY * lap, THREE.MathUtils.lerp(0.74, cheekFoot(0.585) + lap, u ** 1.2), v),
        z = THREE.MathUtils.lerp(z0 - outZ * lap, 0.585, v);
      return [side * face(y, z), y, z];
    },
    corners - 1,
    12,
    p.tan,
  );
}
