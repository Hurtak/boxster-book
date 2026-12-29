import * as THREE from 'three';
import { ribbon } from '../../../../interactive/models/boxster/badges.ts';
import { stripFrame } from '../../../../interactive/models/boxster/roof.ts';
import { stripEdges, stripJoint } from '../../../../interactive/models/boxster/roof-shape.ts';
import { sdf } from '../../../../interactive/models/boxster/shell.ts';
import { profile, sheet, smooth, strap } from '../../../../interactive/models/boxster/surfaces.ts';
import { group, mesh } from '../../../../interactive/models/geometry.ts';
import type { MechanismFinishes } from './finishes.ts';
import {
  at,
  ball,
  bar,
  bolt,
  grown,
  hole,
  joined,
  mirror,
  oblong,
  pair,
  pin,
  pipe,
  placed,
  plate,
  raised,
  rounding,
  rowBehind,
  run,
  smoothPath,
  starScrew,
  under,
  type Flat,
  type Place,
} from './shapes.ts';

// The folding frame as PET 811-000 and 811-005 draw it, laid out below the measured cloth.
// Distances along the front frame are metres across the car and behind its front edge.
// Steps that are finer around the given places.
function steps(from: number, to: number, fine: readonly number[], coarse = 0.012, close = 0.0024) {
  const list = [from];
  while (list.at(-1)! < to) {
    const here = list.at(-1)!;
    list.push(Math.min(to, here + (fine.some((place) => Math.abs(place - here) < 0.009) ? close : coarse)));
  }
  return list;
}
// Columns of the net stand 13.55 cm apart between the seams.
const columnOf = (x: number) =>
  Math.abs(x) <= 0.542 ? x / 0.1355 : Math.sign(x) * (4 + (Math.abs(x) - 0.542) / 0.036);
const below = (x: number, behind: number, depth: number) => under(rowBehind(behind), columnOf(x), depth).at;

const frameSide = 0.554,
  tail = { from: 0.181, to: 0.262 };
// Two wide recesses, as on the upper face of the casting.
const castingRecess = sdf.roundedBox(0.268, 0.105, 0.214, 0.052, 0.024);
const casting = (x: number, behind: number) =>
  0.0036 +
  0.0125 * smooth(0.001, -0.011, castingRecess(Math.abs(x), behind)) +
  0.009 * smooth(tail.from - 0.004, tail.from + 0.004, behind) -
  0.004 * smooth(tail.from, tail.to, behind);
// The cover towards the cabin has a recess for a hand on each side of the latch.
const coverProfile = [
  [0.006, 0.0118],
  [0.0195, 0.0145],
  [0.0245, 0.016],
  [0.0275, 0.0215],
  [0.0305, 0.0262],
  [0.036, 0.0284],
  [0.05, 0.0305],
  [0.065, 0.032],
  [0.1, 0.0337],
  [0.135, 0.0322],
  [0.158, 0.0285],
  [0.17, 0.0235],
  [0.1745, 0.0135],
];
const grip = { x: 0.206, behind: 0.083, halfX: 0.0525, halfY: 0.0165 };
const handRecess = sdf.roundedBox(grip.x, grip.behind, grip.halfX, grip.halfY, 0.0163);
// The latch handle as photographs show it from below: half its outline, from the front edge back.
const handlePoints = [
  [0, 0.0113],
  [0.0125, 0.0118],
  [0.0247, 0.0138],
  [0.0355, 0.0177],
  [0.043, 0.0246],
  [0.0497, 0.0321],
  [0.0551, 0.0398],
  [0.0588, 0.0486],
  [0.0574, 0.0613],
  [0.0512, 0.0715],
  [0.0438, 0.0815],
  [0.0381, 0.089],
  [0.0341, 0.0965],
  [0.0328, 0.104],
  [0.0325, 0.13],
  [0.0322, 0.162],
  [0.0318, 0.1702],
  [0.0288, 0.1728],
  [0, 0.1734],
];
const handleSide = smoothPath(
  handlePoints.map(([x, behind]) => at(x, behind, 0)),
  88,
).map(({ x, y }): Flat => [x, y]);
const handleOutline: Flat[] = [
  ...handleSide,
  ...handleSide
    .slice(1, -1)
    .reverse()
    .map(([x, behind]): Flat => [-x, behind]),
];
// How far its face lies below the cloth, and how much the cover swells beside it.
const handleDepth = [
  [0.0113, 0.0325],
  [0.025, 0.035],
  [0.049, 0.0395],
  [0.075, 0.0435],
  [0.1, 0.047],
  [0.135, 0.048],
  [0.155, 0.0464],
  [0.166, 0.043],
  [0.1734, 0.037],
];
const swelling = [
  [0.028, 0],
  [0.045, 0.0035],
  [0.07, 0.0085],
  [0.095, 0.012],
  [0.12, 0.0142],
  [0.15, 0.0158],
  [0.1738, 0.0165],
  // Its rear edge turns up to the lining.
  [0.1749, 0.0015],
];
// Half its width by the distance from the front edge, along the sides and on past the rounded end.
const handleHalf = [...handlePoints.slice(4, 15).map(([x, behind]) => [behind, x]), [0.18, 0.032]];
function besideHandle(x: number, behind: number) {
  const half = profile(handleHalf, behind),
    slope = (profile(handleHalf, behind + 0.002) - profile(handleHalf, behind - 0.002)) / 0.004;
  return (Math.abs(x) - half) / Math.hypot(1, slope);
}
// A plate with the nose that centres the roof is let into the cover near each end.
const centring = { x: 0.484, behind: 0.0405, halfX: 0.0425, halfY: 0.018 };
const centringPlate = sdf.roundedBox(
  centring.x,
  centring.behind,
  centring.halfX - 0.0015,
  centring.halfY - 0.0015,
  0.003,
);
function cover(x: number, behind: number) {
  const deep =
    profile(coverProfile, behind) -
    0.0145 * smooth(0.0005, -0.0075, handRecess(Math.abs(x), behind)) -
    0.0055 * smooth(0, -0.0024, centringPlate(Math.abs(x), behind)) +
    profile(swelling, behind) * (1 - smooth(0.002, 0.034, besideHandle(x, behind)));
  // Its ends run up to the casting beside the side rails.
  return deep + (0.0065 - deep) * smooth(0.525, frameSide, Math.abs(x));
}

