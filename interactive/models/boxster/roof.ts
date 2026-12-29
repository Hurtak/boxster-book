import * as THREE from 'three';
import { group, mesh, triangulated } from '../geometry.ts';
import { ribbon } from './badges.ts';
import {
  borderPlace,
  clothAt,
  clothNormal,
  foldedPlace,
  foot,
  outerColumn,
  rearBow,
  rearCloth,
  rimDepth,
  seamColumn,
  stripEdges,
  stripFoot,
  stripJoint,
  stripShare,
  windowAt,
  windowRim,
} from './roof-shape.ts';
import { drawnAs, loft, mappedShape, profile, sheet, smooth } from './surfaces.ts';

// The outside of the roof: cloth, rear window and side strips, closed on the car or folded
// behind its seats. The folding frame below it belongs to chapter 14.

export type RoofFinishes = Record<keyof ReturnType<typeof roofFinishes>, THREE.Material>;
type Sample = (i: number, j: number) => THREE.Vector3;
type Stroke = [number, number][];

const count = (n: number) => Array.from({ length: n }, (_, i) => i);
const run = (from: number, to: number, steps: number) => count(steps + 1).map((i) => from + ((to - from) * i) / steps);

// Twill: fine ribs of slanting threads.
function weave() {
  const texels = 64,
    ribs = 6;
  const data = new Uint8Array(texels * texels * 4);
  for (let y = 0; y < texels; y++)
    for (let x = 0; x < texels; x++) {
      const across = (x / texels) * ribs,
        along = (y / texels) * ribs + 0.7 * (across % 1) + 0.5 * Math.floor(across);
      const rib = Math.sqrt(Math.abs(Math.sin(Math.PI * across))),
        thread = Math.sqrt(Math.abs(Math.sin(Math.PI * along)));
      data.fill(Math.round(255 * rib * (0.7 + 0.3 * thread)), 4 * (y * texels + x), 4 * (y * texels + x) + 4);
    }
  const texture = new THREE.DataTexture(data, texels, texels);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  // Texture coordinates are metres.
  texture.repeat.setScalar(1 / (ribs * 0.00072));
  texture.needsUpdate = true;
  return texture;
}

/** What the outside of the roof is made of. */
export function roofFinishes() {
  const cloth = new THREE.MeshPhysicalMaterial({
    name: 'Roof cloth',
    color: '#282b2f',
    roughness: 0.96,
    sheen: 0.5,
    sheenColor: '#59606a',
    sheenRoughness: 0.55,
    bumpMap: weave(),
    bumpScale: 0.6,
    side: THREE.DoubleSide,
  });
  const sides = cloth.clone();
  sides.setValues({ name: 'Roof cloth side panels', color: '#25282c' });
  const plain = (name: string, color: string, metalness: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ name, color, metalness, roughness, side: THREE.DoubleSide });
  return {
    cloth,
    sides,
    // As the satin trim along the belt line.
    trim: plain('Roof side strips', '#4a4d50', 0.3, 0.5),
    rubber: plain('Roof rubber', '#1c1f21', 0.05, 0.62),
    seal: plain('Roof seals', '#0e1012', 0, 0.85),
    print: Object.assign(plain('Print on glass', '#0b0d0e', 0, 0.3), drawnAs('print')),
    heat: plain('Heating lines', '#b0673d', 0.2, 0.55),
    contact: plain('Heating contacts', '#a89f8c', 0.55, 0.38),
    glass: new THREE.MeshPhysicalMaterial({
      name: 'Rear window glass',
      ...drawnAs('pane'),
      color: '#9fb5ae',
      roughness: 0.03,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      clearcoat: 1,
      side: THREE.DoubleSide,
    }),
  };
}

// Every panel is cut from the same cloth, so its ribs lean the same way as seen from outside:
// by how much from the straight way back, measured on photographs of the 2009 to 2012 roof.
const lean = { middle: Math.PI / 6, left: 0.44, right: 0.17 };

