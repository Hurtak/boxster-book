import * as THREE from 'three';

interface Face {
  corners: number[];
  // Vertices taken out so far whose place this face now covers.
  covers: number[];
}

/**
 * Takes out the vertices an indexed mesh can do without. Each of them lies within
 * `distance` of the faces that replace it, with its normal within `angle` of theirs, and
 * outlines and creases keep their course just as closely. Those that stay do not move.
 * Faces do not grow longer than `reach`, because the looks measure the light at each vertex.
 */
export function thinOut(
  source: THREE.BufferGeometry,
  { distance = 1e-5, angle = THREE.MathUtils.degToRad(0.3), reach = 0.04 } = {},
) {
  if (!source.index) throw new Error('Only an indexed mesh can be thinned out');
  const read = (name: string) => {
    const values = source.getAttribute(name);
    return Array.from({ length: values.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(values, i));
  };
  const points = read('position'),
    normals = read('normal');
  const faces = new Set<Face>(),
    around = points.map(() => new Set<Face>());
  for (let i = 0; i < source.index.count; i += 3) {
    const face = { corners: [0, 1, 2].map((k) => source.index!.getX(i + k)), covers: [] };
    faces.add(face);
    for (const corner of face.corners) around[corner].add(face);
  }
  // Vertices in one place with different normals form a crease and go together.
  const places = new Map<string, number[]>();
  const place = points.map((point, i) => {
    const key = point
      .toArray()
      .map((value) => Math.round(value * 1e6))
      .join();
    const vertices = places.get(key);
    if (!vertices) {
      places.set(key, [i]);
      return places.get(key)!;
    }
    vertices.push(i);
    return vertices;
  });
  // What an outline or a crease passed on its way between two places.
  const passed = new Map<number, number[]>();
  const between = ([a]: number[], [b]: number[]) => Math.min(a, b) * points.length + Math.max(a, b);

  const triangle = new THREE.Triangle(),
    line = new THREE.Line3(),
    nearest = new THREE.Vector3(),
    facing = new THREE.Vector3(),
    before = new THREE.Vector3(),
    after = new THREE.Vector3(),
    side = new THREE.Vector3();
  const alike = Math.cos(angle);
  // How far a vertex lies off a face. A face that would shade differently does not count.
  const off = (vertex: number, [a, b, c]: number[]) => {
    triangle.set(points[a], points[b], points[c]).closestPointToPoint(points[vertex], nearest);
    const gap = nearest.distanceTo(points[vertex]);
    if (gap > distance) return Infinity;
    if (
      !THREE.Triangle.getInterpolation(
        nearest,
        points[a],
        points[b],
        points[c],
        normals[a],
        normals[b],
        normals[c],
        facing,
      )
    )
      return Infinity;
    return facing.normalize().dot(normals[vertex]) < alike ? Infinity : gap;
  };
  // Twice the area as a vector, and the square of the longest side.
  const spread = ([a, b, c]: number[], target: THREE.Vector3) => {
    const longest = Math.max(
      points[a].distanceToSquared(points[b]),
      points[b].distanceToSquared(points[c]),
      points[c].distanceToSquared(points[a]),
    );
    target.subVectors(points[b], points[a]).cross(side.subVectors(points[c], points[a]));
    return longest;
  };
  // A new face keeps the side it shows and becomes neither too long nor a needle.
  const sound = (old: number[], next: number[]) => {
    const was = spread(old, before),
      is = spread(next, after);
    if (is > Math.max(was, reach ** 2)) return false;
    const width = before.length() / was,
      narrow = after.length() / is;
    return before.dot(after) > 0.9 * before.length() * after.length() && (narrow > 0.02 || narrow >= width);
  };
  // The vertices beside one, with the number of faces along the edge between them.
  const beside = (vertex: number) => {
    const found = new Map<number, number>();
    for (const { corners } of around[vertex])
      for (const corner of corners) if (corner !== vertex) found.set(corner, (found.get(corner) ?? 0) + 1);
    return found;
  };

  // Moves everything at one place to a neighbouring one, if nobody can tell.
  const remove = (group: number[]) => {
    const vertices = group.filter((vertex) => around[vertex].size);
    if (!vertices.length) return false;
    const rings = vertices.map(beside);
    const edges = new Map<number[], number>(),
      lines = new Set<number[]>();
    for (const ring of rings)
      for (const [vertex, count] of ring) {
        edges.set(place[vertex], (edges.get(place[vertex]) ?? 0) + count);
        if (count === 1) lines.add(place[vertex]);
      }
    // Corners and the ends of creases stay, as does an edge with more than two faces.
    if ((lines.size && lines.size !== 2) || [...edges.values()].some((count) => count > 2)) return false;
    let least = Infinity,
      target: number[] = [],
      heirs: number[] = [];
    for (const next of lines.size ? lines : edges.keys()) {
      const found = rings.map((ring) => [...ring.keys()].filter((vertex) => place[vertex] === next));
      if (found.some((list) => list.length !== 1)) continue;
      const to = found.map(([vertex]) => vertex);
      if (lines.size) {
        const [a, b] = lines;
        line.set(points[a[0]], points[b[0]]);
        const course = [group[0], ...(passed.get(between(group, a)) ?? []), ...(passed.get(between(group, b)) ?? [])];
        if (course.some((at) => line.closestPointToPoint(points[at], true, nearest).distanceTo(points[at]) > distance))
          continue;
      }
      // Two places share the neighbours on both sides of their edge and no others.
      const beyond = new Set(next.flatMap((vertex) => [...beside(vertex).keys()].map((other) => place[other])));
      if ([...edges.keys()].filter((other) => beyond.has(other)).length > edges.get(next)!) continue;
      const lost = [...vertices],
        made: number[][] = [];
      const kept = vertices.every((vertex, k) =>
        [...around[vertex]].every(({ corners, covers }) => {
          lost.push(...covers);
          if (corners.includes(to[k])) return true;
          made.push(corners.map((corner) => (corner === vertex ? to[k] : corner)));
          return sound(corners, made[made.length - 1]);
        }),
      );
      if (!kept) continue;
      let error = 0;
      for (const vertex of lost) {
        let gap = Infinity;
        for (const corners of made) gap = Math.min(gap, off(vertex, corners));
        error = Math.max(error, gap);
        if (error >= least) break;
      }
      if (error < least) {
        least = error;
        target = next;
        heirs = to;
      }
    }
    if (least === Infinity) return false;
    if (lines.size) {
      const [a, b] = lines;
      passed.set(between(a, b), [
        group[0],
        ...(passed.get(between(group, a)) ?? []),
        ...(passed.get(between(group, b)) ?? []),
      ]);
    }
    const lost = [...vertices],
      changed: Face[] = [];
    vertices.forEach((vertex, k) => {
      for (const face of around[vertex]) {
        lost.push(...face.covers);
        face.covers = [];
        if (place[heirs[k]] === target && face.corners.includes(heirs[k])) {
          faces.delete(face);
          for (const corner of face.corners) if (corner !== vertex) around[corner].delete(face);
          continue;
        }
        face.corners = face.corners.map((corner) => (corner === vertex ? heirs[k] : corner));
        around[heirs[k]].add(face);
        changed.push(face);
      }
      around[vertex].clear();
    });
    for (const vertex of lost) {
      const gaps = changed.map(({ corners }) => off(vertex, corners));
      changed[gaps.indexOf(Math.min(...gaps))].covers.push(vertex);
    }
    return true;
  };
  // Each pass leaves room for the next; the last few vertices are not worth another.
  for (let removed = points.length; removed > points.length / 200;) {
    removed = 0;
    for (const group of places.values()) if (remove(group)) removed++;
  }

  const order = new Map<number, number>();
  const index = [...faces].flatMap(({ corners }) =>
    corners.map((corner) => {
      if (!order.has(corner)) order.set(corner, order.size);
      return order.get(corner)!;
    }),
  );
  const result = new THREE.BufferGeometry();
  for (const [name, values] of [
    ['position', points],
    ['normal', normals],
  ] as const)
    result.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        [...order.keys()].flatMap((vertex) => values[vertex].toArray()),
        3,
      ),
    );
  result.setIndex(index);
  return result;
}
