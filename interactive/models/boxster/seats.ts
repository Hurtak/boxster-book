import * as THREE from 'three';
import { cylinder, group, mesh, triangulated } from '../geometry.ts';
import type { Palette } from './surfaces';
import { line3, profile, rounded, sheet, smooth, strap, twin } from './surfaces.ts';
import { onBack, overBack, upholstery } from './upholstery.ts';

// Distance from the centre of the car to the middle of each seat and hoop.
export const seatCentre = 0.334;

const crown = (half: number, round: number) => {
  const t = Math.min(1, half / round);
  return Math.sqrt(1 - (1 - t) ** 2);
};

export function seat(parent: THREE.Object3D, p: Palette, side: number, { belt = true } = {}) {
  const root = group(side > 0 ? 'driver-seat' : 'passenger-seat', parent, [side * seatCentre, 0, 0]);
  root.userData.carPart = true;
  // The seats are mirror images.
  root.scale.x = side;
  root.add(
    ...twin(p, 'seat', side, (both) => {
      upholstery(both, p);
      heightLever(both, p);
    }),
  );
  if (belt) seatBelt(parent, p, side);
  return root;
}

// Bent satin blade under the hem on the door side. It raises the seat.
function heightLever(parent: THREE.Object3D, p: Palette) {
  const path = new THREE.CatmullRomCurve3(
    [
      [0.2415, 0.3655, 0.2165],
      [0.2475, 0.3675, 0.19],
      [0.2533, 0.3685, 0.15],
      [0.2592, 0.3695, 0.1],
      [0.2628, 0.363, 0.07],
      [0.2675, 0.352, 0.036],
      [0.2705, 0.343, 0.005],
      [0.271, 0.338, -0.018],
    ].map((point) => new THREE.Vector3(...point)),
    false,
    'centripetal',
  );
  // Half a section: the upper face, the ridge and the bright lower face.
  const section = [
    [-1, 0],
    [-0.5, 0.45],
    [0.25, 0.75],
    [0.42, 0.6],
    [1, -0.1],
    [0.9, -0.6],
    [0, -0.75],
    [-0.9, -0.5],
  ];
  const across = new THREE.Vector3(0.8, -0.6, 0),
    out = new THREE.Vector3(0.6, 0.8, 0);
  sheet(
    parent,
    'seat-height-lever',
    (u, v) => {
      const [wide, thick] = section[Math.round(u * section.length) % section.length],
        end = Math.min(1, 0.25 + 4 * v);
      return path
        .getPoint(v)
        .addScaledVector(across, 0.0092 * wide * end)
        .addScaledVector(out, 0.0045 * thick * end)
        .toArray();
    },
    section.length,
    30,
    p.silver,
    true,
  );
}

/** Upper guide of a belt, counted from the middle of its seat. */
export const beltGuide = [0.2348, 0.8954, -0.6005] as const;

