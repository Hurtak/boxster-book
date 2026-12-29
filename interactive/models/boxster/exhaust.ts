import * as THREE from 'three';
import { cylinder, group, mesh, nameCopy, triangulated } from '../geometry.ts';
import { exhaustOpeningTrace, mirrored, type Trace } from './outlines.ts';
import { sheet, type Palette } from './surfaces.ts';

/*
  The optional sports tailpipe, 987 111 981 30: two polished tips joined by a
  bracket and fed by one cross pipe between the silencers. The tips were measured
  from the two photographs in Porsche's Tequipment brochure and the pipes behind
  them from the parts catalogue drawing; README.md records the method.
*/
export const tailpipe = {
  // Midpoint between the two lips, and the distance from there to each axis.
  centre: [0, 0.2905, -2.113] as const,
  spacing: 0.0487,
  // The lips lean with the bumper, so their upper edge reaches furthest back.
  rake: 0.52,
  // The cross pipe from that midpoint, and the distance to each open end.
  cross: [0, 0.032, 0.262] as const,
  reach: 0.101,
};

// Distance from the axis and depth behind the lip, both in millimetres.
type Ring = readonly [radius: number, depth: number];
const lip: readonly Ring[] = [
  [44, 14],
  [44, 5.2],
  [43.9, 3.8],
  [43.55, 2.4],
  [42.9, 1.2],
  [42, 0.35],
  [41.2, 0],
  [40.5, 0.12],
  [40, 0.6],
  [39.7, 1.3],
  [39.45, 1.9],
  [39.1, 2.2],
  [38.6, 2.3],
];
// Eight pads are pressed into the liner behind the lip. Each is a steep polished
// bar in a dark groove, with a plain web on either side. A row gives the ring at
// a bar, at the end of its groove and at a web.
const liner = [
  [38.1, 2.9, 38.1, 2.9, 38.1, 2.7],
  [37.7, 4.6, 37.7, 4.6, 37.4, 3.7],
  [37, 5.3, 37.2, 5.9, 36.7, 4.7],
  [36.4, 4.9, 36.8, 7, 36.1, 5.6],
  [36, 4.2, 36.5, 8, 35.6, 6.5],
  [35.4, 4.4, 36.1, 9, 35.1, 7.5],
  [34.7, 5.7, 35.7, 10.1, 34.6, 8.7],
  [34.1, 7.6, 35.3, 11.4, 34, 10.2],
  [33.6, 9.8, 34.9, 12.8, 33.5, 11.9],
  [33.2, 12.2, 34.5, 14.3, 33.2, 13.8],
  [33, 14.8, 34.2, 15.9, 33, 15.7],
  [33, 17.3, 34, 17.3, 33, 17.3],
  [33.3, 17.9, 33.9, 17.9, 33.3, 17.9],
] as const;
// Degrees from the middle of a pad, with the share of bar and of groove there.
const steps = [
  [0, 1, 0],
  [4, 1, 0],
  [8, 1, 0],
  [11, 1, 0],
  [12.7, 0.9, 0.1],
  [13.6, 0.6, 0.4],
  [14.4, 0, 1],
  [15.6, 0, 1],
  [16.4, 0, 0.5],
  [17.3, 0, 0.1],
  [18.6, 0, 0],
  [20.4, 0, 0],
  [22.5, 0, 0],
] as const;
const pads = 8,
  barEnd = 13.6,
  grooveEnd = 16.4;
const columns = Array.from({ length: pads }, (_, pad) =>
  [
    ...steps
      .slice(1, -1)
      .map(([angle, bar, groove]) => [-angle, bar, groove] as const)
      .reverse(),
    ...steps,
  ].map(([angle, bar, groove]) => ({
    angle: THREE.MathUtils.degToRad((pad * 360) / pads + angle),
    offset: Math.abs(angle),
    bar,
    groove,
  })),
).flat();
interface Row {
  at: (column: (typeof columns)[number]) => Ring;
  // Rows near the lip follow its rake; the front end is square to the axis.
  square?: boolean;
}
const plain = (rows: readonly Ring[], square = false): Row[] => rows.map((ring) => ({ at: () => ring, square }));

// Rings of points around the axis, joined into one smooth surface whose finish
// can change from face to face.
function turned(
  parent: THREE.Object3D,
  name: string,
  rows: readonly Row[],
  finish: (row: number, offset: number) => THREE.Material,
) {
  const count = columns.length;
  const positions = rows.flatMap(({ at, square }) =>
    columns.flatMap((column) => {
      const [radius, depth] = at(column).map((value) => value / 1000);
      const y = radius * Math.cos(column.angle);
      return [radius * Math.sin(column.angle), y, square ? depth : depth - tailpipe.rake * y];
    }),
  );
  const faces = new Map<THREE.Material, number[]>(),
    all: number[] = [];
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      const a = j * count + i,
        b = j * count + next;
      const face = [a, a + count, b, b, a + count, b + count];
      all.push(...face);
      const material = finish(j, (columns[i].offset + columns[next].offset) / 2);
      faces.set(material, [...(faces.get(material) ?? []), ...face]);
    }
  const surface = triangulated(positions, all);
  [...faces].forEach(([material, index], i) => {
    mesh(parent, surface.clone().setIndex(index), material).name = i ? `${name}-${i + 1}` : name;
  });
}

