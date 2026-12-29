import * as THREE from 'three';
import { loft, mappedShape, profile, sheet, smooth } from '../../../../interactive/models/boxster/surfaces.ts';
import type { MechanismFinishes } from './finishes.ts';
import {
  at,
  bar,
  bolt,
  hole,
  joined,
  oblong,
  pair,
  pin,
  pipe,
  placed,
  plate,
  ring,
  rounding,
  run,
  smoothPath,
  type Flat,
} from './shapes.ts';

// The parts that lead water away on each side: PET 812-000 (pan, filter, pipe), 811-012 (drain
// plate) and 811-013 (hoses of the compartment's seal). The pan follows a photograph of the part.
const pan = { front: -0.553, length: 0.402, thick: 0.0024, wallRows: 6 };
const drain = { share: 0.43, x: 0.6675 };
const lengthwise = (share: number) => pan.front - pan.length * share;
const drainZ = lengthwise(drain.share);

// By the share of its length from its front end: where both walls stand, and their upper edges.
const innerSide = [
  [0, 0.612],
  [0.07, 0.6],
  [0.16, 0.586],
  [0.26, 0.556],
  [0.45, 0.537],
  [0.66, 0.538],
  [0.8, 0.551],
  [0.9, 0.564],
  [1, 0.579],
];
const outerSide = [
  [0, 0.698],
  [0.08, 0.709],
  [0.2, 0.715],
  [0.45, 0.7185],
  [0.66, 0.716],
  [0.8, 0.712],
  [1, 0.709],
];
const innerEdge = [
  [0, 0.722],
  [0.04, 0.7275],
  [0.075, 0.7215],
  [0.11, 0.7145],
  [0.15, 0.7165],
  [0.19, 0.732],
  [0.3, 0.737],
  [0.4, 0.742],
  [0.5, 0.763],
  [0.62, 0.768],
  [0.74, 0.777],
  [0.88, 0.788],
  [0.955, 0.7925],
  [1, 0.7915],
];
const outerEdge = [
  [0, 0.711],
  [0.1, 0.7055],
  [0.3, 0.707],
  [0.5, 0.714],
  [0.64, 0.724],
  [0.76, 0.741],
  [0.88, 0.765],
  [0.96, 0.781],
  [1, 0.7845],
];
const floorOf = [
  [0, 0.7055],
  [0.03, 0.6965],
  [0.08, 0.69],
  [0.2, 0.685],
  [0.33, 0.675],
  [0.44, 0.6685],
  [0.56, 0.672],
  [0.66, 0.681],
  [0.76, 0.697],
  [0.86, 0.72],
  [0.95, 0.744],
  [1, 0.755],
];
// A step along the inner wall ends at the drain; behind it the floor rises in two channels.
const ledgeOf = [
  [0.11, 0],
  [0.19, 0.0165],
  [0.42, 0.0195],
  [0.5, 0.017],
  [0.57, 0],
];
const ridgeOf = [
  [0.6, 0],
  [0.72, 0.0085],
  [0.9, 0.0095],
  [1, 0.005],
];