function frontFrame(parent: THREE.Object3D, m: MechanismFinishes) {
  const root = group('front-frame', parent);
  const surface = (
    parts: THREE.Object3D,
    name: string,
    columns: number,
    column: (i: number, behind: number) => number,
    rows: readonly number[],
    depth: (x: number, behind: number) => number,
    material: THREE.Material,
  ) =>
    sheet(
      parts,
      name,
      (u, v) => {
        const behind = rows[Math.round(v * (rows.length - 1))],
          x = column(Math.round(u * columns), behind);
        return below(x, behind, depth(x, behind)).toArray();
      },
      columns,
      rows.length - 1,
      material,
    );
  const wide = steps(-frameSide, frameSide, [-0.48, -0.056, 0.056, 0.48]);
  surface(
    root,
    'front-frame-casting',
    wide.length - 1,
    (i) => wide[i],
    steps(0.004, tail.to, [0.058, 0.152, tail.from]),
    casting,
    m.coated,
  );
  joined(root, 'front-frame-cover', m.satin, (parts) => {
    // In the middle it is cut out for the handle, and its columns follow that edge.
    const cut = grown(handleOutline, 0.0019),
      side = cut.slice(0, handleSide.length),
      start = (behind: number) => {
        const i = side.findIndex(([, b]) => b >= behind);
        if (i < 1) return i ? side.at(-4)![0] : 0;
        const [a, b] = [side[i - 1], side[i]];
        return a[0] + ((b[0] - a[0]) * (behind - a[1])) / (b[1] - a[1]);
      };
    const near = 20,
      middle = 0.125,
      far = steps(middle, frameSide, [0.154, 0.258, 0.445, 0.523]),
      rows = [...steps(0.006, 0.1738, [0.0245, 0.033, 0.056, 0.072, 0.095, 0.17], 0.006, 0.0022), 0.1749];
    pair(parts, 'half', (side) =>
      surface(
        side,
        '',
        near + far.length - 1,
        (i, behind) => (i < near ? start(behind) + ((middle - start(behind)) * i) / near : far[i - near]),
        rows,
        cover,
        m.satin,
      ),
    );
    // A lip goes up from that edge.
    const lip = [
      [0, 0],
      [0.0004, 0.0014],
      [0.0004, 0.0115],
    ].map(([inwards, up]) =>
      grown(cut, -inwards)
        .filter(([, behind]) => behind < rows.at(-1)!)
        .map(([x, behind]) => below(x, behind, cover(x, behind) - up).toArray()),
    );
    const last = lip[0].length - 1;
    sheet(parts, '', (u, v) => lip[Math.round(v * 2)][Math.round(u * last)], last, 2, m.satin);
  });

  // Ribs carry the cloth on the thin tail of the casting.
  const rib = (name: string, places: Place[], height = 0.0092) =>
    bar(
      root,
      name,
      places,
      [
        [-0.0014, -height],
        [0.0014, -height],
        [0.001, 0],
        [-0.001, 0],
      ],
      m.coated,
    );
  const across = (behind: number) =>
    run(-frameSide, frameSide, 48).map((x) => under(rowBehind(behind), columnOf(x), 0.0034));
  rib('front-frame-rib-middle', across(0.221));
  rib('front-frame-rib-end', across(tail.to), 0.007);
  for (const x of run(-0.52, 0.52, 11)) {
    const points = run(tail.from + 0.001, tail.to, 6).map((behind) => below(x, behind, 0.0034));
    rib('front-frame-rib', placed(points, under(1.2, columnOf(x), 0).out));
  }
  pair(root, 'front-frame-end', (end) => frontFrameEnd(end, m));
}
function frontFrameEnd(parent: THREE.Object3D, m: MechanismFinishes) {
  // At the corners both parts run on to the side rails, below the turned-down cloth.
  const corner = (name: string, depth: (out: number, behind: number) => number, material: THREE.Material) =>
    sheet(
      parent,
      name,
      (u, v) => {
        const out = smooth(0, 1, u) * 0.5 + u * 0.5,
          behind = 0.004 + v * (0.178 - 0.05 * out);
        return under(rowBehind(behind), columnOf(frameSide - 0.006) + 2.45 * out, depth(out, behind)).at.toArray();
      },
      18,
      24,
      material,
    );
  corner('front-frame-corner', (_, behind) => 0.0036 + 0.004 * smooth(0.15, 0.18, behind), m.coated);
  corner('front-frame-corner-cover', (out, behind) => 0.0075 + 0.012 * out * smooth(0, 0.05, behind), m.satin);
  // Screws along the front lip, and holes at the end of the tail.
  for (const x of [0.085, 0.25, 0.42]) {
    const place = under(rowBehind(0.0225), columnOf(x), 0.0047);
    bolt(parent, place.at, place.out, 0.0032, m.zinc, { length: 0.002, sides: 20 });
  }
  for (const [x, behind] of [
    [0.512, 0.176],
    [0.535, 0.176],
    [0.535, 0.206],
  ]) {
    const { at: point, out } = under(rowBehind(behind), columnOf(x), 0.0037);
    pin(parent, 'front-frame-hole', point.clone(), point.clone().addScaledVector(out, 0.0006), 0.0036, m.dark);
  }
  // The block to which the side member and its rod are joined.
  raised(
    parent,
    'front-frame-block',
    rounding(
      [
        [0.497, 0.16],
        [0.549, 0.16],
        [0.549, 0.222],
        [0.52, 0.222],
        [0.497, 0.206],
      ],
      0.008,
    ),
    [
      [0, 0],
      [0, 0.0088],
      [0.0009, 0.0103],
      [0.0022, 0.0108],
    ],
    (x, behind, lift) => below(x, behind, 0.0145 - lift),
    m.coated,
  );
  // A moulded plate with two scoops for its screws. The nose between them enters a pocket in the
  // windscreen header and centres the roof.
  const inwards = (x: number, behind: number, lift: number) =>
    below(x, behind, profile(coverProfile, Math.max(0.0335, behind)) + lift);
  const across = (x: number) => centring.x + x;
  const scoop = (side: number): Flat[] =>
    (
      [
        [0.0104, 0.0295],
        [0.0106, 0.0385],
        [0.0145, 0.0462],
        [0.0215, 0.0489],
        [0.0295, 0.0466],
        [0.0345, 0.0385],
        [0.0354, 0.0295],
      ] as const
    ).map(([x, behind]) => [across(side * x), behind]);
  raised(
    parent,
    'centring-plate',
    rounding(
      [
        [across(-0.0395), 0.0295],
        ...scoop(-1).reverse(),
        ...scoop(1),
        [across(0.0395), 0.0295],
        [across(centring.halfX), 0.044],
        [across(centring.halfX), centring.behind + centring.halfY],
        [across(-centring.halfX), centring.behind + centring.halfY],
        [across(-centring.halfX), 0.044],
      ],
      0.0028,
    ),
    [
      [0, -0.006],
      [0, 0.0008],
      [0.0005, 0.0016],
      [0.0011, 0.0019],
    ],
    inwards,
    m.satin,
    0.012,
  );
  for (const x of [-0.0232, 0.0232]) {
    const place = under(rowBehind(0.0385), columnOf(across(x)), 0);
    starScrew(parent, inwards(across(x), 0.0385, -0.0053), place.out.clone().negate(), 0.0052, {
      metal: m.coated,
      dark: m.dark,
    });
  }
  // [behind the front edge, middle below the cloth, height, width]
  const nose = [
    [0.0488, 0.0305, 0.0052, 0.0165],
    [0.0462, 0.0296, 0.0104, 0.0196],
    [0.0395, 0.0281, 0.0142, 0.0205],
    [0.0285, 0.0266, 0.0142, 0.0205],
    [0.014, 0.0254, 0.0125, 0.0202],
    [0.0065, 0.025, 0.0116, 0.0196],
    [0.0042, 0.025, 0.0098, 0.0178],
    [0.0032, 0.025, 0.0068, 0.014],
  ];
  bar(
    parent,
    'centring-nose',
    placed(
      nose.map(([behind, depth]) => below(centring.x, behind, depth)),
      under(rowBehind(0.02), columnOf(centring.x), 0).out,
    ),
    (share) => {
      const [, , height, width] = nose[Math.round(share * (nose.length - 1))];
      return oblong(width, height, Math.min(0.0032, height * 0.45));
    },
    m.satin,
    0.5,
  );
}

