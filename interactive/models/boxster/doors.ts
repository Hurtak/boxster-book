import * as THREE from 'three';
import { cylinder, group } from '../geometry.ts';
import { beltAt, doorEdge } from './belt.ts';
import { sailCorners } from './mirror.ts';
import type { Palette } from './surfaces';
import { profile, rounded, seam, sheet, smooth } from './surfaces.ts';

const front = 0.455;
// The trim starts just below the top of the cabin floor.
const [sill, belt] = [0.28, 0.868];
// Front of the black cover on each door pillar by height, along the opening of the door.
export const pillarRows = [
  [0.285, -0.415],
  [0.35, -0.449],
  [0.42, -0.481],
  [0.5, -0.509],
  [0.59, -0.5355],
  [0.66, -0.548],
  [0.74, -0.5435],
  [0.838, -0.536],
];
// The trim ends in front of the seal between them; its padded top is cut off like the door.
const sealWidth = 0.04;
const topEnd = (x: number) => doorEdge(x) + sealWidth;
const rearAt = (y: number) =>
  profile(pillarRows, y) + sealWidth + (topEnd(0.664) + 0.536 - sealWidth) * smooth(0.72, 0.878, y) * 1.02;

// Distance of the trim from the centre of the car at a height and position.
function trimAt(y: number, z: number) {
  const face = profile(
    [
      [0.3, 0.66],
      [0.42, 0.652],
      [0.52, 0.647],
      [0.62, 0.646],
      [0.7, 0.645],
      [0.745, 0.64],
      [0.79, 0.63],
      [0.83, 0.633],
      [0.855, 0.646],
      [0.868, 0.664],
    ],
    y,
  );
  // Slim pull in front, broad armrest behind.
  const top = 0.6 + 0.012 * smooth(0.1, -0.3, z);
  const shelf = smooth(top + 0.012, top - 0.006, y) * smooth(0.522, 0.556, y);
  const width = 0.024 * smooth(0.2, 0.11, z) + 0.032 * smooth(0.02, -0.045, z);
  // Its upper edge follows the belt line, which stands further out in front.
  const lean = Math.max(0, beltAt(z).x - 0.7415) * smooth(0.78, belt, y);
  return face + lean - width * shelf * smooth(rearAt(y) - 0.004, rearAt(y) + 0.055, z);
}

