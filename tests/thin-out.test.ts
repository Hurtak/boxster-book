import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { test } from 'vite-plus/test';
import { thinOut } from '../interactive/models/thin-out.ts';

const solid = (geometry: THREE.BufferGeometry) => {
  geometry.deleteAttribute('uv');
  return mergeVertices(geometry, 1e-6);
};
const vertices = (geometry: THREE.BufferGeometry) => geometry.getAttribute('position').count;
const triangles = (geometry: THREE.BufferGeometry) => {
  const position = geometry.getAttribute('position'),
    index = geometry.index!;
  return Array.from({ length: index.count / 3 }, (_, i) =>
    new THREE.Triangle().setFromAttributeAndIndices(
      position,
      index.getX(3 * i),
      index.getX(3 * i + 1),
      index.getX(3 * i + 2),
    ),
  );
};
const area = (geometry: THREE.BufferGeometry) =>
  triangles(geometry).reduce((sum, triangle) => sum + triangle.getArea(), 0);

const free = { reach: Infinity };

test('a flat sheet keeps its four corners and nothing between them', () => {
  const sheet = thinOut(solid(new THREE.PlaneGeometry(1, 1, 12, 12)), free);
  assert.equal(vertices(sheet), 4);
  assert.ok(Math.abs(area(sheet) - 1) < 1e-6);
});

test('faces stay short enough to carry the light that is measured at their corners', () => {
  const sheet = thinOut(solid(new THREE.PlaneGeometry(0.4, 0.4, 40, 40)), { reach: 0.1 });
  const longest = Math.max(
    ...triangles(sheet).flatMap(({ a, b, c }) => [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)]),
  );
  assert.ok(longest <= 0.1 + 1e-9 && longest > 0.07, `Longest edge: ${longest}`);
  assert.ok(Math.abs(area(sheet) - 0.16) < 1e-6);
});

test('an outline that turns inwards is not filled in', () => {
  const shape = new THREE.Shape(
    [
      [0, 0],
      [1, 0],
      [1, 0.4],
      [0.4, 0.4],
      [0.4, 1],
      [0, 1],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  const corner = thinOut(solid(new THREE.ShapeGeometry(shape)), free);
  assert.equal(vertices(corner), 6);
  assert.ok(Math.abs(area(corner) - 0.64) < 1e-6);
});

test('a rounded solid stays within the tolerance and keeps its creases', () => {
  // A drum with fine rings: its wall is straight upwards and curved around.
  const drum = solid(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 720, 24));
  const distance = 1e-5,
    result = thinOut(drum, { distance, ...free });
  assert.ok(vertices(result) < vertices(drum) / 20, `${vertices(drum)} became ${vertices(result)}`);
  const position = drum.getAttribute('position'),
    faces = triangles(result),
    point = new THREE.Vector3(),
    nearest = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 7) {
    point.fromBufferAttribute(position, i);
    const gap = Math.min(...faces.map((face) => face.closestPointToPoint(point, nearest).distanceTo(point)));
    assert.ok(gap <= distance * 1.001, `${gap} at ${point.toArray().join(', ')}`);
  }
  // The rims stay sharp: every normal still points straight out or straight up or down.
  const normal = result.getAttribute('normal');
  for (let i = 0; i < normal.count; i++) {
    const up = Math.abs(normal.getY(i));
    assert.ok(up < 1e-6 || up > 1 - 1e-6, `Rounded rim: ${up}`);
  }
  // Closed before, closed after: each edge belongs to two faces.
  const welded = mergeVertices(
    new THREE.BufferGeometry().setAttribute('position', result.getAttribute('position')).setIndex(result.index),
    1e-6,
  );
  const edges = new Map<string, number>();
  for (let i = 0; i < welded.index!.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const key = [welded.index!.getX(i + k), welded.index!.getX(i + ((k + 1) % 3))].sort((a, b) => a - b).join();
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  assert.deepEqual([...new Set(edges.values())], [2]);
});

test('two sheets that meet at an angle keep the line between them', () => {
  const left = new THREE.PlaneGeometry(1, 1, 8, 8).translate(-0.5, 0, 0),
    right = new THREE.PlaneGeometry(1, 1, 8, 8).translate(0.5, 0, 0).rotateY(-0.5);
  const fold = new THREE.BufferGeometry(),
    parts = [left, right].map((part) => part.toNonIndexed());
  for (const name of ['position', 'normal'])
    fold.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        parts.flatMap((part) => [...part.getAttribute(name).array]),
        3,
      ),
    );
  const result = thinOut(mergeVertices(fold, 1e-6), free);
  // Four corners each, two of them in the same place with a normal for either side.
  assert.equal(vertices(result), 8);
  assert.ok(Math.abs(area(result) - 2) < 1e-6);
});
