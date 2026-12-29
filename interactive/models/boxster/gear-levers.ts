import * as THREE from 'three';
import { group, lathe, mesh } from '../geometry.ts';
import { ribbon } from './badges.ts';
import { bandPath, creaseAt, onSide, opening, openingTowards, surroundTop } from './gear-plinth.ts';
import type { Palette } from './surfaces';
import { line3, pad, profile, rounded, sheet } from './surfaces.ts';
import { legend, type Strokes } from './switches.ts';

const bezel = (parent: THREE.Object3D, name: string, steps: readonly (readonly number[])[], material: THREE.Material) =>
  pad(parent, name, opening.at, opening.half, steps, surroundTop, material, 2 / opening.power, opening.taper);

// Manual lever in neutral. Its neck leans forwards from the leather boot; heights and distances
// ahead are measured along and across the neck from the middle of its foot.
const neckFoot = [0, 0.5345, 0.257] as const,
  neckLean = 0.17;
// Cross-sections of the knob from the foot to the rim of its cap. They tilt back further up:
// [height and distance ahead at the rear, the same at the front, half width, squareness].
const knobSections = [
  [0, -0.0149, 0, 0.0139, 0.0138, 2.7],
  [0.012, -0.015, 0.012, 0.0138, 0.0146, 2.7],
  [0.025, -0.0152, 0.025, 0.0138, 0.0155, 2.65],
  [0.037, -0.0155, 0.037, 0.0138, 0.0164, 2.6],
  [0.046, -0.016, 0.0445, 0.0148, 0.0173, 2.5],
  [0.053, -0.0168, 0.0495, 0.0183, 0.0189, 2.35],
  [0.0595, -0.0178, 0.0545, 0.0231, 0.0212, 2.2],
  [0.0655, -0.0188, 0.061, 0.028, 0.0238, 2.08],
  [0.071, -0.0194, 0.0675, 0.0306, 0.0255, 2],
  [0.0755, -0.0192, 0.0745, 0.0304, 0.0258, 2],
  [0.0795, -0.0175, 0.0808, 0.0282, 0.0246, 2],
  [0.0825, -0.0154, 0.0862, 0.0252, 0.0213, 2],
  [0.0847, -0.0133, 0.091, 0.0201, 0.0167, 2],
];
const sectionTables = [0, 1, 2, 3, 4, 5].map((i) => knobSections.map((row, at) => [at, row[i]]));
// Point on the knob. The angle turns from its front towards the car's left side.
function onManualKnob(angle: number, section: number, proud = 0) {
  const [rearUp, rear, frontUp, front, half, square] = sectionTables.map((table) => profile(table, section));
  const soft = (n: number) => Math.sign(n) * Math.abs(n) ** (2 / square),
    ahead = soft(Math.cos(angle)),
    share = (ahead + 1) / 2;
  return [
    (half + proud) * soft(Math.sin(angle)),
    rearUp + (frontUp - rearUp) * share,
    rear + (front - rear) * share + proud * ahead,
  ];
}
// Section that has this height at the given angle.
function sectionAt(angle: number, up: number) {
  let low = 0,
    high = knobSections.length - 1;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (onManualKnob(angle, middle)[1] < up) low = middle;
    else high = middle;
  }
  return low;
}
// How far the silver piece reaches round from the front, by height. It ends under the head.
const silverReach = [
  [0, 1.815],
  [0.037, 1.815],
  [0.046, 1.86],
  [0.055, 1.92],
  [0.0585, 1.9],
  [0.0615, 1.855],
  [0.0642, 1.79],
  [0.0667, 1.69],
  [0.0689, 1.53],
  [0.0707, 1.32],
  [0.0721, 1.1],
  [0.0731, 0.9],
  [0.0738, 0.66],
  [0.07415, 0.4],
  [0.0743, 0],
];

