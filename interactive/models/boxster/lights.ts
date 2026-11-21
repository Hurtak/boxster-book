import * as THREE from 'three';
import { group, mesh } from '../geometry.ts';
import type { ShellSurface, SurfaceFrame } from './shell';
import { frame, sdf } from './shell.ts';
import type { Palette } from './surfaces';
import { ellipsoid, line3, patch } from './surfaces.ts';

// 987.2 headlamp: a smooth, convex tilted Porsche egg-oval following the sloping wing.
export function headlampFrame(surface: ShellSurface, side: number) {
  const normal = new THREE.Vector3(side * 0.12, 0.66, 0.74).normalize();
  const hit = surface.requireHit([side * 0.625, 0.68, 1.78], normal.clone().negate().toArray());
  return frame(hit.point.toArray(), normal.toArray());
}

const LAMP_CENTRE_A = 0.028;
const LAMP_CENTRE_B = -0.004;

function lampPoints(side: number) {
  // Smooth, strictly convex tilted egg-oval matching the 987.2 headlamp from
  // head-on, three-quarter and top-down views: fuller upper-outer arc around
  // the main projector, rounder lower-inboard nose parallel to the bonnet seam.
  const major = 0.19;
  const minor = 0.12;
  const tilt = (54 * Math.PI) / 180;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const count = 28;
  const points: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    // Pure smooth egg-oval: fuller upper-outer arc around the main projector,
    // smoothly rounded lower-inboard nose parallel to the bonnet seam.
    const widthScale = 1 + 0.12 * ct;
    const u = major * ct;
    const v = minor * st * widthScale;
    const a = LAMP_CENTRE_A + u * cosT - v * sinT;
    const b = LAMP_CENTRE_B + u * sinT + v * cosT;
    points.push([side * a, b]);
  }
  return points;
}
export const headlampOutline = (side: number) => sdf.polygon(lampPoints(side), 128);

function lampBoundary(side: number) {
  return new THREE.CatmullRomCurve3(
    lampPoints(side).map(([a, b]) => new THREE.Vector3(a, b, 0)),
    true,
    'centripetal',
  )
    .getPoints(128)
    .slice(0, -1);
}

