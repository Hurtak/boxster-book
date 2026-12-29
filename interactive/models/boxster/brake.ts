import * as THREE from 'three';
import { cylinder, lathe, mesh, triangulated, tube } from '../geometry.ts';

// The 2.9's drilled, internally ventilated discs and four-piston calipers. Disc
// sizes are published; the hats, drilling and calipers are read from photographs.
// The brake chapter has the front left one in detail, and shows these beside it.
const axles = {
  front: { radius: 0.159, thickness: 0.028, inner: 0.094, plane: 0, mount: 0.057, caliper: -1 },
  rear: { radius: 0.1495, thickness: 0.024, inner: 0.096, plane: -0.006, mount: 0.043, caliper: 1 },
} as const;

const materials = {
  disc: new THREE.MeshStandardMaterial({ name: 'Brake disc', color: '#b9bdc2', metalness: 0.8, roughness: 0.4 }),
  hat: new THREE.MeshStandardMaterial({ name: 'Brake disc hat', color: '#92969b', metalness: 0.5, roughness: 0.62 }),
  vent: new THREE.MeshStandardMaterial({ name: 'Brake disc vent', color: '#131416', roughness: 0.95 }),
  caliper: new THREE.MeshStandardMaterial({
    name: 'Brake caliper',
    color: '#1c1b1c',
    metalness: 0.35,
    roughness: 0.42,
  }),
};

const circle = (radius: number, corners: number, x = 0, y = 0) =>
  Array.from({ length: corners }, (_, i) => {
    const angle = (i / corners) * Math.PI * 2;
    return new THREE.Vector2(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  });

function drilledFace(radius: number, inner: number) {
  const face = new THREE.Shape(circle(radius, 96));
  face.holes.push(new THREE.Path(circle(inner, 96)));
  const band = radius - inner;
  for (let i = 0; i < 30; i++)
    for (const place of i % 2 ? [0.2, 0.5, 0.8] : [0.35, 0.66]) {
      const angle = (i / 30) * Math.PI * 2 + place * 0.12,
        r = inner + band * place;
      face.holes.push(new THREE.Path(circle(0.0027, 10, Math.cos(angle) * r, Math.sin(angle) * r)));
    }
  return new THREE.ShapeGeometry(face);
}

// A monobloc caliper body: one rounded section straddling the disc, swept
// around its edge and drawn in at both ends.
function caliperBody(radius: number, thickness: number) {
  const gap = thickness / 2 + 0.006;
  const half = [
    [gap, radius - 0.052],
    [gap + 0.018, radius - 0.056],
    [gap + 0.029, radius - 0.049],
    [gap + 0.034, radius - 0.033],
    [gap + 0.034, radius - 0.012],
    [gap + 0.029, radius + 0.004],
    [gap + 0.016, radius + 0.014],
    [0, radius + 0.017],
  ];
  const under = [
    [0, radius + 0.004],
    [gap, radius + 0.004],
  ];
  const section = [
    ...half,
    ...half
      .slice(0, -1)
      .reverse()
      .map(([x, r]) => [-x, r]),
    [-under[1][0], under[1][1]],
    under[0],
    under[1],
  ];
  const middle = radius - 0.018;
  const reach = 0.56,
    rows = 14;
  const row = (i: number) => {
    const t = (i / rows) * 2 - 1;
    const scale = Math.sqrt(1 - Math.abs(t) ** 7 * 0.45);
    return section.flatMap(([x, r]) => {
      const angle = t * reach,
        fitted = middle + (r - middle) * scale;
      const across = Math.abs(x) <= gap ? x : Math.sign(x) * (gap + (Math.abs(x) - gap) * scale);
      return [across, Math.sin(angle) * fitted, Math.cos(angle) * fitted];
    });
  };
  const n = section.length;
  const positions = Array.from({ length: rows + 1 }, (_, i) => row(i)).flat();
  const indices: number[] = [];
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < n; k++) {
      const a = i * n + k,
        b = i * n + ((k + 1) % n);
      indices.push(a, a + n, b, b, a + n, b + n);
    }
  // The ends have corners of their own, which keeps their edges sharp.
  const cap = THREE.ShapeUtils.triangulateShape(
    section.map(([x, r]) => new THREE.Vector2(x, r)),
    [],
  );
  for (const [i, turned] of [
    [0, false],
    [rows, true],
  ] as const) {
    const start = positions.length / 3;
    positions.push(...row(i));
    for (const [a, b, c] of cap) indices.push(...(turned ? [a, c, b] : [a, b, c]).map((corner) => start + corner));
  }
  return triangulated(positions, indices);
}

