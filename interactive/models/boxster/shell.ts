import * as THREE from 'three';
import { columns, floorColumns, grid } from './shape.ts';

export interface ShellSurface {
  requireHit(point: readonly number[], direction: readonly number[]): { point: THREE.Vector3; normal: THREE.Vector3 };
  hit(point: readonly number[], direction: readonly number[]): { point: THREE.Vector3; normal: THREE.Vector3 } | null;
  on(point: readonly number[], direction: readonly number[], lift?: number): readonly number[];
  // The surface beneath a point that already lies close to it.
  nearest(point: THREE.Vector3): THREE.Vector3;
}
export type SurfaceFrame = ReturnType<typeof frame>;
// How far the surface sinks below the loft at a signed distance from an outline,
// and how fast that depth changes. Positive distances lie outside the outline.
export interface EdgeProfile {
  depth: (distance: number) => number;
  slope: (distance: number) => number;
  // Distances that need their own mesh edges, because the depth bends there.
  levels: number[];
}
export interface ShellRegion {
  name: string;
  frame: SurfaceFrame;
  sdf: (a: number, b: number) => number;
  // Only this part of the body can belong to the region.
  bounds: THREE.Box3;
  // A null material removes the faces.
  material: THREE.Material | null;
  // A part of the skin itself, such as the painted cover behind the roof. It takes what
  // the other regions and the gaps leave, and they shape it as they shape the paint.
  panel?: boolean;
  // Leaves the floor behind the skirt alone.
  skirtOnly?: boolean;
  // Shape of the surrounding paint, and of the region's own faces.
  edge?: EdgeProfile;
  // Rolls that edge one way, where the paint around it curves too much to do
  // so along its own normals.
  roll?: THREE.Vector3;
  inset?: EdgeProfile;
  recess?: {
    depth: number;
    walls?: THREE.Material;
    floor?: THREE.Material;
    direction?: number[];
    // Shapes a floor that does not simply repeat the surface above it.
    project?: (point: THREE.Vector3) => THREE.Vector3;
    // Paint that turns into the opening and runs on to where a fitted duct starts.
    throat?: { material: THREE.Material; end: (point: THREE.Vector3) => THREE.Vector3 };
  };
}
// A moulded change of level in the paint, such as a door pull or an arch lip.
// The outline levels put mesh edges where the depth changes direction.
export interface ShellRelief {
  frame: SurfaceFrame;
  sdf: (a: number, b: number) => number;
  levels: number[];
  bounds: THREE.Box3;
  depth: (a: number, b: number) => number;
  // Moves the surface this way instead of along its own normal, which keeps a
  // fold straight where it crosses a ledge.
  direction?: THREE.Vector3;
}
// A real gap between two panels, along a line on the surface.
export interface ShellSeam {
  name: string;
  points: readonly THREE.Vector3[];
  closed?: boolean;
  width?: number;
}
export interface ShellFeatures {
  regions: ShellRegion[];
  reliefs: ShellRelief[];
  seams: ShellSeam[];
  gap: THREE.Material;
  floor: THREE.Material;
}

// Owners of faces that no region claims.
const paint = -1,
  underbody = -2;

const vector = (array: ArrayLike<number>, i: number) =>
  new THREE.Vector3(array[3 * i], array[3 * i + 1], array[3 * i + 2]);

// Builds the mirrored lofted shell as one indexed triangle list. Triangles are
// ordered in compact blocks, so projections only test the blocks a ray crosses.
function loft() {
  const rows = grid();
  const width = 2 * columns - 1;
  const positions: number[] = [];
  for (const row of rows) {
    for (let c = columns - 1; c >= 1; c--) positions.push(-row[c][0], row[c][1], row[c][2]);
    for (const [x, y, z] of row) positions.push(x, y, z);
  }
  const last = rows.length - 1;
  // Both end rows lie on the centre plane; weld them so the nose has no seam.
  const index = (r: number, c: number) =>
    (r === 0 || r === last) && c > columns - 1 ? r * width + (width - 1 - c) : r * width + c;
  const triangles: number[] = [];
  const owners: number[] = [];
  const blocks: { start: number; count: number; bounds: THREE.Box3 }[] = [];
  const blockRows = 6,
    blockColumns = 10;
  for (let r0 = 0; r0 < last; r0 += blockRows)
    for (let c0 = 0; c0 < width - 1; c0 += blockColumns) {
      const start = triangles.length;
      for (let r = r0; r < Math.min(last, r0 + blockRows); r++)
        for (let c = c0; c < Math.min(width - 1, c0 + blockColumns); c++) {
          const a = index(r, c),
            b = index(r + 1, c),
            d = index(r, c + 1),
            e = index(r + 1, c + 1);
          // Mirror the diagonal as well as the vertices. Otherwise interpolation
          // across a curved quad subtly differs on the two sides of the car.
          if (c < columns - 1) triangles.push(a, b, e, a, e, d);
          else triangles.push(a, b, d, d, b, e);
          const floor = Math.abs(c + 0.5 - (columns - 1)) > columns - 1 - floorColumns;
          owners.push(floor ? underbody : paint, floor ? underbody : paint);
        }
      const bounds = new THREE.Box3();
      for (let i = start; i < triangles.length; i++) bounds.expandByPoint(vector(positions, triangles[i]));
      blocks.push({ start, count: triangles.length - start, bounds });
    }
  // Each end row runs up the centre plane and on to the middle of the next ring.
  const ends = [
    [0, 1],
    [last, last - 1],
  ].map(([r, next]) => [...Array.from({ length: columns }, (_, c) => index(r, c)), index(next, columns - 1)]);
  return { positions, triangles, owners, blocks, ends };
}