// Outer edge of the padded top beside the slot of the window.
const slotAt = (z: number) => beltAt(z).x - 0.036 - 0.007 * smooth(-0.45, -0.05, z);
const topHeight = (z: number) => beltAt(z).y + 0.0075;
// The face of that top, across from the trim. It leaves the trim as steeply as that ends and
// levels out towards the slot.
function onTop(t: number, z: number) {
  const inner = trimAt(belt, z),
    width = slotAt(z) - inner,
    rise = topHeight(z) - belt;
  const y =
    belt + (3 * t * t - 2 * t ** 3) * rise + ((t ** 3 - 2 * t * t + t) * 0.72 - (t ** 3 - t * t) * 0.05) * width;
  return [inner + width * t, y];
}
function doorTop(parent: THREE.Object3D, p: Palette, side: number) {
  // A rounded edge: distances out and down.
  const over = [
    [0.0013, 0.0004],
    [0.0026, 0.0017],
    [0.0033, 0.0042],
    [0.0033, 0.016],
  ];
  const across = 14,
    along = 50;
  sheet(
    parent,
    `door-top-${side}`,
    (u, v) => {
      const i = Math.round(u * (across + over.length)),
        j = Math.round(v * (along + over.length)),
        t = Math.min(1, i / across);
      const last = topEnd(trimAt(belt, -0.45) + (slotAt(-0.45) - trimAt(belt, -0.45)) * t) + 0.005 * smooth(0.8, 1, t);
      const [x, y] = onTop(t, front + (last - front) * Math.min(1, j / along));
      const [out, down] = i > across ? over[i - across - 1] : [0, 0],
        [back, below] = j > along ? over[j - along - 1] : [0, 0];
      return [side * (x + out), y - Math.max(down, below), front + (last - front) * Math.min(1, j / along) - back];
    },
    across + over.length,
    along + over.length,
    p.tan,
  );
  // Rubber lip in the slot, which wipes the window.
  const lip = [
    [0.0036, 0.009],
    [0.0042, 0.0042],
    [0.0056, 0.0034],
    [0.007, 0.0044],
    [0.0074, 0.012],
  ];
  sheet(
    parent,
    `door-window-lip-${side}`,
    (u, v) => {
      const [out, down] = lip[Math.round(u * 4)],
        z = front + (doorEdge(0.695) + 0.006 - front) * v;
      return [side * (slotAt(z) + out), topHeight(z) - down, z];
    },
    4,
    30,
    p.rubber,
  );
}
// The seal on the edge of the body: a hollow bead beside the trim, then a flat lip up to
// the cover of the pillar. It turns outwards over the end of the padded top.
function doorSeal(parent: THREE.Object3D, p: Palette, side: number) {
  const section = [
    [0.001, 0.012],
    [-0.001, -0.002],
    [-0.0045, -0.0055],
    [-0.0095, -0.0065],
    [-0.0145, -0.005],
    [-0.018, -0.001],
    [-0.02, 0.0015],
    [-0.034, 0.003],
    [-0.043, 0.006],
  ];
  const path = [
    ...Array.from({ length: 34 }, (_, i) => {
      const y = 0.287 + (0.856 - 0.287) * (i / 33);
      return { at: [trimAt(y, rearAt(y)), y, rearAt(y)], turn: smooth(0.8, 0.868, y) * 0.5 };
    }),
    ...Array.from({ length: 9 }, (_, i) => {
      const t = 0.1 + (1.25 - 0.1) * (i / 8),
        z = topEnd(trimAt(belt, -0.45)) - 0.62 * t * (slotAt(-0.45) - trimAt(belt, -0.45));
      const [x, y] = onTop(Math.min(1, t), z);
      return { at: [x + Math.max(0, t - 1) * 0.022, y - 0.001, z], turn: Math.min(1, 0.55 + t) };
    }),
  ];
  sheet(
    parent,
    `door-seal-${side}`,
    (u, v) => {
      const { at, turn } = path[Math.round(v * (path.length - 1))],
        [back, out] = section[Math.round(u * (section.length - 1))];
      const angle = (turn * Math.PI) / 2;
      return [side * (at[0] + out * Math.cos(angle)), at[1] - out * Math.sin(angle), at[2] + back];
    },
    section.length - 1,
    path.length - 1,
    p.rubber,
  );
}

