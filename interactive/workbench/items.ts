import * as THREE from 'three';
import { brakeAssembly } from '../../book/13-brakes-and-stability-systems/diagrams/brake-explorer/model.ts';
import { crest, scriptBadge } from '../models/boxster/badges.ts';
import { exterior } from '../models/boxster/body.ts';
import { cabin } from '../models/boxster/cabin.ts';
import { sportsTailpipe } from '../models/boxster/exhaust.ts';
import { manualGearLever, pdkSelector } from '../models/boxster/gear-levers.ts';
import { registrationPlate } from '../models/boxster/plate.ts';
import { radioUnit } from '../models/boxster/radio.ts';
import { closedRoof } from '../models/boxster/roof.ts';
import { centreWindbreak, rollHoop, seat } from '../models/boxster/seats.ts';
import { steeringWheel } from '../models/boxster/steering.ts';
import { palette, type Palette } from '../models/boxster/surfaces.ts';
import { roadRim, roadTyre } from '../models/boxster/wheel.ts';
import { windscreen } from '../models/boxster/windscreen.ts';
import { group, wheel } from '../models/geometry.ts';
import { ownMaterials } from '../models/own-materials.ts';
import shippedCar from '../models/reference-car.glb';
import { referenceCar } from '../models/reference-car.ts';
import { installAssembly } from '../three/installed-assembly.ts';
import { loadModel } from '../three/scene.ts';
import type { AssemblyModule, ExplorerConfig } from '../types.ts';
import { carViews, closedRoofPhotos, modelViews, openCarPhotos, type View } from './views.ts';

export interface Item {
  id: string;
  title: string;
  views: View[];
  build: (signal: AbortSignal) => THREE.Object3D | Promise<THREE.Object3D>;
  // Chapter assemblies can be exploded and shown in place inside the car.
  assembly?: ExplorerConfig;
  // Looks draw the car itself unlike the parts a chapter is about.
  car?: boolean;
}

/** Builds an entry, and with `inCar` the car around a chapter's assembly. */
export async function construct({ build, assembly: chapter }: Item, inCar: boolean, signal: AbortSignal) {
  const assembly = await build(signal);
  // Some assemblies take parts from the car, so build it even while hidden.
  if (!chapter || !(inCar || chapter.reuseCarParts)) return { model: assembly, assembly };
  const car = referenceCar();
  installAssembly(car, chapter, assembly);
  if (!inCar) return { model: assembly, assembly };
  const model = group('installed');
  // Independent materials let the car fade without touching the assembly.
  model.add(ownMaterials(car), assembly);
  return { model, assembly, car };
}

const car = (id: string, title: string, build: Item['build'], photos = openCarPhotos): Item => ({
  id,
  title,
  views: [...carViews, ...photos],
  build,
  car: true,
});
const part = (id: string, title: string, make: (parent: THREE.Group, p: Palette) => unknown): Item => ({
  id,
  title,
  views: modelViews,
  build: () => {
    const root = group(id);
    make(root, palette());
    return root;
  },
});

const chapters = import.meta.glob<Partial<AssemblyModule>>('../../book/*/diagrams/*/model.ts', { eager: true });
const assemblies = Object.values(chapters).flatMap(({ config, createAssembly }): Item[] =>
  config && createAssembly
    ? [{ id: config.id, title: config.title, views: modelViews, build: createAssembly, assembly: config }]
    : [],
);

export const catalogue: { title: string; items: Item[] }[] = [
  {
    title: 'Car',
    items: [
      car('car', 'Whole car', referenceCar),
      car('body', 'Exterior only', () => {
        const root = group('exterior'),
          p = palette();
        windscreen(exterior(root, p), p);
        return root;
      }),
      car('cabin', 'Cabin only', () => {
        const root = group('cabin');
        cabin(root, palette());
        return root;
      }),
      car(
        'roof-closed',
        'Generated GLB with its roof closed',
        async (signal) => {
          const root = await loadModel(shippedCar, signal);
          for (const name of ['folded-soft-top', 'roof-seal-lip', 'roof-well-floor'])
            root.getObjectByName(name)?.removeFromParent();
          closedRoof(root);
          return root;
        },
        closedRoofPhotos,
      ),
      car('shipped', 'Generated GLB', (signal) => loadModel(shippedCar, signal)),
    ],
  },
  {
    title: 'Parts',
    items: [
      part('wheel-front', 'Front wheel', (root, p) => wheel(root, 'wheel-fl', [0, 0, 0], p.silver, 'front')),
      part('wheel-rear', 'Rear wheel', (root, p) => wheel(root, 'wheel-rl', [0, 0, 0], p.silver, 'rear')),
      part('wheel-standard', 'Standard 17-inch front wheel', (root, p) => {
        roadTyre(root, 'standardFront');
        roadRim(root, 'standardFront', p.silver);
      }),
      part('seat', 'Seat', (root, p) => seat(root, p, 1)),
      part('hoops', 'Hoops and windbreak', (root, p) => {
        for (const side of [-1, 1]) rollHoop(root, p, side);
        centreWindbreak(root, p);
      }),
      part('steering-wheel', 'Steering wheel', steeringWheel),
      part('gear-lever', 'Manual gear lever', manualGearLever),
      part('pdk-selector', 'PDK selector', pdkSelector),
      part('radio', 'Radio', (root, p) => {
        radioUnit(root, {
          metal: p.silver,
          dark: p.key,
          black: p.panel,
          blue: p.display,
          light: p.white,
          gap: p.shadow,
        });
      }),
      part('windscreen', 'Windscreen', windscreen),
      part('sports-tailpipe', 'Sports tailpipe', sportsTailpipe),
      part('plate', 'Registration plate', (root, p) => registrationPlate(root, p, 'plate', [0, 0, 0], 1)),
      part('crest', 'Crest', (root) => crest(root, 'crest', 0.054)),
      part('script', 'Boxster script', (root, p) => scriptBadge(root, p, 0.282)),
    ],
  },
  {
    title: 'Chapter assemblies',
    items: [...assemblies, { id: 'brake-explorer', title: 'Front brake', views: modelViews, build: brakeAssembly }],
  },
];
