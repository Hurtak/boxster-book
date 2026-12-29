import * as THREE from 'three';
import { cylinder, group, lathe, mesh, triangulated } from '../geometry.ts';
import { steeringCentre, steeringColumn, steeringWheel } from './steering.ts';
import type { Palette } from './surfaces';
import { line3, profile, rounded, seam, sheet } from './surfaces.ts';
import { windscreenPoint } from './windscreen.ts';

const dashHalfWidth = 0.645;
const columnAt = steeringCentre[0];

// Rear face of the dashboard above the trim strip. It curves forwards to the doors.
const faceAt = (x: number) => 0.4154 + 0.052 * x * x;
// Front edge of the leather, by distance from the middle. A dark panel carries on to the base of
// the glass.
const leatherEnd = (x: number) => 0.6577 - 0.3983 * Math.abs(x) ** 3;
const endHeight = (x: number) => 0.8984 - 0.0234 * x ** 2 - 0.1282 * x ** 4;

// Upper leather from the strip, up the leaning face, over the rolled edge and forwards.
// t: [distance ahead of the face, height, share of the droop towards the doors, share of the
// run to the front edge].
const upper = [
  [0, 0, 0.775, 0, 0],
  [0.0847, 0.0052, 0.8, 0, 0],
  [0.1973, 0.0209, 0.83, 0.02, 0],
  [0.2618, 0.0326, 0.8455, 0.16, 0],
  [0.2957, 0.04, 0.8525, 0.25, 0],
  [0.3362, 0.05, 0.86, 0.375, 0],
  [0.3777, 0.06, 0.867, 0.5, 0],
  [0.4153, 0.07, 0.8723, 0.625, 0],
  [0.4674, 0.085, 0.8773, 0.81, 0],
  [0.5183, 0.1, 0.8803, 1, 0],
  [1, 0.1, 0.8803, 1, 1],
];
const column = (table: readonly (readonly number[])[], i: number) => table.map((row) => [row[0], row[i]]);
const [ahead, height, droop, run] = [1, 2, 3, 4].map((i) => column(upper, i));
// Ahead of the dials it swells into a low mound, on which their hood stands.
const { smoothstep } = THREE.MathUtils;
const mound = (x: number, z: number) =>
  0.0132 *
  (1 - smoothstep(Math.abs(x - columnAt), 0.12, 0.218)) *
  smoothstep(z - faceAt(x), 0.03, 0.09) *
  (1 - smoothstep(z, 0.5074, leatherEnd(x)));
export function dashTop(x: number, t: number) {
  const low = 0.037 * x * x,
    share = profile(run, t),
    edge = 0.8803 - low;
  const y = profile(height, t) - low * profile(droop, t),
    z = faceAt(x) + profile(ahead, t) + (leatherEnd(x) - faceAt(x) - 0.1) * share;
  return [x, y + (endHeight(x) - edge) * share - 0.0084 * share * (1 - share) + mound(x, z), z];
}
// Lower leather, which swells out below the strip and turns under to the footwell.
const lower = [
  [0, 0.03, 0.745],
  [0.074, 0.018, 0.725],
  [0.1587, 0.0085, 0.7],
  [0.2193, 0.002, 0.682],
  [0.2767, 0, 0.664],
  [0.3221, 0.003, 0.65],
  [0.3792, 0.013, 0.635],
  [0.4611, 0.034, 0.62],
  [0.5563, 0.06, 0.605],
  [0.6868, 0.097, 0.587],
  [0.8159, 0.134, 0.57],
  [0.9245, 0.166, 0.558],
  [1, 0.188, 0.549],
];
const [lowerAhead, lowerHeight] = [1, 2].map((i) => column(lower, i));
const dashLower = (x: number, t: number) => [x, profile(lowerHeight, t), faceAt(x) + profile(lowerAhead, t)];

/** The ignition lock and the light switch sit in this leather, between the column and the door, and face the driver. */
export const ignitionLock = dashLower(0.4805, 0.115),
  lightSwitch = dashLower(0.5715, 0.115),
  dialTilt = 0.42;

// Distance ahead of the lower leather at a given height.
const lowerAt = lower.map(([t, , y]) => [y, t]).reverse();
const underStrip = (x: number, y: number) => dashLower(x, profile(lowerAt, y))[2];

// Distance ahead of the leaning face at a given height, also by distance from the column.
function faceZ(x: number, y: number) {
  let low = 0,
    high = 0.5;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (dashTop(x, middle)[1] < y) low = middle;
    else high = middle;
  }
  return dashTop(x, low)[2];
}
const onFace = (out: number, y: number) => faceZ(columnAt + out, y);
// Height of the leather at a given distance ahead.
function heightAt(x: number, z: number) {
  let low = 0,
    high = 1;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (dashTop(x, middle)[2] < z) low = middle;
    else high = middle;
  }
  return dashTop(x, low)[1];
}

// Leather hood over the dials: a shell with a flat arch that opens towards the driver. In plan it
// covers a rounded rectangle ahead of its side ends, which meet the leaning face.
const hoodHalf = 0.178,
  hoodRear = 0.44,
  hoodLength = 0.0814,
  hoodPlan = 3.9;
