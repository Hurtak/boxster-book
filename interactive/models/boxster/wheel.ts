import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lathe } from '../geometry.ts';
import { crest } from './badges.ts';
import { satinSilverFinish } from './finishes.ts';

export const wheelBoltCircleRadius = 0.065;

const spokePitch = (Math.PI * 2) / 5;
const halfPitch = spokePitch / 2;
const aroundAxle = [0, 0, -Math.PI / 2];
const flangeHeight = 0.0169; // of the J and H2 contours, above the bead seat
const edgeRoll = 0.0022; // the cast edges are rounded over into every opening
const capRadius = 0.0372;
const wellRadius = 0.0158;

const { clamp, lerp, smoothstep } = THREE.MathUtils;

type Row = readonly number[];

// Straight lines between the rows of a table, whose first column is the input.
function interpolate(table: readonly Row[], y: number) {
  let i = 1;
  while (i < table.length - 1 && y > table[i][0]) i++;
  const [from, to] = [table[i - 1], table[i]];
  const t = clamp((y - from[0]) / (to[0] - from[0]), 0, 1);
  return from.slice(1).map((value, k) => lerp(value, to[k + 1], t));
}

// Two castings with five pairs of ribs, traced from the face-on photographs
// listed in wheel-reference.md and scaled to the rim flange. Everything is in
// metres and is described in one half sector: `y` runs out along the axis of a
// spoke pair, `s` across it.
interface WheelDesign {
  finish: string;
  bead: number; // radius of the bead seat
  wells: number; // angle from the axis of a pair to a bolt well
  rib: readonly Row[]; // y, centre of the raised rib, half the width of its flat crown
  slot: { edge: readonly Row[]; corner: number }; // y, half width; the corners are rounded outside this outline
  // The opening between two pairs: where the straight edge of a spoke would
  // meet s at the axle, and how far it leans towards its own axis.
  window: { side: number; lean: number; inner: number; outer: number };
  bevel?: number; // instead of ending at the rib, the crown reaches to this distance from the window
  step: number; // drop from the lip to the ledge inside it
  rows: readonly number[]; // radii of the mesh, in millimetres
  columns(r: number): number[]; // edge of the slot, both edges of the crown, edge of the window
  steps: readonly number[]; // columns of the mesh up to each of these, and on to the next pair
}

const boxsterS2: WheelDesign = {
  finish: 'Boxster S II silver',
  bead: 0.2286,
  wells: halfPitch,
  rib: [
    [0.04, 0.0116, 0.0071],
    [0.07, 0.0142, 0.0062],
    [0.112, 0.0173, 0.005],
    [0.153, 0.0206, 0.0043],
    [0.194, 0.0238, 0.0037],
    [0.219, 0.0257, 0.0026],
    [0.236, 0.0268, 0.0012],
  ],
  slot: {
    edge: [
      [0.119, 0.0004],
      [0.1938, 0.007],
    ],
    corner: 0.0054,
  },
  window: { side: 0.0362, lean: 0, inner: 0.0965, outer: 0.1985 },
  step: 0,
  rows: [
    ...[37.4, 38.4, 39.8, 41.6, 43.4, 45, 46.6, 48.6, 51.5, 55, 58.5, 62, 65.5, 69, 72.5, 76, 79.5, 83, 87, 92, 97],
    ...[102, 107, 111, 113.4, 115.8, 119, 125, 133, 143, 154, 165, 175, 183, 188.5, 192.5, 195.2, 197.6, 199.8, 202],
    ...[204.2, 206.4, 208.6, 211.5, 215, 218.5, 221.2, 224, 228, 232, 236, 239.6, 241.8, 243.6, 244.8],
  ],
  columns(r) {
    const [centre, half] = interpolate(this.rib, r);
    const slot = clamp(0.0056 + (r - 0.119) * 0.09, 0.0056, 0.0124);
    return [slot, centre - half, centre + half, Math.min(this.window.side, r * 0.47)];
  },
  steps: [2, 3, 3, 5, 9],
};

