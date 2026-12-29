import * as THREE from 'three';
import { group, lathe, mesh, triangulated } from '../geometry.ts';
import {
  fogLampTrace,
  headlampBezelTrace,
  headlampTrace,
  mirrored,
  repeaterTrace,
  tailBandTrace,
  tailLampTrace,
} from './outlines.ts';
import {
  around,
  frame,
  lensEdge,
  rolledEdge,
  sdf,
  sideFrame,
  span,
  traced,
  type EdgeProfile,
  type ShellRegion,
  type ShellSurface,
} from './shell.ts';
import type { Lamp, Palette } from './surfaces';
import { faceted, line3, mappedShape, sheet, tiled } from './surfaces.ts';

type Flat = readonly [number, number];
const vector = ([x, y, z]: readonly number[]) => new THREE.Vector3(x, y, z);

const headlampFrame = (side: number) => frame([side * 0.632, 0.69, 1.73], [side * 0.4, 0.62, 0.675]);
const tailFrame = (side: number) => frame([side * 0.67, 0.73, -1.75], [side * 0.5, 0.55, -0.67]);
const fogFrame = (side: number) => frame([side * 0.57, 0.43, 2.04], [side * 0.5, 0, 0.87]);

export function lampRegions(p: Palette, side: number): ShellRegion[] {
  const head = headlampFrame(side),
    headPoints = mirrored(side, headlampTrace);
  const housing = p.black.clone();
  housing.color.set('#2b3034');
  const tail = tailFrame(side),
    tailPoints = mirrored(side, tailLampTrace),
    tailOutline = sdf.outline(traced(tail, tailPoints)),
    band = sdf.outline(traced(tail, mirrored(side, tailBandTrace)));
  // The tail lamp stands slightly proud of the paint inside its seal.
  const rim = lensEdge(0.007, 0.0028),
    lens: EdgeProfile = { ...rim, depth: (s) => rim.depth(s) - 0.0015 };
  const fog = fogFrame(side),
    fogPoints = mirrored(side, fogLampTrace);
  const markerPoints = mirrored(side, repeaterTrace);
  return [
    {
      // The lamp below supplies the closed cover that fills this opening.
      name: `headlamp-cover-${side}`,
      frame: head,
      sdf: sdf.outline(traced(head, headPoints)),
      bounds: around(headPoints),
      material: null,
      edge: rolledEdge(0.0035, 0.0026),
      recess: { depth: 0.205, walls: p.black, floor: housing },
    },
    {
      name: `tail-lamp-clear-${side}`,
      frame: tail,
      sdf: band,
      bounds: around(tailPoints),
      material: p.tailClear,
      // Flush with the red lens around it.
      inset: { depth: () => lens.depth(-1), slope: () => 0, levels: [] },
      recess: { depth: 0.016, walls: p.red, floor: p.silver },
    },
    {
      name: `tail-lamp-${side}`,
      frame: tail,
      sdf: (a, b) => tailOutline(a, b) + 0.0038,
      bounds: around(tailPoints),
      material: p.red,
      inset: lens,
      recess: { depth: 0.02, walls: p.black, floor: p.tailHousing },
    },
    {
      name: `tail-lamp-seal-${side}`,
      frame: tail,
      sdf: tailOutline,
      bounds: around(tailPoints),
      material: p.rubber,
      edge: rolledEdge(0.0032, 0.0024),
      inset: { depth: () => 0.0024, slope: () => 0, levels: [] },
    },
    {
      name: `front-lamp-${side}`,
      frame: fog,
      sdf: sdf.outline(traced(fog, fogPoints)),
      bounds: around(fogPoints),
      material: p.lens,
      edge: rolledEdge(0.003, 0.0024),
      inset: lensEdge(0.005, 0.002),
      recess: { depth: 0.03, walls: p.black, floor: p.black, direction: [-side * 0.3, 0.1, -1] },
    },
    {
      name: `side-repeater-${side}`,
      frame: sideFrame(side),
      sdf: sdf.outline(repeaterOutline(side, -0.003)),
      bounds: around(markerPoints),
      material: p.lens,
      edge: rolledEdge(0.0025, 0.002),
      inset: { ...lensEdge(0.005, 0.003), depth: (s) => -0.002 + lensEdge(0.005, 0.003).depth(s) },
      recess: { depth: 0.012, walls: p.black, floor: p.silver },
    },
  ];
}

