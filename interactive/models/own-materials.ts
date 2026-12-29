import type * as THREE from 'three';

/** Gives everything in `root` materials of its own, so that changing them shows nowhere else. */
export function ownMaterials<T extends THREE.Object3D>(root: T): T {
  const copies = new Map<THREE.Material, THREE.Material>();
  const copy = (surface: THREE.Material) => {
    if (!copies.has(surface)) copies.set(surface, surface.clone());
    return copies.get(surface)!;
  };
  root.traverse((object) => {
    if (!('material' in object)) return;
    const drawn = object as THREE.Mesh;
    drawn.material = Array.isArray(drawn.material) ? drawn.material.map(copy) : copy(drawn.material);
  });
  return root;
}