// A grid of points that face outwards, with texture coordinates in metres.
function panel(
  parent: THREE.Object3D,
  name: string,
  columns: number,
  rows: number,
  at: Sample,
  m: THREE.Material,
  ribs: number,
) {
  const positions: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      positions.push(...at(i, j).toArray());
      const d = j * columns + i;
      if (i && j) indices.push(d - columns - 1, d - 1, d - columns, d - columns, d - 1, d);
    }
  const geometry = triangulated(positions, indices);
  const normal = geometry.getAttribute('normal');
  const facing = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) facing.add(new THREE.Vector3().fromBufferAttribute(normal, i));
  const along = new THREE.Vector3(0, 0, -1)
      .projectOnPlane(facing.normalize())
      .normalize()
      .applyAxisAngle(facing, -ribs),
    beside = along.clone().cross(facing);
  const point = new THREE.Vector3(),
    uv: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    point.fromArray(positions, i);
    uv.push(point.dot(beside), point.dot(along));
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const result = mesh(parent, geometry, m);
  result.name = name;
  return result;
}

// Panels that meet share their normals there, so that no edge shows between them.
function join(...panels: THREE.Mesh[]) {
  const sums = new Map<string, THREE.Vector3>();
  const each = (use: (key: string, normal: THREE.Vector3, put: (n: THREE.Vector3) => void) => void) => {
    for (const { geometry } of panels) {
      const { position, normal } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2e4)).join();
        use(key, new THREE.Vector3().fromBufferAttribute(normal, i), ({ x, y, z }) => normal.setXYZ(i, x, y, z));
      }
    }
  };
  each((key, normal) => sums.set(key, normal.add(sums.get(key) ?? new THREE.Vector3())));
  each((key, _, put) => put(sums.get(key)!.clone().normalize()));
}

// The seam is a fine groove. The panel in the middle covers its allowance, which shows as a
// slightly raised band beside it.
const seamCurve = count(121).map((i) => clothAt((foot * i) / 120, seamColumn));
function besideSeam(point: THREE.Vector3) {
  const place = point.clone().setX(Math.abs(point.x)),
    line = new THREE.Line3(),
    nearest = new THREE.Vector3();
  let least = 1;
  for (let i = 1; i < seamCurve.length; i++) {
    if (Math.abs(seamCurve[i].z - place.z) > 0.06) continue;
    line.set(seamCurve[i - 1], seamCurve[i]).closestPointToPoint(place, true, nearest);
    least = Math.min(least, nearest.distanceTo(place));
  }
  return least;
}
const nearSeam = [0, 0.0008, 0.0016, 0.0026, 0.004, 0.0118, 0.0145];
interface ClothPlace {
  point: THREE.Vector3;
  normal: () => THREE.Vector3;
  // An edge that turns in, or a corner in which the surface has no clear direction.
  tight?: boolean;
}
// A panel of the cloth between its seams. It is shaded by the direction of the surface itself,
// which is smoother than that of its triangles, except in a seam and in tight places.
function clothPanel(
  parent: THREE.Object3D,
  name: string,
  columns: number,
  rows: number,
  at: (i: number, j: number) => ClothPlace,
  m: THREE.Material,
  ribs: number,
  middle: boolean,
) {
  const facing: THREE.Vector3[] = [];
  const result = panel(
    parent,
    name,
    columns,
    rows,
    (i, j) => {
      const { point, normal, tight } = at(i, j);
      const away = besideSeam(point);
      if (away > 0.016) {
        if (!tight) facing[j * columns + i] = normal();
        return point;
      }
      const groove = -0.0017 * Math.max(0, 1 - away / 0.0026) ** 2,
        band = middle && away > 0.0015 ? 0.0006 * Math.min(1, (away - 0.0015) / 0.0015, (0.0145 - away) / 0.0025) : 0;
      return point.addScaledVector(normal(), groove + Math.max(0, band));
    },
    m,
    ribs,
  );
  const normals = result.geometry.getAttribute('normal');
  facing.forEach(({ x, y, z }, i) => normals.setXYZ(i, x, y, z));
  return result;
}
// A cloth edge that turns in: distances ahead and below.
const tuck = [
  [0.0014, 0.0004],
  [0.0026, 0.0014],
  [0.0034, 0.003],
  [0.0038, 0.0055],
  [0.0038, 0.012],
];

const start = 0.03;
function clothPlace(row: number, column: number): ClothPlace {
  if (row > 0) return { point: clothAt(row, column), normal: () => clothNormal(row, column) };
  const [ahead, below] = tuck[-row - 1],
    normal = clothNormal(start, column);
  const point = clothAt(start, column).addScaledVector(forwards(column), ahead).addScaledVector(normal, -below);
  return { point, normal: () => normal, tight: true };
}
// The way the cloth points where it ends in front.
const forwards = (column: number) =>
  clothAt(start, column)
    .sub(clothAt(start + 0.02, column))
    .normalize();
