import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { group, mesh } from '../geometry.ts';
import { lidTrace, mirrored, roofLidSeam, roofOpening, roofRim } from './outlines.ts';
import { scriptBadge } from './badges.ts';
import { foldedRoof } from './roof.ts';
import {
  onSurface,
  planFrame,
  planOutline,
  sdf,
  type ShellRegion,
  type ShellRelief,
  type ShellSeam,
  type ShellSurface,
} from './shell.ts';
import type { Palette } from './surfaces';
import { mappedShape, tiled } from './surfaces.ts';

// The hollow for the high-mounted stop lamp starts at the gap of the lid, under
// the edge of the roof cover.
const hollowStart = -1.2887;
// Its front wall as [distance behind that edge, depth]: a dark gap, the upright
// lens, a joint and the rounded paint above the floor.
const lampWall = [
  [0, 0],
  [0.0012, 0.011],
  [0.005, 0.0385],
  [0.0062, 0.0455],
  [0.0085, 0.0475],
  [0.0115, 0.0515],
  [0.0135, 0.058],
] as const;
const lampLens = { from: 0.012, to: 0.0385, joint: 0.0195, half: 0.229 };
const between = (table: readonly (readonly [number, number])[], value: number) => {
  const i = table.findIndex(([at]) => at > value);
  if (i <= 0) return table.at(i)![1];
  const [[from, a], [to, b]] = [table[i - 1], table[i]];
  return a + ((value - from) / (to - from)) * (b - a);
};
// The lesser of two depths, with a rounded corner between them.
const lesser = (a: number, b: number, round: number) =>
  Math.min(a, b) - Math.max(0, round - Math.abs(a - b)) ** 2 / (4 * round);
// A place in that hollow: its distances behind the front edge and inside the other
// edges, and how deep its walls and its floor lie there. The floor is level, so the
// lid slopes down to meet it.
function hollowAt(a: number, b: number) {
  const x = Math.abs(a),
    ahead = hollowStart - planFrame.from(a, b).z;
  const beside = 0.965 * (0.254 - 0.27 * ahead - x),
    length = 0.2515,
    behind = length - ahead - 0.534 * x * x,
    corner = 0.045;
  const edge =
    beside < corner && behind < corner
      ? corner - Math.hypot(corner - beside, corner - behind)
      : Math.min(beside, behind);
  const front = between(lampWall, ahead),
    side = 0.056 * (1 - Math.min(1, Math.max(0, 1 - edge / 0.114)) ** 2.6);
  return {
    inside: Math.min(ahead, edge),
    ahead,
    front,
    side,
    walls: lesser(front, side, 0.012),
    floor: 0.0565 * Math.max(0, behind / length) ** 0.93,
  };
}

function stopLampHollow(): ShellRelief[] {
  const area = {
    frame: planFrame,
    bounds: new THREE.Box3(new THREE.Vector3(-0.28, 0.8, -1.58), new THREE.Vector3(0.28, 1, -1.26)),
  };
  return [
    {
      ...area,
      sdf: (a, b) => -hollowAt(a, b).inside,
      levels: [0.0012, 0, ...lampWall.slice(1).map(([u]) => -u), -0.018, -0.03, -0.045, -0.065, -0.09],
      direction: new THREE.Vector3(0, -1, 0),
      depth: (a, b) => {
        const { inside, walls, floor } = hollowAt(a, b);
        return inside <= 0 ? 0 : Math.max(0, lesser(walls, floor, 0.004));
      },
    },
    {
      // Only cuts the mesh along the foot of the walls.
      ...area,
      sdf: (a, b) => {
        const { walls, floor } = hollowAt(a, b);
        return floor - walls;
      },
      levels: [-0.004, -0.0015, 0, 0.0015, 0.004],
      depth: () => 0,
    },
  ];
}

function stopLampSeal(p: Palette): ShellRegion {
  const joint = lampWall[3];
  return {
    name: 'stop-lamp-seal',
    frame: planFrame,
    bounds: new THREE.Box3(new THREE.Vector3(-0.28, 0.8, -1.36), new THREE.Vector3(0.28, 1, -1.26)),
    sdf: (a, b) => {
      const { ahead, front, side } = hollowAt(a, b);
      return Math.max(-0.0043 - ahead, ahead - joint[0], 0.14 * (front + 0.01 - side));
    },
    material: p.shadow,
  };
}

