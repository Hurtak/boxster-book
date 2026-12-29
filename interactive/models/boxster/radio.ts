import * as THREE from 'three';
import { annulus, box, group } from '../geometry.ts';
import { profile, sheet } from './surfaces.ts';
import { keys, knob, legend, printed, rule } from './switches.ts';

// The centre stack leans forwards from the tunnel to the dashboard. This is the upper end of its
// face [height, distance ahead]; distances down the face, called s, are measured from it.
export const stackTop = [0.752, 0.4363] as const;
export const consoleTilt = 0.3056;
// Half width of the panel between the leather cheeks, by distance down the face.
const half = [
  [0, 0.1047],
  [0.02, 0.1041],
  [0.044, 0.1031],
  [0.064, 0.1022],
  [0.085, 0.1009],
  [0.105, 0.0996],
  [0.126, 0.0984],
  [0.147, 0.0962],
  [0.158, 0.0948],
  [0.18, 0.0913],
  [0.198, 0.0884],
  [0.219, 0.0847],
  [0.24, 0.0806],
  [0.262, 0.0763],
  [0.28, 0.0728],
];
export const panelHalf = (s: number) => profile(half, s);

// Full-width strip of the panel, drawn through rows of [distance down the face, distance out].
// Its sides lie under the leather.
export const panel = (
  parent: THREE.Object3D,
  name: string,
  rows: readonly (readonly number[])[],
  material: THREE.Material,
) =>
  sheet(
    parent,
    name,
    (u, v) => {
      const [s, out] = rows[Math.round(v * (rows.length - 1))];
      return [(1 - 2 * u) * (panelHalf(s) + 0.003), -s, -out];
    },
    1,
    rows.length - 1,
    material,
  );

// CDR-30, placed by the middle of its case. Its fascia fills the upper half of the stack.
const middle = 0.0756,
  front = 0.0986;
export const radioPosition = [
  0,
  stackTop[0] - middle * Math.cos(consoleTilt) - front * Math.sin(consoleTilt),
  stackTop[1] - middle * Math.sin(consoleTilt) + front * Math.cos(consoleTilt),
] as const;
export const fascia = [0.0055, 0.1396] as const;