// The latch in the middle: a satin silver handle with a black button, and the hook it draws in.
function latch(parent: THREE.Object3D, m: MechanismFinishes) {
  const root = group('front-latch', parent);
  const on = (x: number, behind: number, lift: number) => below(x, behind, profile(handleDepth, behind) + lift);
  raised(
    root,
    'latch-handle',
    handleOutline,
    [
      [0, -0.0115],
      [0, -0.0032],
      [0.0006, -0.0014],
      [0.0018, -0.0003],
      [0.0034, 0],
    ],
    on,
    m.silver,
    0.009,
  );
  // A rounded triangle, its point towards the tail of the handle.
  const half = smoothPath(
    [
      [0, 0.0344],
      [0.0125, 0.0346],
      [0.0225, 0.0357],
      [0.0309, 0.0388],
      [0.036, 0.0419],
      [0.0397, 0.0457],
      [0.0412, 0.05],
      [0.0404, 0.0555],
      [0.0371, 0.0605],
      [0.0309, 0.0665],
      [0.0252, 0.0725],
      [0.0175, 0.0785],
      [0.0108, 0.083],
      [0.0052, 0.0862],
      [0, 0.0874],
    ].map(([x, behind]) => at(x, behind, 0)),
    44,
  ).map(({ x, y }): Flat => [x, y]);
  const button: Flat[] = [
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map(([x, behind]): Flat => [-x, behind]),
  ];
  raised(
    root,
    'latch-button-gap',
    grown(button, 0.0017),
    [
      [0, 0.00015],
      [0.0004, 0.0003],
    ],
    on,
    m.dark,
    0.012,
  );
  raised(
    root,
    'latch-button',
    button,
    [
      [0, 0.0002],
      [0, 0.0011],
      [0.0009, 0.0019],
      [0.0032, 0.0022],
    ],
    on,
    m.satin,
    0.012,
  );
  // The word on it, to be read from the seats.
  const size = 0.0039,
    word = ribbon(
      press().map((stroke) => stroke.map(([a, b]) => [a * size, b * size])),
      0.00122,
    ),
    places = word.getAttribute('position');
  for (let i = 0; i < places.count; i++)
    places.setXYZ(i, ...on(0.0109 - places.getX(i), 0.0452 + places.getY(i), 0.0024).toArray());
  word.computeVertexNormals();
  mesh(root, word, m.lettering).name = 'latch-lettering';
  // The hook goes straight forwards from its front edge into the opening in the header.
  const hook = smoothPath(
    [
      at(0, 1.2106, 0.176),
      at(0, 1.2094, 0.1925),
      at(0, 1.206, 0.2015),
      at(0, 1.2012, 0.2095),
      at(0, 1.1985, 0.217),
      at(0, 1.1995, 0.2232),
      at(0, 1.2042, 0.2252),
    ],
    26,
  );
  bar(root, 'latch-hook', placed(hook, at(0, 1, -0.35)), oblong(0.0118, 0.0046, 0.0016), m.coated, 0.5);
}
// The letters of the word on the button, one unit high: the way to the next one, and their strokes.
const p = [1.29, '0,-.48 0,1 | 0,.84 .22,.98 .5,.95 .68,.74 .7,.5 .66,.24 .48,.04 .22,.02 0,.16'] as const,
  r = [0.88, '0,0 0,1 | 0,.68 .16,.9 .42,.97'] as const,
  e = [1.22, '.02,.5 .68,.5 .62,.84 .36,.98 .1,.86 0,.5 .1,.14 .38,.02 .64,.14'] as const,
  s = [1.07, '.55,.82 .3,.98 .05,.84 .08,.62 .5,.4 .56,.18 .32,.02 .02,.17'] as const;