// Distance from a centre to a star-shaped outline, along any angle.
function polar(outline: readonly Flat[], centre: Flat) {
  const angles = outline.map(([a, b]) => Math.atan2(b - centre[1], a - centre[0]));
  return (angle: number) => {
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    let best = 0;
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length;
      const spread = Math.abs(((angles[i] - angle + 5 * Math.PI) % (2 * Math.PI)) - Math.PI);
      if (spread > 0.6) continue;
      const px = outline[i][0] - centre[0],
        py = outline[i][1] - centre[1],
        ex = outline[j][0] - outline[i][0],
        ey = outline[j][1] - outline[i][1];
      const det = ex * dy - ey * dx;
      if (Math.abs(det) < 1e-14) continue;
      const along = (px * -dy + py * dx) / det;
      const reach = (px + along * ex) * dx + (py + along * ey) * dy;
      if (along >= -1e-6 && along <= 1 + 1e-6) best = Math.max(best, reach);
    }
    return best;
  };
}

/*
  987.2 headlamp. One bulging clear cover fills the wing opening. Behind it a
  grey bezel surrounds a silver housing; both light units sit in chrome bowls
  that are cut off obliquely just below the cover.
*/
export function headlamp(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const f = headlampFrame(side);
  const samples = 128;
  const outline = traced(f, mirrored(side, headlampTrace)),
    bezelOutline = traced(f, mirrored(side, headlampBezelTrace));
  const edge = sdf.outline(outline),
    bezelEdge = sdf.outline(bezelOutline);
  const centre: Flat = [side * 0.004, 0.004];
  const outer = polar(outline, centre),
    inner = polar(bezelOutline, centre);
  const angle = (u: number) => side * u * 2 * Math.PI;
  const inward = f.n.clone().negate().toArray();
  // The cover: flush with the wing at its rim, about 13 mm proud in the middle.
  const cover = (a: number, b: number, drop = 0) => {
    const rise = 1 - (1 - THREE.MathUtils.clamp(-edge(a, b) / 0.06, 0, 1)) ** 2.4;
    return surface.requireHit(f.from(a, b).toArray(), inward).point.addScaledVector(f.n, 0.0135 * rise - 0.0016 - drop);
  };

  const rings = 16,
    positions: number[] = [],
    triangles: number[] = [];
  const place = (r: number, i: number) => {
    const theta = angle(i / samples),
      radius = outer(theta) * (1 - (1 - r / rings) ** 1.7);
    return cover(centre[0] + radius * Math.cos(theta), centre[1] + radius * Math.sin(theta));
  };
  positions.push(...place(0, 0).toArray());
  for (let r = 1; r <= rings; r++) for (let i = 0; i < samples; i++) positions.push(...place(r, i).toArray());
  const front = positions.length / 3;
  for (let i = 0; i < front; i++)
    positions.push(
      ...new THREE.Vector3()
        .fromArray(positions, 3 * i)
        .addScaledVector(f.n, -0.0035)
        .toArray(),
    );
  const index = (r: number, i: number) => (r === 0 ? 0 : 1 + (r - 1) * samples + (i % samples));
  const face = (a: number, b: number, c: number) => {
    // Mirrored lamps run the other way around the outline.
    const [q, r] = side > 0 ? [b, c] : [c, b];
    triangles.push(a, q, r, front + a, front + r, front + q);
  };
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < samples; i++) {
      if (r) face(index(r, i), index(r + 1, i), index(r, i + 1));
      face(index(r, i + 1), index(r + 1, i), index(r + 1, i + 1));
    }
  for (let i = 0; i < samples; i++) {
    const a = index(rings, i),
      b = index(rings, i + 1);
    if (side > 0) triangles.push(a, a + front, b + front, a, b + front, b);
    else triangles.push(a, b + front, a + front, a, b, b + front);
  }
  mesh(parent, triangulated(positions, triangles), p.headlampGlass).name = `headlamp-cover-${side}`;

  const root = group(`headlamp-${side}`, parent);
  root.userData.carPart = true;
  const bezel = p.silver.clone();
  bezel.setValues({ name: 'Headlamp bezel', color: '#7c8388', metalness: 0.4, roughness: 0.4 });
  const housing = p.silver.clone();
  housing.setValues({ name: 'Headlamp housing', color: '#434a4f', metalness: 0.5, roughness: 0.34 });
  const bowl = p.chrome.clone();
  bowl.setValues({ name: 'Headlamp reflector', color: '#eef1f3', metalness: 0.92, roughness: 0.13 });
  const ringPoint = (reach: (t: number) => number, u: number, offset: number, drop: number) => {
    const theta = angle(u),
      radius = reach(theta) + offset;
    return cover(centre[0] + radius * Math.cos(theta), centre[1] + radius * Math.sin(theta), drop);
  };
  sheet(
    root,
    `headlamp-surround-${side}`,
    (u, v) => {
      const theta = angle(u),
        radius = THREE.MathUtils.lerp(outer(theta) - 0.001, inner(theta) - 0.001, v);
      return cover(
        centre[0] + radius * Math.cos(theta),
        centre[1] + radius * Math.sin(theta),
        0.0042 + 0.0022 * v,
      ).toArray();
    },
    samples,
    4,
    bezel,
    true,
  );
  const around128 = Array.from({ length: samples }, (_, i) => i / samples);
  line3(
    root,
    around128.map((u) => ringPoint(inner, u, -0.0014, 0.0072).toArray()),
    0.0013,
    p.black,
    true,
  );
  line3(
    root,
    around128.map((u) => ringPoint(inner, u, -0.0042, 0.0072).toArray()),
    0.0011,
    p.chrome,
    true,
  );

  // Housing surface, a little deeper than the bezel, open around both bowls.
  const floorDrop = (a: number, b: number) => 0.009 + 0.012 * THREE.MathUtils.smoothstep(-bezelEdge(a, b), 0, 0.03);
  const floor = (a: number, b: number) => cover(a, b, floorDrop(a, b));
  // Finds the point of a surface lying straight ahead of a position in front view.
  const ahead = (on: (a: number, b: number) => THREE.Vector3, x: number, y: number) => {
    let tx = x,
      ty = y,
      point = new THREE.Vector3(),
      flat: [number, number] = [0, 0];
    for (let i = 0; i < 4; i++) {
      flat = f.to(surface.requireHit([tx, ty, 2], [0, 0, -1]).point);
      point = on(...flat);
      tx += x - point.x;
      ty += y - point.y;
    }
    return { point, flat };
  };
  const holes: Flat[][] = [];
  const units = [
    { name: 'main', x: 0.68, y: 0.713, reach: 0.073, ring: 0.0555, set: 0.002 },
    { name: 'high', x: 0.563, y: 0.65, reach: 0.054, ring: 0.043, set: 0.004 },
  ] as const;
  for (const { name, x: across, y, reach, ring, set } of units) {
    const x = side * across,
      main = name === 'main';
    const count = 72;
    const rim: THREE.Vector3[] = [],
      hole: Flat[] = [];
    let plane = Infinity;
    for (let i = 0; i < count; i++) {
      const c = side * Math.cos((i / count) * 2 * Math.PI),
        s = Math.sin((i / count) * 2 * Math.PI);
      let r = reach as number,
        at = ahead(floor, x + r * c, y + r * s);
      while (bezelEdge(...at.flat) > -0.0055 && r > ring) {
        r -= 0.0008;
        at = ahead(floor, x + r * c, y + r * s);
      }
      rim.push(at.point);
      hole.push(at.flat);
      plane = Math.min(plane, ahead((a, b) => cover(a, b, 0.008), x + ring * c, y + ring * s).point.z);
    }
    holes.push(hole);
    plane -= set;
    const unit = group(`${main ? 'projector' : 'high-beam-reflector'}-${side}`, root, [x, y, plane]);
    const local = (point: THREE.Vector3) => point.clone().sub(unit.position);
    const wall = (u: number, v: number, inside: number, depth: number) => {
      const i = Math.round(u * count) % count,
        c = side * Math.cos(u * 2 * Math.PI),
        s = Math.sin(u * 2 * Math.PI);
      const start = local(rim[i]),
        end = new THREE.Vector3(inside * c, inside * s, depth);
      const knee = new THREE.Vector3(start.x * 0.97, start.y * 0.97, THREE.MathUtils.lerp(end.z, start.z, 0.12));
      const w = 1 - v;
      return start
        .multiplyScalar(w * w)
        .addScaledVector(knee, 2 * w * v)
        .addScaledVector(end, v * v);
    };
    const reflector = main
      ? sheet(unit, '', (u, v) => wall(u, v, ring + 0.0005, -0.002).toArray(), count, 8, bowl, true)
      : faceted(unit, (u, v) => wall(u, v, 0.013, -0.024).toArray(), 24, 6, bowl);
    reflector.name = `headlamp-reflector-${name}-${side}`;
    line3(
      unit,
      rim.map((point) => local(point).toArray()),
      0.0014,
      p.chrome,
      true,
    );
    const turned = (points: number[][], material: THREE.Material) =>
      mesh(unit, lathe(points, 64), material, [0, 0, 0], [Math.PI / 2, 0, 0]);
    if (main) {
      turned(
        [
          [0.0565, -0.002],
          [0.0535, -0.0045],
          [0.0535, -0.014],
        ],
        p.rubber,
      );
      // Satin trim ring, dark step and bright lens holder.
      turned(
        [
          [0.0535, -0.012],
          [0.0528, 0],
          [0.051, 0.0022],
          [0.0482, 0.0022],
          [0.0468, -0.001],
          [0.0462, -0.012],
        ],
        housing,
      );
      turned(
        [
          [0.0465, -0.012],
          [0.042, -0.0065],
          [0.0415, -0.001],
          [0.0398, 0.001],
          [0.038, 0.0005],
          [0.0365, -0.004],
        ],
        p.chrome,
      );
      const dome = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        return new THREE.Vector2(0.037 * Math.sin((t * Math.PI) / 2), -0.004 + 0.0155 * Math.cos((t * Math.PI) / 2));
      });
      const optic = mesh(unit, new THREE.LatheGeometry(dome, 56), p.projectorGlass, [0, 0, 0], [Math.PI / 2, 0, 0]);
      optic.name = `headlamp-optic-main-${side}`;
      optic.userData.lamp = 'head' satisfies Lamp;
    } else {
      const dome = [
        [0, 0.004],
        [0.0045, 0.0035],
        [0.0085, 0.001],
        [0.0105, -0.004],
        [0.0108, -0.014],
        [0.0145, -0.0235],
      ].map(([r, z]) => new THREE.Vector2(r, z));
      mesh(unit, new THREE.LatheGeometry(dome, 32), p.chrome, [0, 0, 0], [Math.PI / 2, 0, 0]).name =
        `headlamp-optic-high-${side}`;
      mesh(unit, new THREE.TorusGeometry(0.0112, 0.0011, 6, 32), p.black, [0, 0, -0.012]);
    }
  }
  mappedShape(
    root,
    `headlamp-housing-${side}`,
    Array.from({ length: 96 }, (_, i) => {
      const theta = angle(i / 96),
        radius = inner(theta) - 0.0015;
      return new THREE.Vector2(centre[0] + radius * Math.cos(theta), centre[1] + radius * Math.sin(theta));
    }),
    holes.map((hole) => hole.map(([a, b]) => new THREE.Vector2(a, b))),
    (a, b) => floor(a, b).toArray(),
    housing,
    { longest: 0.02, step: 0.004 },
  );
  // Fluted direction indicator between the two units, along the lower edge.
  const corners = [
    [0.727, 0.641, 1.758],
    [0.623, 0.64, 1.818],
    [0.62, 0.606, 1.85],
    [0.694, 0.609, 1.809],
  ].map(([x, y, z]) => f.to(new THREE.Vector3(side * x, y, z)));
  faceted(
    root,
    (u, v) => {
      const mix = (i: number) =>
        THREE.MathUtils.lerp(
          THREE.MathUtils.lerp(corners[0][i], corners[1][i], u),
          THREE.MathUtils.lerp(corners[3][i], corners[2][i], u),
          v,
        );
      return cover(mix(0), mix(1), 0.0125 + 0.004 * (Math.round(u * 36) % 2)).toArray();
    },
    36,
    3,
    bowl,
  ).name = `headlamp-indicator-${side}`;
  return root;
}