// Inner trim of one door, from the sill to the window slot.
export function doorTrim(parent: THREE.Object3D, p: Palette, side: number) {
  const root = group(`door-trim-${side}`, parent);
  const on = (y: number, z: number, lift = 0) => [side * (trimAt(y, z) - lift), y, z];
  // Under the dashboard the trim reaches forwards to the footwell.
  const reach = [
    [sill, 0.09],
    [0.48, 0.135],
    [0.55, 0.14],
    [0.6, 0.06],
    [0.64, 0],
  ];
  const ahead = (y: number, at: number) => at + profile(reach, y) * smooth(0.36, front, at);
  // Leather down to the armrest, carpet in the pocket below it.
  const edge = (t: number) => 0.53 - 0.05 * smooth(0.02, 0.32, t);
  const card = (from: (t: number) => number, to: (t: number) => number) => (u: number, v: number) => {
    const middle = front + (-0.5 - front) * v,
      y = from(middle) + (to(middle) - from(middle)) * u;
    return on(y, ahead(y, front + (rearAt(y) - front) * v));
  };
  sheet(
    root,
    `door-card-${side}`,
    card(edge, () => belt),
    84,
    64,
    p.tan,
  );
  sheet(
    root,
    `door-card-lower-${side}`,
    card(() => sill, edge),
    16,
    48,
    p.carpet,
  );
  doorTop(root, p, side);
  doorSeal(root, p, side);
  const line = (from: number, to: number, y: (t: number) => number, stitched: boolean) =>
    seam(
      root,
      Array.from({ length: 60 }, (_, i) => {
        const t = from + ((to - from) * i) / 59;
        return on(y(t), t, 0.0002);
      }),
      [-side, 0.1, 0],
      p,
      stitched ? 0.0042 : 0,
    );
  line(0.1, -0.483, (t) => 0.772 + 0.022 * smooth(0.1, -0.5, t), true);
  line(0.12, -0.488, (t) => 0.752 + 0.022 * smooth(0.1, -0.5, t), false);
  // Satin shell of the opening handle around a leather recess.
  const middle = [0.735, 0.195];
  const steps = [
    [1.0, -0.002],
    [1.0, 0.007],
    [0.96, 0.0105],
    [0.88, 0.0115],
    [0.78, 0.0095],
    [0.68, 0.002],
    [0.62, -0.001],
  ];
  sheet(
    root,
    '',
    (u, v) => {
      const angle = u * 2 * Math.PI,
        [share, lift] = steps[Math.round(v * 6)];
      const along = 0.071 * share * Math.cos(angle) + (share < 0.9 ? -0.006 * (1 - share) : 0),
        up = 0.034 * share * Math.sin(angle);
      const at = middle[1] + along,
        y = middle[0] + up - 0.14 * along;
      return on(y, at, lift);
    },
    56,
    6,
    p.silver,
    true,
  );
  const recess = p.tan;
  sheet(
    root,
    '',
    (u, v) => {
      const angle = u * 2 * Math.PI,
        along = 0.0445 * v * Math.cos(angle);
      return on(middle[0] + 0.0215 * v * Math.sin(angle) - 0.14 * along, middle[1] + along, 0.0008);
    },
    36,
    3,
    recess,
    true,
  );
  for (const at of [0.292, 0.314]) {
    const [x, y] = on(0.727, at, 0.004);
    rounded(root, [0.013, 0.026, 0.0165], p.black, [x, y, at], 0.004);
  }
  const plaque = on(0.728, 0.085, 0.001);
  rounded(root, [0.004, 0.0125, 0.034], p.silver, plaque, 0.002, [0.1, 0, 0]);
  // Woofer grille and the smaller moulded panel above it, ahead of the armrest.
  for (const [y, at, size] of [
    [0.645, 0.335, 0.052],
    [0.43, 0.31, 0.088],
  ])
    sheet(
      root,
      '',
      (u, v) => {
        const angle = u * 2 * Math.PI,
          r = size * v;
        const height = y + r * Math.sin(angle) * 1.1,
          along = Math.min(front - 0.004, at + r * Math.cos(angle));
        return on(height, along, 0.0022 * (1 - v ** 8) - 0.0006);
      },
      44,
      12,
      p.insert,
      true,
    );
  // Leather cover on the back of the mirror sail, with the adjusting knob.
  const corners = sailCorners(side);
  const centre = corners[0].clone().add(corners[1]).add(corners[2]).divideScalar(3);
  sheet(
    root,
    '',
    (u, v) => {
      const at = u * 3,
        i = Math.floor(at) % 3;
      const point = corners[i].clone().lerp(corners[(i + 1) % 3], at - Math.floor(at));
      point
        .sub(centre)
        .multiplyScalar([0.84, 0.8, 0][Math.round(v * 2)])
        .add(centre);
      point.x -= side * [0.012, 0.016, 0.0165][Math.round(v * 2)];
      return point.toArray();
    },
    36,
    2,
    p.tan,
    true,
  );
  cylinder(root, 0.0125, 0.012, p.black, [centre.x - side * 0.022, centre.y - 0.02, centre.z + 0.004]);
  return root;
}