// The bolts sit at the root of each pair. Below the openings, the outer ribs of
// two neighbouring pairs join in one shoulder that runs in to the centre.
const boxsterIII: WheelDesign = {
  finish: 'Boxster III silver',
  bead: 0.2159,
  wells: 0,
  rib: [
    [0.03, 0.0218, 0.0085],
    [0.05, 0.0363, 0.0115],
    [0.062, 0.0445, 0.0112],
    [0.074, 0.0492, 0.0092],
    [0.086, 0.0482, 0.0072],
    [0.1, 0.0452, 0.0058],
    [0.12, 0.0408, 0.0048],
    [0.14, 0.0366, 0.0042],
    [0.16, 0.0328, 0.0038],
    [0.18, 0.0294, 0.0035],
    [0.2, 0.0268, 0.0031],
    [0.212, 0.0256, 0.0022],
    [0.223, 0.025, 0.0012],
  ],
  slot: {
    edge: [
      [0.1, 0.0025],
      [0.1006, 0.0062],
      [0.1027, 0.0104],
      [0.1064, 0.0146],
      [0.1114, 0.0176],
      [0.1177, 0.0194],
      [0.1252, 0.0198],
      [0.1865, 0.0128],
    ],
    corner: 0.004,
  },
  window: { side: 0.0717, lean: Math.atan(0.167), inner: 0.1103, outer: 0.188 },
  bevel: 0.0066,
  step: 0.009,
  rows: [
    ...[37.4, 38.4, 39.8, 41.6, 43.4, 45, 46.6, 48.6, 51.5, 55, 58.5, 62, 65.5, 69, 72.5, 76, 79.5, 83, 86.5, 90],
    ...[92.5, 94.3, 95.8, 97.3, 98.8, 100.3, 102, 104, 106, 108, 110, 112.5, 115.5, 119, 123, 128, 134, 142, 152],
    ...[162, 171, 177.5, 181.5, 184.5],
    ...[187, 189.3, 191.5, 193.7, 195.9, 198.8, 202.3, 205.8, 208.5, 211.3, 215.3, 219.3, 223.3, 226.9, 229.1, 230.9],
    232.1,
  ],
  columns(r) {
    let y = r;
    for (let i = 0; i < 6; i++) y = Math.sqrt(r * r - Math.min(interpolate(this.rib, y)[0], r * 0.585) ** 2);
    const [centre, half] = interpolate(this.rib, y),
      [slot] = interpolate(this.slot.edge, r);
    const window = Math.min(this.window.side - Math.tan(this.window.lean) * y, r * 0.58);
    const outer = Math.min(centre + half, window - r * 0.02);
    return [Math.min(slot + this.slot.corner, r * 0.3), Math.min(centre - half, outer - r * 0.03), outer, window];
  },
  steps: [6, 3, 3, 5, 9],
};

// The origin is the rim centre plane and +X points outboard, so the offset (ET)
// places the mounting face at +X. The car wears the optional Boxster S II (408)
// summer set; the standard front size belongs to chapter 12.
const fitments = {
  front: { design: boxsterS2, width: 0.2032, offset: 0.057, section: 0.235, sidewall: 0.094 },
  rear: { design: boxsterS2, width: 0.2286, offset: 0.043, section: 0.265, sidewall: 0.106 },
  standardFront: { design: boxsterIII, width: 0.1778, offset: 0.055, section: 0.205, sidewall: 0.11275 },
} as const;

export type Fitment = keyof typeof fitments;
export type RoadWheelAxle = Extract<Fitment, 'front' | 'rear'>;

// Zero on one side, a unit slope on the other, joined by a round of radius `r`.
const ramp = (d: number, r: number) => (Math.sqrt(d * d + r * r) + d) / 2;
const blend = (a: number, b: number, r: number) => (a + b + Math.sqrt((a - b) ** 2 + r * r)) / 2;