// How far the arch has fallen from its middle to its end.
const archFall = (share: number) => 0.87 * share ** 2 + 0.13 * share ** 8;
function hoodHeight(out: number, z: number) {
  const side = Math.abs(out) / hoodHalf,
    front = Math.max(0, z - hoodRear) / hoodLength,
    reach = Math.min(1, (side ** hoodPlan + front ** hoodPlan) ** (1 / hoodPlan)),
    ahead = front / Math.max(1e-6, side + front);
  const crown = 0.945 - 0.069 * (z - 0.42),
    base = Math.max(0.838, heightAt(columnAt + out, z) - 0.0006);
  return crown - (crown - base) * ((1 - ahead) * archFall(reach) + ahead * reach ** 2.54);
}
// Point on the hood, across the arch and from its lip to its front edge. The middle of the lip
// reaches further back than its ends.
function hood(u: number, v: number, inset: number) {
  const c = Math.cos((0.012 + 0.976 * u) * Math.PI),
    side = Math.abs(c),
    out = (hoodHalf - inset) * c;
  const lip = hoodRear - 0.042 * (1 - side ** 2.15),
    back = lip + (onFace(out, 0.838) + 0.002 - lip) * side ** 40,
    front = hoodRear + hoodLength * (1 - side ** hoodPlan) ** (1 / hoodPlan);
  const z = back + (front - back) * (1 - (1 - v) ** 1.5);
  return [columnAt + out, hoodHeight(hoodHalf * c, z) - inset * (1 - archFall(side)), z];
}
// Half the width that the hood covers where the leather below it has this height.
function hoodCover(y: number, z: (out: number) => number) {
  for (let out = 0.17; out > 0.1; out -= 0.0005) if (hoodHeight(out, z(out)) > y + 0.0015) return out;
  return 0.1;
}

const openingTop = 0.4418,
  openingBottom = 0.653;
// The dials and the steering column share one opening. Half its width, by height.
const openingHalf = [
  [0.653, 0.0805],
  [0.71, 0.094],
  [0.745, 0.1015],
  [0.775, 0.118],
  [0.786, 0.118],
  [0.801, 0.139],
  [0.829, 0.1525],
  [0.845, 0.166],
  ...[0.857, 0.865, 0.873].map((y) => [y, hoodCover(y, (out) => onFace(out, y))]),
  [0.883, hoodCover(0.883, (out) => dashTop(columnAt + out, openingTop)[2])],
];
// Panels are drawn as if the opening had straight sides here, then moved to its edge.
const openingSide = 0.15;
function besideOpening(x: number, y: number) {
  const out = Math.abs(x - columnAt);
  if (out > 0.2) return x;
  const half = profile(openingHalf, y);
  const moved =
    out < openingSide ? (out * half) / openingSide : half + ((out - openingSide) * (0.2 - half)) / (0.2 - openingSide);
  return columnAt + Math.sign(x - columnAt) * moved;
}
// Air outlets: middle of the ring [side, height, ahead]. They lean with the face.
const vents = [
  [-0.589, 0.8095, 0.4435],
  [-0.0695, 0.812, 0.429],
  [0.0695, 0.812, 0.429],
  [0.589, 0.8095, 0.4435],
];
const ventLean = 0.45,
  ventShape = [0.91, 1.035],
  // The leather rolls into a recess round each outlet, from this distance.
  recess = 0.0515;
// Middle of the back of each outlet, where its air duct arrives along the tilted axis.
export const outletTilt = ventLean;
export const outletBacks = vents.map(([x, y, z]) => [
  x,
  y - 0.067 * Math.sin(ventLean),
  z + 0.067 * Math.cos(ventLean),
]);
// Point where the leather lies behind a place in the plane of an outlet, by angle and distance
// from its middle. Below the leather the point runs straight on down.
function behindOutlet([x0, y0, z0]: readonly number[], angle: number, distance: number) {
  const x = x0 + ventShape[0] * distance * Math.cos(angle),
    up = ventShape[1] * distance * Math.sin(angle);
  const along = ([, y, z]: readonly number[]) => (y - y0) * Math.cos(ventLean) + (z - z0) * Math.sin(ventLean) - up;
  const foot = dashTop(x, 0),
    short = along(foot);
  if (short > 0) return { t: 0, point: [x, foot[1] - short / Math.cos(ventLean), foot[2]] };
  let low = 0,
    high = 0.7;
  for (let i = 0; i < 22; i++) {
    const middle = (low + high) / 2;
    if (along(dashTop(x, middle)) < 0) low = middle;
    else high = middle;
  }
  return { t: low, point: dashTop(x, low) };
}
// Lower and upper edge of the opening for an outlet at this distance from the middle of the car.
function ventOpening(x: number) {
  const half = ventShape[0] * recess,
    vent = vents.find(([middle]) => Math.abs(x - middle) < half - 1e-6);
  if (!vent) return undefined;
  const angle = Math.acos((x - vent[0]) / half);
  return [-angle, angle].map((at) => behindOutlet(vent, at, recess).t);
}

// Sample positions from one value to another with a local spacing.
function samples(from: number, to: number, longest: number, spacing: (at: number) => number) {
  const values = [from];
  while (values[values.length - 1] < to - 1e-9) {
    const at = values[values.length - 1];
    values.push(Math.min(to, at + Math.min(longest, spacing(at), spacing(at + spacing(at)))));
  }
  return values;
}