// Belt of one seat with its upper guide, the loop that keeps it on the shoulder, the
// tongue and the buckle. All positions count from the middle of the seat; the other
// belt is a mirror image.
function seatBelt(parent: THREE.Object3D, p: Palette, side: number) {
  const root = group(`seat-belt-${side}`, parent, [side * seatCentre, 0, 0]);
  root.userData.carPart = true;
  root.scale.x = side;
  root.add(
    ...twin(p, 'seat belt', side, (both) => {
      webbing(both, p);
      shoulderLoop(both, p);
      tongue(both, p);
      buckle(both, p);
    }),
  );
}
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function webbing(root: THREE.Object3D, p: Palette) {
  const wide = 0.046;
  const run = (
    course: readonly (readonly THREE.Vector3[])[],
    rows: number,
    width: typeof wide | ((v: number) => number),
  ) =>
    strap(
      root,
      course.map(([point]) => point),
      course.map(([, facing]) => facing),
      width,
      p.belt,
      rows,
    );
  // The webbing comes up from the cover on the door pillar and folds over a short bar
  // that rises towards the front.
  const middle = at(...beltGuide),
    bar = at(0.292, 0.411, 0.864).normalize();
  const out = at(1, 0, 0).addScaledVector(bar, -bar.x).normalize(),
    over = bar.clone().cross(out);
  const fold = Array.from({ length: 7 }, (_, i) => {
    const angle = 0.2 + 0.49 * i,
      facing = out.clone().multiplyScalar(Math.cos(angle)).addScaledVector(over, Math.sin(angle));
    return [middle.clone().addScaledVector(facing, 0.0182), facing];
  });
  const under = (down: number) => [
    middle.clone().addScaledVector(out, -0.018).addScaledVector(over, -down),
    out.clone().negate(),
  ];
  run(
    [
      [at(0.274, 0.802, -0.567), at(0.2, 0, 1)],
      [at(0.2665, 0.838, -0.567), at(0.2, 0, 1)],
      [at(0.2605, 0.862, -0.575), at(0.5, 0, 0.85)],
      [at(0.2575, 0.882, -0.59), at(0.94, 0, 0.34)],
      ...fold,
      under(0.008),
      under(0.016),
    ],
    72,
    wide,
  );
  // From inside the fold it runs forwards to the shoulder, lies flat on the leather and hangs
  // down beside the seat. The side that hung outwards now faces the seat.
  const flat = (place: number, y: number) => {
    const point = overBack(place, y, 0.0035);
    return [point, new THREE.Vector3(...onBack(place, y)).sub(overBack(place, y, 1))];
  };
  run(
    [
      [at(0.2262, 0.89, -0.606), at(-0.98, 0.05, -0.1)],
      [at(0.2205, 0.8735, -0.583), at(-0.97, 0.05, -0.22)],
      [at(0.2155, 0.8651, -0.5539), at(-0.95, -0.49, -0.3)],
      [overBack(5.965, 0.8323, 0.0092), at(-0.7, 0.06, -0.6)],
      flat(5.23, 0.791),
      flat(5.79, 0.7375),
      [at(0.2415, 0.7, -0.38), at(-0.9, -0.15, -0.4)],
      [at(0.2435, 0.64, -0.364), at(-1, -0.03, -0.12)],
      [at(0.2535, 0.54, -0.338), at(-1, -0.03, -0.1)],
      [at(0.2625, 0.47, -0.333), at(-1, -0.03, -0.1)],
      [at(0.265, 0.39, -0.325), at(-1, 0, -0.1)],
      [at(0.265, 0.32, -0.305), at(-1, 0, -0.1)],
    ],
    66,
    (v) => wide * Math.min(1, 0.3 + 8 * v),
  );
  const core = cylinder(root, 0.0105, 0.036, p.black, middle.toArray());
  core.quaternion.setFromUnitVectors(at(0, 1, 0), bar);
  // A smooth black cover arches over the outer half of the fold.
  const cover = middle.clone().addScaledVector(out, 0.0106).addScaledVector(over, 0.0044);
  sheet(
    root,
    'belt-guide',
    (u, v) => {
      const along = Math.sin(Math.PI * (v - 0.5)),
        round = (1 - along ** 2) ** 0.42,
        angle = 2 * Math.PI * u;
      return cover
        .clone()
        .addScaledVector(bar, 0.0262 * along - 0.0015)
        .addScaledVector(out, 0.0133 * round * Math.cos(angle))
        .addScaledVector(over, 0.0261 * round * Math.sin(angle))
        .toArray();
    },
    20,
    18,
    p.key,
    true,
  );
}