// Distances to the three kinds of opening, negative inside each.
function slotDistance({ edge, corner }: WheelDesign['slot'], y: number, s: number) {
  let toSide = Infinity,
    depth = Infinity;
  for (let i = 1; i < edge.length; i++) {
    const [y0, w0] = edge[i - 1],
      [y1, w1] = edge[i];
    const length = Math.hypot(y1 - y0, w1 - w0),
      ty = (y1 - y0) / length,
      ts = (w1 - w0) / length;
    const along = clamp((y - y0) * ty + (s - w0) * ts, 0, length);
    depth = Math.min(depth, (y - y0) * ts - (s - w0) * ty);
    toSide = Math.min(toSide, Math.hypot(y - (y0 + ty * along), s - (w0 + ts * along)));
  }
  const [y0, w0] = edge[0],
    [y1, w1] = edge[edge.length - 1];
  const toEnds = Math.min(Math.hypot(y - y0, Math.max(0, s - w0)), Math.hypot(y - y1, Math.max(0, s - w1)));
  const inside = depth > 0 && y > y0 && y < y1;
  return (inside ? -Math.min(depth, y - y0, y1 - y) : Math.min(toSide, toEnds)) - corner;
}
function windowDistance({ side: foot, lean, inner, outer }: WheelDesign['window'], y: number, s: number) {
  // The two straight sides meet in one large round, half way between the pairs.
  const half = halfPitch + lean;
  const apex = (foot * Math.cos(lean)) / Math.sin(half);
  const round = (inner - apex) / (1 / Math.sin(half) - 1);
  const out = y * Math.cos(halfPitch) + s * Math.sin(halfPitch) - (apex + round / Math.sin(half)),
    across = y * Math.sin(halfPitch) - s * Math.cos(halfPitch);
  const inRound = -out * Math.cos(half) > Math.abs(across) * Math.sin(half);
  const side = inRound ? Math.hypot(out, across) - round : (foot - s) * Math.cos(lean) - y * Math.sin(lean);
  const rim = Math.hypot(y, s) - outer;
  const corner = 0.006,
    a = side + corner,
    b = rim + corner;
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - corner;
}
const wellDistance = (angle: number, y: number, s: number) =>
  Math.hypot(y - wheelBoltCircleRadius * Math.cos(angle), s - wheelBoltCircleRadius * Math.sin(angle)) - wellRadius;