// The column at a distance from the seam, inwards or outwards.
const widths = new Map<number, number>();
function besideColumn(row: number, distance: number) {
  const r = Math.max(start, row);
  if (!widths.has(r)) widths.set(r, clothAt(r, seamColumn).distanceTo(clothAt(r, seamColumn - 0.1)) / 0.1);
  return distance / widths.get(r)!;
}
const inner = run(3.7, -3.7, 30);
const across = nearSeam.length + inner.length + nearSeam.length;
function topColumn(row: number, i: number) {
  if (i < nearSeam.length) return seamColumn - besideColumn(row, nearSeam[i]);
  const back = across - 1 - i;
  if (back < nearSeam.length) return besideColumn(row, nearSeam[back]) - seamColumn;
  return inner[i - nearSeam.length];
}
const outer = [4.25, 4.5, 4.75, 5, 5.25, 5.5, 5.75, 6, 6.25, 6.5, 6.7, 6.85, 6.95, outerColumn];

// The panel between the seams and those beside them, along the given rows of the net.
function clothPanels(parent: THREE.Object3D, f: Pick<RoofFinishes, 'cloth' | 'sides'>, rows: number[]) {
  const top = rows.filter((row) => row <= rearBow);
  const middle = clothPanel(
    parent,
    'roof-cloth-top',
    across,
    top.length,
    (i, j) => clothPlace(top[j], topColumn(top[j], i)),
    f.cloth,
    lean.middle,
    true,
  );
  for (const side of [-1, 1]) {
    const columns = nearSeam.length + outer.length;
    clothPanel(
      parent,
      `roof-cloth-side-${side}`,
      columns,
      rows.length,
      (i, j) => {
        const k = side > 0 ? columns - 1 - i : i;
        const column =
          k < nearSeam.length ? seamColumn + besideColumn(rows[j], nearSeam[k]) : outer[k - nearSeam.length];
        return clothPlace(rows[j], side * column);
      },
      f.sides,
      side > 0 ? lean.left : lean.right,
      false,
    );
  }
  return middle;
}
// Rows of the net down to the last one; negative ones are the turned-in front edge.
const clothRows = (rows: number[]) => [
  ...tuck.map((_, i) => -tuck.length + i),
  ...[start, 0.08, 0.14, ...rows].sort((a, b) => a - b),
];