// Two rows of fine upright ribs behind a clear face, which narrows to a point at
// both ends.
function stopLampLens(parent: THREE.Object3D, p: Palette, surface: ShellSurface) {
  const material = p.tailClear.clone();
  material.setValues({
    name: 'Clear high-mounted stop-lamp lens',
    color: '#d5dadd',
    metalness: 0.2,
    roughness: 0.16,
    opacity: 1,
    transparent: false,
    depthWrite: true,
  });
  const { from, to, joint, half } = lampLens;
  const heights = lampWall.map(([u, depth]) => [depth, u] as const);
  const ribs = 112;
  const rows = [
    [from, joint - 0.0006],
    [joint + 0.0006, to],
  ];
  const strips = rows.map(
    ([top, bottom]) =>
      tiled(
        new THREE.Group(),
        (u, v) => {
          const x = half * (2 * u - 1),
            foot = Math.max(from, Math.min(to, hollowAt(x, -hollowStart).side - 0.016));
          const depth = Math.min(foot, top + (bottom - top) * v);
          const rib = 0.0009 * Math.abs(Math.sin(Math.PI * ribs * u));
          const lid = surface.requireHit([x, 1.2, hollowStart], [0, -1, 0]).point.y;
          return [x, lid - depth, hollowStart - between(heights, depth) - 0.0004 - rib];
        },
        [ribs, 1],
        [2, 1],
        material,
      ).geometry,
  );
  mesh(parent, mergeGeometries(strips), material).name = 'stop-lamp-lens';
}

// The painted cover over the folded roof: a crescent between its satin trim, the gaps
// beside the wings and the luggage lid. It is a part of its own, as it opens with the roof.
function roofCover(p: Palette): ShellRegion {
  const plan = ([x, , z]: readonly number[]) => [x, z];
  const round = roofOpening.filter(([x, , z]) => z < -0.601 || x > 0.72).reverse();
  return {
    name: 'roof-compartment-cover',
    frame: planFrame,
    sdf: sdf.outline(planOutline([...roofRim, ...round].map(plan))),
    bounds: new THREE.Box3(new THREE.Vector3(-0.8, 0.82, -1.32), new THREE.Vector3(0.8, 1.05, -0.57)),
    material: p.paint,
    panel: true,
  };
}

// What the open car shows of its roof, and the dark well around it.
function storedRoof(parent: THREE.Object3D, p: Palette) {
  const cloth = p.rubber.clone();
  cloth.setValues({ name: 'Folded roof cloth', color: '#1b1e21', roughness: 1 });
  foldedRoof(parent, { cloth, sides: cloth, trim: p.satin, seal: p.rubber });
  const edge = roofRim.map(([x, , z]) => [x, z]);
  const well = planOutline([[0, -0.66], [0.55, -0.66], [0.69, -0.62], ...edge.slice(4, -1).reverse(), edge[0]]);
  mappedShape(
    parent,
    'roof-well-floor',
    well.map(([a, b]) => new THREE.Vector2(a, b)),
    [],
    (a, b) => planFrame.from(a, b, 0.7).toArray(),
    p.shadow,
    { longest: 1 },
  );
}

export const rearDeckRegions = (p: Palette) => [stopLampSeal(p), roofCover(p)];
export const rearDeckReliefs = stopLampHollow;
export function rearDeckSeams(surface: ShellSurface): ShellSeam[] {
  const lid = [...lidTrace, ...mirrored(-1, lidTrace.slice(1, -1)).reverse()];
  return [
    { name: 'rear-boot-seam', points: onSurface(surface, lid, 0.006, true), closed: true },
    ...[-1, 1].map((side) => ({
      name: `roof-compartment-seam-${side}`,
      points: onSurface(surface, mirrored(side, roofLidSeam), 0.005),
    })),
  ];
}

export function rearDeck(parent: THREE.Object3D, p: Palette, surface: ShellSurface) {
  const lamp = group('high-mounted-stop-lamp', parent);
  lamp.userData.carPart = true;
  const seal = parent.getObjectByName('stop-lamp-seal');
  if (!seal) throw new Error('Rear lid is missing the stop-lamp seal');
  lamp.add(seal);
  stopLampLens(lamp, p, surface);
  storedRoof(parent, p);
  const badge = surface.requireHit([0, 0.79, -3], [0, 0, 1]);
  const script = scriptBadge(parent, p, 0.282);
  script.position.copy(badge.point);
  script.up.set(0, 1, 0);
  script.lookAt(badge.point.clone().add(badge.normal));
  return lamp;
}
