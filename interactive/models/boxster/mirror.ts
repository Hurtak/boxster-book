import * as THREE from 'three';
import { group } from '../geometry.ts';
import { smoothOutline, span } from './shell.ts';
import type { Palette } from './surfaces';
import { profile, sheet } from './surfaces.ts';

type Point = readonly [number, number, number];
const { clamp, lerp, smoothstep } = THREE.MathUtils;

/*
  The left door mirror, measured in the calibrated photographs. One body bulges
  forward from the rim around the glass. An upper blade lies over it and runs
  into the arm; a lower blade carries it from below. They part at a sharp crease
  and leave a small window beside the door.
*/
// Largest outline, seen from the front [x, y].
const outline = smoothOutline(
  [
    [0.976, 0.916],
    [0.972, 0.934],
    [0.958, 0.954],
    [0.938, 0.969],
    [0.914, 0.981],
    [0.89, 0.99],
    [0.862, 0.9975],
    [0.835, 1.001],
    [0.812, 1],
    [0.795, 0.993],
    [0.7825, 0.98],
    [0.7775, 0.962],
    [0.7795, 0.94],
    [0.7845, 0.915],
    [0.791, 0.892],
    [0.802, 0.876],
    [0.82, 0.867],
    [0.85, 0.8645],
    [0.885, 0.864],
    [0.92, 0.868],
    [0.944, 0.8755],
    [0.96, 0.888],
    [0.971, 0.902],
  ],
  97,
);
// The rim faces slightly towards the driver; the widest point lies ahead of it.
const rim = (x: number) => 0.285 - 0.14 * (x - 0.775);
const lip = 0.024;
// The glass is turned further, so it lies deep in the inner end of the housing.
const glass = (x: number) => rim(x) + 0.011 + 0.2 * Math.max(0, 0.965 - x);
// The foremost line of the body runs level at this height.
const nose = { height: 0.902, from: 0.835, to: 0.925 };
function reach(x: number) {
  const [end, square] = x < 0.845 ? [0.786, 2.6] : [0.976, 1.7],
    t = Math.min(1, (x - 0.845) / (end - 0.845)),
    base = rim(end) + lip;
  return base + (0.398 - base) * (1 - Math.max(0, t) ** square) ** (1 / square);
}
// How far forward the body lies at a position in the front view. Its sections
// are squarer below that line than above it.
function bulge(x: number, y: number) {
  const [low, high] = span(outline, clamp(x, 0.778, 0.9755)),
    up = y - nose.height,
    edge = Math.max(1e-6, up > 0 ? high - nose.height : nose.height - low),
    share = Math.min(1, Math.abs(up) / edge),
    n = up > 0 ? 1.7 : 2.4,
    base = rim(x) + lip;
  return base + Math.max(0, reach(x) - base) * (1 - share ** n) ** (1 / n);
}