// LED reflectors and the grooved reversing lamp behind the coloured lenses.
export function tailLamp(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const root = group(`tail-lamp-detail-${side}`, parent);
  const f = tailFrame(side);
  const lamp = traced(f, mirrored(side, tailLampTrace)),
    band = traced(f, mirrored(side, tailBandTrace)),
    inLamp = sdf.outline(lamp),
    inBand = sdf.outline(band);
  const inward = f.n.clone().negate().toArray();
  const below = (a: number, b: number, drop: number) =>
    surface.requireHit(f.from(a, b).toArray(), inward).point.addScaledVector(f.n, -drop);
  // Rows of small faceted reflectors follow the upper edge of the lens.
  const positions: number[] = [];
  const across = lamp.map(([a]) => a),
    first = Math.min(...across),
    width = Math.max(...across) - first;
  const pitch = 0.0098;
  for (let a = first + pitch; a < first + width; a += pitch) {
    const [low, high] = span(lamp, a);
    for (let row = 0; row < 14; row++) {
      const b = high - 0.013 - row * 0.0092;
      if (b < low + 0.012 || inLamp(a, b) > -0.011 || inBand(a, b) < 0.0085) continue;
      const half = pitch * 0.46,
        tall = 0.0041;
      const tip = below(a, b, 0.0075);
      const ring = [
        [-half, -tall],
        [half, -tall],
        [half, tall],
        [-half, tall],
      ].map(([da, db]) => below(a + da, b + db, 0.0145));
      for (let i = 0; i < 4; i++) {
        const [q, r] = side > 0 ? [ring[i], ring[(i + 1) % 4]] : [ring[(i + 1) % 4], ring[i]];
        positions.push(...tip.toArray(), ...q.toArray(), ...r.toArray());
      }
    }
  }
  const leds = mesh(root, triangulated(positions), p.chrome);
  leds.name = `tail-lamp-leds-${side}`;
  leds.userData.lamp = 'tail' satisfies Lamp;
  // Fine grooves run the length of the clear band, inside a plain bright border.
  const ends = band.map(([a]) => a),
    from = Math.min(...ends) + 0.0006,
    to = Math.max(...ends) - 0.0006;
  const border = [
    [0, 0.0014],
    [0.25, 0.0019],
    [0.8, 0.0052],
    [1, 0.007],
  ];
  const wide = 0.006,
    grooves = 7,
    lengths = 60,
    ridge = [0, 0.72, 1, 0.72];
  const rows = [
    ...border.map(([margin, drop]) => ({ margin, along: 0, drop })),
    ...Array.from({ length: 4 * grooves - 1 }, (_, i) => ({
      margin: 1,
      along: (i + 1) / (4 * grooves),
      drop: 0.007 - 0.0012 * ridge[(i + 1) % 4],
    })),
    ...[...border].reverse().map(([margin, drop]) => ({ margin: -margin, along: 1, drop })),
  ];
  const edges = border.map(([margin]) => margin * wide);
  const columns = [
    ...edges.map((inset) => from + inset),
    ...Array.from({ length: lengths - 1 }, (_, i) => THREE.MathUtils.lerp(from + wide, to - wide, (i + 1) / lengths)),
    ...[...edges].reverse().map((inset) => to - inset),
  ];
  sheet(
    root,
    `tail-lamp-reflector-${side}`,
    (u, v) => {
      const a = columns[Math.round(u * (columns.length - 1))],
        [low, high] = span(band, a),
        edge = Math.min(wide, 0.3 * (high - low));
      const { margin, along, drop } = rows[Math.round(v * (rows.length - 1))];
      const b = low + along * (high - low) + edge * (along > 0 && along < 1 ? 1 - 2 * along : margin);
      const closed = THREE.MathUtils.smoothstep(Math.min(a - from, to - a), 0, wide);
      return below(a, b, THREE.MathUtils.lerp(border[0][1], drop, closed)).toArray();
    },
    columns.length - 1,
    rows.length - 1,
    p.chrome,
  );
  return root;
}