/** The cloth: a middle panel round the window and one on each side, sewn together, with its edges turned in. */
export function roofCloth(parent: THREE.Object3D, f: Pick<RoofFinishes, 'cloth' | 'sides'>) {
  // Rows stand closer together over the bows.
  const over = [6.6, 6.72, 6.84, 6.95, 7.05, 7.12, 7.2, 7.3, 8.7, 8.76, 8.82, 8.88, 8.94];
  const rows = clothRows([...run(0.25, 12, 94), ...over]);
  const middle = clothPanels(parent, f, rows);

  // Around the window: the same columns along the rear bow, then down one seam, along the foot
  // and up the other.
  const bowColumns = count(across).map((i) => topColumn(rearBow, i));
  const [corner, low] = [0.2, 0.3];
  const around = [
    ...bowColumns.map((c) => 1 + (c / seamColumn) * corner).reverse(),
    ...run(1 + corner, 1 + low, 26).slice(1),
    ...run(1 + low, 2 - low, 60).slice(1),
    ...run(2 - low, 2 - corner, 26).slice(1),
  ];
  const outwards = [...run(0, 1, 6).slice(0, -1), ...[0.03, 0.026, 0.0215, 0.0175, ...nearSeam.slice().reverse()]];
  const rear = clothPanel(
    parent,
    'roof-cloth-rear',
    around.length,
    outwards.length,
    (i, j) => {
      const u = around[i];
      const inside = rearCloth(u, 0),
        edge = rearCloth(u, 1);
      const length = inside.distanceTo(edge);
      const near = outwards.length - 11;
      // Even steps from the moulding, then set distances before the border.
      const share = j < near ? outwards[j] * (1 - 0.034 / length) : 1 - outwards[j] / length;
      const [row, column] = borderPlace(u);
      if (share > 1 - 1e-9 && row < foot) return { point: edge, normal: () => clothNormal(row, column) };
      const h = 0.004;
      return {
        point: rearCloth(u, share),
        normal: () =>
          rearCloth(u, share + h)
            .sub(rearCloth(u, share - h))
            .cross(rearCloth(u + h, share).sub(rearCloth(u - h, share)))
            .normalize(),
        tight: row === foot && Math.abs(column) > 3.4 && share > 0.85,
      };
    },
    f.cloth,
    lean.middle,
    true,
  );
  join(middle, rear);

  // The outer edge turns in all the way round: straight down under the side strips, over a
  // rounded hem along the foot.
  const past = rows.filter((row) => row > 0 && row < foot);
  const edge = [
    ...past.map((row) => [row, -outerColumn]),
    ...run(-outerColumn, outerColumn, 90).map((column) => [foot, column]),
    ...past.map((row) => [row, outerColumn]).reverse(),
  ];
  const fold = [[0, 0], ...tuck];
  panel(
    parent,
    'roof-cloth-edge',
    fold.length,
    edge.length,
    (i, j) => {
      const [row, column] = edge[j],
        [out, down] = fold[i];
      const h = 0.03,
        point = clothAt(row, column);
      const outward =
        row === foot && Math.abs(column) < outerColumn
          ? point.clone().sub(clothAt(row - h, Math.abs(column) < seamColumn ? Math.sign(column) * seamColumn : column))
          : point.clone().sub(clothAt(row, column * (1 - h / 7)));
      if (row === foot && Math.abs(column) < seamColumn) outward.set(0, 0, -1).setX(point.x * 0.35);
      // Under a strip it follows the strip, along the foot it goes straight down.
      const share = stripShare(Math.min(stripFoot, row)),
        below = stripFrame(share, share).normal.negate();
      if (column < 0) below.x *= -1;
      below.lerp(new THREE.Vector3(0, -1, 0), smooth(stripFoot, stripFoot + 0.5, row));
      return point
        .addScaledVector(outward.normalize(), out * smooth(5.9, 6.5, row))
        .addScaledVector(below.normalize(), down);
    },
    f.sides,
    lean.middle,
  );
}

// Width of the moulding, and of the black print beside it by the way round from the middle of the
// lower edge to that of the upper one: none at the bottom, wide at the short ends.
const moulding = 0.0092;
const printWidths = [
  [0.5, 0.0001],
  [0.64, 0.0003],
  [0.664, 0.0012],
  [0.678, 0.005],
  [0.69, 0.0095],
  [0.703, 0.0138],
  [0.72, 0.0168],
  [0.745, 0.0185],
  [0.77, 0.0202],
  [0.79, 0.0195],
  [0.8167, 0.015],
  [0.8377, 0.0095],
  [0.86, 0.006],
  [0.9, 0.0045],
  [1, 0.004],
];
const printed = (around: number) => profile(printWidths, 0.5 + Math.abs(around - Math.floor(around) - 0.5));
const onGlass = (around: number, inside: number, lift: number) => {
  const [x, s] = windowRim(around, inside);
  return windowAt(x, s, lift);
};

// The word on the glass, in letters one unit high and two wide. Short slants are rounded corners.
const letters: Stroke[][] = [
  // P
  [
    [
      [0, 0],
      [0, 1],
      [1.72, 1],
      [1.9, 0.86],
      [1.9, 0.56],
      [1.72, 0.42],
      [0, 0.42],
    ],
  ],
  // O
  [
    [
      [0.18, 0],
      [0, 0.14],
      [0, 0.86],
      [0.18, 1],
      [1.72, 1],
      [1.9, 0.86],
      [1.9, 0.14],
      [1.72, 0],
      [0.18, 0],
    ],
  ],
  // R
  [
    [
      [0, 0],
      [0, 1],
      [1.72, 1],
      [1.9, 0.86],
      [1.9, 0.56],
      [1.72, 0.42],
      [0, 0.42],
    ],
    [
      [1.1, 0.42],
      [1.6, 0.42],
      [1.78, 0.28],
      [1.78, 0],
    ],
  ],
  // S
  [
    [
      [1.9, 1],
      [0.18, 1],
      [0, 0.86],
      [0, 0.64],
      [0.18, 0.5],
      [1.72, 0.5],
      [1.9, 0.36],
      [1.9, 0.14],
      [1.72, 0],
      [0, 0],
    ],
  ],
  // C
  [
    [
      [1.9, 1],
      [0.18, 1],
      [0, 0.86],
      [0, 0.14],
      [0.18, 0],
      [1.9, 0],
    ],
  ],
  // H
  [
    [
      [0, 0],
      [0, 1],
    ],
    [
      [1.9, 0],
      [1.9, 1],
    ],
    [
      [0, 0.5],
      [1.9, 0.5],
    ],
  ],
  // E
  [
    [
      [1.9, 1],
      [0, 1],
      [0, 0],
      [1.9, 0],
    ],
    [
      [0, 0.5],
      [1.85, 0.5],
    ],
  ],
];