// One tenth of the casting is meshed on a grid whose columns follow the ribs,
// trimmed at the openings, then mirrored and turned into the full face.
function castFace(design: WheelDesign, hub: number, lip: number, mount: number) {
  const edge = design.bead + flangeHeight;
  const crown = (r: number) => {
    const t = clamp((r - 0.05) / (edge - 0.0595), 0, 1);
    // The ribs die away into the lip just before its outer edge.
    return hub + (lip - hub) * (0.45 * t + 0.55 * t * t * (3 - 2 * t)) - 0.55 * ramp(r - (edge - 0.013), 0.003);
  };
  const face = (y: number, s: number) => {
    const r = Math.hypot(y, s);
    const [centre, half] = interpolate(design.rib, y);
    const crest = crown(r);
    const outer = design.bevel ? design.bevel - windowDistance(design.window, y, s) : s - centre - half;
    const spoke = blend(
      crest - 1.35 * ramp(centre - half - s, 0.0026) - 0.95 * ramp(outer, 0.0034),
      crest - 0.0125 - 0.004 * smoothstep(r, 0.08, 0.16),
      0.0035,
    );
    const rim =
      lip -
      0.005 * (Math.hypot(1, (r - (edge - 0.008)) / 0.016) - 1) -
      0.3 * ramp(edge - 0.023 - r, 0.0024) -
      0.42 * ramp(edge - 0.037 - r, 0.0024) -
      design.step * smoothstep(edge - 0.0235 - r, 0, 0.0065) -
      0.8 * ramp(r - (edge - 0.003), 0.002);
    const collar = hub + 0.0012 - 1.1 * ramp(r - 0.0445, 0.0035) - 0.7 * ramp(0.0402 - r, 0.0018);
    return blend(blend(spoke, collar, 0.0022), rim, 0.0065);
  };
  const back = (y: number, s: number) => {
    const r = Math.hypot(y, s);
    return (
      lerp(mount, crown(r) - 0.027, smoothstep(r, 0.082, 0.12)) - 0.004 * smoothstep(r, edge - 0.0755, edge - 0.0455)
    );
  };
  const opening = (y: number, s: number) =>
    Math.min(slotDistance(design.slot, y, s), windowDistance(design.window, y, s), wellDistance(design.wells, y, s)) -
    edgeRoll;
  const gradient = (f: (y: number, s: number) => number, y: number, s: number) => {
    const e = 1e-5;
    return [(f(y + e, s) - f(y - e, s)) / (2 * e), (f(y, s + e) - f(y, s - e)) / (2 * e)];
  };

  const rows = design.rows.map((r) => r / 1000);
  const columns = design.steps.reduce((a, b) => a + b);
  const points: number[][] = [],
    onEdge: boolean[] = [],
    values: number[] = [];
  const put = (y: number, s: number, value: number, edge = false) => {
    values.push(value);
    onEdge.push(edge);
    return points.push([y, s]) - 1;
  };
  for (const r of rows) {
    const knots = [0, ...design.columns(r)].map((s) => Math.asin(s / r));
    knots.push(halfPitch);
    design.steps.forEach((count, k) => {
      for (let i = k ? 1 : 0; i <= count; i++) {
        // Crowd the columns towards the corners of the windows.
        const angle = lerp(knots[k], knots[k + 1], k === 4 ? (i / count) ** 1.5 : i / count);
        put(r * Math.cos(angle), r * Math.sin(angle), 0);
      }
    });
  }
  // Move vertices that nearly touch an opening onto its edge, but keep the two
  // mirror planes straight so neighbouring sectors still meet.
  points.forEach((p, i) => {
    const [y, s] = p,
      column = i % (columns + 1),
      seam = column === 0 || column === columns;
    let value = opening(y, s);
    if (!seam && Math.abs(value) < 0.0006) {
      const [gy, gs] = gradient(opening, y, s);
      p[0] -= gy * value;
      p[1] -= gs * value;
      value = 0;
    }
    values[i] = value;
    onEdge[i] = value === 0;
  });
  const cuts = new Map<string, number>();
  const cut = (a: number, b: number) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    const known = cuts.get(key);
    if (known !== undefined) return known;
    let [lo, hi] = values[a] > 0 ? [a, b].map((i) => points[i]) : [b, a].map((i) => points[i]);
    for (let i = 0; i < 18; i++) {
      const middle = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
      if (opening(middle[0], middle[1]) > 0) lo = middle;
      else hi = middle;
    }
    const made = put(lo[0], lo[1], 0, true);
    cuts.set(key, made);
    return made;
  };
  const triangles: number[][] = [];
  const keep = (a: number, b: number, c: number) => {
    const middle = [0, 1].map((k) => (points[a][k] + points[b][k] + points[c][k]) / 3);
    // A chord of a round opening may pass a hair inside it.
    if (opening(middle[0], middle[1]) > -0.0002) triangles.push([a, b, c]);
  };
  const trim = (corners: number[]) => {
    const kept: number[] = [];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 3];
      if (values[a] >= 0) kept.push(a);
      if (values[a] * values[b] < 0) kept.push(cut(a, b));
    });
    if (kept.length > 2 && corners.some((i) => values[i] > 0))
      for (let i = 1; i < kept.length - 1; i++) keep(kept[0], kept[i], kept[i + 1]);
  };
  for (let row = 0; row < rows.length - 1; row++)
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column,
        b = a + columns + 1;
      const [p, q, r, t] = [a, b, b + 1, a + 1].map((i) => points[i]);
      if (Math.hypot(p[0] - r[0], p[1] - r[1]) < Math.hypot(q[0] - t[0], q[1] - t[1]))
        [
          [a, b, b + 1],
          [a, b + 1, a + 1],
        ].forEach(trim);
      else
        [
          [a, b, a + 1],
          [b, b + 1, a + 1],
        ].forEach(trim);
    }

  // Local vertices are (x outboard, y, s).
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const normal = new THREE.Vector3();
  const vertex = (x: number, y: number, s: number, nx: number, ny: number, ns: number) => {
    normal.set(nx, ny, ns).normalize();
    normals.push(normal.x, normal.y, normal.z);
    return positions.push(x, y, s) / 3 - 1;
  };
  const sheet = (height: typeof face, side: 1 | -1, limit: number) => {
    const placed = new Map<number, number>();
    const at = (i: number) => {
      let made = placed.get(i);
      if (made === undefined) {
        const [y, s] = points[i],
          [gy, gs] = gradient(height, y, s);
        made = vertex(height(y, s), y, s, side, -side * gy, -side * gs);
        placed.set(i, made);
      }
      return made;
    };
    for (const [a, b, c] of triangles) {
      if ([a, b, c].some((i) => Math.hypot(points[i][0], points[i][1]) > limit)) continue;
      if (side > 0) indices.push(at(a), at(b), at(c));
      else indices.push(at(a), at(c), at(b));
    }
  };
  sheet(face, 1, Infinity);
  sheet(back, -1, edge - 0.0215);

  // Roll the surface over each cut edge and run it back through the casting.
  const uses = new Map<string, number>();
  for (const [a, b, c] of triangles)
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ])
      uses.set(p < q ? `${p},${q}` : `${q},${p}`, (uses.get(p < q ? `${p},${q}` : `${q},${p}`) ?? 0) + 1);
  const walls = new Map<number, number[]>();
  const wall = (i: number) => {
    let made = walls.get(i);
    if (!made) {
      const [y, s] = points[i],
        [gy, gs] = gradient(opening, y, s),
        [hy, hs] = gradient(face, y, s),
        top = face(y, s);
      // A bolt well ends on its seat, clear of the mounting face behind it.
      const floor = wellDistance(design.wells, y, s) < 2 * edgeRoll ? mount + 0.009 : back(y, s);
      const inward = (reach: number) => [y - gy * reach, s - gs * reach];
      const slope = -(hy * gy + hs * gs);
      made = [];
      for (let k = 0; k <= 4; k++) {
        const angle = (k / 4) * (Math.PI / 2);
        const [py, ps] = inward(edgeRoll * Math.sin(angle));
        const x = top + slope * edgeRoll * Math.sin(angle) - edgeRoll * (1 - Math.cos(angle));
        made.push(
          vertex(
            x,
            py,
            ps,
            Math.cos(angle),
            -hy * Math.cos(angle) - gy * Math.sin(angle),
            -hs * Math.cos(angle) - gs * Math.sin(angle),
          ),
        );
      }
      const [py, ps] = inward(edgeRoll);
      made.push(vertex(floor, py, ps, 0, -gy, -gs), vertex(floor, y, s, 0, -gy, -gs));
      walls.set(i, made);
    }
    return made;
  };
  for (const [a, b, c] of triangles)
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      if (!onEdge[p] || !onEdge[q] || uses.get(p < q ? `${p},${q}` : `${q},${p}`) !== 1) continue;
      const from = wall(p),
        to = wall(q);
      for (let k = 0; k < from.length - 1; k++)
        indices.push(from[k], from[k + 1], to[k], to[k], from[k + 1], to[k + 1]);
    }

  const sector = new THREE.BufferGeometry();
  sector.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sector.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  sector.setIndex(indices);
  const mirrored = sector.clone();
  for (const name of ['position', 'normal']) {
    const values = mirrored.getAttribute(name);
    for (let i = 0; i < values.count; i++) values.setZ(i, -values.getZ(i));
  }
  mirrored.setIndex(indices.map((_, i) => indices[i - (i % 3) + [0, 2, 1][i % 3]]));
  const parts = Array.from({ length: 5 }, (_, i) =>
    [sector, mirrored].map((part) => part.clone().rotateX(design.wells + i * spokePitch)),
  ).flat();
  return mergeGeometries(parts);
}

