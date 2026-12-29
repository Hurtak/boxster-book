import assert from 'node:assert/strict';
import * as THREE from 'three';
import { test } from 'vite-plus/test';
import { roofCloth, roofFinishes } from '../interactive/models/boxster/roof.ts';
import { disposeObject } from '../interactive/three/scene.ts';
import { modelPart } from './model-helpers';

const degrees = THREE.MathUtils.radToDeg;

test('the closed roof reaches the published height and is shaded the way its cloth faces', () => {
  const roof = new THREE.Group();
  roofCloth(roof, roofFinishes());
  try {
    // Porsche's January 2010 UK brochure, pp. 126–127: 1,292 mm, with the roof up.
    const { max } = new THREE.Box3().setFromObject(roof);
    assert.ok(Math.abs(max.y - 1.292) < 0.01, `Highest point: ${max.y}`);

    for (const name of ['roof-cloth-top', 'roof-cloth-side-1', 'roof-cloth-side--1', 'roof-cloth-rear']) {
      const { geometry } = modelPart(roof, name) as THREE.Mesh;
      const faces = geometry.clone();
      faces.computeVertexNormals();
      const [shaded, faced] = [geometry, faces].map((g) => g.getAttribute('normal'));
      const away = Array.from({ length: shaded.count }, (_, i) =>
        degrees(
          new THREE.Vector3().fromBufferAttribute(shaded, i).angleTo(new THREE.Vector3().fromBufferAttribute(faced, i)),
        ),
      ).sort((a, b) => a - b);
      assert.ok(away[Math.floor(away.length * 0.99)] < 20, `${name} is not shaded the way it faces`);
      faces.dispose();
    }
  } finally {
    disposeObject(roof);
  }
});