// Rounds the short slants of a letter: a quarter circle from the straight before to the one after.
const roundedCorners = (stroke: Stroke): Stroke =>
  stroke.flatMap(([a, b], i): Stroke => {
    const [c, d] = stroke[i + 1] ?? [a, b];
    if (a === c || b === d || Math.hypot(a - c, b - d) > 0.3) return [[a, b]];
    // The straights lead level into the corner or out of it.
    const level = i ? stroke[i - 1][1] === b : stroke[i + 2][0] === c;
    const [x, y] = level ? [a, d] : [c, b];
    return count(4).map((k) => {
      const turn = ((level ? 1 - k / 4 : k / 4) * Math.PI) / 2;
      return level
        ? [x + (c - a) * Math.cos(turn), y + (b - d) * Math.sin(turn)]
        : [x + (a - c) * Math.cos(turn), y + (d - b) * Math.sin(turn)];
    });
  });

// A strip on the inner face at each end feeds the lines. A small plug joins it to its wire.
function heatingLeads(parent: THREE.Object3D, f: Pick<RoofFinishes, 'contact' | 'seal'>, under: number) {
  for (const side of [-1, 1]) {
    const place = (around: number, across: number, lift: number) =>
      onGlass(side > 0 ? around : 1 - around, moulding + printed(around) * across, under - lift);
    sheet(
      parent,
      `rear-window-contact-${side}`,
      (along, across) => {
        const end = Math.min(1, 14 * along, 14 * (1 - along));
        return place(0.178 + 0.124 * along, 0.5 + (across - 0.5) * 0.4 * Math.sqrt(end), 0.0003).toArray();
      },
      60,
      1,
      f.contact,
    );
    // The plug lies along the strip, its wire at the upper end.
    const plugAt = 0.2165,
      along = place(plugAt - 0.006, 0.5, 0)
        .sub(place(plugAt + 0.006, 0.5, 0))
        .normalize(),
      middle = place(plugAt, 0.5, 0),
      inwards = middle
        .clone()
        .sub(place(plugAt, 0.5, -0.01))
        .normalize(),
      across = along.clone().cross(inwards).normalize();
    const at = (a: number, b: number, c: number) =>
      middle.clone().addScaledVector(along, a).addScaledVector(across, b).addScaledVector(inwards, c);
    const body = [
      [-0.0112, 0.86],
      [-0.012, 0.97],
      [-0.0112, 1],
      [0.0095, 1],
      [0.0116, 0.9],
      [0.0122, 0.72],
    ];
    const outline = [
      [-1, 0],
      [-1, 0.0052],
      [-0.82, 0.0062],
      [0.82, 0.0062],
      [1, 0.0052],
      [1, 0],
    ];
    const plug = loft(
      parent,
      `rear-window-plug-${side}`,
      body.map(([a, size]) => outline.map(([b, c]) => at(a, b * 0.0052 * size, 0.0004 + c * size))),
      f.seal,
      { crease: 0.5 },
    );
    for (const [a, size, flip] of [
      [-0.0112, 0.86, 1],
      [0.0122, 0.72, -1],
    ]) {
      const ends = outline.map(([b, c]) => at(a, b * 0.0052 * size, 0.0004 + c * size));
      const face = ends.slice(2).flatMap((_, i) => [ends[0], ends[i + 1], ends[i + 2]]);
      mesh(plug, triangulated((flip > 0 ? face : face.reverse()).flatMap((point) => point.toArray())), f.seal).name =
        'plug-end';
    }
    // Soldered loop below it.
    const loop = [
      [-0.0105, 0.003],
      [-0.0165, 0.0032],
      [-0.0196, 0.0022],
      [-0.0206, 0],
      [-0.0196, -0.0022],
      [-0.0165, -0.0032],
      [-0.0105, -0.003],
    ].map(([a, b]) => at(a, b, 0.0012));
    const wire = [
      at(0.0115, 0, 0.003),
      at(0.019, 0, 0.0045),
      at(0.027, 0, 0.0055).lerp(place(plugAt - 0.018, -0.9, 0.007), 0.5),
      // Out over the moulding and on between the cloth and its lining.
      place(plugAt - 0.029, -1.5, 0.0075),
      ...[0.4, 0.75].map((out) => rearCloth(side > 0 ? 0.183 : 1 - 0.183, out).addScaledVector(inwards, 0.0075)),
    ];
    for (const [name, points, radius, material] of [
      ['rear-window-solder', loop, 0.0007, f.contact],
      ['rear-window-wire', wire, 0.0012, f.seal],
    ] as const)
      mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, radius, 8), material).name =
        `${name}-${side}`;
  }
}

