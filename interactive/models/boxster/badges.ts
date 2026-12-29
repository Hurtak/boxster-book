import * as THREE from 'three';
import { group, mesh, triangulated } from '../geometry.ts';
import type { Palette } from './surfaces';
import { sheet } from './surfaces.ts';

type Point = readonly [number, number];

const enamel = {
  gold: new THREE.MeshStandardMaterial({ name: 'Crest gold', color: '#dcb968', metalness: 0.5, roughness: 0.36 }),
  red: new THREE.MeshStandardMaterial({ name: 'Crest red', color: '#9d1b28', roughness: 0.3 }),
  black: new THREE.MeshStandardMaterial({ name: 'Crest black', color: '#14110f', roughness: 0.35 }),
};

// Shield outline, one unit high, from the bottom point around to the right. The
// two sides and the top edge are smooth; the corners between them are sharp.
const rounded = (points: Point[], count: number) =>
  new THREE.CatmullRomCurve3(
    points.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    'centripetal',
  )
    .getSpacedPoints(count)
    .map(({ x, y }): Point => [x, y]);
const flank = rounded(
  [
    [0, -0.5],
    [0.11, -0.41],
    [0.215, -0.29],
    [0.3, -0.14],
    [0.355, 0.03],
    [0.385, 0.2],
    [0.4, 0.4],
  ],
  16,
);
const top = rounded(
  [
    [0.4, 0.4],
    [0.27, 0.45],
    [0.13, 0.478],
    [0, 0.487],
    [-0.13, 0.478],
    [-0.27, 0.45],
    [-0.4, 0.4],
  ],
  16,
);
const shield: Point[] = [
  ...flank,
  ...top.slice(1, -1),
  ...flank
    .slice(1)
    .reverse()
    .map(([x, y]): Point => [-x, y]),
];

// Keeps the part of a convex shape inside the convex shield.
function clipped(shape: Point[], scale: number) {
  let result = shape.slice();
  const edge = shield.map(([x, y]): Point => [x * scale, y * scale]);
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length];
    const inside = ([x, y]: Point) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const next: Point[] = [];
    result.forEach((p, k) => {
      const q = result[(k + 1) % result.length],
        dp = inside(p),
        dq = inside(q);
      if (dp >= 0) next.push(p);
      if (dp * dq < 0) {
        const t = dp / (dp - dq);
        next.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
    result = next;
  });
  return result;
}

// The enamelled crest used on the bonnet, wheel centres and steering wheel.
export function crest(parent: THREE.Object3D, name: string, height: number, position: readonly number[] = [0, 0, 0]) {
  const root = group(name, parent, position);
  const plate = (points: Point[], layer: number, material: THREE.Material) => {
    if (points.length < 3) return;
    const geometry = new THREE.ShapeGeometry(
      new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * height, y * height))),
    );
    mesh(root, geometry, material, [0, 0, layer * 0.00022]);
  };
  plate(shield, 1, enamel.gold);
  // Its rim reaches into the part below, which may curve away from it.
  sheet(
    root,
    '',
    (u, v) => {
      const [x, y] = shield[Math.round(u * shield.length) % shield.length];
      return [x * height, y * height, v ? -0.0018 : 0.00022];
    },
    shield.length,
    1,
    enamel.gold,
    true,
  );
  plate(clipped(shield, 0.955), 2, enamel.black);
  plate(clipped(shield, 0.93), 3, enamel.gold);
  // Red and black bars in two opposite fields, antlers in the other two.
  const gap = 0.012;
  for (const side of [1, -1])
    for (let i = 0; i < 6; i++) {
      const near = gap + i * 0.066,
        far = near + (i % 2 ? 0.066 : 0.062),
        end = side > 0 ? 0.33 : 0.5;
      const bar = [
        [near, gap],
        [far, gap],
        [far, end],
        [near, end],
      ].map(([x, y]): Point => [side * x, side * y]);
      plate(clipped(bar, 0.93), 4, i % 2 ? enamel.red : enamel.black);
    }
  // The lower field narrows towards the point, and its antlers with it.
  for (const [x, y, narrower] of [
    [-0.215, 0.24, 0],
    [0.152, -0.135, 0.028],
  ])
    for (let i = 0; i < 3; i++) {
      const horn = Array.from({ length: 7 }, (_, k): Point => {
        const t = k / 6;
        return [
          x - i * narrower + (t - 0.5) * (0.19 - narrower - 0.035 * i),
          y - i * 0.07 - 0.03 * Math.sin(t * Math.PI),
        ];
      });
      const under = horn.map(([px, py], k): Point => [px, py - 0.013 - 0.016 * Math.sin((k / 6) * Math.PI)]);
      plate([...under, ...horn.reverse()], 4, enamel.black);
    }
  const small = shield.map(([x, y]): Point => [x * 0.36, y * 0.36 + 0.02]);
  plate(
    small.map(([x, y]): Point => [x * 1.1, 0.02 + (y - 0.02) * 1.1]),
    5,
    enamel.black,
  );
  plate(small, 6, enamel.gold);
  // Rearing horse, reduced to its silhouette.
  const horse: Point[] = [
    [-0.02, -0.075],
    [0.012, -0.08],
    [0.018, -0.03],
    [0.05, -0.052],
    [0.058, -0.035],
    [0.04, 0.0],
    [0.045, 0.028],
    [0.066, 0.04],
    [0.05, 0.05],
    [0.034, 0.045],
    [0.045, 0.07],
    [0.074, 0.074],
    [0.06, 0.092],
    [0.034, 0.112],
    [0.018, 0.098],
    [0.004, 0.06],
    [-0.024, 0.03],
    [-0.05, 0.034],
    [-0.066, 0.0],
    [-0.056, -0.034],
    [-0.046, 0.004],
    [-0.03, 0.004],
    [-0.034, -0.03],
  ];
  plate(horse, 7, enamel.black);
  return root;
}

