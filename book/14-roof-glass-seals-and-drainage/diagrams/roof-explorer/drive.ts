import * as THREE from 'three';
import { group } from '../../../../interactive/models/geometry.ts';
import { smooth } from '../../../../interactive/models/boxster/surfaces.ts';
import type { MechanismFinishes } from './finishes.ts';
import { ballStud } from './frame.ts';
import {
  at,
  ball,
  bar,
  bolt,
  hole,
  oblong,
  pair,
  pin,
  pipe,
  placed,
  plate,
  raised,
  rounding,
  run,
  smoothPath,
  strip,
  truss,
  type Flat,
} from './shapes.ts';

// The roof drive as PET 811-012 draws it, on the car's left. Flat shapes beside the well are
// metres behind and below the axis of the gearbox, as seen from the cabin.
const axis = at(0.602, 0.783, -0.775);
const inwards = at(-1, 0, 0),
  rearwards = at(0, 0, -1),
  downwards = at(0, -1, 0);
const on = ([rear, down]: Flat, lift = 0) => at(axis.x - lift, axis.y - down, axis.z - rear);
const plane = (lift: number) => ({ at: on([0, 0], lift), across: rearwards, down: downwards });
const place = (z: number, y: number): Flat => [axis.z - z, axis.y - y];
const outOf = (x: number) => axis.x - x;

// The two outer corners of the lever, which turns with the gearbox. With the roof closed the
// first is nearly in line with the rod that holds the main bow up.
const lever = { roof: [-0.031, -0.03], cover: [-0.004, 0.056], lift: 0.0345 } satisfies Record<string, Flat | number>;
const inputs = [0.066, 0.0485] satisfies Flat;

function gearbox(parent: THREE.Object3D, m: MechanismFinishes) {
  const round = (radius: number, from: number, to: number, steps: number) =>
    run(from, to, steps).map((angle): Flat => [radius * Math.cos(angle), radius * Math.sin(angle)]);
  // Half round behind, flat with two of its three ears in front.
  const housing: Flat[] = [
    ...round(0.062, -1.72, 1.72, 40),
    [-0.034, 0.0585],
    [-0.0435, 0.053],
    [-0.0475, 0.043],
    [-0.0475, -0.043],
    [-0.0435, -0.053],
    [-0.034, -0.0585],
  ];
  raised(
    parent,
    'gearbox-housing',
    housing,
    [
      [0, -0.017],
      [0, 0.0085],
      [0.0012, 0.0108],
      [0.0032, 0.0116],
    ],
    (x, y, lift) => on([x, y], lift),
    m.cast,
  );
  plate(parent, 'gearbox-back', plane(-0.0155), housing, [], 0.003, m.cast);
  raised(
    parent,
    'gearbox-dome',
    hole(0, 0, 0.0475, 48),
    [
      [0, 0.0112],
      [0.0012, 0.0162],
      [0.0038, 0.0192],
      [0.0085, 0.0206],
    ],
    (x, y, lift) => on([x, y], lift),
    m.cast,
  );
  pin(parent, 'gearbox-hub', on([0, 0], 0.02), on([0, 0], 0.0245), 0.021, m.cast, 36);
  pin(parent, 'gearbox-bush', on([0, 0], 0.0243), on([0, 0], 0.0255), 0.0185, m.bright, 36);
  // The worm lies in a ridge along its lower edge; the flexible shaft enters behind.
  pin(parent, 'gearbox-worm', on([-0.036, inputs[1]]), on([0.052, inputs[1]]), 0.0142, m.cast, 28);
  pin(parent, 'gearbox-input', on([0.05, inputs[1]]), on(inputs), 0.0098, m.cast, 24);
  for (const turn of [-2.5, -1.62, -0.86, -0.2, 0.55, 1.9, 2.62]) {
    const reach = Math.abs(turn) > 2.4 ? 0.0525 : 0.0545;
    bolt(parent, on([reach * Math.cos(turn), reach * Math.sin(turn)], 0.0114), inwards, 0.0036, m.bright, {
      sides: 18,
    });
  }
  // Ears with slots, so that both gearboxes can be set alike.
  const ears: [Flat, Flat, Flat][] = [
    [
      [-0.03, -0.034],
      [-0.066, -0.051],
      [0.0035, -0.0055],
    ],
    [
      [0.03, -0.034],
      [0.056, -0.0665],
      [0.0055, 0.0035],
    ],
    [
      [-0.03, 0.036],
      [-0.063, 0.059],
      [0.0035, 0.0055],
    ],
  ];
  for (const [from, to, [x, y]] of ears) {
    const slot = strip([to[0] - x, to[1] - y], [to[0] + x, to[1] + y], 0.0042);
    plate(parent, 'gearbox-ear', plane(-0.0095), strip(from, to, 0.0135), [slot], 0.0085, m.cast);
    bolt(parent, on(to, -0.005), inwards, 0.0078, m.zinc, { length: 0.0118 });
  }
}

