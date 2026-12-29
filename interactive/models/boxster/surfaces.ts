import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, nameCopy, triangulated } from '../geometry.ts';

export type Palette = ReturnType<typeof palette>;
/**
 * What the book's looks treat in their own way. The model says so itself, and the GLB keeps it:
 * a material in `userData.surface`, a mesh that gives light in `userData.lamp`.
 */
export type SurfaceKind = 'paint' | 'lamp cover' | 'pane' | 'print' | 'lettering';
export type Lamp = 'head' | 'day' | 'tail';
export const drawnAs = (surface: SurfaceKind) => ({ userData: { surface } });
type CoordinateMap = (u: number, v: number) => readonly number[];

// Shapes that occur on both sides of the car are built once and share their geometry, so
// the exported file holds them once too.
const twins = new WeakMap<Palette, Map<string, THREE.Object3D>>();
export function twin(p: Palette, name: string, side: number, build: (parent: THREE.Group) => void) {
  const known = twins.get(p) ?? new Map<string, THREE.Object3D>();
  twins.set(p, known);
  let first = known.get(name);
  if (!first) {
    const root = new THREE.Group();
    build(root);
    known.set(name, (first = root));
  }
  const copy = first.clone();
  nameCopy(copy, side);
  return [...copy.children];
}

export function palette() {
  const surfaces = {
    paint: new THREE.MeshPhysicalMaterial({
      name: 'Deep metallic green',
      ...drawnAs('paint'),
      color: '#08312b',
      metalness: 0.5,
      roughness: 0.36,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
    }),
    // The same paint where the bumper shades it. Reflections do not know what
    // stands in their way, so it mirrors less of the sky.
    shadedPaint: new THREE.MeshPhysicalMaterial({
      name: 'Shaded metallic green',
      ...drawnAs('paint'),
      color: '#062a25',
      metalness: 0.35,
      roughness: 0.5,
      specularIntensity: 0.35,
      clearcoat: 0.12,
      clearcoatRoughness: 0.2,
    }),
    tan: new THREE.MeshStandardMaterial({
      name: 'Tan leather',
      color: '#b28e69',
      roughness: 0.7,
    }),
    insert: new THREE.MeshStandardMaterial({
      name: 'Tan seat inserts',
      color: '#b5936f',
      roughness: 0.8,
    }),
    stitch: new THREE.MeshStandardMaterial({
      color: '#c3a67d',
      roughness: 0.9,
    }),
    black: new THREE.MeshStandardMaterial({
      name: 'Black trim',
      color: '#111517',
      roughness: 0.68,
    }),
    // Polished black plastic and glass borders.
    gloss: new THREE.MeshStandardMaterial({
      name: 'Gloss black trim',
      color: '#0b0d0e',
      roughness: 0.16,
    }),
    charcoal: new THREE.MeshStandardMaterial({
      name: 'Charcoal mouldings',
      color: '#363b3f',
      roughness: 0.55,
    }),
    // Trim along the belt line and over the side windows.
    satin: new THREE.MeshStandardMaterial({
      name: 'Satin anthracite trim',
      color: '#4a4d50',
      metalness: 0.3,
      roughness: 0.5,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: '#0a0d0f',
      roughness: 0.95,
    }),
    // Stays dark at any angle, unlike rubber, which catches light edge-on.
    shadow: new THREE.MeshPhysicalMaterial({
      name: 'Shadowed recess',
      color: '#040505',
      roughness: 1,
      specularIntensity: 0,
    }),
    silver: new THREE.MeshStandardMaterial({
      color: '#b7bdc4',
      metalness: 0.88,
      roughness: 0.23,
    }),
    hoop: new THREE.MeshStandardMaterial({
      name: 'Satin silver rear hoop trim',
      color: '#a9adb0',
      metalness: 0.62,
      roughness: 0.4,
    }),
    spoke: new THREE.MeshStandardMaterial({
      name: 'Satin steering wheel spokes',
      color: '#9a9da0',
      metalness: 0.55,
      roughness: 0.42,
    }),
    trim: new THREE.MeshStandardMaterial({
      name: 'Dark cabin trim',
      color: '#626163',
      metalness: 0.7,
      roughness: 0.38,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: '#e4e7e8',
      metalness: 1,
      roughness: 0.12,
    }),
    lens: new THREE.MeshPhysicalMaterial({
      name: 'Clear lamp covers',
      ...drawnAs('lamp cover'),
      color: '#f5faf8',
      metalness: 0,
      roughness: 0.045,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      clearcoat: 1,
      side: THREE.DoubleSide,
    }),
    headlampGlass: new THREE.MeshPhysicalMaterial({
      name: 'Clear polycarbonate headlamp cover',
      ...drawnAs('lamp cover'),
      color: '#f5f8fa',
      metalness: 0,
      roughness: 0.025,
      transmission: 0.99,
      thickness: 0.0035,
      ior: 1.5,
      clearcoat: 0.1,
      clearcoatRoughness: 0.025,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      name: 'Windscreen glass',
      ...drawnAs('pane'),
      color: '#d8e3dd',
      metalness: 0,
      roughness: 0.025,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      clearcoat: 1,
      side: THREE.DoubleSide,
    }),
    red: new THREE.MeshPhysicalMaterial({
      name: 'Red tail lamp lens',
      ...drawnAs('lamp cover'),
      color: '#c4101c',
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.86,
    }),
    tailHousing: new THREE.MeshStandardMaterial({
      name: 'Tail lamp housing',
      color: '#5c0a10',
      roughness: 0.45,
      metalness: 0.3,
    }),
    tailClear: new THREE.MeshPhysicalMaterial({
      name: 'Clear tail lamp band',
      ...drawnAs('lamp cover'),
      color: '#e9ecef',
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    projectorGlass: new THREE.MeshPhysicalMaterial({
      name: 'Projector lens',
      color: '#7d8a92',
      roughness: 0.04,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
    }),
    amber: new THREE.MeshStandardMaterial({
      name: 'Amber indicator bulb',
      color: '#e08a2c',
      emissive: '#4a2204',
      roughness: 0.4,
    }),
    carpet: new THREE.MeshStandardMaterial({
      name: 'Tan carpet',
      color: '#9c7c5e',
      roughness: 1,
    }),
    key: new THREE.MeshStandardMaterial({
      name: 'Switch faces',
      color: '#1d2123',
      roughness: 0.55,
    }),
    panel: new THREE.MeshStandardMaterial({
      name: 'Centre stack panels',
      color: '#191c1e',
      roughness: 0.5,
    }),
    display: new THREE.MeshStandardMaterial({
      name: 'Monochrome displays',
      color: '#2b3538',
      roughness: 0.18,
    }),
    needle: new THREE.MeshStandardMaterial({
      name: 'Instrument needles',
      color: '#d8361c',
      roughness: 0.4,
    }),
    belt: new THREE.MeshStandardMaterial({
      name: 'Seat belt webbing',
      color: '#3a4149',
      roughness: 0.82,
    }),
    release: new THREE.MeshStandardMaterial({
      name: 'Red buckle release',
      color: '#c21522',
      roughness: 0.35,
    }),
    seam: new THREE.MeshStandardMaterial({
      name: 'Leather seams',
      color: '#5a3b1a',
      roughness: 0.95,
    }),
    white: new THREE.MeshStandardMaterial({
      color: '#e5e8dc',
      roughness: 0.32,
    }),
  };
  for (const surface of Object.values(surfaces)) surface.side = THREE.DoubleSide;
  surfaces.headlampGlass.side = THREE.FrontSide;
  return surfaces;
}

export function rounded(
  parent: THREE.Object3D,
  size: readonly number[],
  surface: THREE.Material,
  position = [0, 0, 0],
  radius = 0.02,
  rotation = [0, 0, 0],
) {
  return mesh(
    parent,
    new RoundedBoxGeometry(
      size[0],
      size[1],
      size[2],
      Math.min(...size) < 0.035 ? 2 : 4,
      Math.min(radius, Math.min(...size) / 2),
    ),
    surface,
    position,
    rotation,
  );
}

export function line3(
  parent: THREE.Object3D,
  points: readonly (readonly number[])[],
  radius: number,
  surface: THREE.Material,
  closed = false,
) {
  const vectors = points.map((point) => new THREE.Vector3().fromArray(point));
  const curve =
    points.length === 2
      ? new THREE.LineCurve3(vectors[0], vectors[1])
      : new THREE.CatmullRomCurve3(vectors, closed, 'centripetal');
  const segments = points.length === 2 ? 1 : Math.min(160, Math.max(20, points.length * 2));
  const tube = new THREE.TubeGeometry(curve, segments, radius, 6, closed);
  // Leave out the rings on nearly straight runs.
  const path = Array.from({ length: segments + 1 }, (_, i) => curve.getPointAt(i / segments).toArray());
  const rings = essential(segments, 1, (i) => path[i], 0.00005);
  const indices: number[] = [];
  for (let k = 1; k < rings.length; k++)
    for (let i = 0; i < 6; i++) {
      const a = 7 * rings[k - 1] + i,
        b = 7 * rings[k] + i;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  tube.setIndex(indices);
  return mesh(parent, tube, surface);
}

export function mappedShape(
  parent: THREE.Object3D,
  name: string,
  outline: THREE.Vector2[],
  holes: THREE.Vector2[][],
  map: CoordinateMap,
  surface: THREE.Material,
  { longest = 0.055, step = 0.0001 } = {},
) {
  const shape = new THREE.Shape(outline);
  shape.holes = holes.map((points: THREE.Vector2[] | undefined) => new THREE.Path(points));
  const flat = new THREE.ShapeGeometry(shape, 32);
  const parameters = Array.from(
    { length: flat.attributes.position.count },
    (_, i) => new THREE.Vector2(flat.attributes.position.getX(i), flat.attributes.position.getY(i)),
  );
  let triangles = Array.from(flat.index!.array);
  const edge = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  // Split shared edges in every adjacent triangle. Independent tessellation makes
  // T-junctions that open into visible cracks when a flat patch is curved.
  for (let iteration = 0; iteration < 10; iteration++) {
    const midpoints = new Map();
    for (let i = 0; i < triangles.length; i += 3)
      for (const [a, b] of [
        [triangles[i], triangles[i + 1]],
        [triangles[i + 1], triangles[i + 2]],
        [triangles[i + 2], triangles[i]],
      ]) {
        const key = edge(a, b);
        if (parameters[a].distanceToSquared(parameters[b]) > longest ** 2 && !midpoints.has(key)) {
          midpoints.set(key, parameters.length);
          parameters.push(parameters[a].clone().add(parameters[b]).multiplyScalar(0.5));
        }
      }
    if (!midpoints.size) break;
    const next = [];
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = triangles.slice(i, i + 3),
        d = midpoints.get(edge(a, b)),
        e = midpoints.get(edge(b, c)),
        f = midpoints.get(edge(c, a));
      const mask = (d !== undefined ? 1 : 0) | (e !== undefined ? 2 : 0) | (f !== undefined ? 4 : 0);
      if (mask === 0) next.push(a, b, c);
      else if (mask === 1) next.push(a, d, c, d, b, c);
      else if (mask === 2) next.push(b, e, a, e, c, a);
      else if (mask === 4) next.push(c, f, b, f, a, b);
      else if (mask === 3) next.push(b, e, d, a, d, c, d, e, c);
      else if (mask === 6) next.push(c, f, e, b, e, a, e, f, a);
      else if (mask === 5) next.push(a, d, f, c, f, b, f, d, b);
      else next.push(a, d, f, d, b, e, f, e, c, d, e, f);
    }
    triangles = next;
  }
  const positions = [],
    normals = [];
  for (const { x: u, y: v } of parameters) {
    const du = new THREE.Vector3(...map(u + step, v)).sub(new THREE.Vector3(...map(u - step, v)));
    const dv = new THREE.Vector3(...map(u, v + step)).sub(new THREE.Vector3(...map(u, v - step)));
    const normal = du.cross(dv).normalize();
    normals.push(normal.x, normal.y, normal.z);
    positions.push(...map(u, v));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(triangles);
  const result = mesh(parent, geometry, surface);
  result.name = name;
  flat.dispose();
  return result;
}

// The rows of a grid that matter: a run is kept as one step while every point
// in it stays close to a straight line and the surface hardly turns.
function essential(count: number, lines: number, at: (step: number, line: number) => number[], tolerance = 0.00015) {
  const kept = [0];
  const flat = (from: number, to: number) => {
    for (let line = 0; line < lines; line++) {
      const a = at(from, line),
        b = at(to, line);
      const x = b[0] - a[0],
        y = b[1] - a[1],
        z = b[2] - a[2],
        length = Math.hypot(x, y, z);
      if (length > 0.12) return false;
      let last = a;
      for (let step = from + 1; step <= to; step++) {
        const p = at(step, line);
        const [stepX, stepY, stepZ] = [p[0] - last[0], p[1] - last[1], p[2] - last[2]],
          size = Math.hypot(stepX, stepY, stepZ);
        if (size > 1e-5 && stepX * x + stepY * y + stepZ * z < 0.985 * size * length) return false;
        const [awayX, awayY, awayZ] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]],
          t = (awayX * x + awayY * y + awayZ * z) / (length * length || 1);
        if (Math.hypot(awayX - t * x, awayY - t * y, awayZ - t * z) > tolerance) return false;
        last = p;
      }
    }
    return true;
  };
  while (kept[kept.length - 1] < count) {
    const from = kept[kept.length - 1];
    let to = from + 1;
    while (to < count && flat(from, to + 1)) to++;
    kept.push(to);
  }
  return kept;
}

// A repeated point has no face of its own on one side, and so no normal. It takes that of its twin.
function shareNormals(positions: readonly number[], normals: THREE.TypedArray) {
  const missing: number[] = [];
  for (let i = 0; i < positions.length; i += 3) if (!normals[i] && !normals[i + 1] && !normals[i + 2]) missing.push(i);
  if (!missing.length) return;
  const known = new Map<string, number>();
  for (let i = 0; i < positions.length; i += 3)
    if (normals[i] || normals[i + 1] || normals[i + 2]) known.set(positions.slice(i, i + 3).join(), i);
  for (const i of missing) {
    const twin = known.get(positions.slice(i, i + 3).join());
    if (twin !== undefined) normals.set(normals.slice(twin, twin + 3), i);
  }
}

// A smooth grid whose first direction may close on itself without a visible join.
// Flat runs are thinned out afterwards; the normals come from the full grid.
export function sheet(
  parent: THREE.Object3D,
  name: string,
  sample: CoordinateMap,
  across: number,
  along: number,
  surface: THREE.Material,
  closed = false,
  omit?: (point: readonly number[], u: number, v: number) => boolean,
) {
  const columns = closed ? across : across + 1;
  const positions: number[] = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i < columns; i++) positions.push(...sample(i / across, j / along));
  const every = (count: number) => Array.from({ length: count + 1 }, (_, i) => i);
  const grid = (us: readonly number[], vs: readonly number[]) => {
    const indices: number[] = [];
    for (let j = 1; j < vs.length; j++)
      for (let i = 1; i < us.length; i++) {
        const u = (us[i] + us[i - 1]) / 2 / across,
          v = (vs[j] + vs[j - 1]) / 2 / along;
        if (omit?.(sample(u, v), u, v)) continue;
        const a = vs[j - 1] * columns + us[i - 1],
          b = vs[j - 1] * columns + (us[i] % columns),
          c = vs[j] * columns + us[i - 1],
          d = vs[j] * columns + (us[i] % columns);
        indices.push(a, c, b, b, c, d);
      }
    return indices;
  };
  const geometry = triangulated(positions, grid(every(across), every(along)));
  const normals = geometry.getAttribute('normal').array;
  shareNormals(positions, normals);
  if (!omit) {
    const at = (i: number, j: number) => {
      const first = 3 * (j * columns + (i % columns));
      return positions.slice(first, first + 3);
    };
    const us = essential(across, along + 1, at),
      vs = essential(along, columns, (j, i) => at(i, j));
    const used = new Map<number, number>();
    const thinned: number[] = [],
      facing: number[] = [];
    const indices = grid(us, vs).map((i) => {
      let place = used.get(i);
      if (place === undefined) {
        place = used.size;
        used.set(i, place);
        thinned.push(positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]);
        facing.push(normals[3 * i], normals[3 * i + 1], normals[3 * i + 2]);
      }
      return place;
    });
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(thinned, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(facing, 3));
    geometry.setIndex(indices);
  }
  const result = mesh(parent, geometry, surface);
  result.name = name;
  return result;
}