// Moulded sidewalls, a rim protector and four water grooves around the tread.
function tyreProfile(bead: number, radius: number, halfWidth: number, rimHalfWidth: number) {
  const height = radius - bead;
  const side = [
    [bead + 0.002, rimHalfWidth - 0.004],
    [bead + 0.011, rimHalfWidth + 0.0045],
    [bead + flangeHeight + 0.0005, rimHalfWidth + 0.0075],
    [bead + height * 0.23, rimHalfWidth + 0.0125],
    [bead + height * 0.27, rimHalfWidth + 0.0135],
    [bead + height * 0.29, rimHalfWidth + 0.0118],
    [bead + height * 0.42, halfWidth - 0.0022],
    [bead + height * 0.44, halfWidth - 0.0008],
    [bead + height * 0.53, halfWidth],
    [bead + height * 0.66, halfWidth - 0.0016],
    [bead + height * 0.68, halfWidth - 0.0032],
    [bead + height * 0.79, halfWidth * 0.945],
    [bead + height * 0.88, halfWidth * 0.885],
    [radius - 0.0062, halfWidth * 0.825],
    [radius - 0.0034, halfWidth * 0.77],
    [radius - 0.002, halfWidth * 0.68],
  ];
  const crown = (x: number) => radius - 0.0024 * (x / halfWidth) ** 2;
  const tread: number[][] = [];
  for (const [fraction, width] of [
    [0.49, 0.0045],
    [0.165, 0.0052],
  ]) {
    const x = halfWidth * fraction;
    tread.push(
      [crown(x + width + 0.001), x + width + 0.001],
      [crown(x) - 0.001, x + width],
      [crown(x) - 0.0068, x + width - 0.0012],
      [crown(x) - 0.0068, x - width + 0.0012],
      [crown(x) - 0.001, x - width],
      [crown(x - width - 0.001), x - width - 0.001],
    );
  }
  const half = [...side, ...tread];
  return [...half.map(([r, x]) => [r, -x]), ...[...half].reverse()];
}