/** The pan's section across the car, from the upper edge of its inner wall to that of its outer one. */
function section(share: number): Flat[] {
  const [inner, outer, top, outerTop, low, ledge, ridge] = [
    innerSide,
    outerSide,
    innerEdge,
    outerEdge,
    floorOf,
    ledgeOf,
    ridgeOf,
  ].map((points) => profile(points, share));
  // The inner wall comes forward in a buttress behind the drain.
  const buttress = 0.019 * Math.exp(-(((share - 0.505) / 0.028) ** 2)),
    start = inner + 0.006 + buttress,
    step = low + ledge,
    end = Math.max(start + 0.0125, inner + 0.42 * (outer - inner)),
    dish = (x: number) => 0.0035 * Math.exp(-(((x - drain.x) ** 2 + (lengthwise(share) - drainZ) ** 2) / 0.024 ** 2));
  return [
    ...run(0, 1, pan.wallRows).map((v): Flat => [
      inner + 0.006 * v ** 1.4 + buttress * v,
      top + (step + 0.012 - top) * v,
    ]),
    [start + 0.0015, step + 0.0055],
    [start + 0.0045, step + 0.0018],
    [start + 0.0095, step],
    [end, step + ridge],
    [end + 0.0035, low + 0.93 * ledge + 0.92 * ridge],
    [end + 0.0085, low + 0.07 * ledge + 0.25 * ridge],
    ...run(end + 0.013, outer - 0.0155, 6).map((x): Flat => [x, low - dish(x)]),
    [outer - 0.0105, low + 0.0018],
    [outer - 0.0075, low + 0.0055],
    [outer - 0.0055, low + 0.013],
    [outer - 0.0035, low + 0.013 + (outerTop - low - 0.013) * 0.55],
    [outer, outerTop],
  ];
}
const places = section(0).length - 1;
/** Gives places on the pan's inner face, or on its outer one by its thickness. */
function panFaces() {
  // Many places lie on the same section.
  const sections = new Map<number, Flat[]>();
  return (share: number, place: number, deep = 0) => {
    const points = sections.get(share) ?? section(share);
    sections.set(share, points);
    const point = (where: number): Flat => {
      const i = Math.min(places - 1, Math.max(0, Math.floor(where))),
        part = Math.min(places, Math.max(0, where)) - i;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * part,
        points[i][1] + (points[i + 1][1] - points[i][1]) * part,
      ];
    };
    const [x, y] = point(place),
      [fromX, fromY] = point(place - 0.6),
      [toX, toY] = point(place + 0.6),
      length = Math.hypot(toX - fromX, toY - fromY);
    return at(x + ((toY - fromY) / length) * deep, y - ((toX - fromX) / length) * deep, lengthwise(share));
  };
}