function headlampCover(parent: THREE.Object3D, p: Palette, f: SurfaceFrame, side: number, surface: ShellSurface) {
  // Use the same sampled outline as the shell cutout. Both surfaces meet the
  // same wing; only the interior of the clear cover rises above it.
  const ring = lampBoundary(side);
  if (side < 0) ring.reverse();
  const rings = 16,
    count = ring.length;
  const ca = side * LAMP_CENTRE_A;
  const cb = LAMP_CENTRE_B;
  const positions: number[] = [];
  const project = (a: number, b: number, lift: number) =>
    surface.requireHit(f.from(a, b, 0.3).toArray(), f.n.clone().negate().toArray()).point.addScaledVector(f.n, lift);
  const centre = project(ca, cb, 0.0085);
  positions.push(...centre.toArray());
  for (let r = 1; r <= rings; r++) {
    const radius = r / rings;
    for (const point of ring) {
      const lift = 0.0015 + 0.007 * (1 - radius * radius) ** 2;
      positions.push(...project(ca + (point.x - ca) * radius, cb + (point.y - cb) * radius, lift).toArray());
    }
  }
  const frontCount = positions.length / 3;
  for (let i = 0; i < frontCount; i++) {
    positions.push(
      ...new THREE.Vector3()
        .fromArray(positions, i * 3)
        .addScaledVector(f.n, -0.0035)
        .toArray(),
    );
  }
  const index = (r: number, i: number) => 1 + (r - 1) * count + (i % count);
  const triangles: number[] = [];
  for (let i = 0; i < count; i++) triangles.push(0, index(1, i), index(1, i + 1));
  for (let r = 1; r < rings; r++) {
    for (let i = 0; i < count; i++) {
      const a = index(r, i),
        b = index(r + 1, i),
        c = index(r + 1, i + 1),
        d = index(r, i + 1);
      triangles.push(a, b, c, a, c, d);
    }
  }
  const frontTriangles = triangles.slice();
  for (let i = 0; i < frontTriangles.length; i += 3) {
    triangles.push(
      frontCount + frontTriangles[i],
      frontCount + frontTriangles[i + 2],
      frontCount + frontTriangles[i + 1],
    );
  }
  for (let i = 0; i < count; i++) {
    const a = index(rings, i),
      b = index(rings, i + 1);
    triangles.push(a, a + frontCount, b + frontCount, a, b + frontCount, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const cover = mesh(parent, geometry, p.headlampGlass);
  cover.name = `headlamp-cover-${side}`;
}

export function headlamp(parent: THREE.Object3D, p: Palette, f: SurfaceFrame, side: number, surface: ShellSurface) {
  headlampCover(parent, p, f, side, surface);
  const root = group(`headlamp-${side}`, parent);
  root.userData.carPart = true;
  const n = f.n.clone();
  const at = (a: number, b: number, depth: number) => f.from(a, b, depth).toArray();
  const ring = lampBoundary(side);
  const inward = n.clone().negate().toArray();
  line3(
    root,
    ring.map(({ x, y }) => surface.on(at(x, y, 0.3), inward, 0.001)),
    0.003,
    p.black,
    true,
  );
  const ca = side * LAMP_CENTRE_A;
  const cb = LAMP_CENTRE_B;
  const reflector = p.silver.clone();
  reflector.color.set('#dce1e6');
  reflector.metalness = 0.86;
  reflector.roughness = 0.15;
  const mask = p.silver.clone();
  mask.color.set('#4c545c');
  mask.metalness = 0.72;
  mask.roughness = 0.26;
  // A continuous satin-gunmetal inner surround follows the oval cover, letting
  // the bright chrome reflector bowls read with crisp optical contrast.
  patch(
    root,
    `headlamp-surround-${side}`,
    (u, v) => {
      const point = ring[Math.round(u * ring.length) % ring.length];
      const radius = 0.985 - 0.12 * v;
      const hit = surface.requireHit(at(ca + (point.x - ca) * radius, cb + (point.y - cb) * radius, 0.3), inward);
      return hit.point.addScaledVector(n, -0.006 - 0.036 * v ** 2).toArray();
    },
    ring.length,
    5,
    mask,
  );
  line3(
    root,
    ring.map(({ x, y }) => surface.on(at(ca + (x - ca) * 0.955, cb + (y - cb) * 0.955, 0.3), inward, -0.008)),
    0.0022,
    p.chrome,
    true,
  );
  const lamps = [
    [0.082, 0.088, 0.058, true],
    [-0.036, -0.074, 0.044, false],
  ] as const;
  for (const [a, b, radius, main] of lamps) {
    const hit = surface.requireHit(at(side * a, b, 0.3), inward);
    const point = hit.point
      .clone()
      .add(new THREE.Vector3(0, main ? -0.022 : -0.018, -0.012))
      .addScaledVector(n, -0.048)
      .toArray();
    const unit = group(`${main ? 'projector' : 'high-beam-reflector'}-${side}`, root, point);
    // The optics aim along the road; only the outer cover follows the wing.
    unit.lookAt(new THREE.Vector3(...point).add(new THREE.Vector3(side * 0.025, -0.005, 1)));
    // Reflector bowls flare behind the round optical units, rather than
    // leaving bare rings standing in a deep, featureless cavity.
    const bowl = [
      [0.8, 0.006],
      [0.9, -0.02],
      [1.03, -0.043],
      [1.22, -0.032],
      [1.27, -0.008],
      [1.28, 0.007],
    ].map(([r, z]) => new THREE.Vector2(radius * r, z));
    mesh(unit, new THREE.LatheGeometry(bowl, 64), reflector, [0, -0.013, -0.022], [Math.PI / 2, 0, 0]).name =
      `headlamp-reflector-${main ? 'main' : 'high'}-${side}`;
    mesh(unit, new THREE.TorusGeometry(radius, 0.0055, 8, 48), p.chrome, [0, 0, 0.012]);
    mesh(unit, new THREE.CircleGeometry(radius * 0.92, 48), p.black, [0, 0, 0.004]);
    mesh(
      unit,
      new THREE.RingGeometry(radius * (main ? 0.6 : 0.56), radius * 0.92, 48),
      main ? reflector : p.chrome,
      [0, 0, 0.007],
    );
    mesh(unit, new THREE.TorusGeometry(radius * (main ? 0.61 : 0.57), 0.0024, 8, 48), p.chrome, [0, 0, 0.0095]);
    const glass = new THREE.MeshPhysicalMaterial({
      color: main ? '#1e2c34' : '#b7c2ca',
      metalness: main ? 0.14 : 0.78,
      roughness: 0.05,
      clearcoat: 1,
    });
    ellipsoid(unit, [radius * 0.58, radius * 0.58, radius * (main ? 0.2 : 0.13)], glass, [0, 0, 0.01]).name =
      `headlamp-optic-${main ? 'main' : 'high'}-${side}`;
    if (!main)
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        line3(
          unit,
          [
            [Math.cos(a) * radius * 0.58, Math.sin(a) * radius * 0.58, 0.008],
            [Math.cos(a) * radius * 0.9, Math.sin(a) * radius * 0.9, 0.006],
          ],
          0.0012,
          p.chrome,
        );
      }
  }
  const indicatorPoint = (u: number, v: number) =>
    surface.on(at(side * (0.046 + u), -0.086 + v + 0.14 * u, 0.3), inward, -0.026);
  const panel = new THREE.PlaneGeometry(0.06, 0.019, 12, 4);
  const vertices = panel.getAttribute('position');
  for (let i = 0; i < vertices.count; i++)
    vertices.setXYZ(i, ...(indicatorPoint(vertices.getX(i), vertices.getY(i)) as [number, number, number]));
  panel.computeVertexNormals();
  mesh(root, panel, reflector).name = `headlamp-indicator-${side}`;
  // Fine flutes in the rectangular lower indicator field, behind the cover.
  for (let i = 0; i <= 12; i++) {
    const u = -0.028 + (i / 12) * 0.056;
    line3(
      root,
      [-0.008, 0, 0.008].map((v) => indicatorPoint(u, v)),
      0.00065,
      p.chrome,
    );
  }
  return root;
}

const mirrored = (side: number, points: number[][]) => points.map(([x, y, z]) => [side * x, y, z]);

// 987.2 tail lamp, traced on the shell from two calibrated rear photographs: a
// tall, blunt inner end beside the rear lid, a top edge along the wing crest
// and a point wrapping onto the flank.
export const tailLampOutline = (side: number) =>
  mirrored(side, [
    [0.5, 0.735, -1.965],
    [0.525, 0.766, -1.895],
    [0.555, 0.787, -1.83],
    [0.6, 0.799, -1.772],
    [0.65, 0.804, -1.727],
    [0.72, 0.798, -1.683],
    [0.785, 0.776, -1.619],
    [0.838, 0.738, -1.552],
    [0.838, 0.716, -1.597],
    [0.833, 0.687, -1.672],
    [0.822, 0.666, -1.752],
    [0.809, 0.66, -1.852],
    [0.778, 0.661, -1.91],
    [0.72, 0.666, -1.955],
    [0.64, 0.673, -1.985],
    [0.57, 0.68, -2.0],
    [0.515, 0.688, -2.003],
    [0.498, 0.706, -1.99],
  ]);

// Clear reversing and indicator band inside a thin red rim along the lower
// edge, narrowing to nothing on the flank.
const bandTop = [
  [0.79, 0.706, -1.8],
  [0.725, 0.716, -1.894],
  [0.62, 0.717, -1.95],
  [0.548, 0.715, -1.976],
  [0.512, 0.713, -1.982],
];
export const tailLampBandOutline = (side: number) =>
  mirrored(side, [
    ...bandTop,
    [0.509, 0.701, -1.99],
    [0.528, 0.695, -1.996],
    [0.57, 0.69, -1.994],
    [0.64, 0.683, -1.979],
    [0.72, 0.676, -1.949],
    [0.775, 0.672, -1.905],
    [0.799, 0.673, -1.85],
    [0.809, 0.687, -1.775],
  ]);

// Darker LED cluster in the upper outer corner of the red lens.
export const tailLampLedOutline = (side: number) =>
  mirrored(side, [
    [0.689, 0.783, -1.779],
    [0.784, 0.77, -1.632],
    [0.811, 0.739, -1.632],
    [0.8, 0.712, -1.76],
    [0.73, 0.725, -1.87],
    [0.697, 0.751, -1.864],
  ]);

// Black rim and a bright divider above the clear band.
export function tailLamp(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const root = group(`tail-lamp-detail-${side}`, parent);
  const n = new THREE.Vector3(side * 0.55, 0.3, -0.8).normalize();
  const project = (point: number[], lift: number) =>
    surface.on(new THREE.Vector3(...point).addScaledVector(n, 0.4).toArray(), n.clone().negate().toArray(), lift);
  const curve = (points: number[][], closed: boolean, count: number) =>
    new THREE.CatmullRomCurve3(
      points.map((point) => new THREE.Vector3(...point)),
      closed,
      'centripetal',
    )
      .getPoints(count)
      .map((point) => point.toArray());
  line3(
    root,
    curve(tailLampOutline(side), true, 140).map((point) => project(point, 0.002)),
    0.0045,
    p.black,
    true,
  );
  line3(
    root,
    curve(mirrored(side, bandTop), false, 60).map((point) => project(point, 0.003)),
    0.0022,
    p.chrome,
  );
  return root;
}