function press() {
  let from = 0;
  return [p, r, e, s, s].flatMap(([advance, strokes]) => {
    const start = from;
    from += advance;
    return strokes.split(' | ').map((stroke) =>
      stroke.split(' ').map((pair): [number, number] => {
        const [x, y] = pair.split(',').map(Number);
        return [start + x, y];
      }),
    );
  });
}

/** The side strip as seen square to it: its upper edge, the way down its face and its width. */
export function railAt(share: number) {
  const { upper, normal } = stripFrame(share, share);
  const nearest = run(Math.max(0, share - 0.12), Math.min(1, share + 0.12), 48)
    .map((s) => stripEdges(s).lower)
    .reduce((best, point) => (point.distanceTo(upper) < best.distanceTo(upper) ? point : best));
  const down = nearest.sub(upper);
  return { at: upper, width: down.length(), across: down.projectOnPlane(normal).normalize(), out: normal };
}
/** A bar beside the left side strip. Its section goes by the strip's width there. */
export function besideStrip(
  parent: THREE.Object3D,
  name: string,
  [from, to]: readonly [number, number],
  section: (width: number, share: number) => readonly Flat[],
  material: THREE.Material,
  steps = 40,
) {
  const places = run(from, to, steps).map((share) => ({ share, ...railAt(share) }));
  return bar(
    parent,
    name,
    places,
    (way) => {
      const { width, share } = places[Math.round(way * steps)];
      return section(width, share);
    },
    material,
    0.7,
  );
}
// Rounded cover over a side member: under the strip, round the seal below it and up to the lining.
const railDepth = (share: number) => (0.046 - 0.014 * smooth(0.8, 1, share)) / 0.046;
const railSection =
  (grown = 0) =>
  (width: number, share: number): Flat[] => {
    const deep = railDepth(share),
      g = grown;
    return [
      [0.004 - g, -0.0072],
      [width * 0.5, -0.0075],
      [width - 0.002, -0.0072],
      [width + 0.0028 + g, -0.0115 * deep],
      [width + 0.0034 + g, -0.022 * deep],
      [width - 0.0004 + g, -0.035 * deep],
      [width - 0.0095, (-0.045 - g) * deep],
      [width * 0.45 - 0.002, (-0.048 - g) * deep],
      [0.0045 - g, (-0.0395 - g) * deep],
      [0.001 - g, -0.022 * deep],
    ];
  };