function dripPan(parent: THREE.Object3D, m: MechanismFinishes) {
  const onPan = panFaces(),
    { length, thick, wallRows } = pan,
    wallHeight = 0.08;
  // Columns of its mesh, closer together where the inner wall bulges.
  const shares = [...run(0, 0.42, 21), ...run(0.42, 0.59, 20).slice(1), ...run(0.59, 1, 21).slice(1)],
    ways = shares.map((share) => share * length);
  // Two round holes and a slit in that wall.
  const slit = 0.62 * length,
    heightAt = (share: number) => onPan(share, 0).distanceTo(onPan(share, wallRows));
  const round = [0.205, 0.345].map((share) => {
    const height = heightAt(share);
    return hole(0, 0, 1, 20).map(([a, b]): Flat => [
      share * length + 0.0062 * a,
      wallHeight * (0.46 + (0.0062 * b) / height),
    ]);
  });
  const upper = ways.filter((way) => Math.abs(way - slit) > 0.007);
  const cut: Flat[] = [
    [slit - 0.0055, 0],
    [slit - 0.0034, 0.004],
    [slit - 0.0024, 0.023],
    [slit, 0.0258],
    [slit + 0.0024, 0.023],
    [slit + 0.0034, 0.004],
    [slit + 0.0055, 0],
  ];
  const edge: Flat[] = [
    ...upper.filter((way) => way < slit).map((way): Flat => [way, 0]),
    ...cut,
    ...upper.filter((way) => way > slit).map((way): Flat => [way, 0]),
  ];
  // The pieces of the wall with these openings, between two columns, are cut from a flat outline.
  const pieces = [
    { from: 8, to: 19, holes: round },
    { from: 41, to: 44, holes: [] },
  ].map(({ from, to, holes }) => {
    const side = (way: number) =>
      run(1, wallRows - 1, wallRows - 2).map((place): Flat => [way, (place / wallRows) * wallHeight]);
    const outline = [
      ...edge.filter(([way]) => way >= ways[from] && way <= ways[to]),
      ...side(ways[to]),
      ...ways
        .slice(from, to + 1)
        .reverse()
        .map((way): Flat => [way, wallHeight]),
      ...side(ways[from]).reverse(),
    ];
    return { from, to, outline, holes };
  });
  const flat = (points: readonly Flat[]) => points.map(([a, b]) => new THREE.Vector2(a, b));
  const wallAt = (deep: number) => (a: number, b: number) =>
    onPan(a / length, (b / wallHeight) * wallRows, deep).toArray();
  joined(parent, 'drip-pan', m.moulded, (parts) => {
    for (const deep of [0, thick]) {
      for (const { outline, holes } of pieces)
        mappedShape(parts, '', flat(outline), holes.map(flat), wallAt(deep), m.moulded, { longest: 0.022 });
      const last = shares.length - 1;
      sheet(
        parts,
        '',
        (u, v) => onPan(shares[Math.round(v * last)], u * places, deep).toArray(),
        places,
        last,
        m.moulded,
        false,
        (_, u, v) => u * places < wallRows && pieces.some(({ from, to }) => v * last > from && v * last < to),
      );
    }
    // A rounded edge runs all the way round, and round each hole.
    const bead = (radius: number, way: readonly Flat[]) =>
      bar(
        parts,
        '',
        way.map(([share, place], i) => {
          const [before, after] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]].map(([s, p]) =>
              onPan(s, p, thick / 2),
            ),
            along = after.sub(before).normalize(),
            out = onPan(share, place, thick).sub(onPan(share, place)).projectOnPlane(along).normalize();
          return { at: onPan(share, place, thick / 2), across: along.clone().cross(out), out };
        }),
        hole(0, 0, radius, 8),
        m.moulded,
        1,
      );
    const onWallAt = ([a, b]: Flat): Flat => [a / length, (b / wallHeight) * wallRows];
    bead(0.0017, [
      ...edge.map(onWallAt),
      ...run(1, places, places - 1).map((place): Flat => [1, place]),
      ...shares
        .slice(0, -1)
        .reverse()
        .map((share): Flat => [share, places]),
      ...run(places - 1, 0, places - 1).map((place): Flat => [0, place]),
    ]);
    for (const points of round) bead(0.0015, [...points, points[0], points[1]].map(onWallAt));
    // The outlet with its boss below the floor.
    const level = (y: number) => at(drain.x, y, drainZ);
    pin(parts, '', level(0.6665), level(0.6495), [0.0255, 0.0225], m.moulded, 36);
    pin(parts, '', level(0.6495), level(0.6405), 0.0132, m.moulded, 28);
    ring(parts, '', level(0.6668), at(0, 1, 0), 0.0166, 0.0024, m.moulded);
  });
  pin(parent, 'drip-pan-outlet', at(drain.x, 0.6662, drainZ), at(drain.x, 0.6674, drainZ), 0.0155, m.dark, 30);
  // Spreader rivet through the wall at its front end.
  bolt(parent, onPan(0.052, 2.4, -0.0002), at(1, 0.2, 0), 0.0054, m.moulded, { length: 0.009, sides: 22 });
}

