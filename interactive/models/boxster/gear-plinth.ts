import * as THREE from 'three';
import { profile } from './surfaces.ts';

// Shape of the raised leather plinth around the gear lever, shared by the console, the boot of
// the manual lever and the selector of the PDK gearbox.

// Crown of the raised gear surround: height by distance ahead of the car's origin.
const crest = [
  [0.168, 0.492],
  [0.178, 0.4955],
  [0.1875, 0.4985],
  [0.1963, 0.5008],
  [0.21, 0.5029],
  [0.225, 0.5041],
  [0.25, 0.5048],
  [0.275, 0.5047],
  [0.295, 0.5034],
  [0.31, 0.5018],
  [0.325, 0.4995],
  [0.3375, 0.4968],
  [0.36, 0.491],
];
export const surroundTop = (x: number, z: number) => profile(crest, z) - 0.002 * (x / 0.07) ** 2;

// Both gearboxes share one opening in the leather, wider at the front.
export const opening = { at: [0, 0.2533], half: [0.0464, 0.057], taper: 0.213, power: 3.775 } as const;
// Point on its outline in the direction of the given one, at a share of its size.
export function openingTowards(x: number, z: number, share: number) {
  const across = Math.abs(x) / opening.half[0],
    along = (z - opening.at[1]) / opening.half[1],
    size = (across ** opening.power + Math.abs(along) ** opening.power) ** (1 / opening.power) / share;
  return [
    (opening.half[0] * (1 + (opening.taper * along) / size) * Math.sign(x) * across) / size,
    opening.at[1] + (opening.half[1] * along) / size,
  ];
}

// The dark band around the foot of the plinth: its plan from the rearmost point to the footwell
// [half width, distance ahead] and the height of its upper edge.
const bandPlan = [
  [0, 0.1701],
  [0.02, 0.1711],
  [0.04, 0.1762],
  [0.054, 0.1881],
  [0.0653, 0.215],
  [0.0723, 0.245],
  [0.0799, 0.28],
  [0.0844, 0.32],
  [0.0916, 0.37],
  [0.0975, 0.43],
  [0.0995, 0.48],
  [0.1005, 0.572],
];
export const bandTop = [
  [0.165, 0.4922],
  [0.19, 0.4874],
  [0.22, 0.4799],
  [0.26, 0.4722],
  [0.31, 0.4638],
  [0.37, 0.4546],
  [0.43, 0.4455],
  [0.48, 0.4355],
  [0.572, 0.417],
];
// Plan of the band as an even row of points with their outward directions, from the
// left footwell round the back to the right one.
export function bandPath(count: number, ahead: number) {
  const half = bandPlan.filter(([, z]) => z < ahead).map(([x, z]) => new THREE.Vector3(x, 0, z));
  const last = bandPlan[half.length];
  if (last) {
    const [x, z] = bandPlan[half.length - 1],
      share = (ahead - z) / (last[1] - z);
    half.push(new THREE.Vector3(x + (last[0] - x) * share, 0, ahead));
  }
  const curve = new THREE.CatmullRomCurve3(
    [
      ...half
        .slice(1)
        .reverse()
        .map(({ x, z }) => new THREE.Vector3(-x, 0, z)),
      ...half,
    ].reverse(),
    false,
    'centripetal',
  );
  return Array.from({ length: count + 1 }, (_, i) => {
    const point = curve.getPointAt(i / count),
      along = curve.getTangentAt(i / count);
    return { x: point.x, z: point.z, outX: -along.z, outZ: along.x };
  });
}

// How far the crease of the plinth lies inside the band, and the height of its side on the way
// up to the crease, both as shares.
const creaseInset = [
  [0.165, 0.0245],
  [0.2, 0.0241],
  [0.25, 0.0193],
  [0.3, 0.0159],
  [0.35, 0.0185],
];
const flank = (share: number) => Math.min(1, 1.12 * share ** 0.95);
export type Place = ReturnType<typeof bandPath>[number];
export const creaseAt = (at: Place) => {
  const inset = profile(creaseInset, at.z);
  return [at.x - at.outX * inset, at.z - at.outZ * inset];
};
// Point on its side, by share of the way from the band to the crease.
export const onSide = (at: Place, share: number) => {
  const [x, z] = creaseAt(at),
    foot = profile(bandTop, at.z) - 0.0008,
    square = THREE.MathUtils.smoothstep(at.z, 0.2, 0.32);
  const inwards = THREE.MathUtils.lerp(1 - Math.cos((share * Math.PI) / 2), share, square),
    up = THREE.MathUtils.lerp(Math.sin((share * Math.PI) / 2), flank(share), square);
  return [
    THREE.MathUtils.lerp(at.x - 0.0006 * at.outX, x, inwards),
    foot + (surroundTop(x, z) - foot) * up,
    THREE.MathUtils.lerp(at.z - 0.0006 * at.outZ, z, inwards),
  ];
};
