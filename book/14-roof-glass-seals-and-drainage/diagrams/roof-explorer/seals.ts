import * as THREE from 'three';
import { frontSeal, type RoofFinishes } from '../../../../interactive/models/boxster/roof.ts';
import { footLine, stripJoint } from '../../../../interactive/models/boxster/roof-shape.ts';
import { profile, smooth } from '../../../../interactive/models/boxster/surfaces.ts';
import { group } from '../../../../interactive/models/geometry.ts';
import type { MechanismFinishes } from './finishes.ts';
import { besideStrip, railAt } from './frame.ts';
import {
  at,
  bar,
  bolt,
  joined,
  mirror,
  oblong,
  pair,
  placed,
  run,
  smoothPath,
  under,
  type Flat,
  type Place,
} from './shapes.ts';

// The seals of the roof as PET 811-010 draws them. The one along the front edge runs on over the
// door glasses to the joint of the frame; behind it each side has a thicker one, and a hollow
// one lies round the foot of the cloth.

// Half as wide again behind the joint, and widest at its foot.
const thick = (share: number) => 1 + 0.12 * smooth(0.52, 0.6, share) + 0.34 * smooth(0.68, 0.96, share);
const sideSection =
  (grown = 0) =>
  (width: number, share: number): Flat[] => {
    const t = thick(share),
      g = grown;
    return [
      [0.003, -0.0104 + g],
      [0.0058 * t, -0.0086 + g],
      [0.0094 * t + g / 2, -0.0089 + g],
      [0.012 * t + g, -0.0112],
      [0.0129 * t + g, -0.0149 * t],
      [0.0119 * t + g, -0.0186 * t],
      [0.0097 * t + g, -0.0206 * t],
      [0.0101 * t + g, -0.0231 * t],
      [0.0091 * t + g, -0.0263 * t - g / 2],
      [0.0065 * t, -0.0285 * t - g],
      [0.0034, -0.0282 * t - g],
      [0.0028, -0.0238 * t],
    ].map(([a, b]) => [width + a, b]);
  };
// Thin strips hold them to the frame: metres past the strip's lower edge and below its face.
const holder = (width: number, share: number): Flat[] => {
  const t = thick(share);
  return [
    [0.0021, -0.0291 * t],
    [0.0034, -0.0291 * t],
    [0.0006, -0.0291 * t - 0.0082],
    [-0.0008, -0.0291 * t - 0.0082],
  ].map(([a, b]) => [width + a, b]);
};

function sideSeals(parent: THREE.Object3D, rubber: THREE.Material, m: MechanismFinishes) {
  const joint = (stripJoint.upper + stripJoint.lower) / 2,
    parts = [
      { name: 'side-seal-front', from: 0.018, to: joint - 0.004, screws: [0.06, 0.17, 0.28, 0.39, 0.465] },
      { name: 'side-seal-rear', from: joint + 0.004, to: 0.985, screws: [0.53, 0.64, 0.75, 0.86, 0.955] },
    ];
  for (const { name, from, to, screws } of parts) {
    besideStrip(parent, name, [from, to], sideSection(), rubber, 46);
    joined(parent, `${name}-strip`, m.sheet, (pieces) => {
      besideStrip(pieces, '', [from + 0.02, to - 0.006], holder, m.sheet, 40);
      for (const share of screws) {
        const { at: edge, width, across, out } = railAt(share),
          low = 0.0291 * thick(share) + 0.0041;
        bolt(
          pieces,
          edge
            .clone()
            .addScaledVector(across, width + 0.0021)
            .addScaledVector(out, -low),
          across.clone().addScaledVector(out, -0.35),
          0.0029,
          m.zinc,
          { length: 0.004, sides: 18 },
        );
      }
    });
  }
  // The front seal turns into the first of them in a moulded corner.
  const start = railAt(parts[0].from),
    corner = [
      under(0.02, 6.35, 0.0085).at,
      under(0.02, 6.75, 0.0125).at,
      start.at
        .clone()
        .addScaledVector(start.across, start.width + 0.0062)
        .addScaledVector(start.out, -0.0185)
        .add(at(0, 0, 0.004)),
      start.at
        .clone()
        .addScaledVector(start.across, start.width + 0.0072)
        .addScaledVector(start.out, -0.0185)
        .add(at(0, 0, -0.012)),
    ];
  bar(
    parent,
    'side-seal-front-corner',
    placed(smoothPath(corner, 14), start.out),
    (share) => oblong(0.0125, 0.0125 + 0.0075 * smooth(0.2, 0.8, share), 0.0052),
    rubber,
  );
  // The corner piece covers the ends of both at the joint.
  besideStrip(parent, 'side-seal-corner', [joint - 0.0125, joint + 0.0125], sideSection(0.0011), m.moulded, 6);
}