export function dashboard(parent: THREE.Object3D, p: Palette) {
  const root = group('dashboard', parent);
  const across = (u: number) => (u * 2 - 1) * dashHalfWidth;
  // Columns crowd around the outlets so their openings stay round. Two more follow the sides of
  // the opening for the dials.
  const sides = [-dashHalfWidth, columnAt - openingSide, columnAt + openingSide, dashHalfWidth],
    round = vents.flatMap(([x]) =>
      Array.from({ length: 21 }, (_, i) => x - ventShape[0] * recess * Math.cos((i / 20) * Math.PI)),
    );
  const between = (longest: number, spacing: (at: number) => number, stops: readonly number[]) =>
    stops.slice(1).flatMap((to, i) => samples(stops[i], to, longest, spacing).slice(i ? 1 : 0));
  const columns = between(
    0.024,
    () => 0.024,
    [...sides, ...round].sort((a, b) => a - b),
  );
  // The rows part at the middle of the outlets and close again above them.
  const parting = 0.128,
    spacing = (t: number) => (t < 0.3 ? 0.012 : t < 0.52 ? 0.02 : 0.045),
    under = between(0.045, spacing, [0, parting]),
    rows = [...under, ...between(0.045, spacing, [parting, openingTop, 1])];
  const pick = (values: number[], t: number) => {
    const at = t * (values.length - 1),
      i = Math.min(values.length - 2, Math.floor(at));
    return values[i] + (values[i + 1] - values[i]) * (at - i);
  };
  const openings = new Map<number, number[] | undefined>();
  const openingAt = (x: number) => {
    if (!openings.has(x)) openings.set(x, ventOpening(x));
    return openings.get(x);
  };
  const rowOf = (v: number) => v * (rows.length - 1);
  sheet(
    root,
    'curved-tan-dashboard',
    (u, v) => {
      const x = pick(columns, u),
        opening = openingAt(x),
        row = rowOf(v);
      let t = pick(rows, v);
      if (opening && t < openingTop) {
        const [low, high] = opening;
        if (row <= under.length - 1) t *= low / parting;
        else if (row >= under.length) t = high + ((t - parting) * (openingTop - high)) / (openingTop - parting);
        else t = low + (high - low) * (row - under.length + 1);
      }
      return dashTop(besideOpening(x, dashTop(x, t)[1]), t);
    },
    columns.length - 1,
    rows.length - 1,
    p.tan,
    false,
    ([x, y, z], u, v) =>
      (Math.floor(rowOf(v)) === under.length - 1 && Boolean(openingAt(pick(columns, u)))) ||
      (Math.abs(x - columnAt) < profile(openingHalf, y) && z < dashTop(x, openingTop)[2]),
  );
  const kneeColumns = between(0.024, () => 0.024, sides),
    kneeRows = between(0.025, () => 0.025, [0, 0.3083, 1]);
  sheet(
    root,
    'glovebox-and-knee-panel',
    (u, v) => {
      const t = pick(kneeRows, v);
      return dashLower(besideOpening(pick(kneeColumns, u), Math.max(openingBottom, profile(lowerHeight, t))), t);
    },
    kneeColumns.length - 1,
    kneeRows.length - 1,
    p.tan,
    false,
    // The centre stack stands in front of its middle.
    ([x, y]) => Math.abs(x) < 0.1 || (y > openingBottom && Math.abs(x - columnAt) < profile(openingHalf, y)),
  );
  for (const side of [-1, 1]) endCap(root, p, side);
  // Dark cover from the lower edge of the leather to the bulkhead.
  sheet(
    root,
    '',
    (u, v) => {
      const [x, y, z] = dashLower(across(u), 1);
      return [x, y + 0.0004 + 0.0156 * v, z - 0.002 + (0.802 - z) * v];
    },
    12,
    1,
    p.shadow,
  );
  // Dark panel between the leather and the glass, with the slot of the demister.
  const glassBase = (x: number) => windscreenPoint((x / 0.724 + 1) / 2, 0)[2];
  sheet(
    root,
    'dashboard-front-panel',
    (u, v) => {
      const x = across(u),
        [, y, z] = dashTop(x, 1);
      return [x, y - 0.0015 - (y - 0.86) * v ** 1.6, z - 0.004 + (glassBase(x) - 0.004 - z) * v];
    },
    48,
    8,
    p.charcoal,
  );
  // Demister slots between the leather and the panel. They taper off towards the pillars.
  for (const side of [-1, 1])
    sheet(
      root,
      `demister-slot-${side}`,
      (u, v) => {
        const far = Math.max(0, (u - 0.8) / 0.2),
          x = side * (0.03 + 0.404 * u);
        const [, y, z] = dashTop(x, 1);
        return [x, y - 0.0008, z - 0.0008 + 0.028 * (v + (1 - v) * far)];
      },
      40,
      1,
      p.shadow,
    );
  // Cover of the light sensor, which narrows towards the glass.
  sheet(
    root,
    'light-sensor-cover',
    (u, v) => {
      const z = 0.626 + 0.162 * v,
        t = 2 * u - 1;
      const half = profile(
        [
          [0.626, 0.031],
          [0.6395, 0.0432],
          [0.6525, 0.0545],
          [0.6825, 0.0497],
          [0.736, 0.0395],
          [0.788, 0.026],
        ],
        z,
      );
      const edge = Math.max(Math.abs(t) ** 8, (1 - Math.min(1, v * 14)) ** 2);
      const under = heightAt(t * half, Math.min(z, 0.655)) - 0.09 * Math.max(0, z - 0.655);
      return [t * half, under + 0.0045 - 0.007 * edge, z];
    },
    20,
    28,
    p.black,
  );
  strip(root, p);
  // Joints beside the middle section, which run in to the sensor cover: [t, half width].
  const beside = [
    [0, 0.1255],
    [0.12, 0.124],
    [0.215, 0.1217],
    [0.3, 0.1168],
    [0.4, 0.1062],
    [0.5, 0.0938],
    [0.62, 0.0818],
    [0.76, 0.0706],
    [0.985, 0.055],
  ];
  for (const side of [-1, 1])
    line3(
      root,
      Array.from({ length: 70 }, (_, i) => dashTop(side * profile(beside, 0.985 * (i / 69)), 0.985 * (i / 69))),
      0.0006,
      p.seam,
    );
  // The glovebox lid ends short of the middle section and of the door.
  const joint = (x: number, from: number, to: number) =>
    seam(
      root,
      Array.from({ length: 24 }, (_, i) => dashLower(x, from + ((to - from) * i) / 23)),
      [0, 0.3, -0.9],
      p,
      0,
    );
  for (const x of [-0.534, -0.128]) joint(x, 0.01, 0.62);
  line3(
    root,
    Array.from({ length: 20 }, (_, i) => dashLower(-0.534 + (0.406 * i) / 19, 0.62)),
    0.0011,
    p.seam,
  );
  joint(0.6, 0.01, 0.8);
  gloveboxLatch(root, p);
  // Each turns towards the nearer seat.
  for (const vent of vents) airVent(root, p, vent, Math.sign(vent[0]) * (Math.abs(vent[0]) < 0.3 ? -0.25 : 0.25));
  // Hazard switch on its own oval boss between the middle outlets.
  const hazard = group('hazard-switch', root, [0, 0.8092, 0.4192]);
  hazard.rotation.x = ventLean;
  hazard.scale.set(0.91, 1.035, 1);
  // Turned parts: [radius, distance out towards the driver].
  for (const [section, material] of [
    [
      [
        [0.0172, -0.012],
        [0.0172, -0.0018],
        [0.0164, -0.0006],
        [0.0148, 0],
        [0.0122, -0.0002],
        [0.0114, -0.0012],
        [0.0112, -0.004],
      ],
      p.tan,
    ],
    [
      [
        [0.0108, -0.004],
        [0.0108, -0.0012],
        [0.0102, -0.0004],
        [0, 0],
      ],
      p.key,
    ],
  ] as const)
    mesh(hazard, lathe(section, 44), material, [0, 0, 0], [-Math.PI / 2, 0, 0]);
  mesh(hazard, new THREE.RingGeometry(0.0038, 0.0049, 3, 1, Math.PI / 6), p.needle, [0, -0.0004, -0.0003]);
  const boss = Array.from({ length: 32 }, (_, i) => {
    const angle = (i / 32) * 2 * Math.PI,
      x = 0.0166 * Math.cos(angle),
      y = 0.808 + 0.0172 * Math.sin(angle);
    return [x, y, faceZ(x, y) - 0.0002];
  });
  line3(root, boss, 0.0007, p.seam, true);
  // Side window demisters above the outer outlets: slots by their ends and distance ahead.
  const onTop = (x: number, z: number, lift: number) => [x, heightAt(x, z) + lift, z];
  for (const side of [-1, 1]) {
    for (const [from, to, inner, outer] of [
      [0.58, 0.6, 0.5596, 0.5607],
      [0.572, 0.602, 0.5445, 0.5477],
      [0.567, 0.6048, 0.5294, 0.5321],
      [0.5645, 0.6074, 0.5144, 0.5168],
      [0.5665, 0.608, 0.5034, 0.5054],
    ])
      sheet(
        root,
        '',
        (u, v) =>
          onTop(
            side * (from + (to - from) * u),
            inner + (outer - inner) * u + 0.0052 * (v - 0.5) * (1 - (2 * u - 1) ** 8),
            0.0005,
          ),
        8,
        2,
        p.shadow,
      );
    line3(
      root,
      [
        [0.5562, 0.503],
        [0.5575, 0.528],
        [0.563, 0.551],
        [0.573, 0.566],
        [0.588, 0.5712],
        [0.6005, 0.567],
        [0.6075, 0.553],
        [0.6125, 0.53],
        [0.617, 0.507],
        [0.6135, 0.4985],
        [0.6, 0.4965],
        [0.575, 0.4955],
        [0.56, 0.4965],
      ].map(([x, z]) => onTop(side * x, z, 0.0001)),
      0.0006,
      p.seam,
      true,
    );
  }
  for (const [place, size] of [
    [ignitionLock, 0.0193],
    [lightSwitch, 0.0315],
  ] as const) {
    const dial = group('', root, place);
    dial.rotation.x = dialTilt;
    cylinder(dial, 0.0365, 0.003, p.tan, [0, 0, 0], [Math.PI / 2, 0, 0]);
    mesh(dial, new THREE.TorusGeometry(0.0355, 0.0022, 8, 48), p.tan, [0, 0, -0.001]);
    cylinder(dial, size, 0.005, p.black, [0, 0, -0.0012], [Math.PI / 2, 0, 0]);
    if (size < 0.02) {
      mesh(dial, new THREE.TorusGeometry(0.0235, 0.0024, 8, 40), p.tan, [0, 0, -0.0012]);
      cylinder(dial, 0.0135, 0.007, p.silver, [0, 0, -0.0014], [Math.PI / 2, 0, 0]);
      rounded(dial, [0.0026, 0.011, 0.003], p.black, [0, 0, -0.0044], 0.001);
    } else rounded(dial, [0.0105, 0.048, 0.013], p.key, [0, 0, -0.007], 0.004, [0, 0, 0.5]);
  }
  instruments(root, p);
  return root;
}