// Both blades as pairs of [front edge, outer edge], from the boot outwards. On
// the body the outer edge follows its outline.
const upperBlade: [Point, Point][] = [
  [
    [0.742, 0.9035, 0.414],
    [0.742, 0.921, 0.387],
  ],
  [
    [0.755, 0.9075, 0.41],
    [0.754, 0.9335, 0.362],
  ],
  [
    [0.77, 0.911, 0.4065],
    [0.767, 0.9435, 0.34],
  ],
  [
    [0.782, 0.9145, 0.405],
    [0.776, 0.956, 0.322],
  ],
  [
    [0.795, 0.9185, 0.4035],
    [0.7785, 0.97, 0.31],
  ],
  [
    [0.808, 0.9225, 0.401],
    [0.785, 0.984, 0.308],
  ],
  [
    [0.822, 0.9265, 0.397],
    [0.798, 0.9945, 0.306],
  ],
  [
    [0.838, 0.9315, 0.391],
    [0.817, 1.0005, 0.303],
  ],
  [
    [0.857, 0.9375, 0.38],
    [0.842, 1.0005, 0.3],
  ],
  [
    [0.877, 0.944, 0.362],
    [0.868, 0.9965, 0.296],
  ],
  [
    [0.898, 0.951, 0.338],
    [0.893, 0.989, 0.293],
  ],
  [
    [0.919, 0.9585, 0.311],
    [0.917, 0.9795, 0.289],
  ],
  [
    [0.946, 0.964, 0.285],
    [0.946, 0.964, 0.285],
  ],
];
const lowerBlade: [Point, Point][] = [
  [
    [0.742, 0.8905, 0.414],
    [0.742, 0.876, 0.392],
  ],
  [
    [0.757, 0.889, 0.41],
    [0.757, 0.872, 0.38],
  ],
  [
    [0.777, 0.888, 0.4065],
    [0.777, 0.8695, 0.364],
  ],
  [
    [0.793, 0.8875, 0.404],
    [0.797, 0.868, 0.346],
  ],
  [
    [0.813, 0.8873, 0.401],
    [0.82, 0.867, 0.303],
  ],
  [
    [0.836, 0.8871, 0.397],
    [0.845, 0.8648, 0.299],
  ],
  [
    [0.861, 0.8871, 0.39],
    [0.87, 0.864, 0.296],
  ],
  [
    [0.886, 0.8875, 0.377],
    [0.895, 0.865, 0.292],
  ],
  [
    [0.909, 0.8887, 0.358],
    [0.918, 0.868, 0.289],
  ],
  [
    [0.929, 0.8905, 0.332],
    [0.937, 0.873, 0.286],
  ],
  [
    [0.946, 0.8935, 0.305],
    [0.951, 0.88, 0.284],
  ],
  [
    [0.966, 0.895, 0.282],
    [0.966, 0.895, 0.282],
  ],
];
const run = (points: Point[]) =>
  new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  );
const creaseAt = (x: number) =>
  profile(
    upperBlade.map(([[a, b]]) => [a, b]),
    x,
  );
const ledgeAt = (x: number) =>
  profile(
    lowerBlade.map(([[a, b]]) => [a, b]),
    x,
  );
// From the outline back over the rim: [distance inside the outline, ahead of the rim].
const roll = [
  [0.0005, 0.016],
  [0.0022, 0.008],
  [0.005, 0.0015],
  [0.0075, 0],
  [0.0095, 0.0008],
];
// Share of the full step by which the body stays below a blade. Further out the
// blades end flush with it.
const covered = (x: number, y: number) =>
  Math.max(
    smoothstep(y, creaseAt(x) - 0.03, creaseAt(x)) * (1 - smoothstep(x, 0.91, 0.955)),
    0.6 * smoothstep(-y, -ledgeAt(x) - 0.014, -ledgeAt(x) + 0.001) * (1 - smoothstep(x, 0.93, 0.972)),
  );
// Beside the window the front of the body retreats outwards with height, until
// the upper blade covers it.
function leaning(x: number, y: number) {
  const window = 1 - smoothstep(y, creaseAt(x) + 0.002, creaseAt(x) + 0.03);
  const stretch = 1 + 20 * Math.max(0, y - nose.height) * window;
  return lerp(0.786 + (x - 0.786) / stretch, x, smoothstep(x, 0.83, 0.88));
}

// Triangle ahead of the door glass: foot of the pillar, tip, and rear corner.
export const sailCorners = (side: number) =>
  [
    [0.739, 0.862, 0.527],
    [0.692, 0.985, 0.37],
    [0.745, 0.866, 0.352],
  ].map(([x, y, z]) => new THREE.Vector3(side * x, y, z));