// The strip that holds the front seal under the front edge of the frame, with its screws.
function frontStrip(parent: THREE.Object3D, m: MechanismFinishes) {
  const last = 4.55,
    place = (column: number): Place => under(0.02, column, 0),
    columns = [...run(-last, -0.52, 26), ...run(-0.47, 0.47, 16), ...run(0.52, last, 26)];
  joined(parent, 'front-seal-strip', m.sheet, (pieces) => {
    bar(
      pieces,
      '',
      columns.map(place),
      (share) => {
        // Narrow in the middle, where the latch passes.
        const rear =
          0.0148 - 0.0142 * (1 - smooth(0.36, 0.46, Math.abs(columns[Math.round(share * (columns.length - 1))])));
        return [
          [-0.0068, -0.0128],
          [-0.0068, -0.014],
          [rear, -0.0145 - 0.185 * rear],
          [rear, -0.0133 - 0.185 * rear],
        ];
      },
      m.sheet,
      0.5,
    );
    for (const column of [-4.05, -2.41, -0.9, 0.9, 2.41, 4.05]) {
      const { at: point, across, out } = place(column);
      bolt(
        pieces,
        point.clone().addScaledVector(across, 0.0055).addScaledVector(out, -0.0154),
        out.clone().negate(),
        0.0034,
        m.zinc,
        { length: 0.004, sides: 18 },
      );
    }
  });
}

// How far the inner edge of the cover lies below the foot of the cloth, by its place along the car.
const belowFoot = [
  [-1.05, 0.0025],
  [-1.0234, 0.004],
  [-0.95, 0.006],
  [-0.84, 0.0089],
  [-0.79, 0.0112],
  [-0.73, 0.0115],
];
// Hollow rubber round the foot of the cloth, below the inner edge of the closed cover. It ends
// some way behind the side strips.
function rearSeal(parent: THREE.Object3D, rubber: THREE.Material, m: MechanismFinishes) {
  const left = footLine(80).filter(({ z }) => z < -0.735),
    line = [...left.slice(0, -1).map((point) => mirror(point, -1)), ...[...left].reverse()];
  const section: Flat[] = [
    [0.0004, 0.0136],
    [0.0036, 0.0131],
    [0.0074, 0.0144],
    [0.0098, 0.0176],
    [0.0106, 0.0216],
    [0.0104, 0.0232],
    [0.0092, 0.0239],
    [0.0103, 0.0247],
    [0.0098, 0.0284],
    [0.0074, 0.0322],
    [0.0036, 0.0344],
    [0.0004, 0.0347],
  ];
  // Across leads down, out leads away from the cloth.
  const places = placed(line, at(0, 1, 0)).map(({ at: point, across }, i) => {
    const out = across.clone().setY(0).normalize();
    if (out.x * line[i].x + out.z * (line[i].z + 0.6) < 0) out.negate();
    return { at: point.clone().add(at(0, -profile(belowFoot, point.z), 0)), across: at(0, -1, 0), out };
  });
  const turned = section.map(([out, down]): Flat => [down, out]);
  bar(parent, 'rear-seal', places, turned, rubber, 0.8);
  // It is hollow, which its cut ends show.
  const hollow = turned.map(([down, out]): Flat => [0.024 + (down - 0.024) * 0.66, 0.0052 + (out - 0.0052) * 0.6]);
  for (const end of [0, places.length - 1]) {
    const next = places[end ? end - 1 : 1],
      away = places[end].at.clone().sub(next.at).normalize();
    const beyond = { ...places[end], at: places[end].at.clone().addScaledVector(away, 0.0003) };
    bar(parent, 'rear-seal-opening', [next, beyond], hollow, m.dark, 0.8);
  }
}

/** All seals of the roof itself. */
export function roofSeals(parent: THREE.Object3D, finishes: Pick<RoofFinishes, 'seal'>, m: MechanismFinishes) {
  const root = group('roof-frame-seals', parent);
  frontSeal(root, finishes.seal);
  frontStrip(root, m);
  pair(root, 'side-seals', (side) => sideSeals(side, finishes.seal, m));
  rearSeal(root, finishes.seal, m);
}
