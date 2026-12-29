import type { Vector3Tuple } from 'three';
import photos from './photo-cameras.json';

export interface Camera {
  position: Vector3Tuple;
  target: Vector3Tuple;
  // Vertical field of view in degrees. Without `photo` it belongs to a 3:2 view.
  fov?: number;
  roll?: number;
  // A photograph that shows the car from exactly this camera.
  photo?: Photograph;
}
export interface Photograph {
  file: string;
  // Width and height in the pixels that a crop is given in.
  size: [number, number];
  source: string;
}
export interface View {
  id: string;
  title: string;
  camera?: Camera;
  // Frames the whole model from this direction when there is no fixed camera.
  direction?: Vector3Tuple;
  fov?: number;
}

const fixed = (
  id: string,
  title: string,
  [px, py, pz, tx, ty, tz, fov]: [number, number, number, number, number, number, number?],
): View => ({ id, title, camera: { position: [px, py, pz], target: [tx, ty, tz], fov } });

export const carViews: View[] = [
  { id: 'book', title: 'As in the book', direction: [1.05, 0.7, 1.45], fov: 36 },
  fixed('front', 'Front', [-3.4, 2.2, 4.4, 0, 0.57, 0]),
  fixed('front-left', 'Front left', [3.2, 1.35, 4.5, 0, 0.5, 0]),
  fixed('rear', 'Rear', [3.4, 2.2, -4.4, 0, 0.57, -0.1]),
  fixed('rear-right', 'Rear right', [-3.6, 1.35, -4.4, 0, 0.5, -0.1]),
  fixed('side', 'Side', [-14, 0.75, 0, 0, 0.6, 0, 19]),
  fixed('head-on', 'Head on', [0, 0.9, 14, 0, 0.62, 0, 9.5]),
  fixed('tail-on', 'Tail on', [0, 0.9, -14, 0, 0.62, 0, 9.5]),
  fixed('top', 'Top', [0, 14, 0.01, 0, 0.5, 0, 20]),
  fixed('cabin', 'Cabin', [-1.8, 2, 1.3, 0, 0.73, -0.05]),
  fixed('driver', 'Driver', [0.36, 1.22, -0.55, 0.28, 0.82, 0.6, 58]),
  fixed('seats', 'Seats', [0.2, 1.75, 0.95, 0, 0.75, -0.45, 40]),
  fixed('headlamp', 'Headlamp', [1.6, 1.2, 3.3, 0.62, 0.62, 1.75, 22]),
  fixed('nose', 'Nose', [0.9, 0.6, 4.2, 0.2, 0.42, 2, 30]),
  fixed('tail-lamp', 'Tail lamp', [1.8, 1.1, -3.4, 0.62, 0.7, -1.8, 22]),
  fixed('bumper', 'Rear bumper', [0.3, 0.8, -4.2, 0.2, 0.5, -2, 30]),
  fixed('deck', 'Rear deck', [0.6, 2, -2.9, 0, 0.9, -1.1, 30]),
  fixed('door', 'Door', [3.2, 1.1, -1.2, 0.85, 0.6, -0.3, 32]),
  fixed('wheel', 'Wheel', [2.6, 0.5, 1.6, 0.8, 0.33, 1.2, 24]),
];

export const modelViews: View[] = [
  { id: 'three-quarter', title: 'Three-quarter', direction: [-0.55, 0.45, 0.7] },
  { id: 'opposite', title: 'Opposite', direction: [0.6, 0.4, -0.7] },
  { id: 'front', title: 'Front', direction: [0, 0.05, 1] },
  { id: 'back', title: 'Back', direction: [0, 0.05, -1] },
  { id: 'left', title: 'Left', direction: [1, 0.05, 0] },
  { id: 'right', title: 'Right', direction: [-1, 0.05, 0] },
  { id: 'top', title: 'Top', direction: [0, 1, 0.001] },
];

// Photographs stay out of the repository. A calibrated view appears for each
// file that is present, such as references/0706.jpg.
const files = import.meta.glob<string>('./references/*.jpg', { eager: true, query: '?url', import: 'default' });
interface Gallery {
  source: string;
  cameras: Record<
    string,
    { title: string; size: number[] } & Record<'position' | 'target', number[]> & Record<'roll' | 'fov', number>
  >;
}
const photographs = ({ source, cameras }: Gallery): View[] =>
  Object.entries(cameras).flatMap(([id, { title, size, position, target, roll, fov }]) => {
    const file = files[`./references/${id}.jpg`];
    if (!file) return [];
    const photo = { file, size: size as [number, number], source };
    const camera = { position: position as Vector3Tuple, target: target as Vector3Tuple, roll, fov, photo };
    return [{ id: `photo-${id}`, title, camera }];
  });
export const openCarPhotos = photographs(photos.open);
export const closedRoofPhotos = photographs(photos.closed);
