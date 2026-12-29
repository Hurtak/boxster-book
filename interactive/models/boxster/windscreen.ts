import * as THREE from 'three';
import { cylinder, group, mesh } from '../geometry.ts';
import type { Palette } from './surfaces';
import { curveThrough, line3, loft, rounded, sheet } from './surfaces.ts';

// Skin of the windscreen and its painted frame, measured from the photos.
// v runs from the cowl to the roof header. Centre line [v, y, z]:
const centre = [
  [0, 0.868, 0.828],
  [0.065, 0.897, 0.789],
  [0.217, 0.965, 0.699],
  [0.512, 1.088, 0.519],
  [0.79, 1.185, 0.345],
  [0.94, 1.217, 0.244],
  [1, 1.221, 0.21],
];
// Outer edge of the A-pillar on the left side of the car [v, x, y, z]:
const pillar = [
  [0, 0.724, 0.862, 0.562],
  [0.19, 0.71, 0.93, 0.455],
  [0.4, 0.685, 1.0, 0.355],
  [0.635, 0.65, 1.075, 0.245],
  [0.815, 0.615, 1.135, 0.165],
  [0.91, 0.592, 1.156, 0.146],
  [1, 0.572, 1.175, 0.132],
];

// Each column of a table by its first one. The frame goes on below the cowl, so v may be negative.
const columns = (table: readonly (readonly number[])[]) =>
  table[0].slice(1).map((_, i) => {
    const points = table.map((row) => [row[0], row[i + 1]]);
    return (v: number) => curveThrough(points, v);
  });
const [centreY, centreZ] = columns(centre);
const [pillarX, pillarY, pillarZ] = columns(pillar);

// What the front of the roof meets when it closes: the opening for its latch in the middle of
// the header, and a pocket on each side for the pin that centres it.
function roofCatches(parent: THREE.Object3D, p: Pick<Palette, 'black' | 'gloss'>) {
  const place = (
    name: string,
    centre: THREE.Vector3,
    across: THREE.Vector3,
    up: THREE.Vector3,
    [width, height]: readonly [number, number],
    [edge, corner, front]: readonly [number, number, number],
  ) => {
    const right = across.clone().projectOnPlane(up).normalize(),
      out = right.clone().cross(up);
    if (out.z > 0) out.negate();
    // Points round a rounded opening, widened by a distance and raised towards the cabin.
    const around = (wider: number, lift: number) =>
      Array.from({ length: 36 }, (_, i) => {
        const quarter = Math.floor(i / 9),
          angle = ((quarter + (i % 9) / 8) * Math.PI) / 2,
          [x, y] = [
            [1, 1],
            [-1, 1],
            [-1, -1],
            [1, -1],
          ][quarter];
        return centre
          .clone()
          .addScaledVector(right, x * (width / 2 - corner) + (corner + wider) * Math.cos(angle))
          .addScaledVector(up, y * (height / 2 - corner) + (corner + wider) * Math.sin(angle))
          .addScaledVector(out, lift);
      });
    const rings = [
      around(edge + 0.0014, -0.011),
      around(edge, front - 0.0012),
      around(edge - 0.0012, front),
      around(0.0012, front),
      around(0, front - 0.0012),
      around(0, 0),
    ];
    loft(
      parent,
      name,
      rings[0].map((_, i) => rings.map((ring) => ring[i])),
      p.black,
      { closed: true, crease: 0.5 },
    );
    const depth = around(0.0004, 0.0009);
    const opening = new THREE.BufferGeometry().setFromPoints([centre.clone().addScaledVector(out, 0.0009), ...depth]);
    opening.setIndex(depth.flatMap((_, i) => [0, i + 1, ((i + 1) % depth.length) + 1]));
    opening.computeVertexNormals();
    mesh(parent, opening, openings).name = `${name}-opening`;
  };
  const openings = p.gloss.clone();
  openings.name = 'Openings in the windscreen header';
  openings.color.set('#050607');
  openings.roughness = 0.9;
  openings.side = THREE.DoubleSide;
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  place(
    'latch-receiver',
    at(0, 1.203, 0.2012),
    at(1, 0, 0),
    at(0, 0.902, 0.431),
    [0.071, 0.0185],
    [0.0068, 0.005, 0.0042],
  );
  for (const side of [-1, 1])
    place(
      `centring-pocket-${side}`,
      at(side * 0.484, 1.1698, 0.1508),
      at(side * 0.974, -0.177, -0.14),
      at(0, 0.9076, 0.42),
      [0.043, 0.0245],
      [0.0048, 0.0045, 0.0044],
    );
}

