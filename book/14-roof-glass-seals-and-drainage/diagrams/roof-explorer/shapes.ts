import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clothAt, clothNormal } from '../../../../interactive/models/boxster/roof-shape.ts';
import { loft, mappedShape, sheet } from '../../../../interactive/models/boxster/surfaces.ts';
import { group, mesh } from '../../../../interactive/models/geometry.ts';

// Shapes shared by the parts below the cloth. Lengths are metres in car axes.
export type Flat = readonly [number, number];
export const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const count = (n: number) => Array.from({ length: n }, (_, i) => i);
export const run = (from: number, to: number, steps: number) =>
  count(steps + 1).map((i) => from + ((to - from) * i) / steps);
export const mirror = (point: THREE.Vector3, side: number) => point.clone().setX(point.x * side);

/** The index of a shape; one that has none gets its corners in their order. */
function indexOf(shape: THREE.BufferGeometry) {
  const { count } = shape.getAttribute('position');
  if (!shape.getIndex())
    shape.setIndex(
      new THREE.BufferAttribute(
        new Uint32Array(count).map((_, i) => i),
        1,
      ),
    );
  return shape.getIndex()!;
}

/** Builds a part for the car's left, and its mirror image for the right. */
export function pair(parent: THREE.Object3D, name: string, build: (left: THREE.Object3D) => void) {
  const left = group(`${name}-left`, parent),
    right = group(`${name}-right`, parent);
  build(left);
  left.updateWorldMatrix(true, true);
  const over = new THREE.Matrix4().makeScale(-1, 1, 1).multiply(left.matrixWorld.clone().invert());
  left.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = (object.geometry as THREE.BufferGeometry)
      .clone()
      .applyMatrix4(over.clone().multiply(object.matrixWorld));
    // Its triangles turn over with it.
    const corners = indexOf(geometry).array;
    for (let i = 1; i < corners.length; i += 3) [corners[i], corners[i + 1]] = [corners[i + 1], corners[i]];
    mesh(right, geometry, object.material).name = object.name;
  });
}

/** Where a part stands: a place, the way across its section and the way out of it. */
export interface Place {
  at: THREE.Vector3;
  across: THREE.Vector3;
  out: THREE.Vector3;
}
/** A place below the cloth, by the row and column of its net. `across` leads towards the rear. */
export function under(row: number, column: number, depth: number): Place {
  const out = clothNormal(row, column),
    h = 0.03;
  return {
    at: clothAt(row, column).addScaledVector(out, -depth),
    out,
    // Few callers need it, and it takes as long as the place itself.
    get across() {
      return clothAt(row + h, column)
        .sub(clothAt(row - h, column))
        .projectOnPlane(out)
        .normalize();
    },
  };
}
/** The row of the net at a distance behind the front edge, along the middle of the roof. */
export const rowBehind = (distance: number) =>
  distance < 0.184
    ? distance / 0.184
    : distance < 0.321
      ? 1 + (distance - 0.184) / 0.137
      : 2 + (distance - 0.321) / 0.105;

/** Places along a path, turned so that `out` stays as close to the given way as it can. */
export function placed(points: readonly THREE.Vector3[], out: THREE.Vector3 | readonly THREE.Vector3[]): Place[] {
  return points.map((point, i) => {
    const along = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]);
    const facing = (out instanceof THREE.Vector3 ? out : out[i]).clone().projectOnPlane(along.normalize()).normalize();
    return { at: point, across: along.clone().cross(facing), out: facing };
  });
}
export const smoothPath = (points: readonly THREE.Vector3[], steps: number) => {
  const curve = new THREE.CatmullRomCurve3([...points], false, 'centripetal');
  return run(0, 1, steps).map((t) => curve.getPointAt(t));
};