export interface RadioMaterials {
  metal: THREE.Material;
  dark: THREE.Material;
  black: THREE.Material;
  blue: THREE.Material;
  light: THREE.Material;
  gap: THREE.Material;
}
export function radioUnit(parent: THREE.Object3D, m: RadioMaterials) {
  const root = group('radio-unit', parent, [...radioPosition]);
  root.rotation.x = consoleTilt;
  root.userData.carPart = true;
  // Open case with the disc drive behind its slot.
  box(root, [0.178, 0.01, 0.17], m.metal, [0, -0.053, 0]);
  box(root, [0.01, 0.108, 0.17], m.metal, [-0.084, 0, 0]);
  box(root, [0.178, 0.108, 0.01], m.metal, [0, 0, 0.08]);
  box(root, [0.15, 0.006, 0.13], m.dark, [0, 0.041, 0.005]).name = 'single-disc-drive';
  const disc = annulus(root, 0.06, 0.0075, 0.0012, m.metal, [0, 0.0465, 0.004]);
  disc.rotation.set(-Math.PI / 2, 0, 0);
  for (let i = 0; i < 6; i++) box(root, [0.012, 0.014, 0.03], m.dark, [-0.062 + i * 0.025, -0.036, 0.045]);

  const face = group('radio-face', root, [0, middle, -front]);
  // Upper part of the fascia: a lens-shaped hollow leads into the slot.
  const slot = { s: 0.028, half: 0.0665, tip: 0.09 };
  const outwards = [0, 0.025, 0.05, slot.half, slot.half + 0.0002, 0.073, 0.08, 0.086, slot.tip, 0.108],
    across = [...outwards.slice(1).reverse(), ...outwards.map((x) => -x)];
  const hollow = (x: number, row: number) => {
    const open = Math.abs(x) <= slot.half,
      fade = Math.min(1, Math.max(0, slot.tip - Math.abs(x)) / (slot.tip - slot.half)),
      edge = 0.0086 * Math.max(0, 1 - (x / slot.tip) ** 2),
      mouth = open ? 0.0054 - 0.0017 * (x / slot.half) ** 2 : 0.0037 * fade ** 1.5,
      depth = 0.0035 * fade;
    return [
      [slot.s - edge, 0],
      [slot.s - mouth, depth],
      [slot.s - mouth, depth],
      [slot.s - mouth, open ? 0.014 : depth],
      [slot.s + mouth, open ? 0.014 : depth],
      [slot.s + mouth, depth],
      [slot.s + mouth, depth],
      [slot.s + edge, 0],
    ][row];
  };
  const upper = (x: number, row: number) => {
    if (row > 1 && row < 10) return hollow(x, row - 2);
    return [
      [fascia[0], 0.002],
      [fascia[0] + 0.0012, 0],
      [0.0414, 0],
      [0.0427, 0.0007],
      [0.0432, 0.0035],
    ][row < 2 ? row : row - 8];
  };
  sheet(
    face,
    'radio-fascia',
    (u, v) => {
      const x = across[Math.round(u * (across.length - 1))],
        [s, depth] = upper(x, Math.round(v * 12));
      return [Math.sign(x) * Math.min(Math.abs(x), panelHalf(s) + 0.003), -s, depth];
    },
    across.length - 1,
    12,
    m.black,
  );
  box(face, [0.131, 0.0046, 0.004], m.dark, [0, -0.0297, 0.0052]).name = 'cd-slot';
  // Lower part: the screen lies back, and a slope below it leads out to the keys.
  panel(
    face,
    '',
    [
      [0.0432, -0.0035],
      [0.1058, -0.0035],
      [0.1058, -0.0035],
      [0.1135, 0],
      [0.1384, 0],
      [fascia[1], -0.0016],
    ],
    m.black,
  );
  box(face, [0.1188, 0.0618, 0.002], m.blue, [0, -0.0747, 0.0041]).name = 'monochrome-screen';
  for (const side of [1, -1]) {
    // Plates beside the screen carry the station keys: [down, distance of their inner edge].
    const inner = [
      [0.0434, 0.0603],
      [0.1035, 0.0603],
      [0.1057, 0.0607],
      [0.1075, 0.062],
      [0.1089, 0.0644],
      [0.1099, 0.068],
      [0.1106, 0.0735],
      [0.1109, 0.082],
      [0.111, 0.102],
    ];
    sheet(
      face,
      '',
      (u, v) => {
        const [s, from] = inner[Math.round(v * (inner.length - 1))],
          column = Math.round((side > 0 ? 1 - u : u) * 3);
        return [side * (column === 3 ? panelHalf(s) + 0.003 : from), -s, column ? -0.0007 : 0.004];
      },
      3,
      inner.length - 1,
      m.black,
    );
    knob(face, [side * 0.0816, 0.1237], { body: m.dark, rim: m.metal, light: m.light });
    box(face, [0.007, 0.0016, 0.002], m.light, [side * 0.0705, -slot.s, 0.0014]);
  }
  box(face, [0.0096, 0.0022, 0.0012], m.light, [0.0908, -slot.s, -0.0003]);
  // Shell that closes the fascia from behind, down its left side and up its right.
  const down = [fascia[0], 0.0432, 0.0434, 0.0759, 0.111, 0.1112, fascia[1]],
    rim = [...down.map((s) => [1, s]), ...[...down].reverse().map((s) => [-1, s])];
  sheet(
    face,
    'radio-fascia-back',
    (around, v) => {
      const [side, s] = rim[Math.round(around * rim.length) % rim.length],
        row = Math.round(v * 3),
        proud = s > 0.0433 && s < 0.1111 ? 0.0007 : 0;
      const x = side * (panelHalf(s) + 0.003);
      return row < 2 ? [x, -s, row ? 0.0146 : -proud] : [x * (3 - row), -s + (s - middle) * (row - 2), 0.0146];
    },
    rim.length,
    3,
    m.black,
    true,
  );
  const raised = group('', face, [0, 0, -0.0007]),
    stations = [0.045, 0.0584, 0.0719];
  keys(
    raised,
    [...stations, 0.0931].flatMap((s) => {
      const down = [s, s + 0.0104] as const;
      const left =
        s > 0.09
          ? ([
              [0.095, 0.0833],
              [0.0827, 0.071],
            ] as const)
          : ([[0.095, 0.071]] as const);
      return [...left, [-0.071, -0.095] as const].map((x) => ({ x, s: down }));
    }),
    m.dark,
    m.gap,
  );
  const words = ['FM', 'AM', 'CD·AUX', 'SOUND', 'PHONE', 'SET'],
    edges = [0.062, 0.0405, 0.0201, 0, -0.0201, -0.0405, -0.062];
  keys(
    face,
    [
      ...words.map((_, i) => ({
        x: [edges[i] - 0.0003, edges[i + 1] + 0.0003] as const,
        s: [0.1163, 0.1304] as const,
        cut: [i ? 0 : 0.0035, i < 5 ? 0 : 0.0035] as const,
      })),
      { x: [0.096, 0.0823], s: [0.0095, 0.02] },
      { x: [0.0817, 0.068], s: [0.0095, 0.02] },
      { x: [-0.077, -0.095], s: [0.0095, 0.02] },
    ],
    m.dark,
    m.gap,
  );
  printed(
    face,
    [
      ...words.flatMap((word, i) => legend(word, (edges[i] + edges[i + 1]) / 2, 0.1208, 0.003)),
      ...legend('answer', 0.0891, 0.0132, 0.0038),
      ...legend('hang-up', 0.0748, 0.0132, 0.0038),
      ...legend('eject', -0.086, 0.0132, 0.0045),
    ],
    0.0011,
    m.light,
  );
  printed(
    raised,
    [
      ...stations.flatMap((s) => [1, -1].flatMap((side) => rule(side * 0.092, side * 0.074, s + 0.0047))),
      ...legend('previous', 0.0891, 0.0966, 0.0032),
      ...legend('next', 0.0768, 0.0966, 0.0032),
      ...legend('back', -0.083, 0.0966, 0.0038),
    ],
    0.0011,
    m.light,
  );
  printed(
    raised,
    stations.flatMap((s) => [1, -1].flatMap((side) => rule(side * 0.0695, side * 0.0612, s + 0.0047))),
    0.0002,
    m.light,
    0.0009,
  );
  return root;
}