// A solid through closed sections of equally many points, with flat ends unless the last
// section leads back to the first. Its sides are smooth but for edges sharper than `crease`.
export function loft(
  parent: THREE.Object3D,
  name: string,
  sections: readonly (readonly THREE.Vector3[])[],
  surface: THREE.Material,
  { crease = 0.75, closed = false } = {},
) {
  const rings = sections.length,
    count = sections[0].length,
    last = closed ? rings : rings - 1;
  const at = (k: number, i: number) => sections[(k + rings) % rings][(i + count) % count];
  const across = new THREE.Vector3(),
    along = new THREE.Vector3();
  const face = (k: number, i: number) => {
    if (!closed && (k < 0 || k >= last)) return new THREE.Vector3();
    across.subVectors(at(k + 1, i + 1), at(k, i));
    along.subVectors(at(k + 1, i), at(k, i + 1));
    return new THREE.Vector3().crossVectors(across, along);
  };
  // The sections may run either way round; the volume tells which side is out.
  let volume = 0;
  for (let k = 0; k < last; k++) for (let i = 0; i < count; i++) volume += face(k, i).dot(at(k, i));
  const out = volume < 0 ? -1 : 1;
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const vertex = (point: THREE.Vector3, normal: THREE.Vector3) => {
    positions.push(point.x, point.y, point.z);
    normals.push(...normal.clone().multiplyScalar(out).normalize().toArray());
    return positions.length / 3 - 1;
  };
  const triangle = (a: number, b: number, c: number) => indices.push(a, ...(out > 0 ? [b, c] : [c, b]));
  // Each point as the end of one side and as the start of the next.
  const places = Array.from({ length: rings }, (_, k) =>
    Array.from({ length: count }, (__, i) => {
      const before = face(k - 1, i - 1).add(face(k, i - 1)),
        after = face(k - 1, i).add(face(k, i));
      if (before.angleTo(after) > crease) return [vertex(at(k, i), before), vertex(at(k, i), after)];
      const shared = vertex(at(k, i), before.add(after));
      return [shared, shared];
    }),
  );
  for (let k = 0; k < last; k++)
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count,
        ahead = (k + 1) % rings;
      const [a, b, c, d] = [places[k][i][1], places[k][next][0], places[ahead][i][1], places[ahead][next][0]];
      triangle(a, b, c);
      triangle(c, b, d);
    }
  if (!closed)
    for (const k of [0, rings - 1]) {
      const normal = new THREE.Vector3();
      for (let i = 0; i < count; i++) normal.add(across.crossVectors(at(k, i), at(k, i + 1)));
      const flat = new THREE.Quaternion().setFromUnitVectors(normal.clone().normalize(), new THREE.Vector3(0, 0, 1));
      const outline = sections[k].map((point) => {
        const { x, y } = point.clone().applyQuaternion(flat);
        return new THREE.Vector2(x, y);
      });
      const outwards = k ? normal : normal.negate();
      const corners = sections[k].map((point) => vertex(point, outwards));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, []))
        if (k) triangle(corners[a], corners[b], corners[c]);
        else triangle(corners[a], corners[c], corners[b]);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  const result = mesh(parent, geometry, surface);
  result.name = name;
  return result;
}