/** A bar of one section, or of a section that changes with its share of the way. */
export function bar(
  parent: THREE.Object3D,
  name: string,
  places: readonly Place[],
  section: readonly Flat[] | ((share: number) => readonly Flat[]),
  material: THREE.Material,
  crease = 0.6,
) {
  return loft(
    parent,
    name,
    places.map(({ at: point, across, out }, i) =>
      (typeof section === 'function' ? section(i / (places.length - 1)) : section).map(([a, b]) =>
        point.clone().addScaledVector(across, a).addScaledVector(out, b),
      ),
    ),
    material,
    { crease },
  );
}
export function pipe(
  parent: THREE.Object3D,
  name: string,
  points: readonly THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  { steps = 60, around = 14 } = {},
) {
  const curve = new THREE.CatmullRomCurve3([...points], false, 'centripetal');
  const result = mesh(parent, new THREE.TubeGeometry(curve, steps, radius, around, false), material);
  result.name = name;
  return result;
}
/** A solid round piece from one place to another, which may taper. */
export function pin(
  parent: THREE.Object3D,
  name: string,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number | readonly [number, number],
  material: THREE.Material,
  around = 20,
) {
  const [start, end] = typeof radius === 'number' ? [radius, radius] : radius,
    way = to.clone().sub(from);
  const result = mesh(
    parent,
    new THREE.CylinderGeometry(end, start, way.length(), around),
    material,
    from.clone().lerp(to, 0.5).toArray(),
  );
  result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  result.name = name;
  return result;
}
export function ball(
  parent: THREE.Object3D,
  name: string,
  point: THREE.Vector3,
  radius: number,
  material: THREE.Material,
) {
  const result = mesh(parent, new THREE.SphereGeometry(radius, 22, 14), material, point.toArray());
  result.name = name;
  return result;
}
/** A round bead along a circle. */
export function ring(
  parent: THREE.Object3D,
  name: string,
  point: THREE.Vector3,
  facing: THREE.Vector3,
  radius: number,
  thickness: number,
  material: THREE.Material,
) {
  const result = mesh(parent, new THREE.TorusGeometry(radius, thickness, 10, 40), material, point.toArray());
  result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing.clone().normalize());
  result.name = name;
  return result;
}
/** Builds a part from several shapes of one material as a single mesh. */
export function joined(
  parent: THREE.Object3D,
  name: string,
  material: THREE.Material,
  build: (parts: THREE.Object3D) => void,
) {
  const parts = new THREE.Group();
  build(parts);
  parts.updateMatrixWorld(true);
  const shapes: THREE.BufferGeometry[] = [];
  parts.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const shape = object.geometry as THREE.BufferGeometry;
    shape.deleteAttribute('uv');
    indexOf(shape);
    shapes.push(shape.applyMatrix4(object.matrixWorld));
  });
  const result = mesh(parent, mergeGeometries(shapes), material);
  result.name = name;
  return result;
}
export const oblong = (width: number, height: number, corner: number, steps = 4): Flat[] =>
  [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].flatMap(([x, y], i) =>
    run(0, 1, steps).map((t): Flat => {
      const angle = ((i + t) * Math.PI) / 2;
      return [
        x * (width / 2 - corner) + corner * Math.cos(angle),
        y * (height / 2 - corner) + corner * Math.sin(angle),
      ];
    }),
  );

/** An outline through corners, each rounded by at most the given radius. */
export function rounding(corners: readonly Flat[], radius: number): Flat[] {
  return corners.flatMap(([x, y], i) => {
    const towards = (other: Flat) => {
      const length = Math.hypot(other[0] - x, other[1] - y),
        share = Math.min(radius, length * 0.48) / length;
      return [x + (other[0] - x) * share, y + (other[1] - y) * share];
    };
    const a = towards(corners.at(i - 1)!),
      b = towards(corners[(i + 1) % corners.length]);
    return run(0, 1, 5).map((t): Flat => [
      (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * x + t * t * b[0],
      (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * y + t * t * b[1],
    ]);
  });
}
/** An outline moved outwards by a distance. */
export function grown(outline: readonly Flat[], distance: number): Flat[] {
  const n = outline.length;
  const area = outline.reduce((sum, [x, y], i) => {
    const next = outline[(i + 1) % n];
    return sum + x * next[1] - next[0] * y;
  }, 0);
  return outline.map(([x, y], i) => {
    const a = outline[(i + n - 1) % n],
      b = outline[(i + 1) % n],
      out = (Math.sign(area) * distance) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    return [x + (b[1] - a[1]) * out, y - (b[0] - a[0]) * out];
  });
}
export const hole = (x: number, y: number, radius: number, sides = 18): Flat[] =>
  count(sides).map((i) => {
    const angle = (i * 2 * Math.PI) / sides;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });

/** Outline of a strip with round ends, along a line from one point to another. */
export function strip(from: Flat, to: Flat, half: number, steps = 9): Flat[] {
  const turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const end = ([x, y]: Flat, start: number) =>
    run(start, start + Math.PI, steps).map((angle): Flat => [x + half * Math.cos(angle), y + half * Math.sin(angle)]);
  return [...end(to, turn - Math.PI / 2), ...end(from, turn + Math.PI / 2)];
}

/** A flat part cut from plate, around `place`: its outline and holes in `across` and `down`. */
export function plate(
  parent: THREE.Object3D,
  name: string,
  { at: origin, across, down }: { at: THREE.Vector3; across: THREE.Vector3; down: THREE.Vector3 },
  outline: readonly Flat[],
  holes: readonly (readonly Flat[])[],
  thickness: number,
  material: THREE.Material,
) {
  const points = (list: readonly Flat[]) => list.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(points(outline));
  shape.holes = holes.map((list) => new THREE.Path(points(list)));
  const bevel = Math.min(0.0008, thickness / 5);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geometry.translate(0, 0, bevel - thickness / 2);
  const facing = across.clone().cross(down).normalize();
  const result = mesh(parent, geometry, material);
  result.name = name;
  result.applyMatrix4(new THREE.Matrix4().makeBasis(across, down, facing).setPosition(origin));
  return result;
}

/** An arm with a zigzag of webs between its two edges, along a line of points in a plane. */
export function truss(
  line: readonly Flat[],
  half: (share: number) => number,
  cells: number,
  [first, last]: readonly [number, number] = [0.1, 0.9],
) {
  const curve = new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y)));
  const edge = (share: number, side: number, inset = 0): Flat => {
    const { x, y } = curve.getPointAt(share),
      along = curve.getTangentAt(share),
      reach = side * (half(share) - inset);
    return [x - along.y * reach, y + along.x * reach];
  };
  const outline = [...run(0, 1, 36).map((t) => edge(t, 1)), ...run(1, 0, 36).map((t) => edge(t, -1))];
  const step = (last - first) / cells,
    flange = 0.0032,
    web = 0.14;
  const holes = count(cells).map((i) => {
    const side = i % 2 ? 1 : -1,
      from = first + i * step;
    return rounding(
      [
        edge(from + step * (web - 0.4), side, flange),
        edge(from + step * (1.4 - web), side, flange),
        edge(from + step / 2, -side, flange),
      ],
      0.002,
    );
  });
  return { outline, holes };
}