// The black shield between gearbox and lever: flat above, with a lip round its lower edge.
function shield(parent: THREE.Object3D, m: MechanismFinishes) {
  const lift = 0.0275,
    radius = 0.0655,
    lower = run(0.02, Math.PI - 0.02, 40).map((angle): Flat => [radius * Math.cos(angle), radius * Math.sin(angle)]);
  const outline: Flat[] = [
    [0.0685, -0.0345],
    [0.0645, -0.0215],
    ...lower,
    [-0.0645, -0.0215],
    [-0.0685, -0.0345],
    [-0.063, -0.0305],
    [0.063, -0.0305],
  ];
  plate(parent, 'gearbox-shield', plane(lift), outline, [hole(0, 0, 0.0195, 36)], 0.0022, m.moulded);
  bar(
    parent,
    'gearbox-shield-lip',
    placed(
      lower.map((point) => on(point, lift + 0.004)),
      inwards,
    ),
    oblong(0.0022, 0.0105, 0.001),
    m.moulded,
  );
  const ring = (name: string, reach: number, from: number, to: number) =>
    pipe(
      parent,
      name,
      run(from, to, 30).map((angle) => on([reach * Math.cos(angle), reach * Math.sin(angle)], lift + 0.0012)),
      0.0011,
      m.moulded,
      { steps: 60, around: 8 },
    );
  ring('gearbox-shield-ring', 0.0215, 0, 2 * Math.PI);
  for (const reach of [0.0268, 0.0302]) ring('gearbox-shield-mark', reach, -2.7, -0.75);
}