/** The rigid heated rear window with its moulding, print and heating lines. */
export function rearWindow(parent: THREE.Object3D, f: RoofFinishes) {
  const root = group('rear-window', parent);
  const turns = 260;
  // From the cloth over the rounded rubber to the joint beside the glass.
  const section = [
    [-0.0004, -rimDepth - 0.0025],
    [-0.0002, -rimDepth],
    [0.0004, -0.0018],
    [0.0012, -0.0003],
    [0.0023, 0.0002],
    [0.0032, 0.0001],
    [0.0042, 0.0006],
    [0.0056, 0.001],
    [0.0071, 0.0008],
    [0.0083, 0.0002],
    [moulding - 0.0003, -0.0007],
    [moulding, -0.0022],
  ];
  sheet(
    root,
    'rear-window-moulding',
    (u, v) => {
      const [inside, lift] = section[Math.round(v * (section.length - 1))];
      return onGlass(-u, inside, lift).toArray();
    },
    turns,
    section.length - 1,
    f.rubber,
    true,
  );
  const outline = count(200).map((i) => new THREE.Vector2(...windowRim(i / 200, moulding + 0.0006)));
  mappedShape(root, 'rear-window-glass', outline, [], (x, s) => windowAt(x, s).toArray(), f.glass, { longest: 0.06 });

  // Black border on the inner face, ending in rows of ever smaller dots.
  const under = -0.0016;
  sheet(
    root,
    'rear-window-border',
    (u, v) => onGlass(-u, moulding + (printed(-u) + 0.0004) * v, under).toArray(),
    turns,
    1,
    f.print,
    true,
  );
  const dots: number[] = [],
    faces: number[] = [];
  const perRow = Math.round(2.02 / 0.0026);
  [0.00058, 0.00055, 0.0005, 0.00044, 0.00037, 0.0003].forEach((radius, row) => {
    for (let i = 0; i < perRow; i++) {
      const u = (i + (row % 2) / 2) / perRow;
      const [x, s] = windowRim(u, moulding + printed(u) + 0.0004 + row * 0.00083);
      const first = dots.length / 3;
      for (let k = 0; k < 6; k++) {
        const angle = (k * Math.PI) / 3;
        dots.push(...windowAt(x + radius * Math.cos(angle), s + radius * Math.sin(angle), under).toArray());
      }
      for (const k of [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]) faces.push(first + k);
    }
  });
  mesh(root, triangulated(dots, faces), f.print).name = 'rear-window-dots';

  // Eight lines, a little further apart in the middle than at their ends.
  const strips = count(400).map((i) => windowRim(i / 800, moulding + printed(i / 800) * 0.5));
  const lines = count(8).map((k) => {
    const height = (x: number) => {
      const out = (x / 0.41) ** 2;
      return -0.248 + 0.0185 * out + k * (0.0306 - 0.0038 * out);
    };
    // Up to the strip on the print beside it.
    const end = strips.find(([x, s], i) => i && x > 0.3 && s >= height(x))![0];
    return run(-end, end, 36).map((x): [number, number] => [x, height(x)]);
  });
  const printedOn = (strokes: Stroke[], width: number, material: THREE.Material, name: string, below = 0) => {
    const geometry = ribbon(strokes, width),
      { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const point = windowAt(position.getX(i), position.getY(i), under - below);
      position.setXYZ(i, ...point.toArray());
    }
    geometry.computeVertexNormals();
    mesh(root, geometry, material).name = name;
  };
  printedOn(lines, 0.0006, f.heat, 'rear-window-heating', 0.0002);
  heatingLeads(root, f, under);

  const word = letters.flatMap((strokes, i) =>
    strokes.map((stroke) =>
      roundedCorners(stroke).map(([a, b]): [number, number] => [
        0.0673 - (i * 2.19 + a) * 0.00848,
        -0.00295 - b * 0.0069,
      ]),
    ),
  );
  printedOn(word, 0.0015, f.print, 'rear-window-lettering');
  // The maker's stamp: a badge, a few lines of small print and an approval mark.
  const dash = (x: number, s: number, lengths: number[]): Stroke[] => {
    let at = x;
    return lengths.map((length) => {
      const from = at;
      at -= length + 0.0011;
      return [
        [from, s],
        [from - length, s],
      ];
    });
  };
  const ring = (x: number, s: number, a: number, b: number): Stroke =>
    count(17).map((i) => [x + a * Math.cos((i * Math.PI) / 8), s + b * Math.sin((i * Math.PI) / 8)]);
  printedOn(
    [
      [
        [0.3135, -0.0455],
        [0.3085, -0.0455],
        [0.311, -0.0415],
        [0.3135, -0.0455],
      ],
      ...dash(0.3225, -0.0375, [0.0105, 0.0092]),
      ...dash(0.317, -0.0345, [0.0145]),
      ...dash(0.3185, -0.0305, [0.0046, 0.0092]),
      ...dash(0.3185, -0.0268, [0.0072, 0.0068]),
      ...dash(0.31, -0.0228, [0.0085]),
      ring(0.3245, -0.0312, 0.0034, 0.0028),
      ring(0.3185, -0.0228, 0.0034, 0.0023),
    ],
    0.0007,
    f.print,
    'rear-window-stamp',
  );
  return root;
}