// The liner of a loose tyre, back from one bead to the other.
function linerProfile(bead: number, radius: number, halfWidth: number, rimHalfWidth: number) {
  const height = radius - bead;
  const half = [
    [bead - 0.0004, rimHalfWidth - 0.007],
    [bead, rimHalfWidth - 0.0175],
    [bead + 0.0035, rimHalfWidth - 0.0185],
    [bead + 0.013, rimHalfWidth - 0.0095],
    [bead + height * 0.27, rimHalfWidth + 0.0015],
    [bead + height * 0.42, halfWidth - 0.01],
    [bead + height * 0.56, halfWidth - 0.0085],
    [bead + height * 0.7, halfWidth * 0.945 - 0.0075],
    [bead + height * 0.81, halfWidth * 0.86 - 0.006],
    [radius - 0.0145, halfWidth * 0.7],
    [radius - 0.0125, halfWidth * 0.45],
    [radius - 0.012, 0],
  ];
  return [
    ...half,
    ...half
      .slice(0, -1)
      .map(([r, x]) => [r, -x])
      .reverse(),
  ];
}

// The barrel returns along its inside wall and ends under the cast lip.
function rimProfile(bead: number, halfWidth: number) {
  const lip = halfWidth + 0.009;
  const edge = bead + flangeHeight;
  const profile = [
    [edge - 0.0003, lip - 0.0052],
    [edge, lip - 0.007],
    [edge - 0.0012, halfWidth + 0.0002],
    [bead + 0.004, halfWidth - 0.002],
    [bead, halfWidth - 0.007],
    [bead, halfWidth - 0.026],
    [bead - 0.0066, halfWidth - 0.046],
    [bead - 0.0066, -halfWidth + 0.038],
    [bead, -halfWidth + 0.023],
    [bead, -halfWidth + 0.007],
    [bead + 0.004, -halfWidth + 0.002],
    [edge - 0.0012, -halfWidth - 0.0002],
    [edge, -lip + 0.004],
    [edge - 0.0015, -lip + 0.0005],
    [edge - 0.005, -lip],
    [bead + 0.0074, -lip + 0.003],
    [bead - 0.0026, -halfWidth + 0.007],
    [bead - 0.0076, -halfWidth + 0.023],
    [bead - 0.0126, -halfWidth + 0.04],
    [bead - 0.0131, halfWidth - 0.05],
    [bead - 0.0111, halfWidth - 0.022],
  ];
  return profile.reverse();
}