function levers(parent: THREE.Object3D, m: MechanismFinishes) {
  const { roof, cover, lift } = lever;
  // A triangular plate on the gearbox's shaft.
  plate(
    parent,
    'drive-lever',
    plane(lift),
    rounding(
      [
        [-0.0425, -0.0335],
        [-0.0325, -0.0425],
        [-0.02, -0.0385],
        [0.0215, -0.012],
        [0.0225, 0.0095],
        [0.0085, 0.064],
        [-0.004, 0.0695],
        [-0.0155, 0.062],
        [-0.0245, 0.0085],
      ],
      0.0125,
    ),
    [
      hole(...roof, 0.0042),
      hole(-0.0145, -0.0135, 0.0052),
      hole(0.0062, 0.0245, 0.0052),
      hole(-0.0095, 0.0265, 0.0044),
      hole(-0.0012, 0.0395, 0.0048),
      hole(0.0135, 0.004, 0.0036),
    ],
    0.0052,
    m.sheet,
  );
  bolt(parent, on([0, 0], lift + 0.0026), inwards, 0.0108, m.zinc);

  // The slotted rod: its slot travels over a screw on the lever, its ball socket sits on the main bow.
  const flat = lift + 0.0085,
    start = on(roof, flat),
    way = ballStud.clone().sub(start);
  const along = at(0, way.y, way.z).normalize(),
    sideways = along.clone().cross(inwards);
  const slotted = (from: number, to: number, half: number): Flat[] => strip([from, 0], [to, 0], half);
  plate(
    parent,
    'slotted-rod',
    { at: start, across: along, down: sideways },
    slotted(-0.001, 0.0465, 0.0088),
    [slotted(0, 0.036, 0.0034)],
    0.0068,
    m.coated,
  );
  bolt(parent, start.clone().addScaledVector(inwards, 0.0034), inwards, 0.0062, m.zinc, { length: 0.02, sides: 20 });
  const neck = ballStud.clone().addScaledVector(way.clone().normalize(), -0.027);
  const bent = [
    start.clone().addScaledVector(along, 0.044),
    start.clone().addScaledVector(along, 0.058).addScaledVector(inwards, 0.0004),
    start.clone().addScaledVector(along, 0.074).lerp(neck, 0.32),
    neck,
    ballStud.clone().addScaledVector(way.clone().normalize(), -0.012),
  ];
  pipe(parent, 'slotted-rod-end', bent, 0.0043, m.coated, { steps: 50, around: 16 });
  pin(parent, 'rod-socket', neck, ballStud, [0.0062, 0.0074], m.socket, 24);
  ball(parent, 'rod-socket', ballStud, 0.0098, m.socket);
  ball(parent, 'rod-socket', ballStud.clone().addScaledVector(inwards, 0.0035), 0.0086, m.socket);

  // The thick slide rod: from a ball on the lever to a pin on the hinge lever of the cover.
  const low = on(cover, lift + 0.0125),
    high = at(hinge.x, hinge.rod[1], hinge.rod[0]).addScaledVector(inwards, 0.0075),
    rod = (share: number, lifted = 0) =>
      low
        .clone()
        .lerp(high, share)
        .add(at(0, lifted, 0));
  pin(parent, 'slide-rod-stud', on(cover, lift), low, 0.0042, m.zinc);
  ball(parent, 'slide-rod-socket', low, 0.0098, m.coated);
  pin(parent, 'slide-rod-neck', low, rod(0.115), [0.0068, 0.0058], m.coated, 22);
  for (const [from, to, radius, sides] of [
    [0.1, 0.128, 0.0098, 6],
    [0.13, 0.152, 0.0106, 6],
    [0.15, 0.17, 0.0086, 24],
  ])
    pin(parent, 'slide-rod-collar', rod(from), rod(to), radius, m.zinc, sides);
  pin(parent, 'slide-rod-tube', rod(0.165), rod(0.765), 0.0094, m.satin, 30);
  pin(parent, 'slide-rod-tube-end', rod(0.765), rod(0.785), [0.0094, 0.0062], m.satin, 30);
  pipe(parent, 'slide-rod-end', [rod(0.78), rod(0.86), rod(0.93, 0.0045), rod(0.985, 0.0035), high], 0.0043, m.bright, {
    steps: 40,
    around: 16,
  });
  pin(
    parent,
    'slide-rod-pin',
    high.clone().addScaledVector(inwards, 0.005),
    high.clone().addScaledVector(inwards, -0.021),
    0.0044,
    m.bright,
  );
}

// The arms that carry the cover over the folded roof. Both are painted in the colour of the car.
// Their line was measured on a photograph of a half-open roof, except for the front end of the
// guide arm, which stands behind the body there.
const guide = {
  x: 0.6365,
  line: [
    [-0.567, 0.846],
    [-0.58, 0.8155],
    [-0.609, 0.7785],
    [-0.652, 0.7545],
    [-0.7, 0.752],
    [-0.747, 0.7705],
    [-0.79, 0.7995],
    [-0.836, 0.8405],
    [-0.868, 0.869],
    [-0.9, 0.891],
  ] satisfies Flat[],
  pads: [
    [-0.92, 0.9055],
    [-1.14, 0.896],
  ] satisfies Flat[],
  hinge: [-0.836, 0.8405] satisfies Flat,
};
// The rail in which its front end slides, open towards the cabin.
const rail = { from: -0.547, to: -0.893, y: guide.line[0][1], back: 0.673, half: 0.0105, deep: 0.0125 };
const hinge = {
  x: 0.625,
  rod: [-0.998, 0.795] satisfies Flat,
  pivot: [-1.042, 0.782] satisfies Flat,
};