function tip(steel: THREE.Material, soot: THREE.Material) {
  const root = new THREE.Group();
  // A shallow dent runs into the front edge below, as on the photographed part.
  const dented = (radius: number, depth: number): Row => ({
    at: ({ angle }) => [radius - (Math.abs(angle - Math.PI) < 0.23 ? 1.6 : 0), depth],
    square: true,
  });
  const sleeve = [
    ...plain(
      [
        [26.5, 171],
        [26.7, 165],
        [29, 162],
        [37, 161],
      ],
      true,
    ),
    dented(42, 160),
    dented(43.5, 158.4),
    dented(44, 155),
    dented(44, 128),
    ...plain([[44, 122]], true),
    ...plain(lip),
  ];
  const ring = liner.map(([barRadius, barDepth, grooveRadius, grooveDepth, webRadius, webDepth]): Row => ({
    at: ({ bar, groove }) => {
      const web = 1 - bar - groove;
      return [
        bar * barRadius + groove * grooveRadius + web * webRadius,
        bar * barDepth + groove * grooveDepth + web * webDepth,
      ];
    },
  }));
  turned(root, 'tailpipe-tip', [...sleeve, ...ring], (row, offset) => {
    const step = row - sleeve.length;
    if (step < 0 || offset > grooveEnd) return steel;
    return step < 3 || offset > barEnd ? soot : steel;
  });
  // The pipe that feeds the tip starts a little way behind the liner.
  turned(
    root,
    'tailpipe-bore',
    [
      ...plain([
        [33.8, 17.9],
        [37, 19],
        [37, 27],
        [33.6, 27.6],
        [32.9, 26.4],
        [32.2, 26],
        [31.8, 26.8],
        [31.8, 60],
      ]),
      ...plain(
        [
          [31.8, 120],
          [0.1, 120],
        ],
        true,
      ),
    ],
    () => soot,
  );
  return root;
}

// The bracket is a folded channel between the tips. A row gives half its width,
// the height of its floor and walls from the axes, and the depth behind the lips.
const bracket = [
  [9.4, -28, -21.9, 67],
  [9.6, -28.4, -21.4, 61.5],
  [9.4, -27.8, -20.9, 60.2],
  [9.2, -26, -20.4, 60],
  [9, -24.6, -19.9, 60.6],
  [8.9, -24, -19.4, 62.5],
  [8.8, -23.4, -18.9, 64.4],
  [8.4, -21, -17.4, 65],
  [7.6, -19.2, -15.4, 65.8],
  [6.6, -18, -11.4, 68],
  [5.8, -16.8, -5.4, 70.5],
  [5.2, -15.6, 6.6, 72],
  [5, -15.2, 18.6, 75],
  [5, -15.2, 24.6, 85],
  [5, -15.2, 26.1, 130],
] as const;
function tipBracket(parent: THREE.Object3D, steel: THREE.Material) {
  const corner = 2.3,
    across = 24;
  sheet(
    parent,
    'tailpipe-bracket',
    (u, v) => {
      const [width, floor, wall, depth] = bracket[Math.round(v * (bracket.length - 1))];
      // Down one wall, round the corner, over the floor and up the other wall.
      const side = u < 0.5 ? 1 : -1,
        t = 4 * Math.abs(u - 0.5);
      const reach = width - corner;
      let point: [number, number];
      if (t < 0.75) point = [(reach * t) / 0.75, floor];
      else if (t < 1.5) {
        const turn = ((t - 0.75) / 0.75) * (Math.PI / 2);
        point = [reach + corner * Math.sin(turn), floor + corner * (1 - Math.cos(turn))];
      } else point = [width, THREE.MathUtils.lerp(floor + corner, wall, (t - 1.5) / 0.5)];
      return [(side * point[0]) / 1000, point[1] / 1000, depth / 1000];
    },
    across,
    bracket.length - 1,
    steel,
  );
}

// Everything ahead of the tips: the cross pipe that takes a silencer outlet at
// either end, a branch to each tip and the plate that braces them.
function feedPipes(parent: THREE.Object3D, steel: THREE.Material) {
  const [, high, ahead] = tailpipe.cross;
  cylinder(parent, 0.0275, 2 * tailpipe.reach, steel, tailpipe.cross);
  for (const side of [-1, 1]) {
    cylinder(parent, 0.0305, 0.012, steel, [side * (tailpipe.reach - 0.01), high, ahead]);
    const branch = [
      [0.04, high, ahead],
      [0.043, high - 0.008, ahead - 0.026],
      [0.047, 0.008, 0.186],
      [tailpipe.spacing, 0, 0.155],
    ].map(([x, y, z]) => new THREE.Vector3(side * x, y, z));
    mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(branch), 14, 0.0265, 28), steel);
  }
  const brace = [
    [0.034, high + 0.012, ahead + 0.0255],
    [0.034, high + 0.0225, ahead + 0.0175],
    [0.034, high + 0.0282, ahead + 0.002],
    [0.036, high + 0.0262, ahead - 0.018],
    [0.041, 0.045, 0.206],
    [0.044, 0.032, 0.174],
  ];
  sheet(
    parent,
    'tailpipe-brace',
    (u, v) => {
      const [half, y, z] = brace[Math.round(v * (brace.length - 1))];
      return [(2 * u - 1) * half, y, z];
    },
    2,
    brace.length - 1,
    steel,
  );
}