// Leather loop that hangs from the side of the head restraint and holds the webbing. It
// ends in a ring around its press stud.
function shoulderLoop(root: THREE.Object3D, p: Palette) {
  const half = 0.0092,
    ring = 0.0092;
  const course = [
    [at(0.1465, 0.957, -0.543), at(0.95, 0.2, 0.25)],
    [at(0.1505, 0.942, -0.535), at(0.85, 0.25, 0.45)],
    [at(0.158, 0.928, -0.525), at(0.75, 0.3, 0.6)],
    [at(0.167, 0.9135, -0.5185), at(0.8, 0.3, 0.45)],
    [at(0.1845, 0.891, -0.506), at(0.85, 0.35, 0.35)],
    [at(0.203, 0.8705, -0.4905), at(0.85, 0.35, 0.4)],
    [at(0.2095, 0.852, -0.4832), at(0.85, 0.3, 0.45)],
    [at(0.2115, 0.838, -0.475), at(0.72, 0.25, 0.65)],
    [at(0.215, 0.8205, -0.465), at(0.7, 0.2, 0.7)],
    [at(0.218, 0.813, -0.4605), at(0.7, 0.2, 0.7)],
  ];
  const path = new THREE.CatmullRomCurve3(
      course.map(([point]) => point),
      false,
      'centripetal',
    ),
    turn = new THREE.CatmullRomCurve3(course.map(([, facing]) => facing));
  const length = path.getLength();
  // Its two faces meet at the edges.
  for (const thick of [0.0004, -0.0014])
    sheet(
      root,
      '',
      (u, v) => {
        // Rows close up towards the round end.
        const left = (1 - v) ** 1.5 * length,
          t = path.getUtoTmapping(1 - left / length, 0),
          beside = 2 * u - 1;
        const wide = left > ring ? half : Math.sqrt(ring ** 2 - (ring - left) ** 2);
        const facing = turn.getPoint(t).normalize(),
          across = path.getTangent(t).cross(facing).normalize();
        return path
          .getPoint(t)
          .addScaledVector(across, wide * beside)
          .addScaledVector(facing, thick * (1 - Math.abs(beside) ** 6))
          .toArray();
      },
      6,
      44,
      p.tan,
    );
  const stud = cylinder(root, 0.0058, 0.0055, p.black, [0.2158, 0.8197, -0.4642]);
  stud.quaternion.setFromUnitVectors(at(0, 1, 0), at(0.7, 0.2, 0.7).normalize());
}

// Parked low on the webbing: a black grip and its steel loop.
function tongue(root: THREE.Object3D, p: Palette) {
  rounded(root, [0.009, 0.03, 0.054], p.black, [0.264, 0.541, -0.334], 0.004, [0.2, 0, 0]);
  line3(
    root,
    [
      [-0.0115, 0.016],
      [-0.0095, -0.02],
      [0.0095, -0.02],
      [0.0115, 0.016],
    ].map(([ahead, up]) => [0.268, 0.509 + up, -0.341 + ahead + 0.2 * up]),
    0.0022,
    p.chrome,
  );
}

// Buckle between the cushion and the tunnel. Its top slopes forwards around the sunken
// red button.
function buckle(root: THREE.Object3D, p: Palette) {
  const corner = (angle: number) => [Math.cos(angle), Math.sin(angle)].map((v) => Math.sign(v) * Math.abs(v) ** 0.36);
  // Outline at a share of the way down, by its size.
  const place = (angle: number, size: number, down: number, sunk = 0) => {
    const [across, along] = corner(angle);
    const x = -0.2271 + 0.0076 * down + across * (0.0122 + 0.0008 * down) * size,
      ahead = along * (0.0212 + 0.0033 * down) * size;
    return [x, 0.4486 - 0.0655 * down - 0.205 * ahead * Math.max(0, 1 - down) - sunk, -0.1303 - 0.0043 * down + ahead];
  };
  const rings = [
    [0.76, 0, 0.005],
    [0.78, 0, 0],
    [0.94, 0, 0],
    [1, 0, 0.0018],
    [1, 0.35, 0],
    [1, 1, 0],
    [0.9, 1.03, 0],
    [0.62, 1.04, 0],
    [0.56, 2.2, 0],
  ];
  sheet(
    root,
    'belt-buckle',
    (u, v) => {
      const [size, down, sunk] = rings[Math.round(v * (rings.length - 1))];
      return place(2 * Math.PI * u, size, down, sunk);
    },
    32,
    rings.length - 1,
    p.black,
    true,
  );
  sheet(root, '', (u, v) => place(2 * Math.PI * u, 0.77 * v, 0, 0.0042 - 0.0026 * v ** 3), 32, 5, p.release, true);
}

