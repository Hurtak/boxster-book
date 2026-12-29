import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, DoubleSide, Line3, Mesh, MeshPhysicalMaterial, Raycaster, Vector3, type Intersection } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { test } from 'vite-plus/test';
import { modelPart } from './model-helpers';

async function carModel() {
  const source = await readFile(new URL('../interactive/models/reference-car.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  return scene;
}
const vertex = (mesh: Mesh, index: number) =>
  new Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), index).applyMatrix4(mesh.matrixWorld);

test('shipped headlamps have enclosing optical covers with retained refraction', async () => {
  const scene = await carModel();
  for (const side of [-1, 1]) {
    const cover = modelPart(scene, `headlamp-cover-${side}`);
    assert.ok(cover instanceof Mesh && cover.material instanceof MeshPhysicalMaterial);
    // Inspect both interfaces even though the renderer culls the rear faces.
    cover.material.side = DoubleSide;
    const centre = new Box3().setFromObject(cover).getCenter(new Vector3());
    const outward = new Vector3(side * 0.12, 0.66, 0.74).normalize();
    const across = new Vector3(0, 1, 0).cross(outward).normalize();
    const up = outward.clone().cross(across);
    const tilt = (54 * Math.PI) / 180;
    const long = across
      .clone()
      .multiplyScalar(side * Math.cos(tilt))
      .addScaledVector(up, Math.sin(tilt));
    const short = across
      .clone()
      .multiplyScalar(-side * Math.sin(tilt))
      .addScaledVector(up, Math.cos(tilt));
    const outline = new Box3();
    for (let i = 0; i < cover.geometry.attributes.position.count; i++) {
      const point = vertex(cover, i);
      outline.expandByPoint(new Vector3(point.dot(long), point.dot(short), 0));
    }
    const oval = outline.getSize(new Vector3());
    // Photo measurements of the green 2009 car, along the curved surface's chord.
    assert.ok(oval.x > 0.46 && oval.x < 0.51, `Oval length: ${oval.x}`);
    assert.ok(oval.y > 0.23 && oval.y < 0.27, `Oval width: ${oval.y}`);
    const hits = new Raycaster(centre.clone().addScaledVector(outward, 0.4), outward.clone().negate()).intersectObject(
      cover,
    );
    const interfaces = hits.filter((hit, i) => !i || Math.abs(hit.distance - hits[i - 1].distance) > 1e-5);
    assert.equal(interfaces.length, 2, 'A protective cover needs distinct outer and inner surfaces');
    const front = interfaces[0],
      back = interfaces[1];
    assert.ok(front.face && back.face);
    assert.ok(front.face.normal.clone().transformDirection(cover.matrixWorld).dot(outward) > 0);
    assert.ok(back.face.normal.clone().transformDirection(cover.matrixWorld).dot(outward) < 0);
    const thickness = interfaces[1].distance - interfaces[0].distance;
    assert.ok(thickness > 0.002 && thickness < 0.006, `Unexpected cover thickness: ${thickness}`);
    assert.equal(cover.material.opacity, 1, 'Alpha blending must not make the cover reflections disappear');
    assert.ok(cover.material.transmission > 0.8 && cover.material.ior > 1.4);
  }
});

test('the shipped cover fits the wing aperture and encloses its optical elements', async () => {
  const scene = await carModel();
  const shell = modelPart(scene, 'body-shell');
  assert.ok(shell instanceof Mesh && shell.geometry.index);
  const shellIndices = shell.geometry.index;
  const edges = new Map<string, { a: number; b: number; count: number }>();
  for (let i = 0; i < shellIndices.count; i += 3) {
    for (let edge = 0; edge < 3; edge++) {
      const a = shellIndices.getX(i + edge),
        b = shellIndices.getX(i + ((edge + 1) % 3));
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      const record = edges.get(key);
      if (record) record.count++;
      else edges.set(key, { a, b, count: 1 });
    }
  }
  // Open edges of the paint: the lamp apertures, and the panel gaps that meet them.
  const open: Line3[] = [];
  for (const { a, b, count } of edges.values()) {
    if (count === 1) open.push(new Line3(vertex(shell, a), vertex(shell, b)));
  }
  for (const side of [-1, 1]) {
    const cover = modelPart(scene, `headlamp-cover-${side}`);
    assert.ok(cover instanceof Mesh);
    const bounds = new Box3().setFromObject(cover);
    const centre = bounds.getCenter(new Vector3());
    const nearby = open.filter(({ start }) => bounds.clone().expandByScalar(0.03).containsPoint(start));
    const outward = new Vector3(side * 0.12, 0.66, 0.74).normalize();
    const across = new Vector3(0, 1, 0).cross(outward).normalize();
    const up = outward.clone().cross(across);
    // The outermost vertex of the cover's outer face in each direction, seen along the lamp axis.
    const facing = new Vector3();
    const rim = new Map<number, { radius: number; point: Vector3 }>();
    for (let i = 0; i < cover.geometry.getAttribute('position').count; i++) {
      facing.fromBufferAttribute(cover.geometry.getAttribute('normal'), i).transformDirection(cover.matrixWorld);
      if (facing.dot(outward) < 0.2) continue;
      const point = vertex(cover, i);
      const from = point.clone().sub(centre);
      const [x, y] = [from.dot(across), from.dot(up)];
      const sector = Math.floor((Math.atan2(y, x) / Math.PI) * 36);
      const radius = Math.hypot(x, y);
      if (radius > (rim.get(sector)?.radius ?? 0)) rim.set(sector, { radius, point });
    }
    assert.ok(rim.size >= 72, 'The check must sample the whole cover edge');
    const closest = new Vector3();
    for (const { point } of rim.values()) {
      const gap = Math.min(...nearby.map((edge) => edge.closestPointToPoint(point, true, closest).distanceTo(point)));
      assert.ok(gap < 0.003, `Cover separates from its painted aperture by ${gap} m`);
    }
    const housingBack = modelPart(scene, `headlamp-cover-${side}-floor`);
    for (const name of [
      'headlamp-optic-main',
      'headlamp-optic-high',
      'headlamp-reflector-main',
      'headlamp-reflector-high',
      'headlamp-indicator',
    ]) {
      const optic = modelPart(scene, `${name}-${side}`);
      assert.ok(optic instanceof Mesh);
      const positions = optic.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const point = vertex(optic, i);
        const hit: Intersection | undefined = new Raycaster(
          point.clone().addScaledVector(outward, 0.4),
          outward.clone().negate(),
        ).intersectObject(cover)[0];
        assert.ok(
          hit && hit.distance < 0.399,
          `${name}-${side} vertex ${i} at ${point.toArray().join(', ')} protrudes through or beyond its cover (hit: ${hit?.distance})`,
        );
        const obstruction: Intersection | undefined = new Raycaster(
          point.clone().addScaledVector(outward, 0.4),
          outward.clone().negate(),
        ).intersectObject(housingBack)[0];
        assert.ok(
          !obstruction || obstruction.distance > 0.401,
          `${name}-${side} is clipped by the back of its housing`,
        );
      }
    }
  }
});
