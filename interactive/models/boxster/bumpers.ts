import * as THREE from 'three';
import { group, mesh } from '../geometry.ts';
import { exhaustPanel, sportsTailpipe } from './exhaust.ts';
import {
  centreIntakeTrace,
  diffuserTrace,
  exhaustOpeningTrace,
  mirrored,
  outerIntakeTrace,
  outerIntakeVanes,
  plateRecessTrace,
  undertrayTrace,
  whole,
} from './outlines.ts';
import { registrationPlate } from './plate.ts';
import {
  around,
  frame,
  onSurface,
  rolledEdge,
  sdf,
  traced,
  type EdgeProfile,
  type ShellRegion,
  type ShellSurface,
} from './shell.ts';
import type { Palette } from './surfaces';
import { rounded, sheet, vane } from './surfaces.ts';

const ahead = [0, 0, -1],
  behind = [0, 0, 1],
  above = [0, 1, 0];
const frontFrame = frame([0, 0, 0], [0, 0, 1]);
const rearFrame = frame([0, 0, 0], [0, 0, -1]);
const plateWall = -2.055;

// The black diffuser insert: a dark gap behind the paint, then a bevelled frame
// around shallow dishes that follow the bumper down and are open to the road.
const insert = { gap: 0.004, bevel: 0.0072, frame: 0.0155, step: 0.0245, dish: 0.058, bottom: 0.2605 };
const hollow = { step: 0.0095, dish: 0.0135 };
const paintEdge = rolledEdge(0.004, 0.003);
const insertEdge: EdgeProfile = {
  depth: (s) => {
    const d = -s;
    const rim = 1 - Math.min(1, Math.max(0, (d - insert.gap) / (insert.bevel - insert.gap)));
    const step = THREE.MathUtils.smoothstep(d, insert.frame, insert.step),
      dish = THREE.MathUtils.smoothstep(d, insert.frame, insert.dish);
    // It starts where the paint ends, so nothing shows through between them.
    const start = 0.0025 * THREE.MathUtils.smoothstep(d, 0, 0.0015) - 0.0025;
    return 0.0008 + 0.0047 * rim ** 2 + start + hollow.step * step + hollow.dish * dish;
  },
  slope: (s) => {
    // Vertices cut at a level belong to the deeper side of it.
    const d = 1e-4 - s,
      bevel = insert.bevel - insert.gap;
    if (d < insert.gap) return 0;
    if (d < insert.bevel) return (0.0094 * (1 - (d - insert.gap) / bevel)) / bevel;
    const fall = (end: number, depth: number) => {
      const t = Math.min(1, Math.max(0, (d - insert.frame) / (end - insert.frame)));
      return (depth * 6 * t * (1 - t)) / (end - insert.frame);
    };
    return -fall(insert.step, hollow.step) - fall(insert.dish, hollow.dish);
  },
  levels: [0.0015, 0.004, 0.0056, 0.0072, 0.0155, 0.0185, 0.0215, 0.0245, 0.035, 0.047].map((d) => -d),
};
const insertOutline = (side: number) => sdf.outline(traced(rearFrame, mirrored(side, diffuserTrace)));

// The black ducts of the front intakes stand upright behind the curved bumper:
// far back beside the centre of the car, flush with the paint at the outer ends.
const outerDuct = (x: number) => 2.04 - 0.32 * (Math.abs(x) - 0.39),
  centreDuct = 2.122;
const within = (value: number) => THREE.MathUtils.clamp(value, -1, 1);