// A wedge of fine mesh over the outlet, with legs that reach into it.
function filter(parent: THREE.Object3D, m: MechanismFinishes) {
  // From its thin front edge to its back, and from its inner to its outer side.
  const long = [-0.036, -0.026, -0.012, 0.004, 0.018, 0.0275, 0.0345, 0.0365],
    tall = [0.0055, 0.0125, 0.0185, 0.0245, 0.0285, 0.0285, 0.0225, 0.0035],
    wide = [0.0125, 0.0185, 0.0215, 0.0225, 0.0225, 0.0215, 0.0195, 0.0175];
  const along = (list: readonly number[], share: number) =>
    profile(
      list.map((value, i) => [i / (list.length - 1), value]),
      share,
    );
  const on = (share: number, across: number, inset = 0) => {
    const half = along(wide, share) - inset,
      // Its sides fall steeply below its rounded top.
      side = Math.abs(across),
      top = along(tall, share) - inset,
      drop = smooth(0.62, 1, side) ** 1.6;
    return at(
      drain.x + Math.sign(across) * half * (1 - (1 - Math.min(1, side / 0.86)) ** 1.05),
      0.6705 + Math.max(0.0006, top * (1 - 0.94 * drop)),
      drainZ - along(long, share) * (1 - (2 * inset) / 0.07),
    );
  };
  sheet(parent, 'filter-core', (u, v) => on(v, 2 * u - 1, 0.0011).toArray(), 22, 22, m.dark);
  joined(parent, 'filter-element', m.moulded, (parts) => {
    const line = (points: THREE.Vector3[], radius = 0.00062) =>
      pipe(parts, '', points, radius, m.moulded, { steps: 16, around: 5 });
    for (const across of run(-0.92, 0.92, 15)) line(run(0, 1, 14).map((share) => on(share, across)));
    for (const share of run(0.03, 0.97, 18)) line(run(-1, 1, 16).map((across) => on(share, across)));
    // Frame round its foot, a bar across its top, and the legs.
    const foot = [...run(0, 1, 12).map((share) => on(share, -1)), ...run(1, 0, 12).map((share) => on(share, 1))];
    pipe(parts, '', [...foot, foot[0], foot[1]], 0.0013, m.moulded, { steps: 60, around: 8 });
    line(
      run(-1, 1, 20).map((across) => on(0.52, across)),
      0.0012,
    );
    for (const x of [-0.0092, 0.0092])
      pin(parts, '', at(drain.x + x, 0.6715, drainZ), at(drain.x + x * 0.86, 0.6455, drainZ), 0.0013, m.moulded, 8);
  });
}

function drainPipe(parent: THREE.Object3D, m: MechanismFinishes) {
  // A cup over the outlet of the pan; its lower part is the pipe, bent forwards past the wheel.
  const cup: Flat[] = [
    [0.0079, 0.602],
    [0.0089, 0.6075],
    [0.0118, 0.6165],
    [0.0168, 0.6445],
    [0.0186, 0.6462],
    [0.0186, 0.6492],
    [0.0168, 0.6492],
    [0.015, 0.6462],
    [0.0098, 0.6165],
    [0.0066, 0.6075],
    [0.0066, 0.602],
    [0.0079, 0.602],
  ];
  const funnel = new THREE.LatheGeometry(
    cup.map(([radius, y]) => new THREE.Vector2(radius, y)),
    32,
  );
  funnel.translate(drain.x, 0, drainZ);
  const line = smoothPath(
    [
      at(drain.x, 0.605, drainZ),
      at(drain.x + 0.0005, 0.582, drainZ + 0.0015),
      at(0.671, 0.53, -0.7085),
      at(0.6765, 0.46, -0.671),
      at(0.6815, 0.392, -0.631),
      at(0.6835, 0.325, -0.606),
      at(0.684, 0.27, -0.6),
      at(0.684, 0.2355, -0.6),
    ],
    60,
  );
  joined(parent, 'drain-pipe', m.sheath, (parts) => {
    const cupMesh = new THREE.Mesh(funnel, m.sheath);
    parts.add(cupMesh);
    pipe(parts, '', line, 0.0079, m.sheath, { steps: 72, around: 16 });
    ring(parts, '', line.at(-1)!, line.at(-1)!.clone().sub(line.at(-2)!), 0.0071, 0.0009, m.sheath);
  });
  pin(
    parent,
    'drain-pipe-opening',
    line.at(-1)!,
    line
      .at(-1)!
      .clone()
      .add(at(0, -0.0004, 0)),
    0.0064,
    m.dark,
    20,
  );
  // Each pipe is held by two clips: a block with an open ring.
  for (const place of [0.6, 0.86]) {
    const i = Math.round(place * (line.length - 1)),
      down = line[i + 1]
        .clone()
        .sub(line[i - 1])
        .normalize(),
      across = at(1, 0, 0).projectOnPlane(down).normalize(),
      over = down.clone().cross(across);
    const open = 0.75,
      grip = [
        ...run(open, 2 * Math.PI - open, 26).map((angle): Flat => [0.0104 * Math.cos(angle), 0.0104 * Math.sin(angle)]),
        ...run(2 * Math.PI - open, open, 26).map((angle): Flat => [0.0081 * Math.cos(angle), 0.0081 * Math.sin(angle)]),
      ].map(([a, b]): Flat => [-a, b]);
    joined(parent, 'pipe-clip', m.moulded, (parts) => {
      plate(parts, '', { at: line[i], across, down: over }, grip, [], 0.0165, m.moulded);
      plate(
        parts,
        '',
        { at: line[i].clone().addScaledVector(across, 0.0148), across, down: over },
        rounding(
          [
            [-0.0052, -0.0085],
            [0.0052, -0.0085],
            [0.0052, 0.0085],
            [-0.0052, 0.0085],
          ],
          0.0015,
        ),
        [],
        0.0215,
        m.moulded,
      );
    });
  }
}