// A sewn seam: one sunk joint with a row of stitching beside it, or several rows at
// their own distances.
export function seam(
  parent: THREE.Object3D,
  points: readonly (readonly number[])[],
  normal: readonly number[],
  p: Pick<Palette, 'seam' | 'stitch'>,
  rows: number | readonly number[] = 0.0042,
  joint = 0.0011,
) {
  const path = points.map((point) => new THREE.Vector3().fromArray(point)),
    up = new THREE.Vector3().fromArray(normal);
  const beside = (distance: number, lift: number) =>
    path.map((point, i) => {
      const along = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]);
      return point.clone().addScaledVector(along.cross(up).normalize(), distance).addScaledVector(up, lift).toArray();
    });
  line3(parent, beside(0, 0), joint, p.seam);
  for (const row of typeof rows === 'number' ? [rows] : rows) line3(parent, beside(row, 0.0001), 0.0006, p.stitch);
}

// Flat webbing through points, turned towards a facing direction at each one. Its width can
// change along the way.
export function strap(
  parent: THREE.Object3D,
  points: readonly THREE.Vector3[],
  facing: readonly THREE.Vector3[],
  width: number | ((v: number) => number),
  material: THREE.Material,
  rows = 56,
) {
  const path = new THREE.CatmullRomCurve3([...points], false, 'centripetal'),
    turn = new THREE.CatmullRomCurve3([...facing]);
  return sheet(
    parent,
    '',
    (u, v) => {
      const across = path.getTangent(v).cross(turn.getPoint(v)).normalize();
      return path
        .getPoint(v)
        .addScaledVector(across, (typeof width === 'number' ? width : width(v)) * (u - 0.5))
        .toArray();
    },
    2,
    rows,
    material,
  );
}