// Centre line of the steel hoop beside the seat centre [x, y], from one foot over
// the crown to the other.
const hoopSide = [
  [0, 1.173],
  [0.025, 1.1715],
  [0.05, 1.1665],
  [0.072, 1.158],
  [0.088, 1.148],
  [0.108, 1.125],
  [0.121, 1.102],
  [0.132, 1.08],
  [0.141, 1.057],
  [0.1505, 1.034],
  [0.1595, 1.011],
  [0.1695, 0.98],
  [0.1755, 0.95],
  [0.1815, 0.925],
  [0.186, 0.9],
  [0.19, 0.86],
];
export const hoopOutline = [
  ...hoopSide
    .slice(1)
    .reverse()
    .map(([x, y]) => [-x, y]),
  ...hoopSide,
];
// The joint between the tan pad in front and the silver cover behind. The hoop
// stands almost upright and leans back below the deck.
export const hoopDepth = (y: number) =>
  profile(
    [
      [0.65, -0.7],
      [0.745, -0.69],
      [0.86, -0.64],
      [0.94, -0.615],
      [1, -0.6175],
      [1.1, -0.617],
      [1.14, -0.6146],
      [1.18, -0.6095],
    ],
    y,
  );
// Half width of the silver cover and its reach behind the joint.
const silverHalf = (y: number) =>
  profile(
    [
      [0.98, 0.0135],
      [1.1, 0.0128],
      [1.173, 0.0108],
    ],
    y,
  );
const silverReach = (y: number) =>
  profile(
    [
      [1, 0.026],
      [1.1, 0.0235],
      [1.173, 0.0185],
    ],
    y,
  );
// The same for the pad in front of it, which is wider and thickest at the crown.
const padHalf = (y: number) =>
  profile(
    [
      [1, 0.0225],
      [1.1, 0.0245],
      [1.173, 0.0275],
    ],
    y,
  );
const padReach = (y: number) =>
  profile(
    [
      [1, 0.0385],
      [1.05, 0.041],
      [1.095, 0.0484],
      [1.12, 0.052],
    ],
    y,
  );

// The covers stay upright where the bar below them leans back.
function hoopPath() {
  return new THREE.CatmullRomCurve3(
    hoopOutline.map(([x, y]) => new THREE.Vector3(x, y, Math.max(hoopDepth(y), -0.618))),
    false,
    'centripetal',
  );
}
// The point beside the path in the plane of the hoop, then ahead of it.
function besideHoop(path: THREE.CatmullRomCurve3, at: number, out: number, ahead: number) {
  const tangent = path.getTangentAt(at),
    across = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
  return path
    .getPointAt(at)
    .addScaledVector(across, out)
    .add(new THREE.Vector3(0, 0, ahead));
}

// Silver cross bar behind both hoops: its upper edge, which falls towards the
// sides, and half its height, which grows where it runs into the outer legs.
export const crossBarTop = (x: number) =>
  profile(
    [
      [-0.09, 0.9686],
      [0, 0.969],
      [0.09, 0.9686],
      [0.15, 0.9672],
      [0.22, 0.9642],
      [0.27, 0.9612],
      [0.32, 0.9564],
      [0.37, 0.9485],
      [0.41, 0.9395],
      [0.46, 0.9265],
      [0.52, 0.913],
    ],
    Math.abs(x),
  );