// Flat ribbon along a line, used for painted and plated lettering.
export function ribbon(strokes: Point[][], width: number) {
  const positions: number[] = [];
  const at = (stroke: Point[], i: number) => {
    const closed = Math.hypot(stroke[0][0] - stroke.at(-1)![0], stroke[0][1] - stroke.at(-1)![1]) < 1e-9;
    const p = stroke[i];
    const before = i ? stroke[i - 1] : closed ? stroke.at(-2)! : p,
      after = i < stroke.length - 1 ? stroke[i + 1] : closed ? stroke[1] : p;
    const unit = (a: Point, b: Point) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    const d0 = p === before ? unit(p, after) : unit(before, p),
      d1 = p === after ? d0 : unit(p, after);
    const n = [-(d0[1] + d1[1]), d0[0] + d1[0]],
      l = Math.hypot(n[0], n[1]) || 1;
    // Mitre the joins, but limit very sharp ones.
    const cos = Math.max(0.55, (n[0] * -d0[1] + n[1] * d0[0]) / l);
    const reach = width / 2 / cos;
    return [
      [p[0] + (n[0] / l) * reach, p[1] + (n[1] / l) * reach],
      [p[0] - (n[0] / l) * reach, p[1] - (n[1] / l) * reach],
    ];
  };
  for (const stroke of strokes)
    for (let i = 0; i < stroke.length - 1; i++) {
      const [a, b] = at(stroke, i),
        [c, d] = at(stroke, i + 1);
      positions.push(a[0], a[1], 0, b[0], b[1], 0, c[0], c[1], 0, c[0], c[1], 0, b[0], b[1], 0, d[0], d[1], 0);
    }
  return triangulated(positions);
}

// Chromed model name for the luggage lid. Local +Z faces out of the paint and
// the word reads along local -X, because the lid is seen from behind the car.
export function scriptBadge(parent: THREE.Object3D, p: Pick<Palette, 'chrome'>, width: number) {
  const strokes: Point[][] = [
    [
      [-1, 0.03],
      [0.2, 0],
      [1.1, 0],
      [1.55, 0.1],
      [1.72, 0.29],
      [1.5, 0.48],
      [0.75, 0.53],
    ],
    [
      [0.75, 0.53],
      [1.5, 0.57],
      [1.85, 0.76],
      [1.6, 0.96],
      [0.9, 1.01],
      [0.05, 0.94],
    ],
    [
      [0.62, 0.98],
      [0.45, 0.02],
    ],
    Array.from({ length: 17 }, (_, i): Point => {
      const a = (i / 16) * 2 * Math.PI;
      return [2.5 + 0.4 * Math.cos(a), 0.28 + 0.28 * Math.sin(a)];
    }),
    [
      [3.1, 0.55],
      [3.42, 0.5],
      [3.7, 0.08],
      [4.05, 0.01],
    ],
    [
      [4.1, 0.56],
      [3.12, 0],
    ],
    [
      [5.12, 0.54],
      [4.68, 0.56],
      [4.5, 0.43],
      [4.72, 0.29],
      [4.95, 0.15],
      [4.8, 0.02],
      [4.28, 0.01],
    ],
    [
      [5.75, 0.95],
      [5.55, 0.2],
      [5.7, 0.02],
      [6.05, 0.05],
    ],
    [
      [5.15, 0.58],
      [6.5, 0.6],
    ],
    [
      [6.25, 0.27],
      [6.85, 0.31],
      [7.02, 0.43],
      [6.8, 0.56],
      [6.45, 0.5],
      [6.22, 0.26],
      [6.4, 0.03],
      [6.98, 0.05],
    ],
    [
      [7.45, 0.56],
      [7.33, 0],
    ],
    [
      [7.4, 0.3],
      [7.7, 0.53],
      [8.4, 0.6],
      [9.4, 0.62],
    ],
  ];
  const unit = width / 10.4,
    rise = unit * 1.38;
  const root = group('boxster-script', parent);
  for (const stroke of strokes) {
    const points = stroke.map(
      ([x, y]) => new THREE.Vector3((x - 4.2 + 0.42 * (y - 0.5)) * unit, (y - 0.5) * rise, 0.0012),
    );
    const curve =
      points.length === 2
        ? new THREE.LineCurve3(points[0], points[1])
        : new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const letter = mesh(
      root,
      new THREE.TubeGeometry(curve, points.length === 2 ? 2 : points.length * 4, 0.0021, 6),
      p.chrome,
    );
    letter.scale.z = 0.8;
    const [first, last] = [points[0], points[points.length - 1]];
    if (first.distanceTo(last) > 1e-6)
      for (const end of [first, last])
        mesh(root, new THREE.SphereGeometry(0.0021, 6, 5), p.chrome, [end.x, end.y, end.z * 0.8]).scale.z = 0.8;
  }
  return root;
}