// A planar 2D frame used to describe an opening as a signed-distance outline.
export function frame(origin: readonly number[], normal: readonly number[], up = new THREE.Vector3(0, 1, 0)) {
  const n = new THREE.Vector3().fromArray(normal).normalize();
  const e1 = new THREE.Vector3().crossVectors(up, n);
  if (e1.lengthSq() < 1e-8) e1.set(1, 0, 0);
  e1.normalize();
  const e2 = new THREE.Vector3().crossVectors(n, e1).normalize();
  const o = new THREE.Vector3().fromArray(origin);
  return {
    o,
    n,
    e1,
    e2,
    to: (p: THREE.Vector3) =>
      [
        (p.x - o.x) * e1.x + (p.y - o.y) * e1.y + (p.z - o.z) * e1.z,
        (p.x - o.x) * e2.x + (p.y - o.y) * e2.y + (p.z - o.z) * e2.z,
      ] as [number, number],
    from: (a: number, b: number, depth = 0) =>
      o.clone().addScaledVector(e1, a).addScaledVector(e2, b).addScaledVector(n, depth),
  };
}
// The whole car from one side, and from above.
export const sideFrame = (side: number) => frame([0, 0, 0], [side, 0, 0]);
export const planFrame = frame([0, 0, 0], [0, 1, 0], new THREE.Vector3(0, 0, -1));

// Closed smooth outline through control points, fine enough for its tight corners.
export function smoothOutline(points: readonly (readonly number[])[], samples = 160) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([a, b]) => new THREE.Vector3(a, b, 0)),
    true,
    'centripetal',
  );
  return curve
    .getSpacedPoints(Math.max(samples, Math.ceil(curve.getLength() / 0.004)))
    .slice(0, -1)
    .map((p) => [p.x, p.y] as [number, number]);
}

// The same from above, through half an outline [x, z] that starts and ends in the
// middle of the car.
export const planOutline = (half: readonly (readonly number[])[]) => {
  const other = half.slice(1, -1).map(([x, z]) => [-x, z]);
  return smoothOutline(
    [...half, ...other.reverse()].map(([x, z]) => planFrame.to(new THREE.Vector3(x, 0, z))),
    260,
  );
};

// Smooth closed outline through measured 3D points, seen in a frame.
export const traced = (f: SurfaceFrame, points: readonly (readonly number[])[], samples = 160) =>
  smoothOutline(
    points.map(([x, y, z]) => f.to(new THREE.Vector3(x, y, z))),
    samples,
  );
// Vertical extent of an outline at one position across it.
export function span(outline: readonly (readonly [number, number])[], a: number) {
  let low = Infinity,
    high = -Infinity;
  outline.forEach(([a0, b0], i) => {
    const [a1, b1] = outline[(i + 1) % outline.length];
    if (a0 > a === a1 > a) return;
    const b = b0 + ((a - a0) / (a1 - a0)) * (b1 - b0);
    low = Math.min(low, b);
    high = Math.max(high, b);
  });
  return [low, high];
}
export const around = (points: readonly (readonly number[])[]) =>
  new THREE.Box3().setFromPoints(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))).expandByScalar(0.04);
// Evenly spaced points of a smooth line through measured points, on the paint.
export function onSurface(
  surface: ShellSurface,
  points: readonly (readonly number[])[],
  spacing: number,
  closed = false,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'centripetal',
  );
  const line = curve.getSpacedPoints(Math.max(8, Math.round(curve.getLength() / spacing)));
  if (closed) line.pop();
  return line.map((point) => surface.nearest(point));
}