// A grid with flat facets, as on lamp reflectors.
export function faceted(
  parent: THREE.Object3D,
  sample: CoordinateMap,
  across: number,
  along: number,
  surface: THREE.Material,
) {
  const points: (readonly number[])[] = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) points.push(sample(i / across, j / along));
  const positions: number[] = [];
  for (let j = 0; j < along; j++)
    for (let i = 0; i < across; i++) {
      const a = points[j * (across + 1) + i],
        b = points[j * (across + 1) + i + 1],
        c = points[(j + 1) * (across + 1) + i],
        d = points[(j + 1) * (across + 1) + i + 1];
      positions.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  return mesh(parent, triangulated(positions), surface);
}

// A grid of separate tiles with sharp edges between them. Each tile is smooth
// within, so it can form a flute or a domed facet of a reflector.
export function tiled(
  parent: THREE.Object3D,
  sample: CoordinateMap,
  [across, along]: readonly [number, number],
  [columns, rows]: readonly [number, number],
  surface: THREE.Material,
) {
  const positions: number[] = [],
    indices: number[] = [];
  for (let tile = 0; tile < across * along; tile++) {
    const first = positions.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        const u = (tile % across) + i / columns,
          v = Math.floor(tile / across) + j / rows;
        positions.push(...sample(u / across, v / along));
        const a = first + j * (columns + 1) + i,
          c = a + columns + 1;
        if (i < columns && j < rows) indices.push(a, c, a + 1, a + 1, c, c + 1);
      }
  }
  return mesh(parent, triangulated(positions, indices), surface);
}