// Satin pull under a rolled edge, with the round lock at its inner end.
function gloveboxLatch(root: THREE.Object3D, p: Palette) {
  const [x0, y0] = [-0.3265, 0.6465],
    [long, high] = [0.043, 0.0155];
  const latch = group('glovebox-latch', root);
  // Rings inside its outline: [inset, distance out from the leather].
  const ring = (steps: readonly (readonly number[])[], material: THREE.Material) =>
    sheet(
      latch,
      '',
      (u, v) => {
        const [inset, out] = steps[Math.round(v * (steps.length - 1))],
          angle = u * 2 * Math.PI,
          c = Math.cos(angle);
        const x = x0 + (Math.abs(c) < 1e-6 ? 0 : Math.sign(c)) * (long - high) + (high - inset) * c,
          y = y0 + (high - inset) * Math.sin(angle);
        return [x, y, underStrip(x, y) - out];
      },
      48,
      steps.length - 1,
      material,
      true,
    );
  ring(
    [
      [-0.0018, 0.0004],
      [0.0002, 0.0005],
    ],
    p.shadow,
  );
  ring(
    [
      [0, -0.001],
      [0, 0.0022],
      [0.0008, 0.0038],
      [0.0022, 0.0045],
      [0.0036, 0.0038],
      [0.0042, 0.0018],
      [0.0042, -0.004],
    ],
    p.hoop,
  );
  const inside = high - 0.0042,
    lock = x0 + 0.0245;
  // The pull curves in under the edge. The plate with the lock stays level, and a dark
  // backing shows in the joint between them.
  const plate = (from: number, to: number, out: number, hollow: number, material: THREE.Material) =>
    sheet(
      latch,
      '',
      (u, v) => {
        const x = from + (to - from) * u,
          beyond = Math.max(0, Math.abs(x - x0) - (long - high));
        const y = y0 + Math.sqrt(Math.max(0, inside ** 2 - beyond ** 2)) * (1 - 2 * v);
        return [x, y, underStrip(x, y) - out + hollow * Math.sin(Math.PI * v) ** 0.8];
      },
      16,
      10,
      material,
    );
  plate(x0 - long + 0.0042, x0 + long - 0.0042, 0.0004, 0, p.shadow);
  plate(x0 - long + 0.0043, lock - 0.0113, 0.0036, 0.0028, p.hoop);
  plate(lock - 0.0105, x0 + long - 0.0043, 0.0036, 0, p.hoop);
  const keyhole = group('', latch, [lock, y0 + 0.0015, underStrip(lock, y0 + 0.0015) - 0.0039]);
  keyhole.rotation.x = -0.35;
  mesh(keyhole, new THREE.TorusGeometry(0.0062, 0.0013, 8, 32), p.chrome);
  mesh(keyhole, new THREE.CircleGeometry(0.0056, 24), p.shadow, [0, 0, -0.0006]);
}

