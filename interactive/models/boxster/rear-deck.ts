import * as THREE from 'three';
import { group } from '../geometry.ts';
import { stopLampWallLength, stopLampWallStart } from './shape.ts';
import { sdf, type ShellRegion, type ShellSurface, type SurfaceFrame } from './shell.ts';
import type { Palette } from './surfaces';
import { line3, patch } from './surfaces.ts';

// PET 905-005 item 10. The strip follows the pocket wall, tapering at its ends.
// Both materials claim faces of the shell so there is no raised lamp housing.
export function stopLampRegions(p: Palette, frame: SurfaceFrame): ShellRegion[] {
  const outline = (inset: number) => {
    const strip = sdf.roundedBox(0, stopLampWallLength / 2, 0.223 - inset, 0.0105 - inset, 0.004);
    return (x: number, rear: number) => {
      const distance = stopLampWallStart(x) + rear;
      const taper = 1 + 0.12 * THREE.MathUtils.smoothstep(distance, 0.004, 0.024);
      return strip(x * taper, distance);
    };
  };
  const lens = p.tailClear.clone();
  lens.name = 'Clear high-mounted stop-lamp lens';
  lens.color.set('#c6cfd3');
  lens.metalness = 0.36;
  lens.roughness = 0.17;
  const applies = (point: THREE.Vector3) => point.y > 0.88 && point.z < -0.95 && point.z > -1.06;
  return [
    { name: 'stop-lamp-lens', frame, sdf: outline(0.0012), material: lens, applies },
    { name: 'stop-lamp-seal', frame, sdf: outline(0), material: p.black, applies },
  ];
}

// These photo-guided panel outlines sit on the actual curved shell. Rear-facing
// control points let the luggage lid wrap down between the lamps rather than
// ending in an oval drawn exclusively on the horizontal deck.
export function rearDeck(parent: THREE.Object3D, p: Palette, surface: ShellSurface) {
  const top = (x: number, z: number) => surface.requireHit([x, 1.6, z], [0, -1, 0]).point;
  const back = (x: number, y: number) => surface.requireHit([x, y, -3], [0, 0, 1]).point;
  const outward = new THREE.Vector3(0, 0.65, -0.76).normalize();
  const draw = (name: string, controls: THREE.Vector3[], closed = false) => {
    const path = new THREE.CatmullRomCurve3(controls, closed, 'centripetal');
    const points = path
      .getPoints(320)
      .map((point) =>
        surface.on(point.clone().addScaledVector(outward, 0.5).toArray(), outward.clone().negate().toArray(), 0.0013),
      );
    const seam = line3(parent, points, 0.0017, p.black, closed);
    seam.name = name;
    return seam;
  };
  draw(
    'rear-boot-seam',
    [
      top(-0.63, -0.98),
      top(-0.635, -1.16),
      top(-0.61, -1.5),
      top(-0.57, -1.72),
      back(-0.505, 0.766),
      back(-0.488, 0.732),
      back(-0.46, 0.722),
      back(-0.34, 0.721),
      back(0, 0.721),
      back(0.34, 0.721),
      back(0.46, 0.722),
      back(0.488, 0.732),
      back(0.505, 0.766),
      top(0.57, -1.72),
      top(0.61, -1.5),
      top(0.635, -1.16),
      top(0.63, -0.98),
      top(0.4, -0.962),
      top(0, -0.95),
      top(-0.4, -0.962),
    ],
    true,
  );
  for (const side of [-1, 1])
    draw(`roof-compartment-seam-${side}`, [
      top(side * 0.72, -0.38),
      top(side * 0.74, -0.6),
      top(side * 0.69, -0.86),
      top(side * 0.63, -0.98),
    ]);

  const lamp = group('high-mounted-stop-lamp', parent);
  lamp.userData.carPart = true;
  for (const name of ['stop-lamp-lens', 'stop-lamp-seal']) {
    const part = parent.getObjectByName(name);
    if (!part) throw new Error(`Rear lid is missing ${name}`);
    lamp.add(part);
  }
  // Small optical facets follow the lens surface and read as one unlit strip.
  const facets = p.tailClear.clone();
  facets.color.set('#e1e6e8');
  facets.roughness = 0.32;
  for (let i = -12; i <= 12; i++) {
    patch(
      lamp,
      '',
      (u, v) => {
        const x = i * 0.0152 + (u - 0.5) * 0.006;
        const z = stopLampWallStart(x) - (0.008 + v * 0.0105);
        return surface.on([x, 1.6, z], [0, -1, 0], 0.0004);
      },
      2,
      6,
      facets,
    );
  }
}