function manualKnob(lever: THREE.Object3D, p: Palette) {
  const last = knobSections.length - 1;
  const knob = group('gear-knob', lever, [...neckFoot]);
  knob.rotation.x = neckLean;
  sheet(
    knob,
    'gear-knob-leather',
    (u, v) => {
      // The leather turns in under the cap.
      const row = v * 50;
      if (row > 49.5)
        return onManualKnob(-u * 2 * Math.PI, last).map((n, i) => n * (i === 1 ? 1 : 0.985) - +(i === 1) * 0.0012);
      return onManualKnob(-u * 2 * Math.PI, (row / 49) * last);
    },
    56,
    50,
    p.tan,
    true,
  );
  // Silver piece in front, a little proud of the leather, with rounded edges.
  const edge = Array.from({ length: 61 }, (_, i) => {
    const up = 0.0743 * (1 - (1 - i / 60) ** 1.6);
    return new THREE.Vector3(0.0215 * profile(silverReach, up), up);
  });
  const spans = edge.slice(1).map((to, i) => new THREE.Line3(edge[i], to)),
    nearest = new THREE.Vector3();
  const fromEdge = (angle: number, up: number) => {
    const at = new THREE.Vector3(0.0215 * Math.abs(angle), up);
    return Math.min(...spans.map((span) => span.closestPointToPoint(at, true, nearest).distanceTo(at)));
  };
  sheet(
    knob,
    'gear-knob-silver',
    (u, v) => {
      const across = 1 - 2 * u,
        up = 0.0743 * (1 - (1 - v) ** 1.6),
        reach = profile(silverReach, up);
      const angle = reach * Math.sign(across) * (1 - (1 - Math.abs(across)) ** 1.5);
      const inside = up < 0.002 ? 1 : Math.min(1, fromEdge(angle, up) / 0.0013);
      return onManualKnob(angle, sectionAt(angle, up), -0.0005 + 0.001 * Math.sin((inside * Math.PI) / 2) ** 0.7);
    },
    44,
    72,
    p.hoop,
  );
  // Domed cap with the shift pattern, tilted back towards the driver.
  const [rearUp, rear, frontUp, front, half] = knobSections[last],
    radius = half - 0.0004,
    rise = 0.0086,
    ball = (radius ** 2 + rise ** 2) / (2 * rise);
  const cap = group('gear-knob-cap', knob, [0, (rearUp + frontUp) / 2, (rear + front) / 2]);
  cap.rotation.x = -Math.atan2(frontUp - rearUp, front - rear);
  const dome = (r: number) => Math.sqrt(ball ** 2 - r ** 2) - ball + rise;
  mesh(
    cap,
    lathe(
      [
        [radius, -0.0018],
        [radius, 0],
        ...Array.from({ length: 13 }, (_, i) => {
          const r = radius * Math.cos(((i + 0.4) / 12.4) * (Math.PI / 2));
          return [r, dome(r)];
        }),
      ].map(([r, y]) => [Math.max(0, r), y]),
      56,
    ),
    p.hoop,
  );
  mesh(
    cap,
    new THREE.RingGeometry(radius - 0.0003, half + 0.0002, 56),
    p.shadow,
    [0, -0.0004, 0],
    [-Math.PI / 2, 0, 0],
  );
  // Gates as the driver sees them, with x to the right and y forwards.
  const gates = [-0.0093, -0.0031, 0.0031, 0.0093],
    reachUp = 0.0036;
  const lines: Strokes = [
    [
      [gates[0], 0],
      [gates[3], 0],
    ],
    ...gates.map((x, i): Strokes[number] => [
      [x, i ? -reachUp : 0],
      [x, reachUp],
    ]),
  ];
  const signs = ['R', '1', '3', '5', '', '2', '4', '6'].flatMap((sign, i) =>
    sign ? legend(sign, -gates[i % 4], i < 4 ? -0.0068 : 0.0068, 0.0042) : [],
  );
  // Short steps keep the paint on the dome.
  const fine = [...lines, ...signs].map((line) =>
    line.flatMap((point, i) => {
      if (!i) return [point];
      const from = line[i - 1],
        steps = Math.ceil(Math.hypot(point[0] - from[0], point[1] - from[1]) / 0.0011);
      return Array.from({ length: steps }, (_, k): Strokes[number][number] => {
        const share = (k + 1) / steps;
        return [from[0] + (point[0] - from[0]) * share, from[1] + (point[1] - from[1]) * share];
      });
    }),
  );
  const pattern = ribbon(fine, 0.00055),
    at = pattern.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      y = at.getY(i);
    at.setXYZ(i, -x, dome(Math.hypot(x, y)) + 0.00012, y);
  }
  pattern.computeVertexNormals();
  mesh(cap, pattern, p.key).name = 'gear-knob-pattern';
}