const barHalf = (x: number) => 0.0215 + 0.004 * smooth(0.45, 0.52, Math.abs(x));
const barDepth = -0.632;

// PET 812-001 separates the mesh side inserts from this clear centre panel.
export function centreWindbreak(parent: THREE.Object3D, p: Palette) {
  const root = group('centre-windbreak', parent);
  root.userData.carPart = true;
  // The pane stands on the cross bar between the inner legs. Its straight sides
  // leave the hoops below their crowns and end at the two clamps.
  const side = (y: number) => 0.146 + 0.374 * (y - 0.98);
  const at = (x: number, y: number, ahead = 0) => [x, y, 0.028 * (y - 0.97) - 0.6225 + ahead];
  const steps = Array.from({ length: 21 }, (_, i) => i / 10 - 1);
  const corner = 1.179;
  const upper = steps.map((t) => [side(corner) * t, corner + 0.007 * (1 - t * t)]);
  const lower = steps.map((t) => [side(0.97) * t, crossBarTop(side(0.97) * t) + 0.002]);
  const geometry = new THREE.ShapeGeometry(
    new THREE.Shape([...lower, ...[...upper].reverse()].map(([x, y]) => new THREE.Vector2(x, y))),
  );
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) positions.setZ(i, at(0, positions.getY(i))[2]);
  geometry.computeVertexNormals();
  const clear = p.glass.clone();
  clear.name = 'Clear centre windbreak';
  clear.opacity = 0.13;
  mesh(root, geometry, clear).name = 'centre-windbreak-pane';
  // Its polished upper edge is the part that catches the light.
  const edge = clear.clone();
  edge.name = 'Windbreak edge';
  edge.opacity = 0.5;
  line3(
    root,
    upper.map(([x, y]) => at(x, y)),
    0.0012,
    edge,
  );
  // Double seal down both legs and along the bar.
  const down = Array.from({ length: 14 }, (_, i) => 1.174 - i * 0.0148);
  const seal = [
    ...down.map((y) => [-side(y) - 0.0045, y]),
    ...steps.slice(1, -1).map((t) => [0.143 * t, crossBarTop(0.143 * t) + 0.0035]),
    ...[...down].reverse().map((y) => [side(y) + 0.0045, y]),
  ];
  for (const ahead of [-0.0055, 0.0055])
    line3(
      root,
      seal.map(([x, y]) => at(x, y, ahead)),
      0.005,
      p.gloss,
    );
  // Above the seal a web fills the space beside each hoop up to its clamp.
  const path = hoopPath();
  const hoop = Array.from({ length: 41 }, (_, i) => besideHoop(path, i / 80, 0.009, 0)).map(({ x, y }) => [
    y,
    seatCentre + x,
  ]);
  for (const x of [-1, 1]) {
    sheet(
      root,
      '',
      (u, v) => {
        const y = 1.085 + 0.096 * v,
          column = Math.round(u * 4) % 4;
        const across = column === 0 || column === 3 ? side(y) + 0.002 : Math.min(0.259, profile(hoop, y));
        return at(x * across, y, column < 2 ? -0.008 : 0.008);
      },
      4,
      14,
      p.charcoal,
      true,
    );
    rounded(root, [0.041, 0.008, 0.02], p.charcoal, at(x * 0.2415, 1.1805), 0.003);
    cylinder(root, 0.0042, 0.004, p.gloss, at(x * 0.229, 1.172, -0.009), [Math.PI / 2, 0, 0]);
  }
  // Silver cross bar with a black front, which ends inside the outer legs.
  const reach = seatCentre + 0.193;
  const bar = (name: string, section: readonly (readonly number[])[], material: THREE.Material) =>
    sheet(
      root,
      name,
      (u, v) => {
        const x = reach * (2 * v - 1),
          half = barHalf(x),
          [up, ahead] = section[Math.round(u * (section.length - 1))];
        return [x, crossBarTop(x) - half + half * up, barDepth + ahead];
      },
      section.length - 1,
      64,
      material,
    );
  // Its rear face is almost flat between two rounded edges.
  const behind = (squareness: number, points: number) =>
    Array.from({ length: points }, (_, i) => {
      const angle = Math.PI / 2 + (Math.PI * i) / (points - 1),
        bent = (value: number) => Math.sign(value) * Math.abs(value) ** squareness;
      return [bent(Math.sin(angle)), 0.0245 * bent(Math.cos(angle))];
    });
  const round = behind(1, 19),
    face = behind(0.62, 27);
  bar('cross-bar', face, p.hoop);
  bar(
    'cross-bar-front',
    [
      [0.98, 0],
      [0.94, 0.017],
      [0.8, 0.0185],
      [-0.8, 0.0185],
      [-0.94, 0.017],
      [-0.98, 0],
    ],
    p.black,
  );
  // The bar's joint in the middle, and the collars of the two inner legs.
  line3(
    root,
    face.map(([up, ahead]) => [0, crossBarTop(0) - barHalf(0) * (1 - up * 1.01), barDepth + ahead * 1.01]),
    0.0006,
    p.black,
  );
  for (const x of [-1, 1]) {
    const y = crossBarTop(0.166) + 0.002;
    const [along] = hoopSide.filter(([, height]) => height < 0.99);
    line3(
      root,
      round.map(([across, behind]) => [
        x * (seatCentre - along[0] - 0.0036) + 0.0142 * across,
        y,
        hoopDepth(y) + behind * 1.1,
      ]),
      0.0016,
      p.hoop,
    );
  }
  // Tan pad in front of the bar, on which the pads of the inner legs stand.
  const pad = new THREE.CatmullRomCurve3(
    [
      [0.0075, -0.613],
      [0.0105, -0.605],
      [0.006, -0.5965],
      [-0.01, -0.592],
      [-0.03, -0.592],
      [-0.046, -0.596],
      [-0.054, -0.605],
      [-0.052, -0.613],
    ].map(([up, z]) => new THREE.Vector3(0, up, z)),
    true,
    'centripetal',
  ).getSpacedPoints(36);
  sheet(
    root,
    'cross-bar-trim',
    (u, v) => {
      const t = 2 * v - 1,
        x = 0.182 * Math.sign(t) * (1 - (1 - Math.abs(t)) ** 2);
      const { y, z } = pad[Math.round(u * 36) % 36],
        end = crown(0.182 - Math.abs(x), 0.004),
        // It swells to meet the pads of the legs.
        swell = smooth(0.1, 0.15, Math.abs(x));
      return [
        x,
        crossBarTop(x) - 0.022 + (y + 0.022) * end * (1 + 0.2 * swell),
        -0.603 + (z + 0.603) * end * (1 + swell * Math.max(0, (z + 0.605) / 0.013)),
      ];
    },
    36,
    48,
    p.tan,
    true,
  );
  return root;
}

