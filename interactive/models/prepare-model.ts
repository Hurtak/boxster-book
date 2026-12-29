import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { thinOut } from './thin-out.ts';

// Weld repeated vertices, take out those the surface does not need and store normals in
// 16 bits, which every glTF reader that supports KHR_mesh_quantization accepts without a decoder.
function compact(geometry: THREE.BufferGeometry) {
  const thinned = thinOut(mergeVertices(geometry, 1e-5));
  const normals = thinned.getAttribute('normal');
  const packed = new THREE.BufferAttribute(new Int16Array(normals.count * 3), 3, true);
  for (let i = 0; i < normals.count; i++) packed.setXYZ(i, normals.getX(i), normals.getY(i), normals.getZ(i));
  thinned.setAttribute('normal', packed);
  geometry.dispose();
  return thinned;
}

// Preserve named parts for chapter interaction, but batch their unlabelled trim.
// All current meshes use solid materials, so UVs do not need to be shipped.
// Parts that share geometry, such as the two wheels on an axle, still share the
// result, so the exported file holds them once.
export function prepareModel(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const prepared = new Map<string, THREE.BufferGeometry>();
  const once = (key: string, build: () => THREE.BufferGeometry) => {
    const known = prepared.get(key);
    if (known) return known;
    const geometry = compact(build());
    prepared.set(key, geometry);
    return geometry;
  };
  const solid = (source: THREE.BufferGeometry) => {
    const geometry = source.clone();
    for (const key of Object.keys(geometry.attributes))
      if (!['position', 'normal'].includes(key)) geometry.deleteAttribute(key);
    geometry.normalizeNormals();
    return geometry;
  };
  const subsystems = [...root.children];
  root.traverse((object) => {
    if (object.userData.carPart && !subsystems.includes(object)) subsystems.push(object);
  });
  for (const subsystem of subsystems) {
    const batches = new Map<THREE.Material, { source: THREE.BufferGeometry; placed: THREE.Matrix4 }[]>(),
      remove: THREE.Object3D[] = [];
    subsystem.traverse((object) => {
      const placed = new THREE.Matrix4();
      for (let parent: THREE.Object3D | null = object; parent && parent !== subsystem; parent = parent.parent) {
        // Keep replaceable installed assemblies intact, including their trim.
        if (parent.userData.carPart) return;
        placed.premultiply(parent.matrix);
      }
      if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || Array.isArray(object.material))
        return;
      if (Object.values(object.material).some((value) => value instanceof THREE.Texture)) return;
      const source: THREE.BufferGeometry = object.geometry;
      if (object.name) {
        object.geometry = once(source.uuid, () => solid(source));
        return;
      }
      if (!batches.has(object.material)) batches.set(object.material, []);
      batches.get(object.material)!.push({ source, placed });
      remove.push(object);
    });
    for (const object of remove) object.removeFromParent();
    let i = 0;
    for (const [material, members] of batches) {
      const key = members.map(({ source, placed }) => `${source.uuid}:${placed.elements.join()}`).join('|');
      const combined = once(key, () =>
        mergeGeometries(
          members.map(({ source, placed }) => {
            const geometry = solid(source).applyMatrix4(placed);
            return geometry.index ? geometry.toNonIndexed() : geometry;
          }),
          false,
        ),
      );
      const object = new THREE.Mesh(combined, material);
      object.name = `${subsystem.name}-trim-${i++}`;
      subsystem.add(object);
    }
  }
  return root;
}