export function bumperRegions(p: Palette): ShellRegion[] {
  const list: ShellRegion[] = [];
  const outerFrame = (side: number) => frame([side * 0.55, 0.35, 2.06], [side * 0.42, 0, 0.9]);
  for (const side of [-1, 1]) {
    const f = outerFrame(side),
      points = mirrored(side, outerIntakeTrace);
    list.push({
      name: `front-intake-${side}`,
      frame: f,
      sdf: sdf.outline(traced(f, points)),
      bounds: around(points),
      material: null,
      edge: rolledEdge(0.011, 0.008, [0.18, 0.4, 0.68, 1]),
      recess: {
        depth: 0.15,
        walls: p.shadow,
        floor: p.shadow,
        direction: [-side * 0.16, 0, -1],
        throat: {
          material: p.shadedPaint,
          end: (q) => {
            const x = Math.abs(q.x),
              depth = Math.max(0.003, q.z - outerDuct(x));
            const inwards = 0.35 * depth * within((0.52 - x) / 0.16),
              upwards = 0.22 * depth * within((0.345 - q.y) / 0.095);
            return new THREE.Vector3(side * (x + inwards), q.y + upwards, q.z - depth);
          },
        },
      },
    });
    const corner = frame([0, 0, 0], [side * 0.6, 0, 0.8]),
      tray = mirrored(side, undertrayTrace),
      half = around(tray);
    // Seen from this corner, the outline is only right for its own half of the car.
    if (side > 0) half.min.x = -0.03;
    else half.max.x = 0.03;
    list.push({
      name: `front-undertray-${side}`,
      frame: corner,
      sdf: sdf.outline(traced(corner, tray, 260)),
      bounds: half,
      material: p.black,
      skirtOnly: true,
    });
    const diffuser = around(mirrored(side, diffuserTrace)),
      outline = insertOutline(side);
    list.push(
      {
        // The recesses end above the painted edges on either side of them; their
        // frame reaches almost as far down as the paint.
        name: `rear-diffuser-opening-${side}`,
        frame: rearFrame,
        sdf: (a, b) => {
          const edge = outline(a, b),
            foot = THREE.MathUtils.mapLinear(Math.abs(a), 0.15, 0.6, 0.2455, 0.2368);
          return Math.min(Math.max(edge + insert.frame, b - insert.bottom), Math.max(edge, b - foot));
        },
        bounds: diffuser,
        material: null,
      },
      {
        name: `rear-diffuser-${side}`,
        frame: rearFrame,
        sdf: outline,
        bounds: diffuser,
        material: p.black,
        skirtOnly: true,
        edge: paintEdge,
        inset: insertEdge,
      },
    );
  }
  const centre = whole(centreIntakeTrace),
    recess = whole(plateRecessTrace),
    exhaust = whole(exhaustOpeningTrace);
  const recessOutline = sdf.outline(traced(rearFrame, recess, 220));
  // The floor is open as far forward as the cross pipe behind the tips. Its faces
  // are long, so the corners of those to trim can lie well beside the opening.
  const arch = around(exhaust).expandByVector(new THREE.Vector3(0.1, 0, 0));
  arch.max.z = -1.8;
  list.push(
    {
      name: 'front-centre-intake',
      frame: frontFrame,
      sdf: sdf.outline(traced(frontFrame, centre, 220)),
      bounds: around(centre),
      material: null,
      edge: rolledEdge(0.009, 0.006, [0.2, 0.55, 1]),
      recess: {
        depth: 0.14,
        walls: p.black,
        floor: p.rubber,
        throat: {
          material: p.shadedPaint,
          end: (q) => {
            const upwards = THREE.MathUtils.lerp(0.008, -0.004, THREE.MathUtils.smoothstep(q.y, 0.25, 0.32));
            return new THREE.Vector3(q.x * 0.94, q.y + upwards, Math.min(q.z - 0.004, centreDuct));
          },
        },
      },
    },
    {
      name: 'rear-plate-recess',
      frame: rearFrame,
      // The outline marks where the paint starts to turn in.
      sdf: (a, b) => recessOutline(a, b) + 0.011,
      bounds: around(recess),
      material: null,
      edge: rolledEdge(0.012, 0.008),
      roll: new THREE.Vector3(0, 0, 1),
      recess: {
        depth: 0.04,
        walls: p.paint,
        floor: p.paint,
        project: (q) => new THREE.Vector3(q.x * 0.975, 0.4785 + (q.y - 0.4785) * 0.95, plateWall),
      },
    },
    {
      name: 'exhaust-opening',
      frame: rearFrame,
      sdf: sdf.outline(traced(rearFrame, exhaust, 220)),
      bounds: arch,
      material: null,
      edge: rolledEdge(0.004, 0.0035),
      // The arch is open below, so its walls end at the bottom of the bumper.
      // They widen towards the front to clear the cross pipe.
      recess: {
        depth: 0.285,
        walls: p.shadow,
        project: (q) => new THREE.Vector3(q.x * 1.04, 0.31 + (q.y - 0.31) * 1.25, q.z + 0.285),
      },
    },
  );
  return list;
}

// Points around a rounded rectangle, from its half width and half height.
function roundedOutline(width: number, height: number, radius: number) {
  const steps = 6;
  return [0, 1, 2, 3].flatMap((corner) => {
    const x = corner === 0 || corner === 3 ? width - radius : radius - width,
      y = corner < 2 ? height - radius : radius - height;
    return Array.from({ length: steps + 1 }, (_, i) => {
      const a = ((corner + i / steps) * Math.PI) / 2;
      return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
    });
  });
}

