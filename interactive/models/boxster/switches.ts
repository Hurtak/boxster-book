import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lathe, mesh } from '../geometry.ts';
import { ribbon } from './badges.ts';
import { sheet } from './surfaces.ts';

// Keys, knobs and legends of a switch panel. They are built in the panel's own axes: x towards
// the driver's side, -y down its face and -z out of it. Distances down the face are called s.

// Section of a key: [share of its height, distance out]. A rounded lip forms its lower third.
const section = [
  [0, -0.0008],
  [0.03, 0.0009],
  [0.03, 0.0009],
  [0.64, 0.0009],
  [0.64, 0.0009],
  [0.675, 0.0002],
  [0.71, 0.0016],
  [0.78, 0.0027],
  [0.83, 0.0027],
  [0.95, 0.0012],
  [1, -0.0008],
];
export interface Key {
  // Its side towards the driver and the other one, then its upper and lower ends.
  x: readonly [number, number];
  s: readonly [number, number];
  // How far each side moves in towards the lower end.
  cut?: readonly [number, number];
}
export function keys(parent: THREE.Object3D, list: readonly Key[], material: THREE.Material, gap: THREE.Material) {
  const rows = section.length - 1,
    faces: THREE.BufferGeometry[] = [],
    gaps: THREE.BufferGeometry[] = [];
  const scratch = new THREE.Group();
  for (const { x, s, cut = [0, 0] } of list) {
    const at = (share: number, side: 0 | 1) => {
      const low = Math.max(0, (share - 0.62) / 0.38) ** 1.6;
      return x[side] + (side ? 1 : -1) * cut[side] * low;
    };
    const key = sheet(
      scratch,
      '',
      (u, v) => {
        const [share, out] = section[Math.round(v * rows)],
          column = Math.round(u * 5),
          side = column < 3 ? 0 : 1;
        const rim = column % 5 === 0;
        return [
          at(share, side) + (rim ? 0 : side ? 0.0005 : -0.0005),
          -(s[0] + (s[1] - s[0]) * share),
          rim ? 0.0008 : -out,
        ];
      },
      5,
      rows,
      material,
    );
    faces.push(key.geometry);
    const around = 0.0006,
      dark = new THREE.PlaneGeometry(x[0] - x[1] + 2 * around, s[1] - s[0] + 2 * around);
    dark.rotateY(Math.PI).translate((x[0] + x[1]) / 2, -(s[0] + s[1]) / 2, -0.0002);
    gaps.push(dark);
  }
  mesh(parent, mergeGeometries(faces), material);
  mesh(parent, mergeGeometries(gaps), gap);
}

// Rotary knob with a bright rim, standing out of the panel.
export function knob(
  parent: THREE.Object3D,
  [x, s]: readonly number[],
  { body, rim, light }: { body: THREE.Material; rim: THREE.Material; light: THREE.Material },
) {
  const turned = (points: readonly (readonly number[])[], material: THREE.Material) =>
    mesh(parent, lathe(points, 44), material, [x, -s, 0], [-Math.PI / 2, 0, 0]);
  turned(
    [
      [0.0126, -0.001],
      [0.0124, 0.0025],
      [0.0112, 0.0112],
      [0.0102, 0.0122],
    ],
    body,
  );
  turned(
    [
      [0.0103, 0.0119],
      [0.0101, 0.0131],
      [0.0096, 0.0136],
      [0.0087, 0.0136],
      [0.0082, 0.0129],
    ],
    rim,
  );
  turned(
    [
      [0.0083, 0.013],
      [0.0079, 0.0127],
      [0, 0.0127],
    ],
    body,
  );
  const arc = Array.from({ length: 25 }, (_, i): Point => {
    const angle = -0.65 + (5.1 * i) / 24;
    return [-x + 0.0067 * Math.cos(angle), -s + 0.0067 * Math.sin(angle)];
  });
  printed(parent, [arc], 0.013, light, 0.0009);
}

type Point = readonly [number, number];
export type Strokes = Point[][];
// Strokes of the letters and symbols, one unit high: points "x,y" along a line, lines parted by ";".
const letters: Record<string, string> = {
  A: '0,0 .42,1 .84,0;.15,.32 .69,.32',
  B: '0,0 0,1 .66,1 .8,.86 .8,.66 .66,.53 0,.53;.66,.53 .84,.4 .84,.14 .7,0 0,0',
  C: '.84,.74 .84,.86 .7,1 .14,1 0,.86 0,.14 .14,0 .7,0 .84,.14 .84,.26',
  D: '0,0 0,1 .64,1 .84,.8 .84,.2 .64,0 0,0',
  E: '.8,1 0,1 0,0 .8,0;0,.52 .7,.52',
  F: '.8,1 0,1 0,0;0,.5 .7,.5',
  G: '.84,.74 .84,.86 .7,1 .14,1 0,.86 0,.14 .14,0 .7,0 .84,.14 .84,.46 .5,.46',
  H: '0,0 0,1;.84,0 .84,1;0,.5 .84,.5',
  I: '0,0 0,1',
  M: '0,0 0,1 .48,.25 .96,1 .96,0',
  N: '0,0 0,1 .84,0 .84,1',
  O: '.14,0 0,.14 0,.86 .14,1 .7,1 .84,.86 .84,.14 .7,0 .14,0',
  P: '0,0 0,1 .7,1 .84,.86 .84,.56 .7,.42 0,.42',
  S: '.84,.8 .7,1 .14,1 0,.86 0,.64 .14,.53 .7,.47 .84,.36 .84,.14 .7,0 .14,0 0,.2',
  T: '0,1 .84,1;.42,1 .42,0',
  U: '0,1 0,.14 .14,0 .7,0 .84,.14 .84,1',
  X: '0,0 .84,1;0,1 .84,0',
  R: '0,0 0,1 .7,1 .84,.86 .84,.6 .7,.46 0,.46;.44,.46 .84,0',
  1: '0,.78 .26,1 .26,0',
  2: '0,.8 .06,.94 .2,1 .58,1 .72,.94 .78,.8 .78,.66 0,0 .8,0',
  3: '0,.9 .16,1 .6,1 .76,.88 .76,.66 .6,.54 .3,.54;.6,.54 .8,.4 .8,.14 .62,0 .16,0 0,.12',
  4: '.62,0 .62,1 0,.3 .82,.3',
  5: '.76,1 .08,1 .02,.54 .2,.62 .6,.62 .8,.46 .8,.16 .62,0 .16,0 0,.12',
  6: '.7,1 .3,.8 .06,.5 0,.3 .06,.1 .22,0 .58,0 .76,.12 .78,.36 .6,.54 .24,.54 .06,.42',
  '·': '0,.5 .2,.5',
};
const waves = (from: number, low: number, high: number) =>
  [0, 1, 2]
    .map((i) =>
      [0, 1, 2, 3, 4]
        .map((k) => `${from + 0.2 * i + (k % 2 ? 0.05 : -0.05)},${low + ((high - low) * k) / 4}`)
        .join(' '),
    )
    .join(';');