// Rounded end of the dashboard beside the door.
function endCap(root: THREE.Object3D, p: Palette, side: number) {
  const outline = [
    ...Array.from({ length: 21 }, (_, i) => dashLower(dashHalfWidth, 1 - i / 20)),
    ...Array.from({ length: 21 }, (_, i) => dashTop(dashHalfWidth, i / 20)),
  ];
  sheet(
    root,
    '',
    (u, v) => {
      const [, y, z] = outline[Math.round(u * (outline.length - 1))],
        inwards = [0, 0.006, 0.02, 0.2][Math.round(v * 3)];
      return [
        side * (dashHalfWidth + [0, 0.005, 0.0085, 0.0085][Math.round(v * 3)]),
        y + (0.74 - y) * Math.min(1, inwards * 3),
        Math.min(0.66, z + inwards),
      ];
    },
    outline.length - 1,
    3,
    p.tan,
  );
}

// Dark trim strip from door to door, with its joints.
function strip(root: THREE.Object3D, p: Palette) {
  const section = [
    [0.7765, 0.0015],
    [0.7755, 0],
    [0.772, -0.0035],
    [0.766, -0.005],
    [0.7595, -0.0045],
    [0.753, -0.001],
    [0.748, 0.006],
    [0.7455, 0.015],
    [0.7455, 0.034],
  ];
  const at = (x: number, i: number, lift = 0) => [x, section[i][0], faceAt(x) + section[i][1] - lift];
  // It stops on both sides of the steering column, where leather takes over.
  const run = (name: string, from: (share: number) => number, to: number, material: THREE.Material, lift = 0) =>
    sheet(
      root,
      name,
      (u, v) => {
        const i = Math.round(u * (section.length - 1)),
          start = from(i / (section.length - 1));
        return at(start + (to - start) * v, i, lift);
      },
      section.length - 1,
      28,
      material,
    );
  const stop = 0.1535;
  run('dashboard-trim-strip', () => -dashHalfWidth, columnAt - stop, p.trim);
  run('dashboard-trim-strip-end', () => columnAt + stop, dashHalfWidth, p.trim);
  for (const side of [-1, 1])
    run('', (share) => columnAt + side * (0.0925 + 0.009 * share), columnAt + side * (stop + 0.002), p.tan, -0.0006);
  // Closed ends beside the doors.
  for (const x of [-dashHalfWidth, dashHalfWidth])
    sheet(
      root,
      '',
      (u, v) => {
        const [, y, z] = at(x, Math.round(u * (section.length - 1)));
        return [x, y + (0.761 - y) * v, z + (faceAt(x) + 0.03 - z) * v];
      },
      section.length - 1,
      1,
      p.trim,
    );
  for (const x of [-0.532, -0.479, -0.176, -0.125, 0.125, 0.532])
    line3(
      root,
      section.slice(1, -1).map((_, i) => at(x, i + 1, 0.0002)),
      0.0009,
      p.black,
    );
  // Central locking button.
  rounded(root, [0.021, 0.0105, 0.004], p.key, [0, 0.7625, faceAt(0) - 0.0045], 0.0012, [0.05, 0, 0]);
}