// Fog and LED position lamp of the 2009-on bumper under one clear lens. Tall
// flutes surround the bulb, larger facets fill the outer end, a plain bright bar
// runs along the bottom, and a narrow divider sets off the inner section.
export function fogLamp(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const root = group(`lower-light-details-${side}`, parent);
  root.userData.carPart = true;
  const f = fogFrame(side);
  const outline = traced(f, mirrored(side, fogLampTrace));
  const inward = f.n.clone().negate().toArray();
  const below = (a: number, b: number, drop: number) =>
    surface.requireHit(f.from(a, b).toArray(), inward).point.addScaledVector(f.n, -drop);
  const acrossAt = (x: number, y: number, z: number) => f.to(new THREE.Vector3(side * x, y, z))[0];
  const divider = acrossAt(0.482, 0.43, 2.095),
    facets = acrossAt(0.67, 0.43, 1.98),
    bulb = acrossAt(0.592, 0.43, 2.035);
  // The reflector runs into both ends of the lens.
  const reach = outline.map(([a]) => a),
    ends = [Math.min(...reach) + 0.0012, Math.max(...reach) - 0.0012],
    [tip, end] = divider < facets ? ends : [ends[1], ends[0]];
  const bar = 0.0085,
    margin = 0.0022;
  const barAt = (a: number) => {
    const [low, high] = span(outline, a);
    return Math.min(bar, 0.4 * (high - low));
  };
  // The reflector is a trough that deepens towards the bulb.
  const at = (a: number, v: number, relief: number) => {
    const [low, high] = span(outline, a),
      foot = barAt(a),
      tall = high - low - foot - Math.min(margin, 0.2 * foot);
    const hollow = (1 - (2 * v - 1) ** 2) * Math.min(1, tall / 0.05),
      bowl = Math.exp(-(((a - bulb) / 0.05) ** 2));
    return below(a, low + foot + tall * v, 0.0065 + 0.0035 * hollow + 0.008 * bowl + relief).toArray();
  };
  const between = (from: number, to: number, u: number) => THREE.MathUtils.lerp(from, to, u);
  const wave = (t: number) => Math.abs(Math.sin(Math.PI * t));
  // Flutes of uneven depth, so they do not all catch the same light.
  const flutes = 26,
    depths = [0.0034, 0.0022, 0.0029, 0.0017, 0.0032];
  tiled(
    root,
    (u, v) => {
      const flute = Math.min(flutes - 1, Math.floor(u * flutes + 1e-6));
      return at(between(divider, facets, u), v, -depths[flute % depths.length] * wave(u * flutes));
    },
    [flutes, 1],
    [4, 8],
    p.chrome,
  ).name = `rectangular-fog-bowl-${side}`;
  tiled(root, (u, v) => at(between(facets, end, u), v, -0.0026 * wave(4 * u) * wave(2 * v)), [4, 2], [5, 5], p.chrome);
  // The ribs of the inner section lean towards the middle of the car.
  const ribs = 7;
  const position = tiled(
    root,
    (u, v) => {
      const lean = 0.012 * (v - 0.5) * Math.sin(Math.PI * u) * Math.sign(divider - tip);
      return at(between(tip, divider, u) + lean, v, -0.0026 * wave(u * ribs));
    },
    [ribs, 1],
    [4, 4],
    p.chrome,
  );
  position.name = `lower-led-position-${side}`;
  position.userData.lamp = 'day' satisfies Lamp;
  const ledge = [
    [0.0006, 0.0026],
    [0.0014, 0.0032],
    [0.0052, 0.0042],
    [0.006, 0.0062],
    [bar, 0.0066],
    [bar + 0.0004, 0.012],
  ];
  sheet(
    root,
    '',
    (u, v) => {
      const a = between(tip, end, u),
        [height, drop] = ledge[Math.round(v * (ledge.length - 1))];
      return below(a, span(outline, a)[0] + (height * barAt(a)) / bar, drop).toArray();
    },
    60,
    ledge.length - 1,
    p.chrome,
  );
  // Bright border of the lens, just inside its black seal.
  const centre: Flat = [between(tip, end, 0.55), 0];
  const rim = outline.map(([a, b]): Flat => {
    const [low, high] = span(outline, centre[0]),
      middle = (low + high) / 2,
      away = Math.hypot(a - centre[0], 6 * (b - middle));
    return [a - (0.0024 * (a - centre[0])) / away, b - (0.0024 * 6 * (b - middle)) / away];
  });
  line3(
    root,
    rim.map(([a, b]) => below(a, b, 0.0022).toArray()),
    0.0011,
    p.chrome,
    true,
  );
  const [low, high] = span(outline, divider);
  for (const [offset, radius, material] of [
    [0, 0.0016, p.black],
    [Math.sign(end - divider) * 0.0032, 0.0012, p.chrome],
  ] as const)
    line3(
      root,
      [0.03, 0.5, 0.97].map((v) => below(divider + offset, THREE.MathUtils.lerp(low, high, v), 0.0025).toArray()),
      radius,
      material,
    );
  const [bottom, top] = span(outline, bulb);
  const lamp = group('', root, below(bulb, (bottom + top) / 2 + 0.004, 0.012).toArray());
  lamp.lookAt(lamp.position.clone().add(f.n));
  mesh(lamp, new THREE.TorusGeometry(0.0118, 0.0021, 10, 36), p.silver, [0, 0, 0.0025]);
  mesh(
    lamp,
    new THREE.CylinderGeometry(0.0118, 0.0118, 0.012, 36, 1, true),
    p.black,
    [0, 0, -0.004],
    [Math.PI / 2, 0, 0],
  );
  mesh(lamp, new THREE.SphereGeometry(0.0088, 24, 14), p.silver, [0, 0, 0]);
  return root;
}