/** Where the headlining ends on that cover: on its face in front, further back at the corner next to the cloth. */
export function railCover(share: number, lift: number) {
  const { at: edge, width, across, out } = railAt(share),
    back = smooth(0.2, 0.45, share);
  return edge
    .addScaledVector(across, (width * 0.45 - 0.002) * (1 - back) + 0.007 * back)
    .addScaledVector(out, -(0.048 - 0.0043 * back) * railDepth(share) - lift);
}

// Joints between the parts of the frame on the car's left.
const joint = {
  leg: at(0.578, 1.0985, -0.5735),
  foot: at(0.652, 0.812, -0.66),
  boss: at(0.667, 0.892, -0.516),
};
const outwards = at(1, 0, 0),
  inwards = at(-1, 0, 0);

function sideMember(parent: THREE.Object3D, m: MechanismFinishes) {
  const { upper, lower } = stripJoint,
    middle = (upper + lower) / 2;
  besideStrip(parent, 'side-rail-front', [0.025, middle - 0.012], railSection(), m.satin);
  besideStrip(parent, 'side-rail-joint', [middle - 0.03, middle + 0.026], railSection(0.0014), m.coated, 8);
  besideStrip(parent, 'side-rail-rear', [middle + 0.012, 0.93], railSection(), m.satin, 48);
  // The member ends in a round boss beside the belt line.
  const on = (lift: number) => joint.boss.clone().addScaledVector(outwards, lift);
  pin(parent, 'side-member-boss', on(-0.03), on(0.006), 0.0185, m.coated, 30);
  bolt(parent, on(0.0062), outwards, 0.0085, m.zinc);
  bolt(parent, on(-0.0302), inwards, 0.0085, m.zinc);
}

// The main bow and, on its leg, the plate that carries the other bows.
const legDown = joint.foot.clone().sub(joint.leg).normalize(),
  legAcross = at(0, 0, -1).projectOnPlane(legDown).normalize(),
  legInwards = legAcross.clone().cross(legDown).normalize();
const onLeg = (across: number, down: number, lift = 0) =>
  joint.leg.clone().addScaledVector(legAcross, across).addScaledVector(legDown, down).addScaledVector(legInwards, lift);
const pivots = {
  roofArch: [0.03, 0.128],
  rearArch: [0.034, 0.178],
  link: [-0.027, 0.224],
  stud: [0.008, 0.236],
} satisfies Record<string, Flat>;
/** The ball on the main bow's left leg that the slotted rod from the gearbox moves. */
export const ballStud = onLeg(...pivots.stud, 0.0165);