// Boot: one piece of soft leather over the rear of the plinth. It starts at the band, rolls over
// into a hollow and rises as a sleeve to the neck. On each side a joint ends it in front, which
// climbs from the band to the crease of the plinth between these two distances ahead.
const bootJoint = [0.282, 0.3123] as const;
const jointShare = (z: number) => Math.max(0, (z - bootJoint[0]) / (bootJoint[1] - bootJoint[0])) ** 1.7;
// By angle from the front: height of the crest and depth of the hollow below it.
const bootCrest = [
  [0, 0.504],
  [0.5, 0.5058],
  [0.84, 0.5052],
  [1.2, 0.5066],
  [1.8, 0.507],
  [2.5, 0.506],
  [Math.PI, 0.505],
];
const bootDepth = [
  [0, 0.0125],
  [0.5, 0.0105],
  [1.05, 0.019],
  [1.8, 0.027],
  [Math.PI, 0.0285],
];
// Sleeve from its lower end to the neck: [distance below the neck, half width, half length].
const sleeve = [
  [0.047, 0.0205, 0.0212],
  [0.036, 0.0184, 0.0195],
  [0.025, 0.0173, 0.0186],
  [0.016, 0.0165, 0.0177],
  [0.008, 0.0155, 0.0165],
  [0.0012, 0.0145, 0.0151],
];
const sleeveFoot = neckFoot[2] - 0.0085;

// One strip of the boot from its outer edge to the neck. The crest and the hollow follow inside the
// given point on the crease of the plinth, further in where the opening is further away.
function bootStrip(outer: readonly THREE.Vector3[], [x, z]: readonly number[]) {
  const angle = Math.atan2(x, z - sleeveFoot),
    side = Math.abs(angle);
  const crest = profile(bootCrest, side),
    depth = profile(bootDepth, side);
  const soft = (n: number, square: number) => Math.sign(n) * Math.abs(n) ** (2 / square);
  const up = sleeve.map(([below, half, long], i) => {
    const square = 2.1 + 0.12 * i,
      ahead = long * soft(Math.cos(angle), square),
      // Its sections follow the lean of the neck towards the upper end.
      turn = neckLean * (i / (sleeve.length - 1)) ** 2;
    return new THREE.Vector3(
      half * soft(Math.sin(angle), square),
      neckFoot[1] - below * Math.cos(neckLean) - ahead * Math.sin(turn),
      neckFoot[2] - 0.0005 - below * Math.sin(neckLean) + ahead * Math.cos(turn),
    );
  });
  const [edgeX, edgeZ] = openingTowards(x, z, 1),
    further = 0.8 * Math.max(0, Math.hypot(edgeX - x, edgeZ - z) - 0.0084);
  const from = new THREE.Vector3(x, 0, z),
    inwards = up[0].clone().sub(from).setY(0),
    gap = inwards.length();
  inwards.normalize();
  const fold = 0.0009 * Math.cos(7 * angle + 0.6);
  // [distance inwards, height]
  const across = [
    [0.0084 + further, crest],
    [0.013 + further, crest - 0.055 * depth],
    [0.0166 + further, crest - 0.25 * depth],
    [0.0192 + further, crest - 0.52 * depth],
    [0.022 + further, crest - 0.8 * depth + fold],
    [Math.min(0.027 + further, gap - 0.0052), crest - depth + 1.5 * fold],
    [gap - 0.0026, crest - depth + 0.0012 + fold],
  ].map(([distance, y]) => from.clone().addScaledVector(inwards, distance).setY(y));
  return { angle: (angle + 2 * Math.PI) % (2 * Math.PI), points: [...outer, ...across, ...up] };
}
// All its strips, from the joint on the left round the back to the one on the right, then across
// the front.
function bootStrips(behind: number, infront: number) {
  const strips = bandPath(behind, bootJoint[1]).map((at) => {
    const start = jointShare(at.z),
      end = Math.max(0.86, start);
    const crease = creaseAt(at),
      away = new THREE.Vector3(at.outX, 0.8, at.outZ);
    const outer = [0, 0.05, 0.35, 0.68, 1].map((share, i) =>
      new THREE.Vector3(...onSide(at, start + (end - start) * share))
        .addScaledVector(away, i ? 0.0005 : -0.0006)
        .add(new THREE.Vector3(-at.outX, 0, -at.outZ).multiplyScalar(start > 0.8 ? 0.0004 * i : 0)),
    );
    return bootStrip(outer, crease);
  });
  const [cornerX, cornerZ] = creaseAt(bandPath(behind, bootJoint[1])[behind]);
  for (let i = 1; i < infront; i++) {
    const x = cornerX * (1 - (2 * i) / infront),
      z = cornerZ + 0.0095 * (1 - (x / cornerX) ** 2),
      to = new THREE.Vector3(-x, 0, sleeveFoot - z).normalize();
    // The leather lies further back away from the corners.
    const back = THREE.MathUtils.smoothstep(Math.abs(cornerX) - Math.abs(x), 0, 0.03);
    const outer = [0, 0.0004, 0.0008, 0.0012, 0.0016].map((distance, k) => {
      const place = new THREE.Vector3(x, 0, z).addScaledVector(to, distance * (1 + 1.5 * back));
      return place.setY(surroundTop(place.x, place.z) + (k ? 0.0004 + 0.0003 * back * k : -0.0006));
    });
    strips.push(bootStrip(outer, [x, z]));
  }
  return strips;
}