export function mirror(parent: THREE.Object3D, p: Palette, side: number) {
  const root = group(`mirror-${side}`, parent);
  const count = outline.length;
  // The outline runs anticlockwise on the left and has to turn on the right.
  const turn = (u: number) => (side > 0 ? u : 1 - u);
  const at = (x: number, y: number, z: number) => [side * x, y, z];
  // Roughly out of the housing, across the car's width.
  const facing = ({ y, z }: THREE.Vector3) => new THREE.Vector3(0, (y - 0.93) / 0.07, (z - 0.27) / 0.12).normalize();
  const inset = (i: number, by: number) => {
    const [x, y] = outline[i % count],
      [x0, y0] = outline[(i + count - 1) % count],
      [x1, y1] = outline[(i + 1) % count],
      length = Math.hypot(x1 - x0, y1 - y0);
    return [x - (by * (y1 - y0)) / length, y + (by * (x1 - x0)) / length];
  };
  // From the glass over the rim to the outline, then forward to the nose.
  const edge = [[0.0135, Infinity], [0.0105, 0.004], ...[...roll].reverse(), [0, lip]];
  const steps = 40;
  sheet(
    root,
    '',
    (u, v) => {
      const i = Math.round(turn(u) * count) % count,
        row = Math.round(v * (edge.length - 1 + steps));
      if (row < edge.length - 1) {
        const [by, ahead] = edge[row],
          [x, y] = inset(i, by + (row > 2 ? 0.0013 * covered(...outline[i]) : 0));
        return at(x, y, Math.min(rim(x) + ahead, glass(x) + 0.006));
      }
      const [ox, oy] = outline[i],
        from = clamp(ox, nose.from, nose.to),
        t = ((row - edge.length + 1) / steps) ** 1.8;
      const x = lerp(ox, from, t),
        y = lerp(oy, nose.height, t),
        z = bulge(leaning(x, y), y);
      const point = new THREE.Vector3(x, y, z);
      return at(...point.addScaledVector(facing(point), -0.0045 * covered(x, y)).toArray());
    },
    count,
    edge.length - 1 + steps,
    p.paint,
    true,
  );
  // A blade is a closed loop: over its face from the front edge to the outer one,
  // round into the rim or the rear of the arm, and back underneath.
  const blade = (name: string, pairs: [Point, Point][], up: number, square: number, body: number) => {
    const front = run(pairs.map(([a]) => a)),
      outer = run(pairs.map(([, b]) => b));
    const faces = 20,
      loop = faces + roll.length + 4;
    sheet(
      root,
      name,
      (u, v) => {
        const k = Math.round((side * up > 0 ? u : 1 - u) * loop) % loop,
          a = front.getPoint(v),
          b = outer.getPoint(v);
        // Where the blade lies on the body it takes over the body's own shape.
        const on = smoothstep(v, body - 0.12, body + 0.06);
        const settle = (point: THREE.Vector3) => {
          point.z = lerp(point.z, bulge(point.x, point.y), on);
          return point;
        };
        if (k <= faces) {
          const w = k === 1 ? 0.16 : k === 0 ? 0 : Math.max(0.16, k / faces),
            angle = (w * Math.PI) / 2,
            rise = Math.sin(angle) ** (2 / square),
            fall = Math.cos(angle) ** (2 / square);
          const point = new THREE.Vector3(lerp(a.x, b.x, rise), lerp(a.y, b.y, rise), lerp(b.z, a.z, fall));
          return at(...settle(point).toArray());
        }
        const free = 1 - smoothstep(v, body - 0.22, body - 0.04);
        const inward = new THREE.Vector3(clamp(b.x, nose.from, nose.to) - b.x, nose.height - b.y, 0).normalize();
        const over = (row: number) => {
          const point = b.clone().addScaledVector(inward, roll[row][0]),
            angle = ((row + 1) / roll.length) * (Math.PI / 2);
          point.z = rim(point.x) + roll[row][1];
          const arm = new THREE.Vector3(0, -up * 0.011 * (1 - Math.cos(angle)), -0.014 * Math.sin(angle)).add(b);
          return point.lerp(arm, free);
        };
        const row = k - faces - 1,
          past = row - roll.length;
        const point =
          past < 0
            ? over(row)
            : past < 2
              ? over(roll.length - 1)
                  .lerp(a, past ? 0.75 : 0.35)
                  .addScaledVector(inward, 0.004)
              : settle(a.clone()).add(new THREE.Vector3(0, -up * 0.003, -0.004));
        return at(...point.toArray());
      },
      loop,
      96,
      p.paint,
      true,
    );
  };
  blade(`mirror-blade-${side}`, upperBlade, 1, 1.5, 0.5);
  blade(`mirror-foot-${side}`, lowerBlade, -1, 2.3, 0.42);
  // Glass on its black carrier, set back inside the rim.
  const pane = p.chrome.clone();
  pane.setValues({ name: 'Mirror glass', color: '#dfe6ea', metalness: 1, roughness: 0.03 });
  const plate = (name: string, by: number, depth: number, material: THREE.Material) => {
    const middle = [0.872, 0.932];
    sheet(
      root,
      name,
      (u, v) => {
        const [x, y] = inset(Math.round(turn(u) * count) % count, by);
        const px = lerp(x, middle[0], v),
          py = lerp(y, middle[1], v);
        return at(px, py, glass(px) + depth);
      },
      count,
      1,
      material,
      true,
    );
  };
  plate('', 0.0125, 0.004, p.black);
  plate(`mirror-glass-${side}`, 0.017, 0, pane);
  sail(root, p, side);
  // The boot on the sail and the painted cuff that both blades grow out of:
  // [distance from the centre plane, middle, half length, half height].
  const sleeve = (rows: readonly (readonly number[])[], material: THREE.Material) =>
    sheet(
      root,
      '',
      (u, v) => {
        const angle = turn(u) * 2 * Math.PI,
          [x, middle, long, high] = rows[Math.round(v * (rows.length - 1))];
        return at(x, 0.8985 + high * Math.sin(angle), middle - long * Math.cos(angle));
      },
      40,
      rows.length - 1,
      material,
      true,
    );
  sleeve(
    [
      [0.715, 0.424, 0.045, 0.0225],
      [0.732, 0.424, 0.045, 0.0225],
      [0.7365, 0.42, 0.0435, 0.0225],
      [0.7405, 0.4145, 0.0405, 0.022],
      [0.7435, 0.411, 0.038, 0.0212],
      [0.744, 0.41, 0.033, 0.018],
    ],
    p.black,
  );
  sleeve(
    [
      [0.74, 0.4145, 0.038, 0.0205],
      [0.7465, 0.4075, 0.0355, 0.0205],
      [0.754, 0.4005, 0.0315, 0.02],
      [0.7615, 0.395, 0.0255, 0.0185],
      [0.767, 0.391, 0.0175, 0.015],
      [0.7705, 0.389, 0.0085, 0.008],
      [0.771, 0.3885, 0.0001, 0.0001],
    ],
    p.paint,
  );
  return root;
}