function disc(
  parent: THREE.Object3D,
  p: Palette,
  name: string,
  at: { point: THREE.Vector3; normal: THREE.Vector3 },
  r: number,
) {
  const root = group(name, parent, at.point.toArray());
  root.lookAt(at.point.clone().add(at.normal));
  mesh(root, new THREE.RingGeometry(r - 0.0007, r + 0.0009, 40), p.rubber, [0, 0, 0.0009]);
  return root;
}

export function frontDetails(parent: THREE.Object3D, p: Palette, surface: ShellSurface) {
  registrationPlate(parent, p, 'front-registration', [0, 0.421, 2.204], 1);
  // The flat plate stands on a black mount that follows the curved bumper.
  const mount = roundedOutline(0.252, 0.052, 0.012);
  sheet(
    parent,
    'front-plate-mount',
    (u, v) => {
      const [x, y] = mount[Math.round(u * mount.length) % mount.length];
      const paint = surface.requireHit([x, 0.421 + y, 3], ahead).point.z;
      return [x, 0.421 + y, THREE.MathUtils.lerp(2.201, paint - 0.003, v)];
    },
    mount.length,
    1,
    p.black,
    true,
  );
  const screen = p.black.clone();
  screen.setValues({ name: 'Radiator fins', color: '#2b3033', metalness: 0.3, roughness: 0.55 });
  for (const side of [-1, 1]) {
    const facing = () => new THREE.Vector3(side * 0.3, 0, 0.95);
    for (const trace of outerIntakeVanes) {
      // Both ends dive under the paint, so the blade seems to grow out of it.
      const nose = onSurface(surface, mirrored(side, trace), 0.012).map((point, i, points) => {
        const dive = Math.max(0, 1 - Math.min(i, points.length - 1 - i) / 6);
        return point.addScaledVector(facing(), -0.0035 - 0.009 * dive ** 2);
      });
      vane(parent, nose, facing, {
        height: 0.0135,
        depth: 0.05,
        droop: -0.004,
        material: p.paint,
        shaded: p.shadedPaint,
      });
    }
    // Radiator core seen through the outboard half, with its end tank.
    const core = (x: number) => outerDuct(x) - 0.035;
    for (let i = 0; i < 17; i++)
      sheet(
        parent,
        '',
        (u, v) => {
          const x = THREE.MathUtils.lerp(0.54, 0.675, u);
          return [side * x, 0.268 + 0.0085 * i + 0.004 * v, core(x)];
        },
        1,
        1,
        screen,
      );
    rounded(parent, [0.011, 0.16, 0.014], screen, [side * 0.54, 0.335, core(0.54) + 0.004], 0.003);
    // Air deflector ahead of the wheel, between the rear edge of the undertray and
    // the arch liner. The first and last column of its mesh close the ends.
    const columns = 28;
    sheet(
      parent,
      '',
      (u, v) => {
        const column = Math.round(u * columns),
          along = THREE.MathUtils.clamp((column - 1) / (columns - 2), 0, 1),
          thickness = column === 0 || column === columns ? 0 : 0.005;
        const z = THREE.MathUtils.lerp(1.558, 1.574, along),
          low = THREE.MathUtils.lerp(0.102, 0.11, along),
          edge = side * THREE.MathUtils.lerp(0.53, 0.788, along);
        const high = surface.requireHit([edge, 0, 1.584], [0, 1, 0]).point.y + 0.002;
        const section = [
          [1.588, high],
          [z, high],
          [z, low + 0.002],
          [z - 0.25 * thickness, low],
          [z - 0.75 * thickness, low],
          [z - thickness, low + 0.002],
          [z - thickness, high + 0.01],
          [1.5905, high + 0.06],
        ];
        const [depth, height] = section[Math.round(v * 7)];
        // The outer edge leans in towards the bottom.
        return [edge - side * 0.2 * along * Math.max(0, high - height), height, depth];
      },
      columns,
      7,
      p.black,
    );
  }
  // Louvred lower grille with a rounded black surround.
  for (const [y, half] of [
    [0.268, 0.286],
    [0.2785, 0.278],
    [0.289, 0.27],
    [0.2995, 0.261],
    [0.31, 0.246],
  ]) {
    const nose = [-half, 0, half].map((x) => new THREE.Vector3(x, y, centreDuct - 0.006));
    vane(parent, nose, () => new THREE.Vector3(0, 0, 1), {
      height: 0.0068,
      depth: 0.045,
      droop: 0.012,
      material: p.black,
    });
  }
  disc(parent, p, 'front-tow-eye-cover', surface.requireHit([-0.281, 0.441, 3], ahead), 0.021);
}