// Oval outlet: a black housing with a slim rim, a thin silver ring, five bowed blades, a
// thumbwheel on the car's left and an adjuster with a bright edge. It is less steep than the
// leather, so its upper edge stands proud. Every outlet is the same part; its blades turn.
function airVent(parent: THREE.Object3D, p: Palette, position: readonly number[], turn: number) {
  const around = 48;
  // The leather's rolled edge: [distance from the middle, depth below the surface]. It starts just
  // under the edge of the opening.
  const roll = [
    [recess + 0.0009, 0.0003],
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const turned = (i / 5) * (Math.PI / 2);
      return [recess - 0.0051 * Math.sin(turned), 0.0001 + 0.0036 * (1 - Math.cos(turned))];
    }),
  ];
  sheet(
    parent,
    '',
    (u, v) => {
      const [distance, depth] = roll[Math.round(v * (roll.length - 1))],
        { point } = behindOutlet(position, u * 2 * Math.PI, distance);
      return [point[0], point[1] - depth * Math.sin(ventLean), point[2] + depth * Math.cos(ventLean)];
    },
    around,
    roll.length - 1,
    p.tan,
    true,
  );
  const root = group('', parent, [...position]);
  root.rotation.x = ventLean;
  root.scale.set(ventShape[0], ventShape[1], 1);
  const ring = (section: readonly (readonly number[])[], material: THREE.Material, deeper = (_: number) => 1) =>
    sheet(
      root,
      '',
      (u, v) => {
        const angle = u * 2 * Math.PI,
          [r, z] = section[Math.round(v * (section.length - 1))];
        return [r * Math.cos(angle), r * Math.sin(angle), z * deeper(angle)];
      },
      around,
      section.length - 1,
      material,
      true,
    );
  ring(
    [
      [0.0434, 0.0022],
      [0.0432, -0.0014],
      [0.042, -0.0036],
      [0.0404, -0.0038],
      [0.0393, -0.0022],
      [0.0393, 0.0015],
    ],
    p.silver,
  );
  ring(
    [
      [0.0433, -0.0014],
      [0.0444, -0.0032],
      [0.0457, -0.0031],
      [0.0466, -0.0016],
      [0.0468, 0.0006],
      [0.0468, 0.05],
    ],
    p.black,
  );
  // Dark inside. It is shallow at the bottom, where the trim strip crosses behind it.
  ring(
    [
      [0.0394, 0],
      [0.037, 0.0018],
      [0.033, 0.0044],
      [0.0305, 0.0056],
      [0.029, 0.012],
      [0, 0.016],
    ],
    p.shadow,
    (angle) => 1 + 3 * smoothstep(Math.sin(angle), -0.8, 0.1),
  );
  const bow = (y: number) => 0.0055 * (y / 0.037) ** 2 - 0.001;
  const section = [
    [-0.0011, 0.014],
    [-0.0011, 0.0014],
    [-0.0006, 0],
    [0.0006, 0],
    [0.0011, 0.0014],
    [0.0011, 0.014],
  ];
  const turned = (x: number) => {
    const part = group('', root, [x, 0, 0.007]);
    part.rotation.y = turn;
    return part;
  };
  for (let i = -2; i <= 2; i++) {
    const half = Math.sqrt(0.0385 ** 2 - (i * 0.0134) ** 2);
    sheet(
      turned(i * 0.0134),
      '',
      (u, v) => {
        const [x, z] = section[Math.round(u * section.length) % section.length],
          y = half * (2 * v - 1);
        return [x, y, z + bow(y) - 0.007];
      },
      section.length,
      12,
      p.key,
      true,
    );
  }
  const adjuster = turned(0);
  rounded(adjuster, [0.0046, 0.0295, 0.02], p.key, [0, 0, -0.006], 0.0016);
  rounded(adjuster, [0.0036, 0.03, 0.0036], p.chrome, [0, 0, -0.0155], 0.0016);
  // Ribbed rim of the thumbwheel: [side, radius].
  const rim = [
    [0.0262, 0.0325],
    [0.0274, 0.034],
    [0.0315, 0.0333],
    [0.0346, 0.0285],
  ];
  sheet(
    root,
    '',
    (u, v) => {
      const [x, r] = rim[Math.round(v * (rim.length - 1))],
        rib = Math.round(u * 44),
        angle = (rib / 44 - 0.5) * 1.7;
      const out = r - (rib % 2 ? 0.0007 : 0);
      return [x, out * Math.sin(angle), 0.0265 - out * Math.cos(angle)];
    },
    44,
    rim.length - 1,
    p.key,
  );
}

// Flat marks around a dial, merged into one mesh.
function marks(
  parent: THREE.Object3D,
  material: THREE.Material,
  [inner, outer, width]: readonly number[],
  count: number,
  [from, to]: readonly number[],
  z: number,
) {
  const positions: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / (count - 1),
      c = Math.cos(a),
      s = Math.sin(a),
      long = i % 2 ? 0.35 : 0;
    for (const [r, w] of [
      [inner + (outer - inner) * long, -width],
      [outer, -width],
      [outer, width],
      [inner + (outer - inner) * long, width],
    ])
      positions.push(c * r - s * w, s * r + c * w, z);
    indices.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
  }
  return mesh(parent, triangulated(positions, indices), material);
}

// Edge of the well round the dials, from its lowest point to the end of the hood:
// distance from the column, height.
const wellEdge = [
  [0, 0.793],
  [0.03, 0.793],
  [0.055, 0.793],
  [0.0655, 0.791],
  [0.075, 0.787],
  [0.083, 0.785],
  [0.0915, 0.7838],
  [0.1, 0.7836],
  [0.1085, 0.7845],
  [0.118, 0.786],
  [0.1255, 0.7885],
  [0.136, 0.7975],
  [0.1435, 0.81],
  [0.151, 0.826],
  [0.1585, 0.838],
];
// Below the middle dials this edge lies ahead of the face, on a slim bar above the column.
const barAhead = 0.029;
const onBar = (out: number) => 1 - smoothstep(Math.abs(out), 0.088, 0.121);