export function sportsTailpipe(parent: THREE.Object3D, p: Pick<Palette, 'chrome' | 'rubber'>) {
  const root = group('exhaust-outlets', parent, tailpipe.centre);
  root.userData.carPart = true;
  const steel = p.chrome.clone();
  steel.setValues({ name: 'Polished stainless tailpipe', color: '#bcc1c7', roughness: 0.06 });
  const soot = p.rubber.clone();
  soot.setValues({ name: 'Tailpipe interior', color: '#141312', roughness: 0.8 });
  const pipe = p.chrome.clone();
  pipe.setValues({ name: 'Exhaust pipe', color: '#141211', metalness: 0.5, roughness: 0.75 });
  const shape = tip(steel, soot);
  for (const side of [-1, 1]) {
    // Both tips share one shape.
    const copy = shape.clone();
    nameCopy(copy, side);
    copy.name = `sports-tailpipe-${side}`;
    copy.position.x = side * tailpipe.spacing;
    root.add(copy);
  }
  tipBracket(root, steel);
  feedPipes(root, pipe);
  return root;
}

// The black panel, 987 505 811 02, that lines the opening on every 987.2. A row
// gives the distance in from the paint and the depth behind it in millimetres:
// a dark gap, then a bevelled rim.
const panelRim: readonly Ring[] = [
  [1.6, 12],
  [1.6, 4.4],
  [2, 3.2],
  [2.7, 2.2],
  [3.6, 1.5],
  [4.6, 1.2],
  [5.2, 1.5],
  [5.6, 2.3],
];
// The free inner edge of the panel, from the middle of the arch to the tongue
// that closes its lower end, as it appears in the photograph from behind.
const panelEdge: Trace = [
  [0, 0.3322, -2.096],
  [0.018, 0.3324, -2.096],
  [0.031, 0.3352, -2.095],
  [0.0487, 0.338, -2.094],
  [0.064, 0.3358, -2.091],
  [0.0757, 0.3303, -2.087],
  [0.0862, 0.3205, -2.077],
  [0.0949, 0.3105, -2.063],
  [0.1003, 0.3015, -2.053],
  [0.1036, 0.29, -2.042],
  [0.104, 0.278, -2.032],
  [0.103, 0.266, -2.022],
  [0.1016, 0.256, -2.015],
  [0.1014, 0.2435, -2.01],
];
export function exhaustPanel(
  parent: THREE.Object3D,
  p: Pick<Palette, 'black'>,
  skinAt: (x: number, y: number) => number,
) {
  const satin = p.black.clone();
  satin.setValues({ name: 'Exhaust trim panel', color: '#15181b', roughness: 0.5 });
  const curve = (points: Trace) =>
    new THREE.CatmullRomCurve3(
      [...mirrored(-1, points.slice(1)).reverse(), ...points].map((point) => new THREE.Vector3(...point)),
      false,
      'centripetal',
    );
  // It hangs a little below the paint.
  const visible = exhaustOpeningTrace.filter(([x, y], i) => y > 0.235 && (x > 0 || i === 0));
  const outer = curve([...visible, [0.1055, 0.2362, -2.018]]),
    inner = curve(panelEdge);
  const length = outer.getLength(),
    tongue = 0.013,
    face = 6;
  sheet(
    parent,
    'exhaust-panel',
    (u, v) => {
      const at = outer.getPointAt(u),
        along = outer.getTangentAt(u).setZ(0).normalize();
      const inward = new THREE.Vector3(along.y, -along.x, 0);
      const row = Math.round(v * (panelRim.length + face));
      const [offset, sunk] = panelRim[Math.min(row, panelRim.length - 1)];
      const skin = skinAt(at.x, at.y);
      const point = at.addScaledVector(inward, offset / 1000).setZ(skin + sunk / 1000);
      // Both lower ends close in a rounded tongue.
      const end = Math.min(u, 1 - u) * length;
      const round = end < tongue ? Math.sqrt(1 - (1 - end / tongue) ** 2) : 1;
      const edge = inner.getPointAt(u);
      if (row >= panelRim.length) {
        const t = Math.min(1, (row - panelRim.length + 1) / face);
        point.lerp(edge, t);
        // The inner edge turns away from view.
        if (row === panelRim.length + face) point.addScaledVector(inward, -0.0012).add(new THREE.Vector3(0, 0, 0.004));
      }
      const middle = outer.getPointAt(u).setZ(skin).lerp(edge, 0.45);
      return point.lerp(middle, 1 - round).toArray();
    },
    150,
    panelRim.length + face,
    satin,
  );
}