export function rearDetails(parent: THREE.Object3D, p: Palette, surface: ShellSurface) {
  registrationPlate(parent, p, 'rear-registration', [0, 0.4875, plateWall - 0.012], -1);
  disc(
    parent,
    p,
    'rear-tow-eye-cover',
    { point: new THREE.Vector3(-0.285, 0.46, plateWall), normal: new THREE.Vector3(0, 0, -1) },
    0.0185,
  );
  sportsTailpipe(parent, p);
  exhaustPanel(parent, p, (x, y) => surface.requireHit([x, Math.max(y, 0.2435), -3], behind).point.z);
  // Closes the tunnel ahead of the cross pipe.
  mesh(parent, new THREE.PlaneGeometry(0.28, 0.17), p.shadow, [0, 0.317, -1.798]);
  // Parking sensors in the painted bumper.
  for (const side of [-1, 1])
    for (const [place, x, y] of [
      ['inner', 0.366, 0.5575],
      ['outer', 0.683, 0.54],
    ] as const)
      disc(parent, p, `parking-sensor-${place}-${side}`, surface.requireHit([side * x, y, -3], behind), 0.0098);
  for (const side of [-1, 1]) {
    const outline = insertOutline(side);
    const recessed = (x: number, y: number, depth = insertEdge.depth(Math.min(0, outline(-x, y)))) => {
      const { point, normal } = surface.requireHit([x, y, -3], behind);
      return point.addScaledVector(normal, -depth);
    };
    // Below the recesses the insert turns forward to meet the floor. A short
    // upstand behind the lower edge closes the joint, which drops to the foot of
    // the frame beside the tailpipe.
    sheet(
      parent,
      `diffuser-return-${side}`,
      (u, v) => {
        const x = THREE.MathUtils.lerp(0.152, 0.6, u ** 1.6),
          lower = THREE.MathUtils.lerp(0.243, insert.bottom, THREE.MathUtils.smoothstep(x, 0.152, 0.193));
        const from = recessed(side * x, lower + (v ? 0 : 0.006)).add(new THREE.Vector3(0, 0, v ? 0.001 : 0.004));
        const to = surface.requireHit([side * THREE.MathUtils.lerp(0.12, 0.7, u), 0, -1.84], above).point;
        return from.lerp(to, Math.max(0, 2 * v - 1)).toArray();
      },
      48,
      4,
      p.shadow,
    );
    // Two upright ribs divide each insert: steep outboard, drawn out towards the
    // tailpipe. They grow out of the dish below the frame, follow the curve of the
    // bumper past the foot of the paint and run on forwards as a short keel.
    const foot = 0.2435,
      drops = 16;
    const across = [-15, -12, -9, -6, -3, 0, 4, 9, 15, 21, 27, 33, 38];
    const keel = [
      [0, 0],
      [0.007, 0.0022],
      [0.018, 0.0034],
      [0.032, 0.0042],
      [0.048, 0.0046],
    ];
    for (const [place, centre] of [
      ['inner', 0.317],
      ['outer', 0.467],
    ] as const)
      sheet(
        parent,
        `diffuser-rib-${place}-${side}`,
        (u, v) => {
          const offset = across[Math.round(u * (across.length - 1))],
            x = side * (centre - offset / 1000);
          const ridge = 1 - THREE.MathUtils.smoothstep(Math.abs(offset), 0, offset < 0 ? 14 : 37);
          const row = Math.round(v * (drops + keel.length - 1)),
            drop = Math.min(1, row / drops),
            y = THREE.MathUtils.lerp(0.309, insert.bottom - 0.024 * ridge, drop);
          const dish = insertEdge.depth(Math.min(0, outline(-x, y))) + 0.0015,
            crest = Math.min(dish, 0.0012 + 0.005 * drop ** 4);
          // The painted surface ends here, so the rib carries its slope on.
          const past = Math.max(0, foot - y),
            [ahead, down] = keel[Math.max(0, row - drops)];
          return recessed(x, y + past, THREE.MathUtils.lerp(dish, crest, ridge))
            .add(new THREE.Vector3(0, -past - down * ridge, past + ahead * ridge))
            .toArray();
        },
        across.length - 1,
        drops + keel.length - 1,
        p.black,
      );
  }
}
