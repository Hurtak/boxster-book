import * as THREE from 'three';
import { beltLine, roofRim } from './outlines.ts';
import {
  lensEdge,
  onSurface,
  planFrame,
  planOutline,
  rolledEdge,
  sdf,
  type EdgeProfile,
  type ShellRegion,
  type ShellSeam,
  type ShellSurface,
} from './shell.ts';
import type { Palette } from './surfaces';
import { profile } from './surfaces.ts';

// The belt line: satin trim on both doors, on the short piece of body behind them and
// round the roof cover, with the open cabin and the well for the folded roof inside it.
// Everything here is laid out by its distance inside the line where the paint ends.
const plan = ([x, , z]: readonly [number, number, number]) => [x, z] as const;
const paintEnds = sdf.outline(
  planOutline([
    [0, 0.63],
    [0.4, 0.63],
    [0.65, 0.622],
    [0.72, 0.605],
    ...beltLine.map(plan).reverse(),
    ...roofRim.map(plan).reverse(),
  ]),
);
const inside = (a: number, b: number) => -paintEnds(a, b);
/** Where the paint of the door ends, by the distance ahead. */
export const beltAt = (z: number) => ({
  x: profile(
    beltLine.map(([x, , at]) => [at, x]),
    z,
  ),
  y: profile(
    beltLine.map(([, y, at]) => [at, y]),
    z,
  ),
});

// Outside in: a joint beside the paint, wider round the roof cover, where a black lip edges the
// trim, and the satin trim. On the door follow a second, narrower strip and the rubber beside
// the window, behind the door and on the roof cover the rubber that the roof touches.
const doorJoint = 0.0009,
  coverJoint = 0.0017,
  coverLip = 0.0043,
  trim = 0.0165,
  doorStrip = 0.0235,
  windowSeal = 0.0305,
  coverSeal = 0.0225;
// The slot of the side window ends under the mirror.
const slotEnd = 0.462,
  trimEnd = 0.535;
// Rear edge of the door and front edge of the roof cover, where they cross the trim.
export const doorEdge = (x: number) => -0.5155 - 0.62 * (Math.abs(x) - 0.7165);
const coverEdge = (x: number) => -0.6003 - 0.082 * (Math.abs(x) - 0.7133);

const place = (a: number, b: number) => {
  const { x, z } = planFrame.from(a, b);
  return { x, z, depth: inside(a, b) };
};
const between = (depth: number, from: number, to: number) => Math.max(from - depth, depth - to);

/** Distance to the opening of the body behind the windscreen, for the cabin and the folded roof. */
export function beltOpening(a: number, b: number) {
  const { x, z, depth } = place(a, b);
  return Math.min(Math.max(windowSeal - depth, z - slotEnd), Math.max(coverSeal - depth, z - doorEdge(x)));
}

// Sunk a little below the paint and rounded towards its edges.
const seal = (drop: number): EdgeProfile => {
  const round = lensEdge(0.0025, 0.002);
  return { ...round, depth: (s) => drop + round.depth(s) };
};

export function beltRegions(p: Palette): ShellRegion[] {
  const bounds = new THREE.Box3(new THREE.Vector3(-0.8, 0.8, -1.1), new THREE.Vector3(0.8, 1.05, 0.6));
  const part = (name: string, material: THREE.Material, distance: (at: ReturnType<typeof place>) => number) => ({
    name,
    frame: planFrame,
    sdf: (a: number, b: number) => distance(place(a, b)),
    bounds,
    material,
  });
  // The parts of one side only, so that each door keeps its own.
  const sides = (build: (side: number, off: (x: number) => number) => ShellRegion[]) =>
    [-1, 1].flatMap((side) => build(side, (x) => -side * x));
  const satin = { panel: true, inset: lensEdge(0.0032, 0.0016) };
  const gap = 0.0024;
  return [
    ...sides((side, off) => [
      {
        ...part(`side-window-seal-${side}`, p.rubber, ({ x, z, depth }) =>
          Math.max(between(depth, doorStrip, windowSeal), doorEdge(x) + gap - z, z - trimEnd, off(x)),
        ),
        inset: seal(0.0012),
      },
      {
        ...part(`door-belt-trim-${side}`, p.satin, ({ x, z, depth }) =>
          Math.max(between(depth, doorJoint, trim), doorEdge(x) - z, z - trimEnd, off(x)),
        ),
        ...satin,
      },
      {
        ...part(`door-belt-strip-${side}`, p.satin, ({ x, z, depth }) =>
          Math.max(between(depth, trim, doorStrip), doorEdge(x) - z, z - trimEnd, off(x)),
        ),
        ...satin,
      },
      {
        ...part(`body-belt-trim-${side}`, p.satin, ({ x, z, depth }) =>
          Math.max(between(depth, doorJoint, trim), z - doorEdge(x), coverEdge(x) - z, off(x)),
        ),
        ...satin,
      },
      {
        ...part(`body-belt-seal-${side}`, p.rubber, ({ x, z, depth }) =>
          Math.max(between(depth, trim, coverSeal), z - doorEdge(x) + gap, coverEdge(x) - z, off(x)),
        ),
        inset: seal(0.0018),
      },
    ]),
    {
      ...part('roof-seal-lip', p.rubber, ({ x, z, depth }) =>
        Math.max(between(depth, trim, coverSeal), z - coverEdge(x) + gap),
      ),
      inset: seal(0.0018),
    },
    {
      ...part('roof-cover-trim', p.satin, ({ x, z, depth }) =>
        Math.max(between(depth, coverLip, trim), z - coverEdge(x)),
      ),
      ...satin,
    },
    {
      ...part('roof-cover-lip', p.rubber, ({ x, z, depth }) =>
        Math.max(between(depth, coverJoint, coverLip), z - coverEdge(x)),
      ),
      panel: true,
      inset: { depth: () => 0.0011, slope: () => 0, levels: [-0.0012] },
    },
  ];
}

// The skin rolls over the edge of the opening.
export const beltEdge = rolledEdge(0.004, 0.003);

/** The joints between the paint and the trim: fine beside the doors, wider round the roof cover. */
export function beltSeams(surface: ShellSurface): ShellSeam[] {
  const mirrored = (line: readonly (readonly number[])[]) => line.map(([x, y, z]) => [-x, y, z]);
  const cover = [...roofRim],
    door = [cover.at(-1)!, ...beltLine.filter(([, , z]) => z < trimEnd)];
  return [
    { name: 'belt-trim-seam-1', points: onSurface(surface, door, 0.006), width: doorJoint },
    { name: 'belt-trim-seam--1', points: onSurface(surface, mirrored(door), 0.006), width: doorJoint },
    {
      name: 'roof-cover-trim-seam',
      points: onSurface(surface, [...mirrored(cover.slice(1)).reverse(), ...cover], 0.006),
      width: coverJoint,
    },
  ];
}