const adder =
  (root: THREE.Object3D) =>
  (geometry: THREE.BufferGeometry, material: THREE.Material, position = [0, 0, 0], rotation = [0, 0, 0]) => {
    const object = new THREE.Mesh(geometry, material);
    object.position.fromArray(position);
    object.rotation.set(rotation[0], rotation[1], rotation[2]);
    root.add(object);
    return object;
  };

const tyreRubber = () => new THREE.MeshStandardMaterial({ name: 'Tyre rubber', color: '#17191b', roughness: 0.82 });

/** The tyre alone. A hollow one also has its liner, for views of a tyre off its rim. */
export function roadTyre(root: THREE.Object3D, fitment: Fitment, rubber = tyreRubber(), hollow = false) {
  const { design, width, section, sidewall } = fitments[fitment];
  const halfWidth = width / 2;
  const tyreHalfWidth = section / 2;
  const radius = design.bead + sidewall;
  const add = adder(root);
  const groove = new THREE.MeshStandardMaterial({
    name: 'Tyre groove',
    color: '#07090a',
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const skin = tyreProfile(design.bead, radius, tyreHalfWidth, halfWidth);
  const liner = hollow ? [...linerProfile(design.bead, radius, tyreHalfWidth, halfWidth), skin[0]] : [];
  const casing = add(lathe([...skin, ...liner], 96), rubber, [0, 0, 0], aroundAxle);
  if (hollow) casing.name = 'hollow-tyre-casing';

  // Swept lateral cuts from the outer water grooves over each tread shoulder.
  const cuts = new THREE.BufferGeometry();
  const tread: number[] = [],
    indices: number[] = [];
  const outline = skin.filter(([r]) => r > radius - 0.016);
  const treadRadius = (x: number) => {
    const next = Math.max(
      1,
      outline.findIndex((point) => point[1] >= x),
    );
    const [[r0, x0], [r1, x1]] = [outline[next - 1], outline[next]];
    return lerp(r0, r1, clamp((x - x0) / (x1 - x0 || 1), 0, 1));
  };
  const spans = [0.55, 0.6, 0.65, 0.68, 0.72, 0.77, 0.8, 0.825, 0.85, 0.88];
  for (let i = 0; i < 72; i++)
    for (const side of [-1, 1]) {
      const angle = ((i + (side > 0 ? 0.5 : 0)) * Math.PI * 2) / 72;
      const first = tread.length / 3;
      spans.forEach((fraction, k) => {
        const sweep = angle + side * (0.055 * fraction + 0.03 * fraction ** 2);
        for (const edge of [-1, 1]) {
          const turn = sweep + edge * 0.004;
          const x = side * tyreHalfWidth * fraction,
            r = treadRadius(x) + 0.0004;
          tread.push(x, Math.cos(turn) * r, Math.sin(turn) * r);
        }
        if (k) {
          const at = first + (k - 1) * 2;
          indices.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
        }
      });
    }
  cuts.setAttribute('position', new THREE.Float32BufferAttribute(tread, 3));
  cuts.setIndex(indices);
  cuts.computeVertexNormals();
  add(cuts, groove);
}

/** The rim with its bolts, crest and valve. */
export function roadRim(
  root: THREE.Object3D,
  fitment: Fitment,
  alloy: THREE.MeshStandardMaterial,
  rubber = tyreRubber(),
) {
  const { design, width, offset } = fitments[fitment];
  const halfWidth = width / 2;
  const add = adder(root);
  const face = alloy.clone();
  face.setValues({ ...satinSilverFinish, name: design.finish });

  const lip = halfWidth + 0.009;
  const hubFace = offset + 0.031;
  add(lathe(rimProfile(design.bead, halfWidth), 80), face, [0, 0, 0], aroundAxle);
  add(castFace(design, hubFace, lip, offset), face);

  // Hexagonal bolts with a spherical collar, seated deep in the five wells.
  const boltMaterial = new THREE.MeshStandardMaterial({
    name: 'Wheel bolt',
    color: '#a4aaaf',
    metalness: 0.75,
    roughness: 0.32,
  });
  const well = new THREE.MeshStandardMaterial({ name: 'Bolt well', color: '#33373b', metalness: 0.4, roughness: 0.6 });
  const hex = [
    [0.0001, 0.0205],
    [0.0062, 0.0205],
    [0.0088, 0.0195],
    [0.0098, 0.018],
    [0.0098, 0.0105],
  ];
  for (let i = 0; i < 5; i++) {
    const angle = i * spokePitch;
    const at = [offset, Math.cos(angle) * wheelBoltCircleRadius, Math.sin(angle) * wheelBoltCircleRadius];
    const head = lathe([...hex].reverse(), 6).toNonIndexed();
    head.computeVertexNormals();
    add(head, boltMaterial, at, [angle, 0, -Math.PI / 2]);
    add(
      lathe(
        [
          [0.0162, 0.009],
          [0.0128, 0.0092],
          [0.0118, 0.0115],
          [0.0092, 0.0125],
          [0.0075, 0.0125],
        ],
        20,
      ),
      well,
      at,
      aroundAxle,
    );
  }

  // The crest cap sits just inside the rounded collar.
  const cap = new THREE.MeshStandardMaterial({ name: 'Wheel cap', color: '#aeb4b9', metalness: 0.6, roughness: 0.34 });
  const capFace = hubFace - 0.0006;
  add(
    lathe(
      [
        [capRadius + 0.003, capFace - 0.005],
        [capRadius + 0.0004, capFace - 0.0045],
        [capRadius, capFace - 0.0012],
        [capRadius - 0.0009, capFace - 0.0002],
        [capRadius - 0.0024, capFace],
        [0.0001, capFace + 0.0002],
      ],
      48,
    ),
    cap,
    [0, 0, 0],
    aroundAxle,
  );
  crest(root, `${root.name}-crest`, 0.051, [capFace + 0.0002, -0.0005, 0]).rotation.y = Math.PI / 2;

  // The valve is opposite a pair of ribs, just inside the lip.
  const valve = design.wells + Math.PI,
    out = design.bead - 0.0226;
  const stem = new THREE.CylinderGeometry(0.0042, 0.0046, 0.017, 14);
  add(stem, rubber, [halfWidth + 0.003, Math.cos(valve) * out, Math.sin(valve) * out], [valve, 0, -Math.PI / 2 - 0.42]);
}

export function roadWheel(
  parent: THREE.Object3D,
  name: string,
  position: readonly number[],
  alloy: THREE.MeshStandardMaterial,
  axle: RoadWheelAxle = 'front',
) {
  const root = new THREE.Group();
  root.name = name;
  root.position.fromArray(position);
  parent.add(root);
  const rubber = tyreRubber();
  roadTyre(root, axle, rubber);
  roadRim(root, axle, alloy, rubber);
  return root;
}