function mainBow(parent: THREE.Object3D, m: MechanismFinishes) {
  const root = group('main-bow', parent);
  const half = [
    ...run(0, 4.45, 14).map((column) => under(7, column, 0.0168 + 0.0022 * smooth(3.4, 4.4, column)).at),
    joint.leg.clone().add(at(-0.005, 0.012, 0.002)),
    onLeg(0, 0.035),
  ];
  pipe(
    root,
    'main-bow-tube',
    [
      ...half
        .slice(1)
        .reverse()
        .map((point) => mirror(point, -1)),
      ...half,
    ],
    0.0115,
    m.coated,
    { steps: 200, around: 18 },
  );
  pair(root, 'main-bow-leg', (leg) => mainBowLeg(leg, m));
}
function mainBowLeg(parent: THREE.Object3D, m: MechanismFinishes) {
  const outline = rounding(
    [
      [-0.016, 0.004],
      [0.016, 0.004],
      [0.0175, 0.075],
      [0.023, 0.108],
      [0.041, 0.112],
      [0.043, 0.137],
      [0.028, 0.155],
      [0.045, 0.165],
      [0.047, 0.19],
      [0.026, 0.202],
      [0.022, 0.25],
      [0.0225, 0.322],
      [0.0085, 0.322],
      [0.0085, 0.277],
      [-0.0085, 0.277],
      [-0.0085, 0.322],
      [-0.0225, 0.322],
      [-0.0225, 0.25],
      [-0.039, 0.236],
      [-0.038, 0.212],
      [-0.021, 0.2],
      [-0.024, 0.16],
      [-0.024, 0.115],
      [-0.017, 0.085],
    ],
    0.008,
  );
  const holes = [
    hole(0, 0.052, 0.0058),
    hole(0.003, 0.088, 0.0045),
    hole(-0.011, 0.122, 0.0052),
    hole(0.0085, 0.124, 0.0042),
    hole(...pivots.roofArch, 0.0042),
    hole(-0.012, 0.147, 0.004),
    hole(0.006, 0.15, 0.0045),
    hole(-0.004, 0.176, 0.006),
    hole(0.0145, 0.178, 0.0036),
    hole(...pivots.rearArch, 0.0042),
    hole(...pivots.link, 0.0048),
    rounding(
      [
        [-0.008, 0.198],
        [0.008, 0.198],
        [0.008, 0.221],
        [-0.008, 0.221],
      ],
      0.004,
    ),
    hole(...pivots.stud, 0.004),
    hole(-0.0155, 0.306, 0.0045),
    hole(0.0155, 0.306, 0.0045),
  ];
  const plane = { at: onLeg(0, 0), across: legAcross, down: legDown };
  plate(parent, 'main-bow-plate', plane, outline, holes, 0.0075, m.coated);
  // Its long edges are turned up.
  for (const edge of [-1, 1]) {
    const flange = run(0.012, 0.1, 6).map((v) => onLeg(edge * (0.0158 + 0.0018 * smooth(0.06, 0.1, v)), v));
    bar(parent, 'main-bow-flange', placed(flange, legInwards), oblong(0.0032, 0.02, 0.0012), m.coated);
  }
  // Collar where the tube enters the plate, with an ear for the lining.
  bar(
    parent,
    'main-bow-collar',
    placed([onLeg(0, 0.004), onLeg(0, 0.03)], legInwards),
    oblong(0.034, 0.027, 0.0125),
    m.coated,
  );
  plate(
    parent,
    'main-bow-ear',
    { ...plane, at: onLeg(0, 0.012) },
    rounding(
      [
        [-0.015, -0.007],
        [-0.036, -0.004],
        [-0.036, 0.006],
        [-0.015, 0.009],
      ],
      0.004,
    ),
    [hole(-0.029, 0.001, 0.0024)],
    0.0025,
    m.coated,
  );
  for (const [x, y, radius] of [
    [...pivots.roofArch, 0.0062],
    [...pivots.rearArch, 0.0062],
    [-0.012, 0.147, 0.0056],
    [...pivots.link, 0.0062],
  ])
    bolt(parent, onLeg(x, y, 0.0045), legInwards, radius, m.zinc);
  // Ball stud for the slotted rod from the side gearbox, with its nut on the outer face.
  pin(parent, 'ball-stud', onLeg(...pivots.stud, 0.003), ballStud, 0.0036, m.zinc);
  ball(parent, 'ball-stud', ballStud, 0.0062, m.bright);
  bolt(parent, onLeg(...pivots.stud, -0.004), legInwards.clone().negate(), 0.0062, m.zinc);
}

// Both arches: a wide middle, and slim ends that swing down to their pivots on the main bow.
function arches(parent: THREE.Object3D, m: MechanismFinishes) {
  const root = group('bows', parent);
  const arch = (
    name: string,
    row: number,
    depth: number,
    reach: number,
    end: readonly THREE.Vector3[],
    middle: readonly Flat[],
    slim: readonly Flat[],
  ) => {
    bar(
      root,
      name,
      run(-reach, reach, 64).map((column) => under(row, column, depth)),
      middle,
      m.coated,
    );
    const start = under(row, reach - 0.12, depth),
      points = smoothPath([under(row, reach - 0.5, depth).at, start.at, ...end], 34);
    const facing = points.map((_, i) => start.out.clone().lerp(at(1, 0.25, 0), smooth(0, 0.55, i / 34)));
    pair(root, `${name}-end`, (side) => bar(side, `${name}-end`, placed(points, facing), slim, m.coated));
  };
  arch(
    'roof-arch',
    8.02,
    0.0095,
    3.1,
    [
      under(8, 3.9, 0.014).at,
      at(0.532, 1.108, -0.667),
      at(0.578, 1.052, -0.656),
      onLeg(...pivots.roofArch).add(at(0.009, 0, 0)),
    ],
    [
      [-0.015, -0.004],
      [0.015, -0.004],
      [0.015, 0],
      [0.007, 0.0016],
      [-0.007, 0.0016],
      [-0.015, 0],
    ],
    oblong(0.0125, 0.0055, 0.0026),
  );
  arch(
    'rear-arch',
    9,
    0.0105,
    4.15,
    [
      at(0.497, 1.106, -0.743),
      at(0.541, 1.052, -0.731),
      at(0.578, 1.0, -0.702),
      onLeg(...pivots.rearArch).add(at(0.009, 0.002, -0.002)),
    ],
    // A channel that is open towards the cabin.
    [
      [-0.021, -0.0045],
      [-0.0185, 0.0002],
      [-0.0135, 0.0024],
      [-0.0115, 0.0014],
      [-0.004, 0.0034],
      [0.004, 0.0034],
      [0.0115, 0.0014],
      [0.0135, 0.0024],
      [0.0185, 0.0002],
      [0.021, -0.0045],
      [0.0185, -0.0095],
      [0.0125, -0.009],
      [0.0105, -0.0036],
      [-0.0105, -0.0036],
      [-0.0125, -0.009],
      [-0.0185, -0.0095],
    ],
    oblong(0.0155, 0.0085, 0.0035),
  );
  pair(root, 'rear-arch-fittings', (side) => {
    // Fork at the end of the channel.
    bar(
      side,
      'rear-arch-fork',
      placed([at(0.489, 1.115, -0.744), at(0.522, 1.078, -0.738)], at(1, 0.5, 0)),
      oblong(0.026, 0.015, 0.005),
      m.coated,
    );
    // Wire with a ball at its upper end, down to the body beside the well.
    const top = at(0.545, 1.043, -0.722),
      low = at(0.6282, 0.834, -0.79),
      share = (t: number) => top.clone().lerp(low, t);
    pin(side, 'tension-wire', top, low, 0.0013, m.cable, 8);
    ball(side, 'tension-wire-ball', top, 0.0055, m.bright);
    pin(side, 'tension-wire-turnbuckle', share(0.72), share(0.86), 0.0034, m.zinc, 10);
    pin(side, 'tension-wire-end', share(0.9), share(1.02), 0.0042, m.zinc, 10);
  });
}

