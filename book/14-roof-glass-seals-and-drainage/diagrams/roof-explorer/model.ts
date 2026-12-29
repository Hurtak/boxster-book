import { assembly, group, part } from '../../../../interactive/three/component-geometry.ts';
import type { ExplorerConfig } from '../../../../interactive/types';

import { rearWindow, roofCloth, roofFinishes, sideStrips } from '../../../../interactive/models/boxster/roof.ts';
import { palette } from '../../../../interactive/models/boxster/surfaces.ts';
import { windscreenFrame, windscreenPoint } from '../../../../interactive/models/boxster/windscreen.ts';
import { drainage } from './drains.ts';
import { motorAndShafts, sideDrives } from './drive.ts';
import { mechanismFinishes } from './finishes.ts';
import { foldingFrame } from './frame.ts';
import { clothSkirt, headlining, rearLining } from './lining.ts';
import { roofSeals } from './seals.ts';
import { coverUnderside, leafCovers, openingSeal, plainCover, stowageWell } from './well.ts';

export const config: ExplorerConfig = {
  id: 'roof-explorer',
  title: 'From the car to the folding roof',
  location:
    'The ordinary 2010 2.9 roof spans the cabin. Its drive, side linkages and stowage well sit behind the occupants, ahead of the rear boot.',
  overview:
    'The manual front latch and centring journals meet the fixed header. Frame members support cloth and rigid heated glass; one motor drives both side gearboxes. Separate seals limit entry, while filtered side pans collect runoff.',
  assembled:
    'The roof is closed: its frame spans the cabin under the cloth, the glass sits in the rear panel, and the drive waits on both sides of the empty stowage well. The separate opening diagram explains their movement.',
  exploded:
    'The cloth, frame, glass, seals, drive and collection areas separate for identification. This is a spatial breakdown, not a roof-opening position or a removal sequence. The rear glass remains one rigid pane.',
  focus: 'roof-frame',
  hideCarParts: ['windscreen-frame', 'folded-soft-top', 'roof-well-floor'],
  // The painted cover with its trim and seal is the car's own, so that it meets the body exactly.
  reuseCarParts: {
    'roof-cover-panel': [
      'roof-compartment-cover',
      'roof-cover-trim-seam',
      'roof-cover-lip',
      'roof-cover-trim',
      'roof-seal-lip',
    ],
  },
  direction: [1.25, 0.9, 1.45],
  note: 'Ordinary powered roof, not the Spyder sunshield. Outline, seams, latch and visible linkage follow photographs of 987.2 roofs and Porsche’s parts drawings. Hidden sections, exact pivots, drain routes and all separations are illustrative. The glass does not fold.',
  connections: [
    {
      from: 'header',
      to: 'roof-frame',
      label: 'Manual front latch retains the roof against the header',
      kind: 'mechanical',
    },
    {
      from: 'roof-frame',
      to: 'covering',
      label: 'Frame and bows establish the cloth enclosure shape',
      kind: 'structure',
    },
    {
      from: 'covering',
      to: 'rear-glass',
      label: 'The rear aperture holds a rigid heated glass pane',
      kind: 'structure',
    },
    {
      from: 'motor-shafts',
      to: 'side-drives',
      label: 'Two flexible shafts carry rotation to left and right gearboxes',
      kind: 'mechanical',
    },
    {
      from: 'side-drives',
      to: 'roof-frame',
      label: 'Levers and articulated rods move the folding frame',
      kind: 'mechanical',
    },
    {
      from: 'side-drives',
      to: 'cover-well',
      label: 'Side guide arms and rods coordinate the compartment cover',
      kind: 'mechanical',
    },
    {
      from: 'covering',
      to: 'drainage',
      label: 'Runoff reaching the wet collection areas can drain outside',
      kind: 'fluid',
    },
    {
      from: 'cover-well',
      to: 'drainage',
      label: 'Collection components manage water around the roof compartment',
      kind: 'fluid',
    },
    {
      from: 'roof-frame',
      to: 'roof-seals',
      label: 'Retaining strips hold the separate roof seals against the frame',
      kind: 'structure',
    },
    {
      from: 'cover-well',
      to: 'roof-seals',
      label: 'The compartment has a separate perimeter seal and drainage hoses',
      kind: 'structure',
    },
  ],
};