// Horizontal blade whose slim nose follows a line across an opening. The blade
// behind the nose may have a material of its own, as it lies in the shade.
export function vane(
  parent: THREE.Object3D,
  nose: readonly THREE.Vector3[],
  facing: () => THREE.Vector3,
  {
    height,
    depth,
    droop,
    material,
    shaded,
  }: { height: number; depth: number; droop: number; material: THREE.Material; shaded?: THREE.Material },
) {
  const section = [
    [1, -0.3],
    [0.7, -0.44],
    [0.4, -0.5],
    [0.2, -0.4],
    [0.07, -0.21],
    [0, 0],
    [0.07, 0.21],
    [0.2, 0.4],
    [0.4, 0.5],
    [0.7, 0.44],
    [1, 0.3],
  ];
  const strip = (from: number, to: number, surface: THREE.Material) =>
    sheet(
      parent,
      '',
      (u, v) => {
        const [back, up] = section[from + Math.round(v * (to - from))];
        return nose[Math.round(u * (nose.length - 1))]
          .clone()
          .addScaledVector(facing(), -back * depth)
          .add(new THREE.Vector3(0, up * height - back * droop, 0))
          .toArray();
      },
      nose.length - 1,
      to - from,
      surface,
    );
  const last = section.length - 1;
  if (!shaded) return void strip(0, last, material);
  strip(0, 4, shaded);
  strip(4, 6, material);
  strip(6, last, shaded);
}