// A plate along each side, below the edge of the compartment. A gutter along its foot falls
// forwards to a spout above the pan.
const drainPlate = { x: 0.6832, front: -0.546, rear: -0.897, top: 0.8605 };
const gutter = [
  [-0.897, 0.7795],
  [-0.8, 0.778],
  [-0.69, 0.7725],
  [-0.6, 0.764],
  [-0.546, 0.7605],
];
function plateWithGutter(parent: THREE.Object3D, m: MechanismFinishes) {
  const { x, front, rear, top } = drainPlate,
    sheetOf = 0.002;
  const lines = run(front, rear, 58);
  const edgeAt = (z: number) => 0.698 + 0.0055 * smooth(-0.89, -0.66, z);
  // Lower ahead of its first tab, as drawn.
  const topAt = (z: number) => top - 0.0025 * smooth(-0.6, -0.64, z);
  joined(parent, 'drain-plate', m.coated, (parts) => {
    loft(
      parts,
      '',
      lines.map((z) => {
        const low = profile(gutter, z),
          outer = edgeAt(z);
        const inside: Flat[] = [
          [x, topAt(z)],
          [x, low + 0.0065],
          [x + 0.0013, low + 0.0018],
          [x + 0.0045, low],
          [outer - 0.0035, low],
          [outer - 0.0008, low + 0.0016],
          [outer, low + 0.0062],
        ];
        const back: Flat[] = [
          [outer - sheetOf, low + 0.0062],
          [outer - 0.0027, low + 0.0032],
          [outer - 0.0045, low + sheetOf],
          [x + 0.0055, low + sheetOf],
          [x + 0.003, low + 0.0034],
          [x + sheetOf, low + 0.0072],
          [x + sheetOf, topAt(z)],
        ];
        return [...inside, ...back].map(([a, b]) => at(a, b, z));
      }),
      m.coated,
      { crease: 0.7 },
    );
    // Tabs that hook over the edge of the body: a wide one in front and five narrow ones.
    const side = (z: number, y: number) => ({
      at: at(x + sheetOf / 2, y, z),
      across: at(0, 0, -1),
      down: at(0, -1, 0),
    });
    for (const [z, half, high] of [
      [-0.592, 0.0165, 0.0075],
      [-0.664, 0.0052, 0.0095],
      [-0.718, 0.0052, 0.0095],
      [-0.772, 0.0052, 0.0095],
      [-0.826, 0.0052, 0.0095],
      [-0.879, 0.0052, 0.0095],
    ])
      plate(
        parts,
        '',
        side(z, topAt(z)),
        rounding(
          [
            [-half, -high],
            [half, -high],
            [half, 0.004],
            [-half, 0.004],
          ],
          0.0012,
        ),
        [],
        sheetOf,
        m.coated,
      );
    // A pressed line below its upper edge, and seats for the screws of the rail.
    const bead = lines.map((z) => at(x, topAt(z) - 0.0065, z));
    bar(parts, '', placed(bead, at(-1, 0, 0)), oblong(0.0036, 0.0022, 0.0008, 1), m.coated);
    for (const z of [-0.5525, -0.8875])
      pin(parts, '', at(0.6732, 0.846, z), at(x + 0.0005, 0.846, z), [0.0082, 0.0105], m.coated, 26);
    ring(parts, '', at(x - 0.0002, 0.8, -0.5625), at(1, 0, 0), 0.0105, 0.0013, m.coated);
    // The spout: a tongue with raised sides.
    const tongue = smoothPath(
      [at(0.692, 0.7655, -0.5515), at(0.692, 0.7575, -0.5425), at(0.692, 0.742, -0.5405), at(0.692, 0.7265, -0.543)],
      18,
    );
    bar(
      parts,
      '',
      placed(tongue, at(0, 0.35, -1)),
      (share) => {
        const half = 0.0112 - 0.0035 * smooth(0.55, 1, share),
          wall = 0.0068 * (1 - 0.7 * smooth(0.6, 1, share));
        return [
          [-half, wall],
          [-half, 0],
          [-half + 0.0022, -0.0016],
          [half - 0.0022, -0.0016],
          [half, 0],
          [half, wall],
          [half - 0.0018, wall],
          [half - 0.0018, 0.0012],
          [half - 0.0034, 0.0004],
          [-half + 0.0034, 0.0004],
          [-half + 0.0018, 0.0012],
          [-half + 0.0018, wall],
        ];
      },
      m.coated,
      0.8,
    );
  });
  bolt(parent, at(x, 0.8, -0.5625), at(-1, 0, 0), 0.0058, m.zinc, { length: 0.0085 });
}

