import * as THREE from 'three';
import { group } from '../geometry.ts';
import type { Palette } from './surfaces';
import { line3, mappedShape } from './surfaces.ts';

// One installed surface for the car, body cutaway and roof's fixed header.
// Metres, car axes. These are photo-guided surfaces, not fitting dimensions.
export function windscreenPoint(u: number, v: number) {
  const t = u * 2 - 1;
  return [
    t * (0.716 - 0.108 * v),
    0.872 + 0.33 * v - (0.01 + 0.027 * v) * t * t,
    0.65 - 0.538 * v - (0.105 - 0.128 * v) * t * t,
  ];
}

function screenOutline(left: number, bottom: number, top: number, cornerU: number, cornerV: number) {
  const right = 1 - left;
  const outline = new THREE.Path();
  outline.moveTo(left + cornerU, bottom);
  outline.lineTo(right - cornerU, bottom);
  outline.quadraticCurveTo(right, bottom, right, bottom + cornerV);
  outline.lineTo(right, top - cornerV);
  outline.quadraticCurveTo(right, top, right - cornerU, top);
  outline.lineTo(left + cornerU, top);
  outline.quadraticCurveTo(left, top, left, top - cornerV);
  outline.lineTo(left, bottom + cornerV);
  outline.quadraticCurveTo(left, bottom, left + cornerU, bottom);
  return outline.getPoints(12).slice(0, -1);
}

const outer = screenOutline(0, 0, 1, 0.052, 0.13);
const clearOpening = screenOutline(0.056, 0.055, 0.89, 0.064, 0.14);

export function windscreenFrame(parent: THREE.Object3D, p: Pick<Palette, 'paint' | 'black'>) {
  const root = group('windscreen-frame', parent);
  root.userData.carPart = true;
  // The opaque border tapers into the rounded header and covers the glazing edge.
  mappedShape(
    root,
    'windscreen-border',
    outer,
    [clearOpening],
    (u, v) => {
      const [x, y, z] = windscreenPoint(u, v);
      return [x, y + 0.002, z + 0.004];
    },
    p.black,
  );
  const rim = new THREE.CatmullRomCurve3(
    outer.map(({ x, y }) => new THREE.Vector3(x, y, 0)),
    true,
  ).getSpacedPoints(160);
  line3(
    root,
    rim.slice(0, -1).map(({ x, y }) => windscreenPoint(x, y)),
    0.014,
    p.paint,
    true,
  );
  return root;
}

export function windscreenGlass(parent: THREE.Object3D, p: { glass: THREE.Material }) {
  return mappedShape(parent, 'curved-windscreen', outer, [], windscreenPoint, p.glass);
}