// The rod beside each side member, and the plate that joins it and the member to the main bow.
function linkage(parent: THREE.Object3D, m: MechanismFinishes) {
  const lug = onLeg(...pivots.link, 0.0095),
    member = at(lug.x + 0.006, 0.927, -0.524),
    rodEnd = at(lug.x + 0.003, 0.932, -0.571);
  const rod = smoothPath(
    [
      below(0.5385, 0.196, 0.0165),
      under(2, 4.75, 0.0135).at,
      under(3, 5, 0.0145).at,
      under(4, 5.05, 0.0165).at,
      at(0.5765, 1.094, -0.487),
      at(0.5845, 1.044, -0.5205),
      at(0.596, 1, -0.537),
      rodEnd,
    ],
    60,
  );
  bar(parent, 'side-rod', placed(rod, at(0.45, 1, 0)), oblong(0.0105, 0.0065, 0.003), m.cast);
  const eye = (point: THREE.Vector3, radius = 0.0095) => {
    const on = (lift: number) => point.clone().addScaledVector(inwards, lift);
    pin(parent, 'link-eye', on(-0.0055), on(0.0055), radius, m.cast, 24);
    bolt(parent, on(0.0055), inwards, radius * 0.62, m.zinc);
  };
  // Four holes: main bow, side member, rod and a spare one between them.
  const origin = lug.clone(),
    across = at(0, 0, 1),
    down = at(0.09, -1, 0).normalize();
  const holes = [lug, member, rodEnd].map((point): Flat => {
    const away = point.clone().sub(origin);
    return [away.dot(across), away.dot(down)];
  });
  const [a, b, c] = holes;
  plate(
    parent,
    'link-plate',
    { at: origin, across, down },
    rounding(
      [
        [a[0] - 0.0135, a[1] - 0.004],
        [c[0] - 0.012, c[1] - 0.0125],
        [c[0] + 0.012, c[1] - 0.0115],
        [b[0] + 0.0135, b[1] - 0.009],
        [b[0] + 0.0125, b[1] + 0.012],
        [(a[0] + b[0]) / 2, b[1] + 0.027],
        [a[0] - 0.002, a[1] + 0.0135],
        [a[0] - 0.0135, a[1] + 0.008],
      ],
      0.012,
    ),
    [...holes.map(([x, y]) => hole(x, y, 0.004)), hole((a[0] + b[0]) / 2 + 0.002, b[1] + 0.009, 0.0048)],
    0.006,
    m.cast,
  );
  eye(rod[0], 0.005);
  for (const point of [lug, member, rodEnd]) eye(point.clone().addScaledVector(inwards, 0.004), 0.0085);
}