// Two hoses empty the gutter below the compartment's double seal.
function sealHose(parent: THREE.Object3D, m: MechanismFinishes) {
  const line = smoothPath(
    [
      at(0.7135, 0.8315, -0.6325),
      at(0.7138, 0.81, -0.6265),
      at(0.7135, 0.775, -0.604),
      at(0.7115, 0.735, -0.567),
      at(0.7065, 0.692, -0.5375),
      at(0.703, 0.64, -0.533),
      at(0.7015, 0.578, -0.536),
    ],
    54,
  );
  joined(parent, 'seal-drain-hose', m.rubber, (parts) => {
    pipe(parts, '', line, 0.0052, m.rubber, { steps: 60, around: 12 });
    const up = line[0].clone().sub(line[2]).normalize();
    const plug = (distance: number) => line[0].clone().addScaledVector(up, distance);
    pin(parts, '', plug(-0.013), plug(0.0008), [0.0066, 0.0074], m.rubber, 22);
    pin(parts, '', plug(0.0008), plug(0.0034), 0.0102, m.rubber, 24);
  });
  const end = line.at(-1)!;
  pin(parent, 'seal-drain-hose-opening', end, end.clone().add(at(0, -0.0004, 0)), 0.0038, m.dark, 16);
  for (const place of [0.42, 0.8]) {
    const i = Math.round(place * (line.length - 1)),
      way = line[i + 1]
        .clone()
        .sub(line[i - 1])
        .normalize();
    joined(parent, 'hose-clip', m.moulded, (parts) => {
      const span = (distance: number) => line[i].clone().addScaledVector(way, distance);
      pin(parts, '', span(-0.0045), span(0.0045), 0.0067, m.moulded, 20);
      bar(
        parts,
        '',
        placed([line[i].clone().add(at(0.004, 0, 0)), line[i].clone().add(at(0.0125, 0, 0))], at(0, 1, 0)),
        oblong(0.0075, 0.0075, 0.002),
        m.moulded,
      );
    });
  }
}

/** Pan, filter, pipe, drain plate and seal hose on each side. */
export function drainage(parent: THREE.Object3D, m: MechanismFinishes) {
  pair(parent, 'drain', (side) => {
    dripPan(side, m);
    filter(side, m);
    drainPipe(side, m);
    plateWithGutter(side, m);
    sealHose(side, m);
  });
}