// One installed surface for the car, body cutaway and roof's fixed header.
// Metres, car axes. These are photo-guided surfaces, not fitting dimensions.
export function windscreenPoint(u: number, v: number) {
  const t = u * 2 - 1,
    // Flat across the driver's view, wrapping round towards the pillars.
    wrap = Math.abs(t) ** (2.2 + 0.4 * v);
  return [t * pillarX(v), centreY(v) * (1 - wrap) + pillarY(v) * wrap, centreZ(v) * (1 - wrap) + pillarZ(v) * wrap];
}

const skin = (u: number, v: number) => new THREE.Vector3(...windscreenPoint(u, v));
function outward(u: number, v: number) {
  const h = 0.002,
    above = Math.min(1, v + h);
  // The frame continues below the cowl, so v may be negative here.
  const across = skin(Math.min(1, u + h), v).sub(skin(Math.max(0, u - h), v)),
    up = skin(u, above).sub(skin(u, above - 2 * h));
  return across.cross(up).normalize();
}

// Pillar, header and pillar in one run, from the driver's cowl to the passenger's.
function screenEdge(insetU: number, bottom: number, top: number, cornerU: number, cornerV: number) {
  const path = new THREE.Path();
  path.moveTo(1 - insetU, bottom);
  path.lineTo(1 - insetU, top - cornerV);
  path.bezierCurveTo(1 - insetU, top - cornerV * 0.42, 1 - insetU - cornerU * 0.42, top, 1 - insetU - cornerU, top);
  path.lineTo(insetU + cornerU, top);
  path.bezierCurveTo(insetU + cornerU * 0.42, top, insetU, top - cornerV * 0.42, insetU, top - cornerV);
  path.lineTo(insetU, bottom);
  return path;
}

const stations = 150;
const rail = (path: THREE.Path) => path.getSpacedPoints(stations);
const outerRail = rail(screenEdge(0, -0.06, 1, 0.16, 0.13));
const paintRail = rail(screenEdge(0.036, -0.06, 0.935, 0.15, 0.12));
// Edge of the glass and of the clear view inside its black border, each closed along the cowl.
const glassRail = rail(screenEdge(0.02, 0.002, 0.965, 0.15, 0.12));
const closedRail = (points: THREE.Vector2[]) => [
  ...points,
  ...Array.from({ length: 40 }, (_, i) => points[stations].clone().lerp(points[0], (i + 1) / 41)),
];
export const glassOutline = closedRail(glassRail);
const clearOpening = closedRail(rail(screenEdge(0.066, 0.135, 0.845, 0.08, 0.07)));
// Half of that edge, from the cowl to the end of the rounded corner.
const glassSide = glassRail.slice(0, glassRail.findIndex(({ y }) => y > 0.965 - 1e-6) + 1);