// Rounded pad on a surface, drawn as rings of [share of its size, height above the surface].
// A taper widens it towards the front.
export function pad(
  parent: THREE.Object3D,
  name: string,
  [x, z]: readonly number[],
  [halfX, halfZ]: readonly number[],
  steps: readonly (readonly number[])[],
  on: (x: number, z: number) => number,
  material: THREE.Material,
  corner = 0.55,
  taper = 0,
) {
  return sheet(
    parent,
    name,
    (u, v) => {
      const angle = u * 2 * Math.PI,
        soft = (n: number) => Math.sign(n) * Math.abs(n) ** corner;
      const [share, lift] = steps[Math.round(v * (steps.length - 1))];
      const ahead = -soft(Math.sin(angle)),
        px = x + halfX * (1 + taper * ahead) * share * soft(Math.cos(angle)),
        pz = z + halfZ * share * ahead;
      return [px, on(px, pz) + lift, pz];
    },
    64,
    steps.length - 1,
    material,
    true,
  );
}

// Eases from 0 to 1 between two values, the first of which may be the larger one.
export function smooth(from: number, to: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// A smooth curve through points, each a value and what belongs to it. It goes on beyond both ends.
export function curveThrough(points: readonly (readonly number[])[], value: number) {
  let i = 1;
  while (i < points.length - 1 && points[i][0] <= value) i++;
  const a = points[i - 1],
    b = points[i];
  const previous = points[Math.max(0, i - 2)],
    next = points[Math.min(points.length - 1, i + 1)];
  const t = (value - a[0]) / (b[0] - a[0]);
  const m0 = (b[1] - previous[1]) / (b[0] - previous[0]);
  const m1 = (next[1] - a[1]) / (next[0] - a[0]);
  return (
    (2 * t ** 3 - 3 * t * t + 1) * a[1] +
    (t ** 3 - 2 * t * t + t) * (b[0] - a[0]) * m0 +
    (-2 * t ** 3 + 3 * t * t) * b[1] +
    (t ** 3 - t * t) * (b[0] - a[0]) * m1
  );
}
// The same curve, but level beyond its ends.
export const profile = (points: readonly (readonly number[])[], value: number) =>
  curveThrough(points, Math.min(points.at(-1)![0], Math.max(points[0][0], value)));