function instruments(parent: THREE.Object3D, p: Palette) {
  sheet(
    parent,
    'instrument-binnacle',
    (u, v) => {
      // The lip rolls over before the arch runs forwards.
      if (v < 0.1) {
        const turn = v / 0.1;
        const [x, y, z] = hood(u, 0.012, 0.009 * (1 - Math.sin((turn * Math.PI) / 2)));
        return [x, y, z + 0.006 * (1 - turn) ** 2];
      }
      return hood(u, 0.012 + ((v - 0.1) / 0.9) * 0.988, 0);
    },
    72,
    40,
    p.tan,
  );
  // Thin joint where it stands on the dashboard.
  const foot = Array.from({ length: 90 }, (_, i) => {
    const angle = (i / 89) * Math.PI,
      soft = (n: number) => Math.sign(n) * Math.abs(n) ** (2 / hoodPlan);
    const x = columnAt + (hoodHalf + 0.0004) * soft(Math.cos(angle)),
      z = hoodRear + (hoodLength + 0.0004) * soft(Math.sin(angle));
    return [x, heightAt(x, z), z];
  });
  line3(
    parent,
    foot.filter(([, y]) => y > 0.8395),
    0.0006,
    p.seam,
  );
  // Well from the edge on the face, or from under the hood, to the dark panel behind the dials.
  const back = 0.478;
  const lower = (side: number) =>
    wellEdge.map(([out, y]) => [side * out, y, onFace(side * out, y) + barAhead * onBar(out)]);
  const edge = [
    ...lower(1),
    ...Array.from({ length: 41 }, (_, i) => {
      const [x, y, z] = hood(0.04 + (0.92 * i) / 40, 0.012, 0.009);
      return [x - columnAt, y, z + 0.006];
    }),
    ...lower(-1).slice(1).reverse(),
  ];
  const underHood = (i: number) => i >= wellEdge.length && i < wellEdge.length + 41;
  // Section of its wall: [distance inwards, distance ahead]. Under the hood it is leather all the way.
  // Elsewhere the leather ends in a rounded edge, and a dark floor lies lower behind it.
  const leatherRows = 6,
    wallRows = 9;
  const wall = (i: number) => {
    if (underHood(i))
      return [
        [-0.002, -0.0004],
        [0, -0.0003],
        [0.0009, 0.0006],
        [0.0022, 0.0026],
        [0.0032, 0.006],
        [0.0045, 0.01],
        [0.006, 0.016],
        [0.0075, 0.021],
        [0.009, 0.026],
        [0.011, 1],
      ];
    const ends = THREE.MathUtils.lerp(0.024, 0.003, onBar(edge[i][0]));
    return [
      [-0.002, -0.0004],
      [0, -0.0003],
      [0.0009, 0.0006],
      [0.0016, Math.min(0.0026, ends / 2)],
      [0.0018, ends - 0.0008],
      [0.0008, ends],
      [-0.0006, ends + 0.0004],
      [-0.003, ends + 0.0006],
      [-0.006, ends + 0.003],
      [-0.006, 1],
    ];
  };
  const inwards = ([out, y]: readonly number[], inset: number) => {
    // Straight back below the middle dial, whose ring almost touches it.
    const lean = inset > 0 && y < 0.8 ? 0.1 + 0.9 * smoothstep(Math.abs(out), 0.03, 0.075) : 1,
      share = (inset * lean) / Math.hypot(out, 0.848 - y);
    return [out * (1 - share), y + (0.848 - y) * share];
  };
  const well = (u: number, v: number) => {
    const i = Math.round(u * edge.length) % edge.length,
      [inset, deep] = wall(i)[Math.round(v * wallRows)];
    const [out, y] = inwards(edge[i], inset);
    return [columnAt + out, y, deep === 1 ? back : Math.min(back, edge[i][2] + deep)];
  };
  const isDark = (u: number, v: number) => v > leatherRows / wallRows && !underHood(Math.floor(u * edge.length));
  for (const [name, material, dark] of [
    ['instrument-well', p.tan, false],
    ['', p.black, true],
  ] as const)
    sheet(parent, name, well, edge.length, wallRows, material, true, (_, u, v) => isDark(u, v) !== dark);
  const panel = new THREE.ShapeGeometry(
    new THREE.Shape(
      edge.map((at, i) => inwards(at, underHood(i) ? 0.0105 : -0.0065)).map(([out, y]) => new THREE.Vector2(-out, y)),
    ),
  );
  mesh(parent, panel, p.charcoal, [columnAt, 0, back - 0.001], [0, Math.PI, 0]);
  // Leather bar between the dials and the opening for the column. On both sides it becomes a shelf
  // that slopes back to the face.
  const under = [
    [0, 0.7877],
    [0.055, 0.7877],
    [0.062, 0.786],
    [0.07, 0.782],
    [0.08, 0.7765],
    [0.0905, 0.7755],
    [0.122, 0.7755],
  ];
  const rounding = [
    [0, 0.007],
    [0, 0.0012],
    [0.0012, 0],
  ];
  sheet(
    parent,
    '',
    (u, v) => {
      const out = 0.122 * (2 * u - 1),
        away = Math.abs(out),
        low = profile(under, away),
        high = profile(wellEdge, away) + 0.0008;
      const i = Math.round(v * 8),
        [inset, deep] = rounding[i] ?? [0, 0];
      const y = i < 3 ? low + inset : THREE.MathUtils.lerp(low + 0.0012, high, (i - 2) / 6);
      const ahead = THREE.MathUtils.lerp(
        0.0265 * (1 - smoothstep(away, 0.06, 0.1)),
        barAhead * onBar(out),
        (y - low) / (high - low),
      );
      // Its ends dive under the leather.
      const sunk = 0.0012 * smoothstep(away, 0.1165, 0.122);
      return [columnAt + out, y, onFace(out, y) - 0.0004 + ahead + sunk + deep];
    },
    48,
    8,
    p.tan,
  );
  // Dark lining of the column's opening. It starts behind the edge of the leather and the strip.
  const behind = (x: number, y: number) =>
    y > 0.777 ? faceZ(x, y) + 0.004 : y > 0.744 ? faceAt(x) + 0.037 : underStrip(x, y) + 0.004;
  sheet(
    parent,
    '',
    (u, v) => {
      const y = 0.61 + 0.186 * v,
        side = u < 0.5 ? -1 : 1,
        x = columnAt + side * (profile(openingHalf, Math.max(openingBottom, y)) + 0.003);
      return [x, y, Math.round(u * 3) % 3 ? 0.482 : behind(x, y)];
    },
    3,
    24,
    p.shadow,
  );
  // Three deep tubes with a bright ring round the front. The middle one is the largest, stands
  // square and a little higher. The outer two are turned in towards the driver, so that their inner
  // edges lie behind it.
  const middleDial = { x: 0, y: 0.016, z: 0.005, r: 0.0553, turn: 0 };
  const cluster = group('three-dial-instruments', parent, [columnAt, 0.8409, 0.4475]);
  // Left to right for the driver, who looks along +Z: +X is on the left. The scales run from the
  // needle's place at rest, by angle above the horizontal on the driver's right.
  const dials: { place: typeof middleDial; scales: readonly (readonly [number, number, number])[] }[] = [
    { place: { x: 0.0908, y: 0, z: 0, r: 0.0487, turn: 0.29 }, scales: [[219, -39, 25]] },
    { place: middleDial, scales: [[204, -23, 33]] },
    {
      place: { x: -0.0908, y: 0, z: 0, r: 0.0487, turn: -0.29 },
      scales: [
        [130, 58, 9],
        [-38, 34, 9],
      ],
    },
  ];
  for (const { place, scales } of dials) {
    const { x, y, z, r, turn } = place,
      dial = group('', cluster, [x, y, z]);
    dial.rotation.y = Math.PI + turn;
    // The outer tubes stop where they meet the middle one.
    const clear = (angle: number) =>
      place === middleDial ||
      Math.hypot(x - r * Math.cos(angle) * Math.cos(turn), y + r * Math.sin(angle) - middleDial.y) >
        middleDial.r + 0.003;
    let start = x < 0 ? Math.PI : 0,
      end = start;
    while (!clear(start)) start += 0.01;
    while (!clear(end)) end -= 0.01;
    const sweep = 2 * Math.PI - (start - end);
    // The face lies deep in the tube and a little lower than the ring: [radius, distance towards the
    // driver, height].
    const size = 0.905 * r,
      tube = [
        [r + 0.003, -0.04, 0],
        [r + 0.0032, -0.0015, 0],
        [r + 0.003, 0.0005, 0],
        [r + 0.0012, 0.0008, 0],
        [r - 0.0004, -0.0008, 0],
        [r - 0.0014, -0.004, -0.0008],
        [size + 0.0004, -0.0142, -0.0065],
      ];
    sheet(
      dial,
      '',
      (u, v) => {
        const [radius, forward, height] = tube[Math.round(v * (tube.length - 1))],
          angle = start + u * sweep;
        return [radius * Math.cos(angle), height + radius * Math.sin(angle), forward];
      },
      64,
      tube.length - 1,
      p.black,
    );
    mesh(dial, new THREE.TorusGeometry(r, 0.0009, 6, 64, sweep), p.silver, [0, 0, 0.0006], [0, 0, start]);
    const face = group('', dial, [0, -0.0065, -0.014]);
    mesh(face, new THREE.CircleGeometry(size, 56), p.key);
    // Half-moon display across the lower part.
    const display = new THREE.Shape().absarc(0, 0, 0.86 * size, -2.5, -0.64, false);
    display.quadraticCurveTo(0, 0.27 * size, 0.86 * size * Math.cos(-2.5), 0.86 * size * Math.sin(-2.5));
    mesh(face, new THREE.ShapeGeometry(display, 16), p.display, [0, 0, 0.0004]);
    for (const [from, to, count] of scales) {
      const range = [from, to].map(THREE.MathUtils.degToRad);
      marks(face, p.white, [size * 0.85, size * 0.95, 0.0005], count, range, 0.0006);
      marks(face, p.white, [size * 0.69, size * 0.76, 0.0011], (count - 1) / 4 + 1, range, 0.0006);
      const needle = new THREE.Shape([
        new THREE.Vector2(0, -0.0012),
        new THREE.Vector2(size * 0.84, -0.0004),
        new THREE.Vector2(size * 0.84, 0.0004),
        new THREE.Vector2(0, 0.0012),
      ]);
      mesh(face, new THREE.ShapeGeometry(needle), p.needle, [0, 0, 0.003], [0, 0, range[0]]);
    }
    cylinder(face, size * 0.12, 0.004, p.black, [0, 0, 0.0025], [Math.PI / 2, 0, 0]);
  }
  // Adjusting pins below the outer dials.
  for (const side of [-1, 1]) {
    cylinder(parent, 0.0042, 0.022, p.black, [columnAt + side * 0.119, 0.7905, 0.439], [Math.PI / 2, 0, 0]);
    cylinder(parent, 0.003, 0.002, p.silver, [columnAt + side * 0.119, 0.7905, 0.4275], [Math.PI / 2, 0, 0]);
  }
  steeringWheel(parent, p);
  steeringColumn(parent, p);
}