function boot(lever: THREE.Object3D, p: Palette) {
  const strips = bootStrips(84, 26),
    columns = strips.length,
    rows = 76;
  const curves = strips.map(({ points }) => new THREE.CatmullRomCurve3(points, false, 'centripetal'));
  sheet(
    lever,
    'gear-lever-boot',
    (u, v) => {
      const curve = curves[Math.round(u * columns) % columns],
        row = Math.round(v * (rows + 2));
      if (row <= rows) return curve.getPoint(row / rows).toArray();
      // Its hem turns in to the neck.
      const top = curve.getPoint(1),
        height = top.y + (row === rows + 1 ? 0.0004 : 0.0001);
      return top
        .lerp(new THREE.Vector3(...neckFoot), row === rows + 1 ? 0.03 : 0.12)
        .setY(height)
        .toArray();
    },
    columns,
    rows + 2,
    p.tan,
    true,
  );
  for (const side of [0, 84]) {
    const ends = strips
      .slice(0, 85)
      .filter(({ points }, i) => points[1].z > bootJoint[0] - 0.004 && (side ? i > 42 && i < 84 : i > 0 && i < 42))
      .map(({ points }) => points[1].clone().lerp(points[0], 0.5).toArray());
    line3(lever, ends, 0.0005, p.seam);
  }
  // Double seams run from the front corners through the hollow and up the sleeve, in line with the
  // edges of the silver piece. A third one follows its back.
  const onBoot = (angle: number, v: number) => {
    const after = strips.findIndex((strip, i) => {
      const from = strips[(i + columns - 1) % columns].angle,
        span = (strip.angle - from + 2 * Math.PI) % (2 * Math.PI);
      return (angle - from + 4 * Math.PI) % (2 * Math.PI) <= span;
    });
    const before = (after + columns - 1) % columns,
      from = strips[before].angle;
    const share =
      ((angle - from + 4 * Math.PI) % (2 * Math.PI)) / ((strips[after].angle - from + 2 * Math.PI) % (2 * Math.PI));
    return curves[before].getPoint(v).lerp(curves[after].getPoint(v), share);
  };
  const stitched = (angleAt: (v: number) => number, from: number, to: number) => {
    const at = (v: number, beside: number, lift: number) => {
      const here = onBoot(angleAt(v), v),
        across = onBoot(angleAt(v) + 0.02, v)
          .sub(here)
          .normalize(),
        ahead = onBoot(angleAt(v + 0.004), Math.min(1, v + 0.004)).sub(here);
      const normal = across.clone().cross(ahead).normalize();
      return here.addScaledVector(across, beside).addScaledVector(normal, lift).toArray();
    };
    const along = (beside: number, lift: number) =>
      Array.from({ length: 48 }, (_, i) => at(from + ((to - from) * i) / 47, beside, lift));
    line3(lever, along(0, 0), 0.0004, p.seam);
    for (const beside of [-0.002, 0.002]) line3(lever, along(beside, 0.0001), 0.00036, p.stitch);
  };
  const turnIn = (v: number) =>
    0.83 + 0.07 * THREE.MathUtils.smoothstep(v, 0.2, 0.45) + 0.92 * THREE.MathUtils.smoothstep(v, 0.45, 0.72);
  for (const side of [-1, 1]) stitched((v) => side * turnIn(v), 0.17, 0.985);
  stitched(() => Math.PI, 0.02, 0.985);
}

export function manualGearLever(parent: THREE.Object3D, p: Palette) {
  const lever = group('gear-lever', parent);
  lever.userData.carPart = true;
  boot(lever, p);
  manualKnob(lever, p);
  return lever;
}