// A channel with a lip along both edges; its lower side is cut back at both ends.
function slideRail(parent: THREE.Object3D, m: MechanismFinishes) {
  const { from, to, y, back, half, deep } = rail,
    sheet = 0.0014,
    lip = 0.0034,
    cut = 0.011;
  const upper: Flat[] = [
    [half - sheet, sheet],
    [half - sheet, deep - sheet],
    [half - lip, deep - sheet],
    [half - lip, deep],
    [half, deep],
    [half, 0],
  ];
  const lower = upper.map(([a, b]): Flat => [-a, b]).reverse();
  const way = (a: number, b: number) => placed([at(back, y, a), at(back, y, b)], inwards);
  bar(parent, 'slide-rail', way(from - cut, to + cut), [...lower, ...upper], m.sheet, 0.4);
  for (const [a, b] of [
    [from, from - cut],
    [to + cut, to],
  ]) {
    bar(parent, 'slide-rail-end', way(a, b), [[-half, 0], [-half, sheet], ...upper], m.sheet, 0.4);
    bolt(parent, at(back - sheet, y - 0.0012, (a + b) / 2), inwards, 0.0044, m.zinc, { length: 0.012, sides: 18 });
  }
}

function coverArms(parent: THREE.Object3D, m: MechanismFinishes, paint: THREE.Material) {
  const flat = (points: readonly Flat[]) => points.map(([z, y]) => place(z, y));
  const eye = (name: string, [z, y]: Flat, from: number, to: number, radius: number, material = paint) =>
    pin(parent, name, at(from, y, z), at(to, y, z), radius, material, 26);

  // Guide arm: an open truss in front, then a broad flange that is bolted to the cover.
  const front = truss(
    flat(guide.line),
    (share) => 0.0105 + 0.0085 * Math.sin(Math.PI * share ** 0.85) - 0.0045 * smooth(0.86, 1, share),
    11,
    [0.065, 0.84],
  );
  const { x } = guide;
  plate(parent, 'guide-arm-truss', plane(outOf(x)), front.outline, front.holes, 0.0115, paint);
  const [first, last] = guide.pads,
    spine = smoothPath(
      [[-0.884, 0.8815], [-0.901, 0.8945], first, [-1.03, 0.8995], last, [-1.153, 0.894]].map(([z, y]) => at(x, y, z)),
      40,
    );
  bar(
    parent,
    'guide-arm-flange',
    placed(spine, at(0, 1, 0)),
    (share) => oblong(0.0115 + 0.0145 * smooth(0, 0.17, share), 0.0052, 0.0022),
    paint,
  );
  bar(
    parent,
    'guide-arm-rib',
    placed(
      spine.map((point) => point.clone().add(at(0, -0.008, 0))),
      at(0, 1, 0),
    ),
    (share) => oblong(0.0052, 0.016 - 0.009 * smooth(0.5, 1, share), 0.0016),
    paint,
  );
  for (const [z, y] of guide.pads) {
    pin(parent, 'guide-arm-pad', at(x, y - 0.0035, z), at(x, y + 0.0035, z), 0.0158, paint, 30);
    pin(parent, 'cover-stud', at(x, y - 0.013, z), at(x, y + 0.006, z), 0.0034, m.zinc, 14);
    bolt(parent, at(x, y - 0.0036, z), at(0, -1, 0), 0.0072, m.zinc, { length: 0.004 });
  }
  // A ball stud at its front end carries the piece that glides in the rail.
  const tip = guide.line[0],
    middle = rail.back - 0.0072;
  eye('guide-arm-eye', tip, x - 0.0075, x + 0.0075, 0.0125);
  eye('guide-ball-stud', tip, x - 0.0095, x - 0.0075, 0.0072, m.zinc);
  eye('guide-ball-stud', tip, x + 0.007, middle, 0.0042, m.bright);
  ball(parent, 'guide-ball-stud', at(middle, tip[1], tip[0]), 0.0062, m.bright);
  plate(
    parent,
    'glide-piece',
    { at: at(middle, tip[1], tip[0]), across: rearwards, down: downwards },
    rounding(
      [
        [-0.0105, -0.0088],
        [0.0105, -0.0088],
        [0.0105, 0.0088],
        [-0.0105, 0.0088],
      ],
      0.0036,
    ),
    [hole(0, 0, 0.0063, 24)],
    0.0086,
    m.socket,
  );
  slideRail(parent, m);

  // Hinge lever: arched, with ribs in its hollow face, from the guide arm to a bracket on the body.
  const { pivot, rod } = hinge;
  const arch = flat([
    guide.hinge,
    [-0.856, 0.8555],
    [-0.89, 0.8665],
    [-0.932, 0.8655],
    [-0.972, 0.8515],
    [-1.01, 0.823],
    pivot,
  ]);
  const ribbed = truss(arch, (share) => 0.0095 + 0.0042 * Math.sin(Math.PI * share), 7, [0.1, 0.88]);
  plate(parent, 'hinge-lever', plane(outOf(hinge.x)), ribbed.outline, ribbed.holes, 0.0098, paint);
  plate(parent, 'hinge-lever-web', plane(outOf(hinge.x)), ribbed.outline, [], 0.0034, paint);
  eye('hinge-lever-eye', guide.hinge, hinge.x - 0.0055, hinge.x + 0.0055, 0.0122);
  eye('hinge-lever-eye', pivot, hinge.x - 0.0055, hinge.x + 0.0055, 0.0118);
  eye('hinge-lever-boss', rod, hinge.x - 0.0055, hinge.x + 0.0055, 0.0102);
  plate(
    parent,
    'hinge-lever-lug',
    plane(outOf(hinge.x)),
    strip(place(...rod), place(-1.0, 0.826), 0.0085),
    [],
    0.0072,
    paint,
  );
  eye('hinge-pin', guide.hinge, hinge.x - 0.0078, x + 0.0098, 0.0044, m.zinc);
  eye('hinge-pin', pivot, hinge.x - 0.0078, x + 0.0105, 0.0052, m.zinc);
  // Securing clips on the inner ends of the pins.
  for (const [z, y] of [guide.hinge, pivot, rod])
    plate(
      parent,
      'securing-clip',
      { ...plane(outOf(hinge.x) + 0.0064), at: at(hinge.x - 0.0064, y, z) },
      oblong(0.0145, 0.0125, 0.002),
      [hole(0, 0, 0.0042)],
      0.0012,
      m.bright,
    );

  // Its bracket on the body, with three fixings.
  const bracket = plane(outOf(0.6465)),
    fixings = flat([
      [-0.983, 0.8165],
      [-0.979, 0.7755],
      [-1.062, 0.8175],
    ]);
  plate(
    parent,
    'hinge-bracket',
    bracket,
    rounding(
      flat([
        [-0.969, 0.83],
        [-1.0, 0.8255],
        [-1.018, 0.812],
        [-1.043, 0.831],
        [-1.076, 0.8315],
        [-1.075, 0.804],
        [-1.062, 0.764],
        [-1.037, 0.752],
        [-1.012, 0.7605],
        [-0.992, 0.7615],
        [-0.964, 0.7615],
        [-0.967, 0.79],
      ]),
      0.012,
    ),
    fixings.map(([a, b]) => hole(a, b, 0.0042)),
    0.0042,
    paint,
  );
  pin(
    parent,
    'hinge-bracket-boss',
    at(0.6455, pivot[1], pivot[0]),
    at(0.6308, pivot[1], pivot[0]),
    [0.0165, 0.0088],
    paint,
    26,
  );
  for (const point of fixings) bolt(parent, on(point, outOf(0.6442)), inwards, 0.0068, m.zinc);
}