export function windscreenFrame(parent: THREE.Object3D, p: Pick<Palette, 'paint' | 'black' | 'gloss'>) {
  const root = group('windscreen-frame', parent);
  root.userData.carPart = true;
  // Black print on the inside of the glass, up to the painted frame.
  sheet(
    root,
    'windscreen-border',
    (along, outwards) => {
      const i = Math.round(along * glassOutline.length) % glassOutline.length,
        { x: u, y: v } = clearOpening[i].clone().lerp(glassOutline[i], outwards);
      return skin(u, v).addScaledVector(outward(u, v), -0.0015).toArray();
    },
    glassOutline.length,
    4,
    p.gloss,
    true,
  );
  // The lower seal wraps over the end of the glass and closes the gap to the cowl panel.
  sheet(
    root,
    'windscreen-lower-seal',
    (along, down) => {
      const u = 0.02 + 0.96 * along,
        lip = Math.min(1, down * 2),
        drop = Math.max(0, down * 2 - 1),
        v = 0.014 - 0.018 * lip;
      const point = skin(u, v).addScaledVector(outward(u, v), 0.0025);
      point.y -= 0.075 * drop;
      point.z += 0.018 * drop;
      return point.toArray();
    },
    60,
    4,
    p.black,
  );
  // Sections run from the glass edge, over the outer face, to the cabin trim:
  // [share of the frame width, height above the glass].
  const outline = (points: readonly (readonly number[])[]) =>
    new THREE.CatmullRomCurve3(
      points.map(([across, height]) => new THREE.Vector3(across, height * 20, 0)),
      false,
      'centripetal',
    );
  const section = (
    name: string,
    profile: readonly THREE.Vector3[],
    material: THREE.Material,
    [first, last]: readonly [number, number] = [0, stations],
  ) => {
    const samples = profile.length - 1;
    sheet(
      root,
      name,
      (along, over) => {
        const i = first + Math.round(along * (last - first)),
          { x: across, y } = profile[Math.round(over * samples)];
        const inner = paintRail[i],
          outer = outerRail[i];
        // The lip beside the glass ends above the cowl, where the lower seal begins.
        const share = across < 0 ? across * THREE.MathUtils.smoothstep(inner.y, 0.01, 0.05) : across;
        const base = skin(inner.x, inner.y).lerp(skin(outer.x, outer.y), share);
        return base.addScaledVector(outward((inner.x + outer.x) / 2, (inner.y + outer.y) / 2), y / 20).toArray();
      },
      last - first,
      samples,
      material,
    );
  };
  const painted = outline([
    [0, -0.002],
    [0, 0.0025],
    [0.05, 0.0045],
    [0.35, 0.0105],
    [0.68, 0.011],
    [0.92, 0.004],
    [1, -0.007],
    [0.985, -0.017],
  ]);
  section('windscreen-frame-skin', painted.getPoints(26), p.paint);
  // The roof's front seal lands on a ribbed moulding behind the painted crown. A plain cap ends it at each corner.
  const moulding = (height: (share: number) => number) =>
    Array.from({ length: 41 }, (_, i) => {
      const t = 0.7 + 0.225 * (i / 40),
        along = painted.getTangent(t);
      return painted.getPoint(t).add(new THREE.Vector3(-along.y, along.x, 0).multiplyScalar(height(i / 40) * 22));
    });
  const edge = (share: number) => 0.0011 * Math.min(1, share * 14) - 0.0004;
  const capAt = outerRail.findIndex(({ x }, i) => i > stations / 2 && x < 0.095),
    capEnd = outerRail.findIndex(({ x, y }, i) => i > stations / 2 && x < 0.02 && y < 0.95);
  section(
    'windscreen-header-moulding',
    moulding((share) => edge(share) - ([0.32, 0.52, 0.72].some((rib) => Math.abs(share - rib) < 0.014) ? 0.0006 : 0)),
    p.black,
    [stations - capAt, capAt],
  );
  const cap = moulding((share) => edge(share) + 0.0005);
  section('windscreen-header-cap-1', cap, p.gloss, [stations - capEnd, stations - capAt + 1]);
  section('windscreen-header-cap--1', cap, p.gloss, [capAt - 1, capEnd]);
  // Weatherstrip channel along the outer edge, then the trimmed inner face.
  section(
    'windscreen-frame-trim',
    outline([
      [0.985, -0.012],
      [1.1, -0.012],
      [1.2, -0.02],
      [1.17, -0.031],
      [1, -0.034],
      [0.9, -0.029],
      [0.84, -0.038],
      [0.4, -0.042],
      [-0.1, -0.035],
      [-0.42, -0.017],
      [-0.48, -0.003],
    ]).getPoints(30),
    p.black,
  );
  roofCatches(root, p);
  return root;
}

export function windscreenGlass(parent: THREE.Object3D, p: { glass: THREE.Material }) {
  return sheet(
    parent,
    'curved-windscreen',
    (across, up) => {
      const { x: u, y: v } = glassSide[Math.round(up * (glassSide.length - 1))];
      return windscreenPoint(u - (2 * u - 1) * across, v);
    },
    64,
    glassSide.length - 1,
    p.glass,
  );
}