// Signed distance helpers in a frame's 2D coordinates (negative inside).
export const sdf = {
  roundedBox(cx: number, cy: number, hw: number, hh: number, r: number) {
    return (a: number, b: number) => {
      const qx = Math.abs(a - cx) - hw + r,
        qy = Math.abs(b - cy) - hh + r;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    };
  },
  outline(outline: readonly (readonly [number, number])[]) {
    // Short runs of segments are skipped together when they cannot matter.
    const count = outline.length,
      run = 8;
    const x = Float64Array.from({ length: count + 1 }, (_, i) => outline[i % count][0]),
      y = Float64Array.from({ length: count + 1 }, (_, i) => outline[i % count][1]);
    const runs = Array.from({ length: Math.ceil(count / run) }, (_, k) => {
      const from = k * run,
        to = Math.min(count, from + run);
      const xs = x.subarray(from, to + 1),
        ys = y.subarray(from, to + 1);
      return { from, to, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    return (a: number, b: number) => {
      let inside = false,
        best = Infinity;
      for (const { from, to, x0, x1, y0, y1 } of runs) {
        const crosses = b >= y0 && b <= y1 && a <= x1;
        const gapX = Math.max(x0 - a, 0, a - x1),
          gapY = Math.max(y0 - b, 0, b - y1);
        if (!crosses && gapX * gapX + gapY * gapY >= best) continue;
        for (let i = from; i < to; i++) {
          const xi = x[i],
            yi = y[i],
            dx = x[i + 1] - xi,
            dy = y[i + 1] - yi;
          if (yi > b !== yi + dy > b && a < (dx * (b - yi)) / dy + xi) inside = !inside;
          const t = Math.max(0, Math.min(1, ((a - xi) * dx + (b - yi) * dy) / (dx * dx + dy * dy || 1)));
          const ex = a - xi - t * dx,
            ey = b - yi - t * dy;
          best = Math.min(best, ex * ex + ey * ey);
        }
      }
      return inside ? -Math.sqrt(best) : Math.sqrt(best);
    };
  },
};

// Paint rolls over the edge of an opening instead of ending in a knife cut.
export const rolledEdge = (radius: number, drop = radius, levels = [0.35, 1]): EdgeProfile => ({
  depth: (s) => (s >= radius ? 0 : drop * (1 - Math.max(0, s) / radius) ** 2),
  slope: (s) => (s >= radius || s < -1e-4 ? 0 : (-2 * drop * (1 - s / radius)) / radius),
  levels: levels.map((level) => level * radius),
});
// The mating edge of a lens: flush in the middle, rounded into the gap around it.
export const lensEdge = (radius: number, sunk: number): EdgeProfile => ({
  depth: (s) => (s <= -radius ? 0 : sunk * (1 + Math.min(0, s) / radius) ** 2),
  slope: (s) => (s <= -radius || s > 1e-4 ? 0 : (2 * sunk * (1 + s / radius)) / radius),
  levels: [-radius * 0.35, -radius],
});

// The mesh crosses an edge in flat strips, one from each level to the next. A
// vertex that happens to lie inside a strip has to stay on it, and to turn its
// normal as the strip does; on the true curve it would leave a nick in the edge.
function strips(profile: EdgeProfile): EdgeProfile {
  const levels = [...profile.levels].sort((a, b) => a - b),
    depths = levels.map(profile.depth),
    turns = levels.map((level) => Math.atan(profile.slope(level)));
  const across = <T>(s: number, inside: (i: number, t: number) => T, beyond: (s: number) => T) => {
    const i = levels.findIndex((level) => s < level);
    return i > 0 ? inside(i, (s - levels[i - 1]) / (levels[i] - levels[i - 1])) : beyond(s);
  };
  return {
    levels: profile.levels,
    depth: (s) => across(s, (i, t) => depths[i - 1] + (depths[i] - depths[i - 1]) * t, profile.depth),
    slope: (s) =>
      across(
        s,
        (i, t) =>
          ((1 - t) * Math.sin(turns[i - 1]) + t * Math.sin(turns[i])) /
          ((1 - t) * Math.cos(turns[i - 1]) + t * Math.cos(turns[i])),
        profile.slope,
      ),
  };
}
// Strips of a region's edge, which also starts at the outline itself.
const outlined = (profile: EdgeProfile | undefined) =>
  profile ? strips({ ...profile, levels: [0, ...profile.levels] }) : null;

const gapDepth = 0.0034;
const gapBevel = 0.0024;
// The paint turns almost upright where it meets the gap.
const gapSlope = 3.4;
const longestEdge = 0.02;
// Where an outline turns within a mesh edge, the edge is halved until the cut
// lies this close to the outline.
const outlineError = 2.5e-4;
const shortestEdge = 0.003;

interface Field {
  bounds: THREE.Box3;
  // Signed distance to the feature line; null outside its domain.
  distance: (p: THREE.Vector3, normal: THREE.Vector3) => number | null;
  levels: number[];
  profile: EdgeProfile | null;
  relief: ((p: THREE.Vector3) => number) | null;
  direction?: THREE.Vector3;
  region: number | null;
  groove: { half: number; owner: number } | null;
}

function seamField(seam: ShellSeam, owner: number): Field {
  const half = seam.width ?? 0.0021;
  const line = seam.closed ? [...seam.points, seam.points[0]] : [...seam.points];
  const bounds = new THREE.Box3().setFromPoints(line).expandByScalar(0.05);
  const flat = new Float64Array(line.length * 3);
  line.forEach((p, i) => p.toArray(flat, 3 * i));
  const count = line.length - 1,
    run = 8;
  const runs = Array.from({ length: Math.ceil(count / run) }, (_, k) => ({
    from: k * run,
    to: Math.min(count, (k + 1) * run),
    box: new THREE.Box3().setFromPoints(line.slice(k * run, (k + 1) * run + 1)),
  }));
  const reach = 0.05;
  const distance = (p: THREE.Vector3, n: THREE.Vector3) => {
    let best = reach * reach,
      at = -1,
      along = 0;
    for (const { from, to, box } of runs) {
      const gx = Math.max(box.min.x - p.x, 0, p.x - box.max.x),
        gy = Math.max(box.min.y - p.y, 0, p.y - box.max.y),
        gz = Math.max(box.min.z - p.z, 0, p.z - box.max.z);
      if (gx * gx + gy * gy + gz * gz >= best) continue;
      for (let i = from; i < to; i++) {
        const k = 3 * i,
          dx = flat[k + 3] - flat[k],
          dy = flat[k + 4] - flat[k + 1],
          dz = flat[k + 5] - flat[k + 2],
          ex = p.x - flat[k],
          ey = p.y - flat[k + 1],
          ez = p.z - flat[k + 2];
        const t = Math.max(0, Math.min(1, (ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz || 1)));
        const d = (ex - t * dx) ** 2 + (ey - t * dy) ** 2 + (ez - t * dz) ** 2;
        if (d < best) {
          best = d;
          at = i;
          along = t;
        }
      }
    }
    if (at < 0) return null;
    // Average neighbouring tangents so the sign turns smoothly around a corner.
    const k = 3 * at,
      m = 3 * (along < 0.5 ? Math.max(0, at - 1) : Math.min(count - 1, at + 1));
    const tangent = new THREE.Vector3(
      flat[k + 3] - flat[k] + flat[m + 3] - flat[m],
      flat[k + 4] - flat[k + 1] + flat[m + 4] - flat[m + 1],
      flat[k + 5] - flat[k + 2] + flat[m + 5] - flat[m + 2],
    );
    const offset = new THREE.Vector3(
      p.x - flat[k] - along * (flat[k + 3] - flat[k]),
      p.y - flat[k + 1] - along * (flat[k + 4] - flat[k + 1]),
      p.z - flat[k + 2] - along * (flat[k + 5] - flat[k + 2]),
    );
    return Math.sign(tangent.cross(n).dot(offset) || 1) * Math.sqrt(best);
  };
  const edge = half + gapBevel;
  const profile = strips({
    depth: (s) => (Math.abs(s) < edge ? gapDepth : 0),
    slope: (s) => (Math.abs(s) < edge ? -Math.sign(s) * gapSlope : 0),
    levels: [-edge, -half, half, edge],
  });
  return {
    bounds,
    distance,
    levels: profile.levels,
    profile,
    relief: null,
    region: null,
    groove: { half, owner },
  };
}

/*
  The first matching region owns a face. Faces crossing an outline are split
  along it, so openings, panel gaps and mouldings have clean edges at a modest
  triangle count. Displaced edges carry matching normals; everywhere else the
  interpolated normals of the uncut loft keep reflections continuous.
*/
export function buildShell(
  parent: THREE.Object3D,
  base: THREE.Material,
  defineFeatures: (surface: ShellSurface) => ShellFeatures,
) {
  const lofted = loft();
  const probe = new THREE.BufferGeometry();
  probe.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lofted.positions), 3));
  probe.setIndex(lofted.triangles);
  probe.computeVertexNormals();
  // The mirrored diagonals meet unevenly on the centre plane, so the normals
  // there follow the profile line itself.
  for (const line of lofted.ends)
    for (let i = 1; i < line.length - 1; i++) {
      const along = vector(lofted.positions, line[i + 1])
        .sub(vector(lofted.positions, line[i - 1]))
        .normalize();
      const n = vector(probe.attributes.normal.array, line[i]).setX(0);
      n.addScaledVector(along, -n.dot(along)).normalize();
      probe.attributes.normal.setXYZ(line[i], n.x, n.y, n.z);
    }
  const probeMesh = new THREE.Mesh(probe, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster();
  // Nearest shell hit along a direction, starting outside the car.
  const surface: ShellSurface = {
    requireHit(point, direction) {
      const hit = surface.hit(point, direction);
      if (!hit) throw new Error(`Reference-shell landmark missed the body surface: ${point.join(', ')}`);
      return hit;
    },
    hit(point, direction) {
      const d = new THREE.Vector3().fromArray(direction).normalize();
      ray.set(new THREE.Vector3().fromArray(point).addScaledVector(d, -1.5), d);
      ray.far = 3;
      const hits: THREE.Intersection[] = [];
      for (const { bounds, start, count } of lofted.blocks) {
        if (!ray.ray.intersectsBox(bounds)) continue;
        probe.setDrawRange(start, count);
        probeMesh.raycast(ray, hits);
      }
      let result: THREE.Intersection | undefined;
      for (const hit of hits) if (!result || hit.distance < result.distance) result = hit;
      if (!result) return null;
      const n = (result.normal ?? result.face!.normal).clone().normalize();
      if (n.dot(d) > 0) n.negate();
      return { point: result.point, normal: n };
    },
    // Projects a point onto the shell along a direction and lifts it off the paint.
    on(point, direction, lift = 0.0015) {
      const h = surface.hit(point, direction);
      if (!h) return point;
      return h.point.addScaledVector(h.normal, lift).toArray();
    },
    nearest(point) {
      // Aim from the middle of the car first, then along the normal found there.
      const outward = new THREE.Vector3(point.x, 1.4 * (point.y - 0.45), 0.28 * point.z);
      const first = surface.requireHit(point.toArray(), outward.negate().toArray());
      return (surface.hit(point.toArray(), first.normal.clone().negate().toArray()) ?? first).point;
    },
  };

  const { regions, reliefs, seams, gap, floor: floorMaterial } = defineFeatures(surface);
  const insets = regions.map((region) => outlined(region.inset));
  const regionFields = (panel: boolean) =>
    regions.flatMap((region, i): Field[] =>
      Boolean(region.panel) === panel
        ? [
            {
              bounds: region.bounds,
              distance: (p) => region.sdf(...region.frame.to(p)),
              levels: [0, ...(region.edge?.levels ?? []), ...(region.inset?.levels ?? [])],
              profile: outlined(region.edge),
              relief: null,
              direction: region.roll,
              region: i,
              groove: null,
            },
          ]
        : [],
    );
  const fields: Field[] = [
    // Mouldings come first, so narrow parts set into one find vertices to divide.
    ...reliefs.map((relief) => ({
      bounds: relief.bounds,
      distance: (p: THREE.Vector3) => relief.sdf(...relief.frame.to(p)),
      levels: relief.levels,
      profile: null,
      relief: (p: THREE.Vector3) => relief.depth(...relief.frame.to(p)),
      direction: relief.direction,
      region: null,
      groove: null,
    })),
    ...regionFields(false),
    ...seams.map((seam, i) => seamField(seam, regions.length + i)),
    ...regionFields(true),
  ];

  const points = lofted.positions.slice();
  const normals = Array.from(probe.attributes.normal.array);
  let triangles = lofted.triangles.slice();
  let owner = lofted.owners.slice();
  const position = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const measure = (field: Field, i: number) => {
    position.set(points[3 * i], points[3 * i + 1], points[3 * i + 2]);
    if (!field.bounds.containsPoint(position)) return null;
    normal.set(normals[3 * i], normals[3 * i + 1], normals[3 * i + 2]);
    return field.distance(position, normal);
  };
  const edgeKey = (a: number, b: number) => (a < b ? a * 1048576 + b : b * 1048576 + a);

  // Refine the loft around every outline first. New vertices follow the curved
  // surface rather than the flat facet, so outlines stay round at close range.
  // Two passes halve the long edges; all of them halve edges at tight corners.
  // The flat dark floor keeps its coarse mesh, except where it meets the paint.
  const near: number[] = [];
  const beside: ({ field: Field; distance: number; gap: number }[] | undefined)[] = [];
  const painted: boolean[] = [];
  owner.forEach((group, f) => {
    if (group === paint) for (let k = 0; k < 3; k++) painted[triangles[3 * f + k]] = true;
  });
  for (let pass = 0; pass < 4; pass++) {
    const first = near.length,
      count = points.length / 3;
    while (near.length < count) near.push(1);
    for (const field of fields)
      for (let i = first; i < count; i++) {
        const distance = measure(field, i);
        if (distance === null) continue;
        let gap = 1;
        for (const level of field.levels) gap = Math.min(gap, Math.abs(distance - level));
        near[i] = Math.min(near[i], gap);
        if (gap < longestEdge) (beside[i] ??= []).push({ field, distance, gap });
      }
    // Along a straight outline the distance changes evenly from end to end.
    const bends = (a: number, b: number, length: number) =>
      beside[a]?.some(({ field, distance, gap }) => {
        const other = beside[b]?.find((entry) => entry.field === field);
        if (!other || Math.min(gap, other.gap) > length / 2) return false;
        // A jump in distance is the end of a line rather than a bend.
        if (Math.abs(distance - other.distance) > 1.3 * length) return false;
        position.copy(vector(points, a)).lerp(vector(points, b), 0.5);
        normal.copy(vector(normals, a)).add(vector(normals, b)).normalize();
        const half = field.distance(position, normal);
        if (half === null) return false;
        const error = Math.abs(half - (distance + other.distance) / 2);
        return error > outlineError && error < length / 2;
      }) ?? false;
    const middles = new Map<number, number | undefined>();
    const middle = (a: number, b: number) => {
      const pa = vector(points, a),
        pb = vector(points, b);
      const length = pa.distanceTo(pb);
      if (length < shortestEdge || Math.min(near[a], near[b]) > length * 0.65) return undefined;
      if (!painted[a] || !painted[b]) return undefined;
      const key = edgeKey(a, b);
      if (middles.has(key)) return middles.get(key);
      if (!(pass < 2 && length >= longestEdge) && !bends(a, b, length)) {
        middles.set(key, undefined);
        return undefined;
      }
      const na = vector(normals, a),
        nb = vector(normals, b),
        along = pb.clone().sub(pa),
        mid = pa.add(pb).multiplyScalar(0.5);
      // Cubic edge through both tangent planes; creases stay straight.
      if (na.dot(nb) > 0.9) mid.addScaledVector(na, -along.dot(na) / 8).addScaledVector(nb, along.dot(nb) / 8);
      const v = points.length / 3;
      points.push(mid.x, mid.y, mid.z);
      na.add(nb).normalize();
      normals.push(na.x, na.y, na.z);
      painted[v] = true;
      middles.set(key, v);
      return v;
    };
    const next: number[] = [],
      owners: number[] = [];
    for (let f = 0; f < triangles.length; f += 3) {
      const a = triangles[f],
        b = triangles[f + 1],
        c = triangles[f + 2];
      const d = middle(a, b),
        e = middle(b, c),
        g = middle(c, a);
      if (d !== undefined && e !== undefined && g !== undefined) next.push(a, d, g, d, b, e, g, e, c, d, e, g);
      else if (d !== undefined && e !== undefined) next.push(b, e, d, a, d, c, d, e, c);
      else if (e !== undefined && g !== undefined) next.push(c, g, e, b, e, a, e, g, a);
      else if (g !== undefined && d !== undefined) next.push(a, d, g, c, g, b, g, d, b);
      else if (d !== undefined) next.push(a, d, c, d, b, c);
      else if (e !== undefined) next.push(b, e, a, e, c, a);
      else if (g !== undefined) next.push(c, g, b, g, a, b);
      else next.push(a, b, c);
      while (owners.length < next.length / 3) owners.push(owner[f / 3]);
    }
    triangles = next;
    owner = owners;
  }

  // Cut the outlines into the surface, one level at a time. Only faces beside
  // the outline are visited; a cut face keeps its place and appends its pieces.
  for (const field of fields) {
    const values = new Map<number, number>();
    const reach = Math.max(...field.levels.map(Math.abs)) + 0.06;
    for (let i = 0; i < points.length / 3; i++) {
      const value = measure(field, i);
      if (value !== null) values.set(i, value);
    }
    const active: number[] = [],
      inner: number[] = [];
    for (let f = 0; f < owner.length; f++) {
      const a = values.get(triangles[3 * f]),
        b = values.get(triangles[3 * f + 1]),
        c = values.get(triangles[3 * f + 2]);
      if (Math.min(Math.abs(a ?? reach), Math.abs(b ?? reach), Math.abs(c ?? reach)) < reach) active.push(f);
      else if (a !== undefined && b !== undefined && c !== undefined) inner.push(f);
    }
    for (const level of field.levels) {
      const sign = (value: number) => (Math.abs(value - level) < 6e-5 ? 0 : value < level ? -1 : 1);
      const crossings = new Map<number, number | undefined>();
      // Where an edge crosses the level. The answer depends on the edge alone, so
      // the faces on its two sides always agree and no crack opens between them.
      const crossing = (a: number, b: number) => {
        const from = values.get(a),
          to = values.get(b);
        if (from === undefined || to === undefined || sign(from) * sign(to) >= 0) return undefined;
        const key = edgeKey(a, b);
        if (crossings.has(key)) return crossings.get(key);
        const pa = vector(points, a),
          pb = vector(points, b),
          na = vector(normals, a),
          nb = vector(normals, b);
        let lo = 0,
          hi = 1,
          low = from - level,
          high = to - level,
          t = 0.5,
          error = Infinity;
        for (let k = 0; k < 20 && Math.abs(error) > (k < 6 ? 1e-6 : 1e-5); k++) {
          t = k < 6 ? lo + ((hi - lo) * low) / (low - high) : (lo + hi) / 2;
          t = Math.min(hi - 1e-7, Math.max(lo + 1e-7, t));
          position.copy(pa).lerp(pb, t);
          normal.copy(na).lerp(nb, t).normalize();
          const value = field.distance(position, normal);
          if (value === null) break;
          error = value - level;
          if (error < 0 === low < 0) {
            lo = t;
            low = error;
          } else {
            hi = t;
            high = error;
          }
        }
        // Beyond the end of a line the sign jumps; that is not a crossing.
        if (Math.abs(error) > 2e-4) {
          crossings.set(key, undefined);
          return undefined;
        }
        const v = points.length / 3;
        pa.lerp(pb, t);
        na.lerp(nb, t).normalize();
        points.push(pa.x, pa.y, pa.z);
        normals.push(na.x, na.y, na.z);
        values.set(v, level);
        crossings.set(key, v);
        return v;
      };
      for (let n = 0, count = active.length; n < count; n++) {
        const f = active[n];
        const tri = [triangles[3 * f], triangles[3 * f + 1], triangles[3 * f + 2]];
        const cuts = tri.map((a, k) => crossing(a, tri[(k + 1) % 3]));
        const whole = cuts.indexOf(undefined),
          pieces: number[][] = [];
        // Rotate so that an uncut edge runs from b to c; winding is kept.
        const [a, b, c] = [0, 1, 2].map((k) => tri[(whole + 2 + k) % 3]),
          ab = cuts[(whole + 2) % 3],
          ac = cuts[(whole + 1) % 3];
        if (ab === undefined && ac === undefined) continue;
        if (ab !== undefined && ac !== undefined) {
          // Split the remaining quad along its shorter diagonal.
          const first = vector(points, ab).distanceToSquared(vector(points, c)),
            second = vector(points, b).distanceToSquared(vector(points, ac));
          if (first < second) pieces.push([a, ab, ac], [ab, b, c], [ab, c, ac]);
          else pieces.push([a, ab, ac], [ab, b, ac], [b, c, ac]);
        } else if (ab !== undefined) pieces.push([a, ab, c], [ab, b, c]);
        else pieces.push([a, b, ac!], [ac!, b, c]);
        pieces.forEach((piece, i) => {
          if (i === 0) {
            for (let k = 0; k < 3; k++) triangles[3 * f + k] = piece[k];
            return;
          }
          active.push(owner.length);
          owner.push(owner[f]);
          triangles.push(...piece);
        });
      }
    }
    if (field.region === null && !field.groove) continue;
    const skirtOnly = field.region !== null && regions[field.region].skirtOnly;
    for (const f of [...active, ...inner]) {
      if (owner[f] >= 0 || (skirtOnly && owner[f] === underbody)) continue;
      const a = values.get(triangles[3 * f]),
        b = values.get(triangles[3 * f + 1]),
        c = values.get(triangles[3 * f + 2]);
      if (a === undefined || b === undefined || c === undefined) continue;
      if (field.region !== null && a + b + c < 0) owner[f] = field.region;
      // The sign jumps past the end of a line, so an average would say little there.
      if (field.groove && Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) < field.groove.half + 1e-4)
        owner[f] = field.groove.owner;
    }
  }

  // Sink rolled edges, gaps and mouldings, and tilt their normals to match.
  const shape = (i: number, group: number) => {
    const p = vector(points, i),
      n = vector(normals, i);
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    let depth = 0,
      sunk = group >= regions.length ? gapDepth : 0;
    const tilt = new THREE.Vector3(),
      moved = new THREE.Vector3(),
      gapTilt = new THREE.Vector3();
    for (const field of fields) {
      // An opening shapes the skin around it, never the parts fitted beside it.
      if (field.region !== null && field.region !== group && regions[group] && !regions[group].panel) continue;
      const profile = field.region !== null && field.region === group ? insets[group] : field.profile;
      if (!(profile || field.relief) || !field.bounds.containsPoint(p)) continue;
      const u = new THREE.Vector3(Math.abs(n.y) > 0.8 ? 1 : 0, Math.abs(n.y) > 0.8 ? 0 : 1, 0).cross(n).normalize(),
        v = n.clone().cross(u),
        step = 4e-4;
      if (field.relief) {
        const low = field.relief(p);
        // Every vertex on the line where a moulding begins still lies flat.
        if (Math.abs(low) < 2e-6) continue;
        const facing = field.direction ? -field.direction.dot(n) : 1;
        if (field.direction) moved.addScaledVector(field.direction, low);
        else depth += low;
        for (const axis of [u, v]) {
          const ahead = field.relief(p.clone().addScaledVector(axis, step)),
            behind = field.relief(p.clone().addScaledVector(axis, -step));
          tilt.addScaledVector(axis, (facing * (ahead - behind)) / (2 * step));
        }
        continue;
      }
      if (!profile) continue;
      const s = field.distance(p, n);
      if (s === null) continue;
      if (group === underbody) {
        // The floor stays behind the rolled paint: up and towards the axles.
        moved.addScaledVector(new THREE.Vector3(0, 0.87, -0.5 * Math.sign(p.z)), profile.depth(s));
        continue;
      }
      const roll = field.region === group ? undefined : field.direction,
        facing = roll ? -roll.dot(n) : 1,
        turn = field.groove ? gapTilt : tilt;
      if (field.groove) {
        // Where gaps meet, the deepest one counts. Added up, they would sink the
        // edge opposite the end of a gap, and the floor of the joint with it.
        if (profile.depth(s) <= sunk) continue;
        sunk = profile.depth(s);
        gapTilt.set(0, 0, 0);
      } else if (roll) moved.addScaledVector(roll, profile.depth(s));
      else depth += profile.depth(s);
      const slope = profile.slope(s) * facing;
      if (!slope) continue;
      for (const axis of [u, v]) {
        const ahead = field.distance(p.clone().addScaledVector(axis, step), n),
          behind = field.distance(p.clone().addScaledVector(axis, -step), n);
        if (ahead === null || behind === null) continue;
        // Distances grow at most as fast as the step; a flip is a line end.
        const rate = (ahead - behind) / (2 * step);
        if (Math.abs(rate) < 1.5) turn.addScaledVector(axis, rate * slope);
      }
    }
    p.addScaledVector(n, -depth - sunk).add(moved);
    n.add(tilt).add(gapTilt).normalize();
    return { p, n };
  };

  const emit = (
    name: string,
    faces: number[],
    material: THREE.Material | null | undefined,
    group: number,
    place: ((p: THREE.Vector3) => THREE.Vector3) | null = null,
    rebuildNormals = false,
  ) => {
    if (!faces.length || !material) return;
    const used = new Map<number, number>();
    const pos: number[] = [],
      nor: number[] = [],
      idx: number[] = [];
    for (const f of faces)
      for (let k = 0; k < 3; k++) {
        const v = triangles[3 * f + k];
        if (!used.has(v)) {
          used.set(v, used.size);
          const { p, n } = shape(v, group);
          const q = place ? place(p) : p;
          pos.push(q.x, q.y, q.z);
          nor.push(n.x, n.y, n.z);
        }
        idx.push(used.get(v)!);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geometry.setIndex(idx);
    if (rebuildNormals) geometry.computeVertexNormals();
    const result = new THREE.Mesh(geometry, material);
    result.name = name;
    parent.add(result);
  };
  const groups = new Map<number, number[]>();
  owner.forEach((r, f) => {
    const faces = groups.get(r);
    if (faces) faces.push(f);
    else groups.set(r, [f]);
  });
  emit('body-shell', groups.get(paint) ?? [], base, paint);
  emit('underbody', groups.get(underbody) ?? [], floorMaterial, underbody);
  seams.forEach((seam, i) => emit(seam.name, groups.get(regions.length + i) ?? [], gap, regions.length + i));
  const inwardOf = ({ frame, recess }: ShellRegion) =>
    recess?.direction ? new THREE.Vector3().fromArray(recess.direction).normalize() : frame.n.clone().negate();
  // Moves a point on the surface to the bottom of a region's recess.
  const sinker = (region: ShellRegion) => {
    const inward = inwardOf(region),
      { depth, project } = region.recess!;
    return project ?? ((p: THREE.Vector3) => p.clone().addScaledVector(inward, depth));
  };
  regions.forEach((region, r) => {
    const faces = groups.get(r) ?? [];
    emit(region.name, faces, region.material, r);
    if (!region.recess || !faces.length) return;
    const { depth, walls, floor, project, throat } = region.recess;
    const inward = inwardOf(region),
      sink = sinker(region);
    if (floor) emit(`${region.name}-floor`, faces, floor, r, sink, Boolean(project));
    if (!walls) return;
    // Edges used once by this region border the rest of the shell.
    const edges = new Map<number, [number, number]>();
    for (const f of faces)
      for (let k = 0; k < 3; k++) {
        const a = triangles[3 * f + k],
          b = triangles[3 * f + ((k + 1) % 3)];
        const key = edgeKey(a, b);
        if (!edges.delete(key)) edges.set(key, [a, b]);
      }
    const rim = new Uint8Array(points.length / 3);
    for (const [a, b] of edges.values()) rim[a] = rim[b] = 1;
    const border: [number, number, number][] = [];
    // Neighbouring recesses share the first one's wall, as far down as it reaches.
    const sharedWall = (beside: number) => {
      const neighbour = beside < r ? regions[beside] : undefined;
      return neighbour?.recess?.walls ? { depth: neighbour.recess.depth, sink: sinker(neighbour) } : null;
    };
    for (let f = 0; f < owner.length; f++) {
      // An opening in the floor has no walls.
      if (owner[f] === r || owner[f] === underbody || (sharedWall(owner[f])?.depth ?? 0) >= depth) continue;
      for (let k = 0; k < 3; k++) {
        const a = triangles[3 * f + k],
          b = triangles[3 * f + ((k + 1) % 3)];
        const edge = rim[a] && rim[b] ? edges.get(edgeKey(a, b)) : undefined;
        // A seam that runs up to the opening does not lower the wall.
        if (edge) border.push([...edge, owner[f] < regions.length ? owner[f] : paint]);
      }
    }
    if (!border.length) return;
    // The wall runs from the edge of the paint or part around the opening to the
    // edge of the recess floor and is smooth around the outline.
    const ids = new Map<number, number>();
    const top: THREE.Vector3[] = [],
      foot: THREE.Vector3[] = [],
      facing: THREE.Vector3[] = [];
    const id = (v: number, beside: number) => {
      const above = sharedWall(beside),
        key = above ? -v - 1 : v;
      const known = ids.get(key);
      if (known !== undefined) return known;
      ids.set(key, top.length);
      const { p } = shape(v, beside);
      top.push(above ? above.sink(p) : p);
      foot.push(sink(shape(v, r).p));
      facing.push(new THREE.Vector3());
      return top.length - 1;
    };
    const quads = border.map(([a, b, beside]) => [id(a, beside), id(b, beside)]);
    if (throat) {
      const painted = quads.filter((_, i) => border[i][2] === paint),
        after = new Map(painted.map(([a, b]) => [a, b])),
        before = new Map(painted.map(([a, b]) => [b, a]));
      const lined = [...new Set(painted.flat())],
        steps = 6;
      // It leaves the edge straight inwards and bends towards the duct.
      const curves = new Map(
        lined.map((i) => {
          const from = top[i].clone(),
            to = throat.end(from),
            bend = from.clone().addScaledVector(inward, 0.5 * to.clone().sub(from).dot(inward));
          return [i, new THREE.QuadraticBezierCurve3(from, bend, to).getPoints(steps)];
        }),
      );
      // Vertices stand unevenly along the outline, so its direction is taken over
      // a longer stretch; from edge to edge it would show as stripes.
      const along = (i: number, row: number) => {
        const [back, on] = [before, after].map((next) => {
          let at = i;
          while (next.has(at) && curves.get(at)![0].distanceTo(top[i]) < 0.009) at = next.get(at)!;
          return curves.get(at)![row];
        });
        return on.clone().sub(back);
      };
      const pos: number[] = [],
        nor: number[] = [],
        idx: number[] = [];
      for (const i of lined) {
        const curve = curves.get(i)!;
        curve.forEach((p, row) => {
          const inwards = curve[Math.min(steps, row + 1)].clone().sub(curve[Math.max(0, row - 1)]);
          pos.push(p.x, p.y, p.z);
          nor.push(...along(i, row).cross(inwards).normalize().toArray());
        });
      }
      for (const [a, b] of painted)
        for (let row = 0; row < steps; row++) {
          const p = lined.indexOf(a) * (steps + 1) + row,
            q = lined.indexOf(b) * (steps + 1) + row;
          idx.push(p, q, q + 1, p, q + 1, p + 1);
        }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geometry.setIndex(idx);
      const result = new THREE.Mesh(geometry, throat.material);
      result.name = `${region.name}-throat`;
      parent.add(result);
      for (const i of lined) top[i].copy(curves.get(i)![steps]);
    }
    for (const [a, b] of quads) {
      const n = top[b].clone().sub(top[a]).cross(inward);
      facing[a].add(n);
      facing[b].add(n);
    }
    const pos: number[] = [],
      nor: number[] = [],
      idx: number[] = [];
    top.forEach((p, i) => {
      const n = facing[i].normalize(),
        q = foot[i];
      pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
      nor.push(n.x, n.y, n.z, n.x, n.y, n.z);
    });
    for (const [a, b] of quads) idx.push(2 * a, 2 * b, 2 * b + 1, 2 * a, 2 * b + 1, 2 * a + 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geometry.setIndex(idx);
    const result = new THREE.Mesh(geometry, walls);
    result.name = `${region.name}-walls`;
    parent.add(result);
  });
  probe.dispose();
  return surface;
}