const symbols: Record<string, string> = {
  previous: '.6,0 .6,1 .1,.5 .6,0',
  next: '.1,0 .1,1 .6,.5 .1,0',
  back: '1.5,.1 1.55,.45 1.35,.72 1,.8 .5,.75;.6,.45 .55,1.05 0,.7 .6,.45',
  answer: '.35,.1 .05,.25 .1,.5 .45,.8 1,.95 1.3,.85 1.2,.6;.05,.35 .3,.35;1.05,.7 1.1,.95',
  'hang-up': '0,.3 .05,.6 .35,.75 1,.75 1.3,.6 1.35,.3;0,.4 .35,.4;1,.4 1.35,.4',
  eject: '0,.75 1.7,.75;.3,.75 .45,.4 .85,.25 1.25,.4 1.4,.75',
  seat: `.05,1 .2,.95 .35,.3 .95,.25 .95,.05 .2,.05 .05,1;${waves(0.5, 0.42, 1)}`,
  windscreen: `0,.7 .3,.95 .6,1 .9,.95 1.2,.7 .9,.25 .3,.25 0,.7;${waves(0.4, 0, 0.7)}`,
  'rear window': `.25,.2 .05,.2 .05,1 1.15,1 1.15,.2 .95,.2;${waves(0.4, 0, 0.75)}`,
  recirculate: '.95,.7 .7,.93 .35,.9 .1,.62;.05,.35 .3,.07 .65,.1 .9,.38;0,.8 .1,.55 .33,.65;1,.2 .9,.45 .67,.35',
  // Seen from above, with a waist.
  car: '.12,.98 0,.8 .06,.5 0,.2 .12,.02 .42,.02 .54,.2 .48,.5 .54,.8 .42,.98 .12,.98',
  roof: '0,.1 .15,.35 .5,.4 .75,.75 1.5,.7 1.9,.4 2,.1 0,.1;.9,1 1.3,1.05 1.7,.9',
  fan: '.5,.5 .2,.75 .5,1 .5,.5 .75,.8 1,.5 .5,.5 .8,.25 .5,0 .5,.5 .25,.2 0,.5 .5,.5',
  'air up': '.5,.95 .7,.95 .7,.75 .5,.75 .5,.95;.45,.6 .35,.2 .9,.2;0,.45 .2,.8 .1,.6;1,1 1.2,.7',
  'air ahead': '.5,.95 .7,.95 .7,.75 .5,.75 .5,.95;.45,.6 .35,.2 .9,.2;1.3,.6 .9,.6 1.05,.72',
  'air down': '.5,.95 .7,.95 .7,.75 .5,.75 .5,.95;.45,.6 .35,.2 .9,.2;1.3,.45 1.15,.05 1,.2',
};
const read = (strokes: string): Strokes =>
  strokes.split(';').map((line) =>
    line.split(' ').map((point): Point => {
      const [x, y] = point.split(',').map(Number);
      return [x, y];
    }),
  );
// Strokes of a word or symbol, centred on a point of the panel and upright as seen from the cabin.
export function legend(text: string, x: number, s: number, height: number): Strokes {
  let end = 0;
  const strokes = (
    symbols[text] ? [read(symbols[text])] : text.split('').map((letter) => read(letters[letter]))
  ).flatMap((glyph) => {
    const start = end;
    end += Math.max(...glyph.flat().map(([across]) => across)) + 0.24;
    return glyph.map((line) => line.map(([across, up]): Point => [across + start, up]));
  });
  const middle = (end - 0.24) / 2;
  return strokes.map((line) =>
    line.map(([across, up]): Point => [(across - middle) * height - x, (up - 0.5) * height - s]),
  );
}
// Plain line across the panel.
export const rule = (from: number, to: number, s: number): Strokes => [
  [
    [-from, -s],
    [-to, -s],
  ],
];
export const printed = (
  parent: THREE.Object3D,
  strokes: Strokes,
  out: number,
  material: THREE.Material,
  width = 0.0006,
) => mesh(parent, ribbon(strokes, width), material, [0, 0, -out], [0, Math.PI, 0]);