// The bearing on the body behind each door, with its three rubber-bushed fixings.
function bearing(parent: THREE.Object3D, m: MechanismFinishes) {
  const origin = at(0.669, 0.852, -0.645),
    across = at(0, 0, -1),
    down = at(0, -1, 0);
  const on = (x: number, y: number, lift = 0) => at(origin.x - lift, origin.y - y, origin.z - x);
  const outline = rounding(
    [
      [-0.061, 0.0225],
      [-0.036, 0.0185],
      [0.012, 0.0195],
      [0.04, 0.0205],
      [0.075, 0.0215],
      [0.112, 0.025],
      [0.121, 0.05],
      [0.096, 0.076],
      [0.062, 0.088],
      [0.038, 0.128],
      [0.002, 0.138],
      [-0.026, 0.12],
      [-0.034, 0.086],
      [-0.066, 0.064],
    ],
    0.014,
  );
  const window = (corners: Flat[]) => rounding(corners, 0.006);
  plate(
    parent,
    'bearing-plate',
    { at: origin, across, down },
    outline,
    [
      window([
        [-0.014, 0.0285],
        [0.026, 0.0295],
        [0.006, 0.0505],
      ]),
      window([
        [0.04, 0.0305],
        [0.07, 0.0335],
        [0.046, 0.066],
      ]),
      window([
        [-0.018, 0.07],
        [0.006, 0.068],
        [0.002, 0.096],
        [-0.012, 0.092],
      ]),
    ],
    0.007,
    m.coated,
  );
  // Ribs stiffen the plate towards the cabin.
  const ribs: [Flat, Flat][] = [
    [
      [-0.052, 0.03],
      [0.03, 0.054],
    ],
    [
      [0.03, 0.054],
      [0.1, 0.04],
    ],
    [
      [0.03, 0.054],
      [0.012, 0.118],
    ],
    [
      [-0.052, 0.052],
      [0.008, 0.112],
    ],
  ];
  for (const [a, b] of ribs)
    bar(
      parent,
      'bearing-rib',
      placed([on(...a), on(...b)], inwards),
      [
        [-0.0017, 0.002],
        [0.0017, 0.002],
        [0.0013, 0.014],
        [-0.0013, 0.014],
      ],
      m.coated,
    );
  for (const [x, y] of [
    [-0.045, 0.036],
    [0.1, 0.046],
    [0.012, 0.118],
  ]) {
    pin(parent, 'bearing-bush', on(x, y, -0.004), on(x, y, 0.009), 0.0175, m.rubber, 30);
    pin(parent, 'bearing-bush', on(x, y, 0.009), on(x, y, 0.0125), 0.0125, m.rubber, 30);
    bolt(parent, on(x, y, 0.0125), inwards, 0.0062, m.zinc);
    // Boss towards the body.
    pin(parent, 'bearing-boss', on(x, y), on(x, y, -0.0075), 0.0135, m.coated, 28);
  }
  // Two ears hold the foot of the main bow, and an arm in front the side member.
  const ear = rounding(
    [
      [-0.02, -0.02],
      [0.018, -0.02],
      [0.022, 0.03],
      [-0.026, 0.03],
    ],
    0.014,
  );
  const foot = (lift: number) => joint.foot.clone().addScaledVector(outwards, lift);
  for (const lift of [-0.0085, 0.0085])
    plate(parent, 'bearing-ear', { at: foot(lift), across, down }, ear, [hole(0, 0, 0.0045)], 0.0035, m.coated);
  pin(parent, 'bearing-pin', foot(-0.014), foot(0.014), 0.0045, m.zinc);
  // It passes behind the rail of the cover's guide arm.
  const arm = [
    on(-0.045, 0.031, -0.009),
    at(0.6778, 0.852, -0.592),
    at(0.6752, 0.8745, -0.557),
    joint.boss.clone().add(at(0.001, -0.008, 0)),
  ];
  bar(parent, 'bearing-arm', placed(smoothPath(arm, 18), outwards), oblong(0.024, 0.006, 0.0028), m.coated);
}

// Wires and straps that draw the cloth tight when the roof closes.
function tensioners(parent: THREE.Object3D, m: MechanismFinishes) {
  const root = group('tensioners', parent);
  const across = run(-3.9, 3.9, 40).map((column) => under(rowBehind(0.292), column, 0.0055).at);
  pipe(root, 'cross-tension-wire', across, 0.0014, m.cable, { steps: 90, around: 8 });
  pair(root, 'side-tensioner', (side) => {
    const along = run(0.4, 4.7, 26).map((row) => under(row, 6.1, 0.009).at);
    pipe(side, 'side-tension-wire', along, 0.0014, m.cable, { steps: 90, around: 8 });
    // Elastic strap from the main bow to the holder beside the well.
    const points = [
      at(0.612, 1.03, -0.605),
      at(0.624, 0.965, -0.668),
      at(0.636, 0.9, -0.722),
      at(0.642, 0.842, -0.762),
    ];
    strap(
      side,
      points,
      points.map(() => at(1, 0.35, -0.25)),
      0.02,
      m.webbing,
      30,
    ).name = 'tension-strap';
    const end = points[3];
    bar(
      side,
      'strap-holder',
      placed([end.clone().add(at(0, 0.012, 0.006)), end.clone().add(at(0, -0.022, -0.012))], outwards),
      oblong(0.026, 0.01, 0.004),
      m.coated,
    );
    // The same holder keeps the lower end of the wire from the rear arch.
    bar(
      side,
      'strap-holder-arm',
      placed([at(0.621, 0.8265, -0.791), at(0.63, 0.828, -0.7885), at(0.6415, 0.8325, -0.7795)], at(0, 1, 0)),
      oblong(0.0125, 0.0034, 0.0012),
      m.coated,
    );
  });
}

/** The folding frame of the closed roof with its latch, and the bearings on the body. */
export function foldingFrame(parent: THREE.Object3D, m: MechanismFinishes) {
  frontFrame(parent, m);
  latch(parent, m);
  mainBow(parent, m);
  arches(parent, m);
  pair(parent, 'side-frame', (side) => {
    sideMember(side, m);
    linkage(side, m);
    bearing(side, m);
  });
  tensioners(parent, m);
}