/** A bolt with its washer and head at the given place. */
export function bolt(
  parent: THREE.Object3D,
  point: THREE.Vector3,
  facing: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  { length = 0.012, sides = 6 } = {},
) {
  const piece = (r: number, height: number, lift: number, segments: number) =>
    new THREE.CylinderGeometry(r, r, height, segments).translate(0, lift, 0);
  const result = mesh(
    parent,
    mergeGeometries([
      piece(radius * 0.55, length, -length / 2, 12),
      piece(radius * 1.25, radius * 0.24, radius * 0.12, 20),
      piece(radius, radius * 0.7, radius * 0.55, sides),
    ]),
    material,
    point.toArray(),
  );
  result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), facing.clone().normalize());
  result.name = 'fastener';
  return result;
}

/** A screw with a low round head and a star-shaped socket. */
export function starScrew(
  parent: THREE.Object3D,
  point: THREE.Vector3,
  facing: THREE.Vector3,
  radius: number,
  { metal, dark }: Record<'metal' | 'dark', THREE.Material>,
) {
  const head = new THREE.LatheGeometry(
    [
      [1, -0.3],
      [1, 0.3],
      [0.93, 0.44],
      [0.74, 0.55],
      [0.55, 0.6],
      [0, 0.6],
    ].map(([out, up]) => new THREE.Vector2(out * radius, up * radius)),
    28,
  );
  const star = new THREE.Shape(
    count(24).map((i) => {
      const reach = radius * (0.43 + 0.085 * Math.cos((i * Math.PI) / 2));
      return new THREE.Vector2(reach * Math.cos((i * Math.PI) / 12), reach * Math.sin((i * Math.PI) / 12));
    }),
  );
  const socket = new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2).translate(0, radius * 0.6 + 0.00008, 0);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), facing.clone().normalize());
  for (const [name, shape, material] of [
    ['fastener', head, metal],
    ['fastener-socket', socket, dark],
  ] as const) {
    const piece = mesh(parent, shape, material, point.toArray());
    piece.quaternion.copy(turn);
    piece.name = name;
  }
}

/** A raised part with a rounded edge on a surface: rings of [inset, height] up to its top. */
export function raised(
  parent: THREE.Object3D,
  name: string,
  corners: readonly Flat[],
  steps: readonly Flat[],
  on: (x: number, y: number, lift: number) => THREE.Vector3,
  material: THREE.Material,
  longest = 0.03,
) {
  // Its face splits long sides, so its edge has to have the same points.
  const outline = corners.flatMap(([x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % corners.length],
      pieces = Math.max(1, Math.ceil(Math.hypot(nextX - x, nextY - y) / (0.9 * longest)));
    return count(pieces).map((k): Flat => [x + ((nextX - x) * k) / pieces, y + ((nextY - y) * k) / pieces]);
  });
  const n = outline.length;
  const rings = steps.map(([inset]) => grown(outline, -inset));
  sheet(
    parent,
    name,
    (u, v) => {
      const level = Math.round(v * (steps.length - 1)),
        [x, y] = rings[level][Math.round(u * n) % n];
      return on(x, y, steps[level][1]).toArray();
    },
    n,
    steps.length - 1,
    material,
    true,
  );
  const [last, top] = steps.at(-1)!;
  mappedShape(
    parent,
    `${name}-face`,
    // Its rim lies just below the last ring, so that no gap opens between them.
    grown(outline, 0.0003 - last).map(([x, y]) => new THREE.Vector2(x, y)),
    [],
    (x, y) => on(x, y, top - 0.00004).toArray(),
    material,
    { longest },
  );
}