// Outline of the side repeater in the side frame, drawn in by a margin. Its
// lower front corner is rounded; the others are nearly sharp.
function repeaterOutline(side: number, margin: number) {
  const steps = 6;
  const f = sideFrame(side);
  const corners = mirrored(side, repeaterTrace).map((point) => f.to(vector(point)));
  const outward = (from: Flat, to: Flat): Flat => {
    const length = side * Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
  };
  return corners.flatMap((corner, i) => {
    const before = outward(corners[(i + 3) % 4], corner),
      after = outward(corner, corners[(i + 1) % 4]);
    const radius = Math.max(0.0006, (i === 2 ? 0.008 : 0.001) - margin),
      reach = (radius + margin) / (1 + before[0] * after[0] + before[1] * after[1]);
    const start = Math.atan2(before[1], before[0]),
      sweep = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
    return Array.from({ length: steps + 1 }, (_, k): Flat => {
      const angle = start + (sweep * k) / steps;
      return [
        corner[0] - reach * (before[0] + after[0]) + radius * Math.cos(angle),
        corner[1] - reach * (before[1] + after[1]) + radius * Math.sin(angle),
      ];
    });
  });
}

// Clear side repeater: a bright border around ribs that run its full length, with
// the amber bulb showing through them towards the wheel.
export function sideRepeater(parent: THREE.Object3D, p: Palette, surface: ShellSurface, side: number) {
  const root = group(`clear-side-repeater-${side}`, parent);
  const f = sideFrame(side);
  const below = (a: number, b: number, drop: number) => surface.on(f.from(a, b).toArray(), [-side, 0, 0], -drop);
  const border = [
    [-0.0026, 0.0018],
    [-0.0004, 0.0022],
    [0.0004, 0.0028],
    [0.0006, 0.0062],
  ].map(([margin, drop]) => repeaterOutline(side, margin).map(([a, b]) => below(a, b, drop)));
  const around = border[0].length;
  sheet(
    root,
    '',
    (u, v) => border[Math.round(v * 3)][Math.round(u * around) % around],
    around,
    border.length - 1,
    p.chrome,
    true,
  );
  // The ribs end at the inner edge of the border at every height.
  const inner = repeaterOutline(side, 0.0004),
    upright = inner.map(([a, b]): Flat => [b, a]);
  const heights = inner.map(([, b]) => b),
    low = Math.min(...heights) + 1e-5,
    high = Math.max(...heights) - 1e-5;
  const ribs = 8,
    sides = 6;
  const row = (rib: number, across: number) => {
    const b = THREE.MathUtils.lerp(low, high, (rib + across) / ribs);
    return { b, ends: span(upright, b), drop: 0.0052 - 0.0014 * Math.sqrt(Math.max(0, 1 - (2 * across - 1) ** 2)) };
  };
  sheet(
    root,
    `side-repeater-ribs-${side}`,
    (u, v) => {
      const step = Math.round(v * ribs * sides),
        rib = Math.min(ribs - 1, Math.floor(step / sides)),
        { b, ends, drop } = row(rib, step / sides - rib);
      return below(THREE.MathUtils.lerp(...(ends as [number, number]), u), b, drop);
    },
    24,
    ribs * sides,
    p.chrome,
  );
  const bulb = f.to(surface.requireHit([side * 1.1, 0.584, 1.532], [-side, 0, 0]).point),
    size = 0.0085;
  // It lies on the ribs as a round spot.
  const [first, last] = [bulb[1] - size, bulb[1] + size].map((b) => (ribs * (b - low)) / (high - low));
  sheet(
    root,
    '',
    (u, v) => {
      const at = THREE.MathUtils.lerp(first, last, v),
        rib = Math.min(ribs - 1, Math.floor(at)),
        { b, drop } = row(rib, at - rib);
      const half = 1.1 * Math.sqrt(Math.max(0, size ** 2 - (b - bulb[1]) ** 2));
      return below(bulb[0] + half * (2 * u - 1), b, drop - 0.0003);
    },
    6,
    30,
    p.amber,
  );
  return root;
}