// Side outline of the PDK knob from its foot to its front end: share of the length, height
// and distance ahead of the upper edge, the same for the lower edge, then half its width.
const knobRows = [
  [0, 0.5361, 0.25, 0.5395, 0.2708, 0.0128],
  [0.1, 0.5475, 0.2516, 0.546, 0.281, 0.0134],
  [0.2, 0.5599, 0.2543, 0.5535, 0.29, 0.0142],
  [0.32, 0.5744, 0.2588, 0.5606, 0.298, 0.016],
  [0.46, 0.5923, 0.2675, 0.565, 0.3078, 0.0196],
  [0.6, 0.6071, 0.2777, 0.569, 0.3163, 0.0213],
  [0.7, 0.6128, 0.2895, 0.574, 0.3234, 0.0213],
  [0.8, 0.6118, 0.3025, 0.5795, 0.3273, 0.0198],
  [0.9, 0.608, 0.3145, 0.585, 0.3296, 0.0165],
  [0.96, 0.603, 0.322, 0.5905, 0.3305, 0.0115],
  [1, 0.5972, 0.328, 0.5972, 0.328, 0],
];
const knobColumns = [1, 2, 3, 4, 5].map((i) => knobRows.map((row) => [row[0], row[i]]));
// Point on the knob. The angle turns from its upper edge towards the driver's side.
function onKnob(angle: number, along: number, proud = 0) {
  const [topY, topZ, lowY, lowZ, half] = knobColumns.map((column) => profile(column, along));
  const thick = Math.hypot(topY - lowY, topZ - lowZ) / 2,
    out = Math.cos(angle) * (thick ? 1 + proud / thick : 1);
  return [
    (half + proud) * Math.sin(angle),
    (topY + lowY) / 2 + ((topY - lowY) / 2) * out,
    (topZ + lowZ) / 2 + ((topZ - lowZ) / 2) * out,
  ];
}

// Selector of the optional PDK gearbox, in the place of the gear lever.
export function pdkSelector(parent: THREE.Object3D, p: Palette) {
  const lever = group('pdk-selector', parent);
  bezel(
    lever,
    'pdk-selector-surround',
    [
      [1, -0.0055],
      [1, -0.0024],
      [0.985, -0.0012],
      [0.76, -0.001],
      [0.725, -0.002],
      [0.69, -0.006],
      [0.64, -0.0098],
      [0.6, -0.011],
    ],
    p.hoop,
  );
  bezel(
    lever,
    '',
    [
      [0.605, -0.0104],
      [0.575, -0.0104],
    ],
    p.shadow,
  );
  // Domed shutter that moves with the lever.
  bezel(
    lever,
    'pdk-selector-shutter',
    [
      [0.58, -0.0117],
      [0.58, -0.0098],
      [0.4, -0.0074],
      [0.2, -0.0061],
      [0, -0.0058],
    ],
    p.hoop,
  );
  // Collar around the rod, with one joint: [radius, height above the shutter].
  const collar = [
    [0.0098, 0],
    [0.0104, 0.002],
    [0.0104, 0.011],
    [0.0099, 0.012],
    [0.0099, 0.013],
    [0.0104, 0.014],
    [0.0104, 0.0355],
    [0.0098, 0.038],
  ];
  mesh(lever, lathe(collar, 40), p.hoop, [0, 0.4965, 0.257], [0.12, 0, 0]).name = 'pdk-selector-collar';
  // Rod of the lock button ahead of the collar.
  line3(
    lever,
    [
      [0, 0.557, 0.295],
      [0, 0.5165, 0.2785],
    ],
    0.0028,
    p.chrome,
  );
  rounded(lever, [0.009, 0.013, 0.013], p.silver, [0, 0.513, 0.2755], 0.0022, [0.3, 0, 0]);
  sheet(
    lever,
    'pdk-selector-knob',
    (u, v) => {
      const row = v * 41;
      if (row < 0.5) return onKnob(0, 0).map((n, i) => (n + onKnob(Math.PI, 0)[i]) / 2);
      return onKnob(u * 2 * Math.PI, (row - 1) / 40);
    },
    40,
    41,
    p.tan,
    true,
  );
  // Glossy insert along the upper edge with a satin cap over its front part. Their rims turn
  // down into the leather.
  const insert = (from: number, to: number, half: (along: number) => number, proud: number, material: THREE.Material) =>
    sheet(
      lever,
      '',
      (u, v) => {
        const column = Math.round(u * 16),
          row = Math.round(v * 38),
          across = THREE.MathUtils.clamp((column - 8) / 7, -1, 1),
          along = from + (to - from) * THREE.MathUtils.clamp((row - 1) / 36, 0, 1) ** 1.5,
          x = half(along) * across;
        return onKnob(
          Math.asin(THREE.MathUtils.clamp(x / profile(knobColumns[4], along), -0.94, 0.94)),
          along,
          column % 16 && row % 38 ? proud * (1 - 0.4 * Math.max(0, (Math.abs(across) - 0.82) / 0.18) ** 2) : -0.0008,
        );
      },
      16,
      38,
      material,
    );
  insert(
    0.385,
    0.968,
    (along) => 0.0104 - 0.005 * (1 - Math.sqrt(1 - Math.max(0, (0.435 - along) / 0.05) ** 2)),
    0.0008,
    p.gloss,
  );
  insert(0.475, 0.962, () => 0.0087, 0.0019, p.hoop);
  return lever;
}