// Section of a side strip from its upper to its lower edge and back inside, as share of its
// width and height above it.
const stripSection = [
  [0.02, -0.0062],
  [-0.03, -0.0048],
  [-0.045, -0.0018],
  [-0.02, 0.0004],
  [0.04, 0.0016],
  [0.16, 0.0027],
  [0.36, 0.0036],
  [0.58, 0.0037],
  [0.8, 0.0029],
  [0.93, 0.0016],
  [1, -0.0004],
  [1.015, -0.0028],
  [0.985, -0.005],
  [0.9, -0.0062],
  [0.5, -0.0066],
];
/** Upper edge of the strip on the car's left, the way across it and the way out of its face. */
export function stripFrame(upperAt: number, lowerAt: number) {
  const { upper } = stripEdges(upperAt),
    across = stripEdges(lowerAt).lower.sub(upper);
  const h = 0.004,
    before = stripEdges(Math.max(0, upperAt - h)),
    after = stripEdges(upperAt + h);
  const along = after.upper.sub(before.upper).add(after.lower.sub(before.lower));
  const normal = across.clone().cross(along).normalize();
  if (normal.x < 0) normal.negate();
  return { upper, across, normal };
}
/** A section of the strip over a door glass, `inset` below its face. */
function stripRing(side: number, upperAt: number, lowerAt: number, inset: number, section: typeof stripSection) {
  const { upper, across, normal } = stripFrame(upperAt, lowerAt);
  return section.map(([share, lift]) => {
    const point = upper
      .clone()
      .addScaledVector(across, share)
      .addScaledVector(normal, lift - inset);
    point.x *= side;
    return point;
  });
}

// A piece of a strip between two sections, each given by its place on the upper and the lower edge.
function stripPiece(
  parent: THREE.Object3D,
  name: string,
  side: number,
  [upper, lower]: readonly number[],
  [upperEnd, lowerEnd]: readonly number[],
  steps: number,
  material: THREE.Material,
  inset = 0,
  section = stripSection,
) {
  return loft(
    parent,
    `${name}-${side}`,
    run(0, 1, steps).map((t) =>
      stripRing(side, upper + (upperEnd - upper) * t, lower + (lowerEnd - lower) * t, inset, section),
    ),
    material,
  );
}
// The front end at the windscreen pillar: a rubber face, then the strip itself.
const stripFront = { rubber: [0, 0.028], strip: [0.004, 0.036] };
// At the other end it stands on the trim of the body with a foot of its own. Behind their joint
// lies the rubber, which runs on under the corner of the cloth.
const stripEnd = { strip: [0.993, 0.971], foot: [1.02, 1.002] };
const cornerSection = [[-0.3, -0.0125], [-0.3, -0.0085], [-0.06, -0.006], ...stripSection.slice(3)];