export function createAssembly() {
  const root = assembly('ordinary-roof-assembly'),
    roof = roofFinishes(),
    works = mechanismFinishes(),
    paint = palette();
  const headerTop = windscreenPoint(0.5, 1);
  const atHeader = (x: number, y: number, z: number): [number, number, number] => [
    x,
    headerTop[1] + y,
    headerTop[2] + z,
  ];
  const header = part(
    root,
    'header',
    'Windscreen header',
    [0, 0, 0],
    [0, 0.1, 0.4],
    'The fixed frame of the windscreen, shown without its glass. A slot in the middle of its top rail receives the roof’s hook, and a pocket on each side receives a centring journal. The front seal of the roof lands on the ribbed black moulding along the rear edge.',
    atHeader(0, -0.015, 0),
  );
  windscreenFrame(header, paint);

  const frame = part(
    root,
    'roof-frame',
    'Frame and front latch',
    [0, 0, 0],
    [0, 0.3, 0],
    'Jointed side members and cross bows carry the cloth. Tension wires guide its edges; they do not rotate like the motor’s drive shafts. The front section brings the hand latch and a centring journal on each side with it: the journals locate the roof on the fixed header and the small hook retains it. Hidden sections and exact pivots are approximate.',
    // Under the bow, and below in the lining: a connection line right under the cloth would show through it.
    [0.36, 1.219, -0.518],
  );
  foldingFrame(frame, works);
  sideStrips(frame, roof);

  const covering = part(
    root,
    'covering',
    'Fabric and lining',
    [0, 0, 0],
    [0, 0.68, 0.04],
    'The outer cloth has a middle panel round the rear window and a panel on each side, sewn together from the front corners to the foot. The headliner below it is a separate part.',
    [0.135, 1.26, -0.385],
  );
  roofCloth(covering, roof);
  clothSkirt(covering, roof.sides);
  headlining(covering, { ...works, stud: works.coated });
  rearLining(covering, { ...works, rail: works.coated });

  const glass = part(
    root,
    'rear-glass',
    'Rigid heated rear glass',
    [0, 0, 0],
    [0, 0.42, -0.76],
    'The rear window stays one rigid pane while the roof folds round it. Fine heating lines cross the glass between a conductor strip and plug at each end. Their separate loom works independently of the roof motor; its route behind the lining is not shown in full.',
    [0.3, 1.067, -0.884],
  );
  rearWindow(glass, roof);

  const motor = part(
    root,
    'motor-shafts',
    'Motor and two shafts',
    [0, 0, 0],
    [0, -0.25, -0.15],
    'One reversible electric motor supplies both sides. A flexible shaft leads from each of its ends to the gearbox on that side. The shafts transmit rotation; they are not pull cables. Their curves show the connection rather than the exact installed route.',
    [0, 0.8, -1.186],
  );
  motorAndShafts(motor, works);

  const drives = part(
    root,
    'side-drives',
    'Side gearboxes and rods',
    [0, 0, 0],
    [0, -0.14, 0.12],
    'Each gearbox slows the shaft’s rotation and turns a lever. A slotted rod with a white ball socket moves the folding frame; a heavier rod turns the hinge lever of the compartment cover, whose long guide arm slides in a rail. Both sides must stay in step. The pivots are not setting positions.',
    [0.57, 0.783, -0.775],
  );
  sideDrives(drives, works, paint.paint);

  const well = part(
    root,
    'cover-well',
    'Cover and stowage well',
    [0, 0, 0],
    [0, 0.03, -0.54],
    'The painted cover rises to let the roof into the well behind the occupants, then closes over it. It is separate from the rear boot lid. A carpeted cover over the engine forms part of the floor. The well is empty here because the roof is closed.',
    [0, 0.96, -1.18],
  );
  stowageWell(well, works, works.primer);
  plainCover(group('roof-cover-panel', well), paint.paint);
  coverUnderside(well, works, paint.shadedPaint);
  leafCovers(well, works);

  const drains = part(
    root,
    'drainage',
    'Side pans and drains',
    [0, 0, 0],
    [0, -0.32, 0.05],
    'On each side a moulded drip pan catches runoff and passes it through a filter into a drain pipe. The filters intercept debris but still need inspection and cleaning. A drain plate beside the drive and a hose from the compartment seal are separate parts. The lower routes are illustrative.',
    [0.66, 0.6875, -0.85],
  );
  drainage(drains, works);

  const seals = part(
    root,
    'roof-seals',
    'Roof and compartment seals',
    [0, 0, 0],
    [0, 0.48, 0.14],
    'One seal runs across the front and back over the door glasses, others down the rear pillars and round the back of the roof. Screwed strips retain them. The stowage well has its own seal on the body. The sections are drawn from photographs, not measured, and are no guide to adjustment.',
    [0.599, 1.17, -0.169],
  );
  roofSeals(seals, roof, works);
  openingSeal(seals, roof.seal, works);
  return root;
}