/** One gearbox on each side with its lever, its rods and the arms of the compartment cover. */
export function sideDrives(parent: THREE.Object3D, m: MechanismFinishes, paint: THREE.Material) {
  pair(parent, 'side-drive', (side) => {
    gearbox(side, m);
    shield(side, m);
    levers(side, m);
    coverArms(side, m, paint);
  });
}

// One motor with a shaft end on each side, in a bracket at the middle of the well's rear wall.
const motorAt = at(0, 0.79, -1.199);
export function motorAndShafts(parent: THREE.Object3D, m: MechanismFinishes) {
  const root = group('roof-motor', parent);
  const put = (x: number, y: number, z: number) => motorAt.clone().add(at(x, y, z));
  const lengthwise = (from: number, to: number, y = 0, z = 0) => placed([put(from, y, z), put(to, y, z)], at(0, 1, 0));
  bar(
    root,
    'motor-body',
    placed(
      [-0.0425, -0.0415, -0.039, 0, 0.039, 0.0415, 0.0425].map((x) => put(x, 0, 0)),
      at(0, 1, 0),
    ),
    (share) => {
      const thin = share < 0.1 || share > 0.9 ? 0.003 : share < 0.3 || share > 0.7 ? 0.0008 : 0;
      return oblong(0.0455 - thin, 0.0375 - thin, 0.0165);
    },
    m.moulded,
    0.5,
  );
  for (const side of [-1, 1]) {
    const out = (from: number) => side * from;
    bar(root, 'motor-end-plate', lengthwise(out(0.0422), out(0.0482)), oblong(0.0485, 0.0405, 0.015), m.cast);
    pin(root, 'motor-boss', put(out(0.0475), 0, 0), put(out(0.0585), 0, 0), 0.0112, m.cast, 26);
    for (const [y, z] of [
      [0.0125, 0.0165],
      [-0.0125, 0.0165],
      [0, -0.0195],
    ])
      bolt(root, put(out(0.0482), y, z), at(side, 0, 0), 0.0036, m.zinc, { length: 0.004 });
  }
  // Lead with its plug.
  pipe(
    root,
    'motor-lead',
    [put(-0.03, 0.012, 0.021), put(-0.043, 0.013, 0.035), put(-0.07, 0.004, 0.042), put(-0.094, 0.0, 0.0375)],
    0.0021,
    m.rubber,
    { steps: 40, around: 10 },
  );
  bar(root, 'motor-plug', lengthwise(-0.092, -0.109, 0, 0.0375), oblong(0.011, 0.0085, 0.0015), m.moulded, 0.4);

  // Zinc plated bracket: a tray with an ear at each end, open for the shafts, and two feet.
  const sheet = 0.0018,
    ear = rounding(
      [
        [-0.03, 0.028],
        [-0.03, -0.0205],
        [-0.0115, -0.0205],
        [-0.0085, 0.0],
        [-0.005, 0.0075],
        [0.005, 0.0075],
        [0.0085, 0.0],
        [0.0115, -0.0205],
        [0.03, -0.0205],
        [0.03, 0.028],
      ],
      0.005,
    );
  for (const side of [-1, 1])
    plate(
      root,
      'motor-bracket-ear',
      { at: put(side * 0.0655, 0, 0), across: rearwards, down: downwards },
      ear,
      [],
      sheet,
      m.sheet,
    );
  bar(root, 'motor-bracket', lengthwise(-0.0655, 0.0655, -0.0272), oblong(0.06, sheet, 0.0006), m.sheet);
  plate(
    root,
    'motor-bracket-back',
    { at: put(0, 0, -0.0302), across: at(1, 0, 0), down: downwards },
    rounding(
      [
        [-0.0655, 0.0285],
        [-0.0655, -0.012],
        [-0.04, -0.018],
        [-0.036, -0.041],
        [0.018, -0.041],
        [0.024, -0.018],
        [0.0655, -0.012],
        [0.0655, 0.0285],
      ],
      0.006,
    ),
    [hole(-0.026, -0.031, 0.0035), hole(0.008, -0.031, 0.0035), hole(-0.026, -0.017, 0.0028)],
    sheet,
    m.sheet,
  );
  for (const x of [-0.048, 0.048]) {
    plate(
      root,
      'motor-bracket-foot',
      { at: put(x, 0.0275, 0.0305).setY(motorAt.y - 0.0275), across: at(1, 0, 0), down: downwards },
      rounding(
        [
          [-0.014, -0.001],
          [0.014, -0.001],
          [0.012, 0.024],
          [0.004, 0.024],
          [0.004, 0.012],
          [-0.004, 0.012],
          [-0.004, 0.024],
          [-0.012, 0.024],
        ],
        0.004,
      ),
      [],
      sheet,
      m.sheet,
    );
    bolt(root, put(x, -0.0388, 0.0314), at(0, 0, 1), 0.0062, m.zinc);
  }

  // Moulded cap over its top and rear, with ridges.
  const cap = (grown: number): Flat[] => {
    // Outside and back along the inside, the shoulders well rounded.
    const face = (inset: number) =>
      rounding(
        [
          [-0.0265 + inset, -0.02],
          [-0.0265 + inset, 0.0225 - inset],
          [0.024 - inset, 0.0225 - inset],
          [0.024 - inset, 0.004],
        ],
        0.0105 - inset,
      ).slice(6, 18);
    return [
      [-0.0265 - grown, -0.02],
      ...face(-grown),
      [0.024 + grown, 0.004],
      [0.0222, 0.004],
      ...face(0.0018).reverse(),
      [-0.0247, -0.02],
    ];
  };
  // Its ends and those of the ridges are rounded off as well.
  const ridge = (from: number, to: number, height: number, soft: number) => {
    const places = [from, from + soft * 0.3, from + soft, to - soft, to - soft * 0.3, to];
    const sizes = [0, 0.7, 1, 1, 0.7, 0];
    return [
      places.flatMap((x) => lengthwise(x, x + 1e-5).slice(0, 1)),
      (share: number) => cap(height * sizes[Math.round(share * 5)] - (height ? 0.0002 : 0)),
    ] as const;
  };
  bar(root, 'motor-cap', lengthwise(-0.0625, 0.0625), cap(0), m.moulded, 0.5);
  for (const x of [-0.046, -0.0155, 0.0155, 0.046])
    bar(root, 'motor-cap-ridge', ...ridge(x - 0.0066, x + 0.0066, 0.0026, 0.0024), m.moulded, 0.5);

  // Flexible shafts along the rear wall and forwards over the wheel housings to the gearboxes.
  pair(root, 'flexible-shaft', (side) => {
    const entry = on(inputs),
      out = put(0.0585, 0, 0);
    const path = [
      out,
      out.clone().add(at(0.03, 0, 0)),
      at(0.19, 0.786, -1.207),
      at(0.33, 0.794, -1.199),
      at(0.445, 0.816, -1.17),
      at(0.535, 0.8215, -1.118),
      at(0.586, 0.8195, -1.058),
      at(0.5965, 0.8165, -1.0),
      // Outside the slide rod and down to the gearbox.
      at(0.6025, 0.8065, -0.957),
      at(0.609, 0.7895, -0.931),
      at(0.6115, 0.7665, -0.9095),
      at(0.608, 0.7462, -0.888),
      entry.clone().add(at(0, 0, -0.0285)),
      entry,
    ];
    pipe(side, 'flexible-shaft', path, 0.0057, m.sheath, { steps: 110, around: 12 });
    for (const [from, to] of [
      [out, out.clone().add(at(0.026, 0, 0))],
      [entry, entry.clone().add(at(0, 0, -0.026))],
    ]) {
      const share = (t: number) => from.clone().lerp(to, t);
      pin(side, 'shaft-ferrule', from, share(0.72), 0.0084, m.zinc, 24);
      pin(side, 'shaft-ferrule', share(0.7), to, [0.0084, 0.0066], m.zinc, 24);
      pin(side, 'shaft-collar', share(0.12), share(0.3), 0.0104, m.zinc, 24);
    }
    // Spring clip that holds the shaft in the motor.
    const clip = out.clone().add(at(0.0062, 0, 0));
    bar(
      side,
      'spring-clip',
      placed(
        [
          [0.0125, -0.0085],
          [0.0125, 0.012],
          [0.0085, 0.0155],
          [-0.0085, 0.0155],
          [-0.0125, 0.012],
          [-0.0125, -0.0085],
        ].map(([z, y]) => clip.clone().add(at(0, y, z))),
        at(1, 0, 0),
      ),
      oblong(0.0014, 0.0085, 0.0005),
      m.bright,
      0.4,
    );
  });
}