/** The strips over both door glasses, each in two pieces with a slanted gap between them. */
export function sideStrips(parent: THREE.Object3D, f: Pick<RoofFinishes, 'trim' | 'seal'>) {
  const { upper, lower } = stripJoint,
    gap = 0.0017;
  for (const side of [-1, 1]) {
    const root = group(`roof-side-strip-${side}`, parent);
    stripPiece(root, 'strip-end', side, stripFront.rubber, stripFront.strip, 1, f.seal, -0.0006);
    stripPiece(root, 'strip-front', side, stripFront.strip, [upper - gap, lower - gap], 40, f.trim);
    stripPiece(root, 'strip-rear', side, [upper + gap, lower + gap], stripEnd.strip, 46, f.trim);
    const joint = stripEnd.strip.map((at) => at + 0.0012);
    stripPiece(root, 'strip-foot', side, joint, stripEnd.foot, 6, f.trim, 0.0003);
    const behind = stripEnd.strip.map((at) => at - 0.004);
    stripPiece(root, 'strip-corner', side, behind, stripEnd.foot, 8, f.seal, 0.0018, cornerSection);
    // What shows in the gap.
    stripPiece(
      root,
      'strip-gap',
      side,
      [upper - 0.006, lower - 0.006],
      [upper + 0.006, lower + 0.006],
      2,
      f.seal,
      0.0022,
    );
  }
}

// Section of the rubber along the front edge, with two beads: distances ahead of the cloth and
// above its face.
const frontSection = [
  [0.003, -0.0024],
  [0.0046, -0.0012],
  [0.0064, -0.0013],
  [0.0077, -0.0025],
  [0.0086, -0.0044],
  [0.0094, -0.0046],
  [0.0108, -0.0039],
  [0.0124, -0.0044],
  [0.0135, -0.006],
  [0.0138, -0.0085],
  [0.0126, -0.0108],
  [0.009, -0.0122],
  [0.003, -0.0122],
];
// On the closed roof its lower front edge spreads against the windscreen frame: by how much, across
// the car, and which way each point of the section goes.
const spread = [
  [0, 0.0025],
  [0.12, 0.0033],
  [0.25, 0.0032],
  [0.33, 0.0018],
  [0.4, 0],
];
const spreading: Record<number, readonly [number, number]> = {
  8: [0.4, 0],
  9: [0.85, -0.25],
  10: [0.9, -0.55],
  11: [0.35, -0.6],
  12: [0, -0.1],
};
/** The rubber that closes the gap between the front of the roof and the windscreen frame. */
export function frontSeal(parent: THREE.Object3D, material: THREE.Material, closed = true) {
  return loft(
    parent,
    'roof-front-seal',
    run(-outerColumn, outerColumn, 84).map((column) => {
      const edge = clothAt(start, column),
        ahead = forwards(column),
        up = clothNormal(start, column);
      const more = closed ? profile(spread, Math.abs(edge.x)) : 0;
      return frontSection.map(([a, b], i) => {
        const [c, d] = spreading[i] ?? [0, 0];
        return edge
          .clone()
          .addScaledVector(ahead, a + c * more)
          .addScaledVector(up, b + d * more);
      });
    }),
    material,
  );
}

/** The front of the roof where it lies folded behind the seats. The rest of it is under its cover. */
export function foldedRoof(parent: THREE.Object3D, f: Pick<RoofFinishes, 'cloth' | 'sides' | 'trim' | 'seal'>) {
  const root = group('folded-soft-top', parent);
  root.applyMatrix4(foldedPlace);
  clothPanels(root, f, clothRows(run(0.25, 3.25, 24)));
  frontSeal(root, f.seal, false);
  for (const side of [-1, 1]) {
    stripPiece(root, 'strip-end', side, stripFront.rubber, stripFront.strip, 1, f.seal, -0.0006);
    stripPiece(root, 'strip-front', side, stripFront.strip, [0.36, 0.38], 26, f.trim);
  }
  return root;
}

/** Everything that shows of the closed roof from outside. */
export function closedRoof(parent: THREE.Object3D, f: RoofFinishes = roofFinishes()) {
  const root = group('closed-roof', parent);
  roofCloth(root, f);
  frontSeal(root, f.seal);
  rearWindow(root, f);
  sideStrips(root, f);
  return root;
}