// Black sail in the corner between the A-pillar and the door glass.
function sail(root: THREE.Object3D, p: Palette, side: number) {
  const corners = sailCorners(side);
  const facing = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
  if (facing.x * side < 0) facing.negate();
  const edge = [0, 1, 2].flatMap((i) => {
    const corner = corners[i],
      before = corners[(i + 2) % 3].clone().sub(corner).normalize(),
      after = corners[(i + 1) % 3].clone().sub(corner).normalize();
    return Array.from({ length: 7 }, (_, k) => {
      const t = k / 6;
      return corner
        .clone()
        .addScaledVector(before, 0.012 * (1 - t) ** 2)
        .addScaledVector(after, 0.012 * t * t);
    });
  });
  const middle = corners[0].clone().add(corners[1]).add(corners[2]).divideScalar(3);
  sheet(
    root,
    `mirror-sail-${side}`,
    (u, v) => {
      const point = edge[Math.round(u * edge.length) % edge.length].clone();
      const [scale, out] = [
        [1, -0.012],
        [1, 0.0015],
        [0.975, 0.004],
        [0.9, 0.005],
        [0, 0.005],
      ][Math.round(v * 4)];
      return point.sub(middle).multiplyScalar(scale).add(middle).addScaledVector(facing, out).toArray();
    },
    edge.length,
    4,
    p.black,
    true,
  );
}