// Thin hexagonal web inside an outline, as on the moulded hoop inserts.
function hexagonMesh(outline: THREE.Vector2[], depth: (y: number) => number, pitch: number, web: number) {
  const positions: number[] = [],
    indices: number[] = [];
  const inside = (x: number, y: number) => {
    let odd = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const a = outline[i],
        b = outline[j];
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
    }
    return odd;
  };
  const box = new THREE.Box2().setFromPoints(outline);
  const rise = pitch * Math.sqrt(0.75),
    outer = pitch / Math.sqrt(3),
    inner = outer - web / Math.sqrt(3);
  for (let row = 0; box.min.y + row * rise <= box.max.y; row++)
    for (let x = box.min.x + (row % 2) * pitch * 0.5; x <= box.max.x; x += pitch) {
      const y = box.min.y + row * rise;
      if (!inside(x, y)) continue;
      const start = positions.length / 3;
      for (let k = 0; k < 6; k++)
        for (const r of [outer, inner]) {
          const a = ((k + 0.5) * Math.PI) / 3;
          const v = y + r * Math.sin(a);
          positions.push(x + r * Math.cos(a), v, depth(v));
        }
      for (let k = 0; k < 6; k++) {
        const a = start + 2 * k,
          b = start + 2 * ((k + 1) % 6);
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  return triangulated(positions, indices);
}

// The tan pad faces the cabin and the satin silver cover faces backwards. They
// meet in a thin joint around the hoop.
export function rollHoop(parent: THREE.Object3D, p: Palette, side: number) {
  const root = group(`roll-hoop-${side}`, parent, [side * seatCentre, 0, 0]);
  root.userData.carPart = true;
  const path = hoopPath(),
    length = path.getLength();
  const shell = group(`roll-hoop-shell-${side}`, root);
  // Sweeps a closed or open section [out, ahead] along part of the path.
  const cover = (
    parent: THREE.Object3D,
    name: string,
    section: (u: number, y: number, at: number) => readonly number[],
    across: number,
    [start, stop]: readonly number[],
    material: THREE.Material,
    closed = false,
  ) =>
    sheet(
      parent,
      name,
      (u, v) => {
        const at = THREE.MathUtils.lerp(start, stop, v),
          [out, ahead] = section(u, path.getPointAt(at).y, at);
        return besideHoop(path, at, out, ahead).toArray();
      },
      across,
      112,
      material,
      closed,
    );
  // The position along the path at which a leg passes a height.
  const foot = (x: number, height: number) => {
    let at = x < 0 ? 0 : 1;
    while (path.getPointAt(at).y < height) at -= 0.0005 * x;
    return at;
  };
  // The pad stands on the trimmed cross bar inside and ends behind the belt outside.
  const half = [
    [0.5, 0.015],
    [0.85, 0.11],
    [1, 0.36],
    [0.95, 0.66],
    [0.6, 0.93],
  ];
  const outline = new THREE.CatmullRomCurve3(
    [...half, [0, 1], ...[...half].reverse().map(([out, ahead]) => [-out, ahead])].map(
      ([out, ahead]) => new THREE.Vector3(out, ahead, 0),
    ),
    false,
    'centripetal',
  ).getSpacedPoints(34);
  const outer = foot(side, 0.872);
  const ends = [foot(-side, crossBarTop(0.17) + 0.0155), outer].sort((a, b) => a - b);
  cover(
    shell,
    `roll-hoop-leather-${side}`,
    (u, y, at) => {
      const { x, y: ahead } = outline[Math.round(u * 34)],
        full = crown(Math.abs(at - outer) * length, 0.012);
      return [
        x * THREE.MathUtils.lerp(0.0142, padHalf(y), full),
        ahead * THREE.MathUtils.lerp(0.018, padReach(y), full),
      ];
    },
    34,
    ends,
    p.tan,
  );
  cover(
    shell,
    `roll-hoop-metal-${side}`,
    (u, y) => {
      const angle = u * 2 * Math.PI,
        ahead = Math.cos(angle);
      return [silverHalf(y) * Math.sin(angle), ahead * (ahead > 0 ? 0.017 : silverReach(y))];
    },
    28,
    [foot(-side, 0.945), foot(side, 0.93)].sort((a, b) => a - b),
    p.hoop,
    true,
  );
  cover(
    shell,
    '',
    (u, y) => {
      const column = Math.round(u * 4) % 4;
      return [(silverHalf(y) + 0.0003) * (column < 2 ? 1 : -1), column % 3 ? 0.0015 : -0.0007];
    },
    4,
    ends,
    p.black,
    true,
  );
  // Below the belt guide the outer leg bends outwards into a thick foot: [out, height,
  // ahead, half width, half depth].
  const knee = [
    [0.1772, 0.9475, -0.6195, 0.0138, 0.0215],
    [0.181, 0.931, -0.62, 0.0152, 0.0228],
    [0.1835, 0.919, -0.621, 0.015, 0.0232],
    [0.1887, 0.905, -0.6215, 0.0188, 0.0242],
    [0.1997, 0.89, -0.6215, 0.0248, 0.0255],
    [0.2115, 0.878, -0.6215, 0.031, 0.0264],
    [0.2225, 0.865, -0.621, 0.0367, 0.027],
    [0.228, 0.845, -0.621, 0.0385, 0.027],
    [0.229, 0.77, -0.621, 0.0385, 0.027],
  ];
  const kneeAxes = [0, 1, 2, 3, 4].map((axis) => knee.map((row, i) => [i, row[axis]]));
  sheet(
    shell,
    `roll-hoop-foot-${side}`,
    (u, v) => {
      const angle = 2 * Math.PI * u;
      const [x, y, z, half, depth] = kneeAxes.map((line) => profile(line, v * (knee.length - 1)));
      const [across, ahead] = [Math.cos(angle), Math.sin(angle)].map((w) => Math.sign(w) * Math.abs(w) ** 0.8);
      return [side * (x + half * across), y, z + depth * ahead];
    },
    30,
    22,
    p.hoop,
    true,
  );
  // Moulded insert with a rim inside the hoop and above the cross bar.
  const opening = (lowest: (x: number) => number) => {
    const legs = Array.from({ length: 97 }, (_, i) => besideHoop(path, i / 96, -0.0275, 0)).filter(
      ({ x, y }) => y > lowest(x) + 0.006,
    );
    const [first, last] = [legs[0], legs[legs.length - 1]];
    const from = last.x + 0.001,
      to = first.x - 0.001;
    return [
      ...legs.map(({ x, y }) => new THREE.Vector2(x, y)),
      new THREE.Vector2(from, lowest(from) + 0.0015),
      ...Array.from({ length: 13 }, (_, i) => {
        const x = THREE.MathUtils.lerp(from - 0.005, to + 0.005, i / 12);
        return new THREE.Vector2(x, lowest(x));
      }),
      new THREE.Vector2(to, lowest(to) + 0.0015),
    ];
  };
  // Moves a closed outline outwards.
  const wider = (points: THREE.Vector2[], i: number, out: number) => {
    const count = points.length,
      along = points[(i + 1) % count].clone().sub(points[(i + count - 1) % count]);
    return points[i % count].clone().add(new THREE.Vector2(-along.y, along.x).setLength(out));
  };
  const rim = opening((x) => crossBarTop(seatCentre + side * x) + 0.011);
  const section = [
    [0.0155, -0.002],
    [0.014, -0.0026],
    [0.002, -0.0035],
    [0.0004, -0.003],
    [0, -0.0015],
    [0, 0.0025],
    [-0.0022, 0.004],
    [-0.0024, 0.008],
    [-0.0008, 0.0104],
    [0.0155, 0.011],
    [0.0155, -0.002],
  ];
  sheet(
    root,
    `roll-hoop-insert-${side}`,
    (u, v) => {
      const [out, ahead] = section[Math.round(v * (section.length - 1))],
        { x, y } = wider(rim, Math.round(u * rim.length) % rim.length, out);
      return [x, y, hoopDepth(y) + ahead];
    },
    rim.length,
    section.length - 1,
    p.charcoal,
    true,
  );
  // The mesh itself is the same on both sides and runs down in front of the bar.
  const [screen] = twin(p, 'hoop mesh', side, (both) => {
    const edge = opening(() => 0.925);
    const field = edge.map((_, i) => wider(edge, i, 0.004));
    mesh(both, hexagonMesh(field, hoopDepth, 0.0082, 0.0024), p.charcoal);
  });
  screen.name = `roll-hoop-screen-${side}`;
  root.add(screen);
  return root;
}