// A parked wiper: the blade follows the glass just above the cowl.
function wiper(
  parent: THREE.Object3D,
  p: Pick<Palette, 'black' | 'rubber'>,
  { heel, tip, pivot }: { heel: readonly number[]; tip: readonly number[]; pivot: readonly number[] },
) {
  const root = group('', parent);
  const run = (t: number) => {
    const u = THREE.MathUtils.lerp(heel[0], tip[0], t),
      v = THREE.MathUtils.lerp(heel[1], tip[1], t);
    return {
      point: skin(u, v),
      normal: outward(u, v),
      along: skin(u + 0.01, v)
        .sub(skin(u - 0.01, v))
        .normalize(),
    };
  };
  const bar = (
    centreAt: (t: number) => { point: THREE.Vector3; normal: THREE.Vector3; along: THREE.Vector3 },
    size: (t: number) => readonly [number, number, number],
    steps: number,
    material: THREE.Material,
  ) =>
    sheet(
      root,
      '',
      (around, t) => {
        const { point, normal, along } = centreAt(t),
          [half, low, high] = size(t);
        const side = normal.clone().cross(along).normalize(),
          angle = around * 2 * Math.PI,
          square = (n: number) => Math.sign(n) * Math.abs(n) ** 0.55;
        return point
          .addScaledVector(side, half * square(Math.cos(angle)))
          .addScaledVector(normal, (low + high) / 2 + ((high - low) / 2) * square(Math.sin(angle)))
          .toArray();
      },
      12,
      steps,
      material,
      true,
    );
  const ends = (t: number) => Math.min(1, Math.min(t, 1 - t) * 24 + 0.15);
  bar(run, (t) => [0.0011 + 0.0018 * ends(t), 0.0006, 0.007], 40, p.rubber);
  bar(run, (t) => [0.0045 * ends(t) + 0.0006, 0.0068, 0.0085 + 0.0055 * ends(t)], 40, p.black);
  // The arm rises from its spindle in the cowl and clips on near the middle.
  const clip = run(0.46),
    spindle = new THREE.Vector3(...pivot),
    middle = spindle.clone().lerp(clip.point, 0.45).addScaledVector(clip.normal, 0.014);
  const curve = new THREE.CatmullRomCurve3([
    spindle.clone().addScaledVector(clip.normal, 0.008),
    middle,
    clip.point.clone().addScaledVector(clip.normal, 0.016),
  ]);
  bar(
    (t) => ({ point: curve.getPoint(t), normal: clip.normal, along: curve.getTangent(t) }),
    (t) => [0.0075 - 0.0035 * t, -0.0025, 0.0035],
    24,
    p.black,
  );
  const cap = cylinder(root, 0.011, 0.014, p.black, [spindle.x, spindle.y + 0.004, spindle.z], [0, 0, 0]);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), clip.normal);
  return root;
}

// Frameless interior mirror on its arm. Its polished back faces the bonnet.
function interiorMirror(parent: THREE.Object3D, p: Palette) {
  const root = group('interior-mirror', parent, [0, 1.132, 0.305]);
  root.rotation.x = 0.1;
  const half = [
    [0, 0.033],
    [0.05, 0.0335],
    [0.092, 0.027],
    [0.111, 0.008],
    [0.1, -0.012],
    [0.074, -0.031],
    [0.042, -0.0365],
    [0, -0.037],
  ];
  const outline = new THREE.SplineCurve(
    [
      ...half,
      ...half
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
      half[0],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  ).getSpacedPoints(80);
  const count = outline.length - 1;
  const ring = (u: number, scale: number, z: number) => {
    const { x, y } = outline[Math.round(u * count) % count];
    return [x * scale, y * scale, z];
  };
  sheet(
    root,
    '',
    (u, v) => {
      const t = Math.min(1, v / 0.9);
      if (v > 0.93) return ring(u, 0.965, -0.0125);
      return ring(u, Math.sqrt(1 - (1 - t) ** 2.4), 0.028 - 0.039 * t);
    },
    count,
    16,
    p.gloss,
    true,
  );
  const pane = p.chrome.clone();
  pane.setValues({ name: 'Mirror glass', color: '#dfe6ea', metalness: 1, roughness: 0.03 });
  const glass = new THREE.Shape(outline.slice(0, count).map(({ x, y }) => new THREE.Vector2(x * 0.955, y * 0.95)));
  mesh(root, new THREE.ShapeGeometry(glass), pane, [0, 0, -0.0123]);
  // The arm comes down from the header, in front of the mirror's back.
  const arm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0, 0.041, 0.024),
    new THREE.Vector3(0, 0.02, 0.035),
    new THREE.Vector3(0, -0.012, 0.032),
    new THREE.Vector3(0, -0.026, 0.02),
  ]);
  sheet(
    root,
    '',
    (u, v) => {
      const angle = u * 2 * Math.PI,
        square = (n: number) => Math.sign(n) * Math.abs(n) ** 0.5;
      const { y, z } = arm.getPoint(v),
        along = arm.getTangent(v),
        thick = 0.007 * square(Math.sin(angle));
      return [(0.0235 - 0.0075 * v) * square(Math.cos(angle)), y - along.z * thick, z + along.y * thick];
    },
    24,
    20,
    p.black,
    true,
  );
  // Housing in the middle of the header with the catch for the roof frame.
  rounded(parent, [0.13, 0.034, 0.042], p.black, [0, 1.1695, 0.236], 0.01, [0.2, 0, 0]);
  rounded(parent, [0.078, 0.022, 0.022], p.black, [0, 1.194, 0.187], 0.005, [0.1, 0, 0]);
  return root;
}