// One brake per axle. Local +X points outboard.
function brake(axle: keyof typeof axles) {
  const { radius, thickness, inner, plane, mount } = axles[axle];
  const root = new THREE.Group();
  const half = thickness / 2,
    plate = 0.0085;
  const face = drilledFace(radius - 0.0008, inner);
  const turned = [0, 0, -Math.PI / 2];
  const turn = (surface: THREE.Material, profile: number[][]) =>
    mesh(root, lathe(profile, 96), surface, [0, 0, 0], turned);
  for (const direction of [1, -1]) {
    mesh(root, face, materials.disc, [plane + direction * half, 0, 0], [0, (direction * Math.PI) / 2, 0]);
    // The edges of each friction ring, with the vent channel dark between them.
    for (const edge of [
      [
        [radius - 0.0008, half],
        [radius, half - 0.0008],
        [radius, half - plate],
        [radius - 0.012, half - plate],
      ],
      [
        [inner + 0.012, half - plate],
        [inner, half - plate],
        [inner, half],
      ],
    ]) {
      const profile = edge.map(([r, x]) => [r, plane + direction * x]);
      turn(materials.disc, direction > 0 ? profile.reverse() : profile);
    }
    // Close enough behind the holes to be seen through them from any side.
    const core = new THREE.RingGeometry(inner, radius - 0.004, 60);
    mesh(root, core, materials.vent, [plane + direction * (half - 0.001), 0, 0], [0, (direction * Math.PI) / 2, 0]);
  }
  for (const [r, direction] of [
    [radius - 0.01, 1],
    [inner + 0.01, -1],
  ])
    turn(
      materials.vent,
      [-1, 1].map((end) => [r, plane + end * direction * (half - plate)]),
    );
  // The hat is a cup, open towards the car, and the hub closes its middle.
  const foot = plane + half - plate + 0.001;
  turn(materials.hat, [
    [inner + 0.001, foot],
    [inner + 0.001, plane + half - 0.001],
    [inner - 0.004, plane + half + 0.001],
    [inner - 0.007, plane + half + 0.004],
    [inner - 0.009, mount - 0.004],
    [inner - 0.012, mount - 0.001],
    [0.03, mount - 0.001],
    [0.03, mount - 0.009],
    [inner - 0.02, mount - 0.009],
    [inner - 0.017, mount - 0.012],
    [inner - 0.015, foot],
    [inner + 0.001, foot],
  ]);
  cylinder(root, 0.068, 0.01, materials.hat, [mount - 0.0135, 0, 0], turned);
  cylinder(root, 0.034, mount + 0.03, materials.hat, [(mount - 0.036) / 2, 0, 0], turned);
  mesh(root, caliperBody(radius, thickness), materials.caliper, [plane, 0, 0]).name = 'caliper';
  return root;
}

/** Where a brake's hose ends at the body, from the centre of its wheel. */
export const hoseEnd = (side: 1 | -1, axle: keyof typeof axles) =>
  [-side * 0.19, 0.22, -axles[axle].caliper * 0.03] as const;

/**
 * What joins a caliper to the car's own pipe: a short pipe, then a flexible hose with a fitting at each end.
 * `towards` is the caliper's side of the wheel along Z. The pipe starts on its body, `out` from the middle.
 */
export function brakeHose(
  parent: THREE.Object3D,
  towards: number,
  [out, reach]: readonly [number, number],
  metal: THREE.Material,
  rubber: THREE.Material,
) {
  const path = (points: [number, number, number][]) => points.map(([x, y, z]) => [x, y, z * towards]);
  const start: [number, number, number] = [-0.17, -0.02, 0.08];
  tube(parent, path([[-out, -0.04, reach], [-0.12, -0.04, reach], start]), 0.003, metal);
  const points = path([start, [-0.23, 0.05, 0.08], [-0.23, 0.16, 0.05], [-0.19, 0.22, -0.03]]);
  tube(parent, points, 0.005, rubber);
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3().fromArray(point)));
  for (const t of [0.03, 0.97]) {
    const fitting = mesh(
      parent,
      new THREE.CylinderGeometry(0.008, 0.008, 0.018, 24),
      metal,
      curve.getPoint(t).toArray(),
    );
    fitting.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(t).normalize());
  }
}

// The right-hand side is the same brake turned round, with its caliper on the
// opposite side, so both sides share one geometry. Their hoses are mirrored.
const brakes = new Map<keyof typeof axles, THREE.Group>();
export function wheelBrake(parent: THREE.Object3D, name: string, side: 1 | -1, axle: keyof typeof axles) {
  if (!brakes.has(axle)) brakes.set(axle, brake(axle));
  const root = brakes.get(axle)!.clone();
  root.name = name;
  root.rotation.y = side > 0 ? 0 : Math.PI;
  const { radius, thickness, plane } = axles[axle];
  const towards = axles[axle].caliper * side;
  const caliper = root.getObjectByName('caliper')!;
  caliper.name = `${name}-caliper`;
  if (towards < 0) caliper.rotation.y = Math.PI;
  brakeHose(root, towards, [thickness / 2 + 0.036 - plane, radius - 0.029], materials.disc, materials.vent);
  parent.add(root);
  return root;
}
