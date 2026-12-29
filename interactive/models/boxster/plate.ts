import * as THREE from 'three';
import { group, mesh } from '../geometry.ts';
import { ribbon } from './badges.ts';
import type { Palette } from './surfaces';
import { drawnAs, rounded } from './surfaces.ts';

type Point = readonly [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 14) =>
  Array.from({ length: steps + 1 }, (_, i): Point => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
// Characters one unit high and 0.6 wide.
const glyphs: Record<string, Point[][]> = {
  '0': [[...arc(0.3, 0.7, 0.3, 0.3, 0, 180, 10), ...arc(0.3, 0.3, 0.3, 0.3, 180, 360, 10), [0.6, 0.7]]],
  '1': [
    [
      [0.08, 0.76],
      [0.36, 1],
      [0.36, -0.04],
    ],
  ],
  '2': [[...arc(0.3, 0.7, 0.29, 0.3, 175, -25, 14), [0.02, 0], [0.62, 0]]],
  '7': [
    [
      [-0.02, 1],
      [0.6, 1],
      [0.2, -0.04],
    ],
  ],
  '8': [arc(0.3, 0.755, 0.255, 0.245, 0, 360, 20), arc(0.3, 0.255, 0.3, 0.255, 0, 360, 20)],
  '9': [arc(0.3, 0.69, 0.3, 0.31, 0, 360, 22), [[0.6, 0.69], ...arc(0.3, 0.3, 0.3, 0.3, 0, -160, 12)]],
};

const print = new THREE.MeshStandardMaterial({
  name: 'Plate letters',
  ...drawnAs('print'),
  color: '#111517',
  roughness: 0.68,
});

// Registration lettering is modelled as geometry; no photograph is baked in.
export function registrationPlate(
  parent: THREE.Object3D,
  p: Palette,
  name: string,
  position: readonly number[],
  facing: 1 | -1,
) {
  const root = group(name, parent, position);
  if (facing < 0) root.rotation.y = Math.PI;
  rounded(root, [0.532, 0.122, 0.009], p.black, [0, 0, 0], 0.007);
  rounded(root, [0.52, 0.11, 0.006], p.white, [0, 0, 0.0035], 0.006);
  const blue = new THREE.MeshStandardMaterial({ name: 'Plate blue', color: '#164b9e', roughness: 0.5 });
  mesh(root, new THREE.PlaneGeometry(0.043, 0.104), blue, [-0.235, 0, 0.0068]);
  const gold = new THREE.MeshStandardMaterial({ name: 'Plate stars', color: '#e8c75a', roughness: 0.5 });
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    mesh(root, new THREE.CircleGeometry(0.0021, 5), gold, [
      -0.235 + 0.0125 * Math.cos(a),
      0.021 + 0.0125 * Math.sin(a),
      0.0071,
    ]);
  }
  const height = 0.071;
  const strokes = '9872010'.split('').flatMap((character, i) => {
    const x = -0.186 + i * 0.0585 + (i >= 3 ? 0.022 : 0);
    return glyphs[character].map((stroke) => stroke.map(([a, b]): Point => [x + a * height, (b - 0.5) * height]));
  });
  mesh(root, ribbon(strokes, 0.0098), print, [0, 0, 0.0071]);
  return root;
}