// Both sun visors, stowed. They hinge behind the header and point backwards, so
// the covered mirror in each faces up.
function sunVisor(parent: THREE.Object3D, p: Palette, side: number) {
  const [inner, outer] = [0.126, 0.514],
    depth = 0.094;
  // Middle of the panel: along the hinge, then from the hinge to the free edge.
  const at = (x: number, back: number, lift = 0) => {
    const share = (x - inner) / (outer - inner);
    return [
      side * x,
      1.188 - 0.033 * share ** 1.35 + 0.003 * back + lift,
      0.16 - 0.02 * share ** 2 - (depth - 0.014 * share) * back,
    ];
  };
  // Rounded corners inside. Outside, the panel tapers to its free edge.
  const corner = (distance: number, radius: number) =>
    radius - Math.sqrt(radius ** 2 - Math.max(0, radius - distance) ** 2);
  const span = (x: number) => [
    corner(x - inner, 0.02) / depth + 0.84 * Math.max(0, (x - 0.425) / (outer - 0.425)) ** 1.25,
    1 - corner(x - inner, 0.03) / depth - corner(outer - x, 0.01) / depth,
  ];
  sheet(
    parent,
    `sun-visor-${side}`,
    (around, along) => {
      const angle = around * 2 * Math.PI,
        box = (n: number, power: number) => Math.sign(n) * Math.abs(n) ** power;
      const t = 2 * along - 1,
        x = (inner + outer) / 2 + ((outer - inner) / 2) * Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.6);
      const [from, to] = span(x),
        back = (from + to) / 2 + ((to - from) / 2) * box(Math.cos(angle), 0.35),
        end = Math.min(1, Math.min(x - inner, outer - x) / 0.006);
      return at(x, back, (0.0085 - 0.003 * back) * box(Math.sin(angle), 0.6) * Math.sqrt(1 - (1 - end) ** 2));
    },
    28,
    44,
    p.charcoal,
    true,
  );
  // Lid of the mirror.
  line3(
    parent,
    Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * 2 * Math.PI;
      return at(0.277 + 0.094 * Math.cos(angle), 0.5 + 0.26 * Math.sin(angle), 0.0068);
    }),
    0.0012,
    p.gloss,
    true,
  );
  // Pivot beside the pocket for the roof's pin, and the clip that carries the inner end.
  const [px, py, pz] = at(0.436, 0);
  rounded(parent, [0.026, 0.021, 0.028], p.gloss, [px, py + 0.002, pz + 0.004], 0.007, [0, side * 0.1, -side * 0.1]);
  const [cx, cy, cz] = at(0.174, 0.02);
  rounded(parent, [0.024, 0.02, 0.026], p.hoop, [cx, cy + 0.003, cz + 0.006], 0.005);
}

export function windscreen(body: THREE.Object3D, p: Palette) {
  windscreenGlass(body, p);
  windscreenFrame(body, p);
  const root = group('windscreen-fittings', body);
  // Left-hand drive: the driver's wiper turns at the outer end of the cowl.
  wiper(root, p, { heel: [0.88, 0.1], tip: [0.49, 0.07], pivot: [0.5, 0.88, 0.752] });
  wiper(root, p, { heel: [0.5, 0.09], tip: [0.13, 0.115], pivot: [-0.03, 0.894, 0.868] });
  interiorMirror(root, p);
  for (const side of [-1, 1]) sunVisor(root, p, side);
}
