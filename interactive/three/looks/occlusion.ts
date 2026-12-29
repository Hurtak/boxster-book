import * as THREE from 'three';
import type { Model } from './model.ts';
import { hdrTarget, Pass } from './pass.ts';

// How much of the surrounding light reaches every point of the car, of the
// chapter's parts and of the floor. Measured with the parts installed, by
// looking at the model from a few hundred directions.

/** As many as it takes for shades without steps. */
const directions = { surface: 192, floor: 256 };
/** A slow graphics card looks from fewer directions to be done in this time, milliseconds. */
const BUDGET = 1500;
const FEWEST = 0.12;
/** Where even that takes too long, as without a graphics card, the model is simplified first: corners this close fall together, metres. */
const COARSE = 0.02;
/** How far off a surface its light is measured, so that it does not shade itself, metres. */
const LIFT = { exact: 0.006, coarse: 0.012 };
/** It gets work for about this long at once, so that the page can still move. */
const TURN = 25;
/** Half the width and length of the measured floor, metres. */
export const floorExtent = [2.9, 3.9] as const;
const FLOOR = [464, 624] as const;
/** One texel per vertex, in rows of this width. */
const ROW = 1024;
/** Each part is also looked at on its own, in one tile of a square of them. */
const TILES = 4;
const PARTS = TILES * TILES;
/** Exponent of the narrower lobe that stands for one large light overhead. */
const OVERHEAD = 9;

const surfaceFragment = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D tPosition, tNormal, tAll, tParts, tEach, tFloor;
uniform mat4 uAll;
uniform mat4 uEach[${PARTS}];
uniform vec3 uDirection;
uniform float uWeight, uLift;
uniform vec2 uExtent;
float seen(sampler2D map, vec3 s) { return step(s.z, texture2D(map, s.xy).r); }
void main() {
  ivec2 t = ivec2(gl_FragCoord.xy);
  vec4 p = texelFetch(tPosition, t, 0);
  if (p.w < 0.) discard;
  vec3 n = texelFetch(tNormal, t, 0).xyz;
  float c = dot(n, uDirection);
  vec3 q = p.xyz + n * (c > 0. ? uLift : -uLift) + uDirection * .005;
  vec3 s = (uAll * vec4(q, 1.)).xyz;
  float all = seen(tAll, s), parts = seen(tParts, s), alone = 1.;
  int part = int(p.w + .5);
  if (part > 0 && part <= ${PARTS}) {
    vec3 e = clamp((uEach[part - 1] * vec4(q, 1.)).xyz, 0., 1.);
    vec2 tile = vec2(float((part - 1) % ${TILES}), float((part - 1) / ${TILES}));
    alone = seen(tEach, vec3((tile + clamp(e.xy, .002, .998)) / float(${TILES}), e.z));
  }
  float w = abs(c) * uWeight;
  // Light from below has first been reflected by the floor, in shade or not.
  if (uDirection.y < 0.) {
    vec2 h = q.xz + uDirection.xz * (max(q.y, 0.) / -uDirection.y);
    all *= texture2D(tFloor, h / uExtent * .5 + .5).r;
  }
  gl_FragColor = c > 0. ? vec4(all, parts, alone, 0.) * w : vec4(0., 0., 0., part > 0 ? parts : all) * w;
}`;

const floorFragment = /* glsl */ `
precision highp float;
precision highp sampler2D;
varying vec2 vUv;
uniform sampler2D tAll, tParts;
uniform mat4 uAll;
uniform vec3 uDirection;
uniform vec2 uWeights;
uniform vec2 uExtent;
void main() {
  vec2 h = (vUv * 2. - 1.) * uExtent;
  vec3 s = (uAll * vec4(vec3(h.x, .0015, h.y) + uDirection * .003, 1.)).xyz;
  bool outside = any(lessThan(s.xy, vec2(0.))) || any(greaterThan(s.xy, vec2(1.)));
  // Floor beyond the box is behind it, not in its shade: an empty depth map ends at 1.
  s.z = min(s.z, 1.);
  float all = outside ? 1. : step(s.z, texture2D(tAll, s.xy).r);
  float parts = outside ? 1. : step(s.z, texture2D(tParts, s.xy).r);
  gl_FragColor = vec4(all * uWeights.x, parts * uWeights.x, all * uWeights.y, parts * uWeights.y);
}`;

// Soften the layered edges a little and let the map end in open light.
const finishFragment = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSum; uniform vec2 uTexel;
void main() {
  vec4 s = vec4(0.); float w = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    float k = exp(-float(x * x + y * y) / 2.6); s += texture2D(tSum, vUv + vec2(x, y) * uTexel) * k; w += k;
  }
  s /= w;
  vec2 e = min(vUv, 1. - vUv); float open = smoothstep(0., .12, min(e.x, e.y));
  gl_FragColor = mix(vec4(1.), clamp(s, 0., 1.), open);
}`;

// Even spreads of directions, over a whole sphere and over the sky by its light on the floor.
const golden = Math.PI * (3 - Math.sqrt(5));
const spiral = (i: number, radius: number, y: number) =>
  new THREE.Vector3(Math.cos(i * golden) * radius, y, Math.sin(i * golden) * radius);
const sphere = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    return spiral(i, Math.sqrt(1 - y * y), y);
  });
const sky = (count: number) =>
  Array.from({ length: count }, (_, i) => spiral(i, Math.sqrt((i + 0.5) / count), Math.sqrt(1 - (i + 0.5) / count)));

/** Every vertex of the car (part 0) and of the chapter's parts (from 1) in one mesh, in the world. */
function collect(model: Model) {
  const items: { mesh: THREE.Mesh; start: number; count: number; part: number; solid: boolean }[] = [];
  // Ghosts come last, so that the others can be drawn without them.
  const isGhost = (root?: THREE.Object3D) => !!root && model.figure.ghosts.includes(root);
  const parts = [...model.figure.installed.keys()].sort((a, b) => Number(isGhost(a)) - Number(isGhost(b)));
  const roots = [model.figure.car, ...parts];
  let vertices = 0;
  let indices = 0;
  roots.forEach((root, part) =>
    root?.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const { index, attributes } = object.geometry as THREE.BufferGeometry;
      const { count } = attributes.position;
      const solid = model.blocksLight(object);
      items.push({ mesh: object, start: vertices, count, part, solid });
      vertices += count;
      if (solid) indices += index?.count ?? count;
    }),
  );
  const rows = Math.ceil(vertices / ROW);
  const positions = new Float32Array(ROW * rows * 4).fill(-1);
  const normals = new Float32Array(ROW * rows * 4);
  const index = new Uint32Array(indices);
  // The solid triangles of the car and of each part, which are all that casts a shade.
  const casters = roots.map((root) => ({ start: 0, count: 0, box: new THREE.Box3(), ghost: isGhost(root) }));
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let cursor = 0;
  for (const { mesh, start, count, part, solid } of items) {
    const { geometry, matrixWorld } = mesh;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    normalMatrix.getNormalMatrix(matrixWorld);
    const caster = casters[part];
    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
      if (normal) n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      else n.set(0, 1, 0);
      // Written out, because copying whole vectors takes most of the time here.
      const at = (start + i) * 4;
      positions[at] = p.x;
      positions[at + 1] = p.y;
      positions[at + 2] = p.z;
      positions[at + 3] = part;
      normals[at] = n.x;
      normals[at + 1] = n.y;
      normals[at + 2] = n.z;
      if (solid) caster.box.expandByPoint(p);
    }
    if (!solid) continue;
    if (!caster.count) caster.start = cursor;
    const source = geometry.index;
    const corners = source?.count ?? count;
    for (let i = 0; i < corners; i++) index[cursor++] = start + (source ? source.getX(i) : i);
    caster.count = cursor - caster.start;
  }
  return { items, rows, positions, normals, index, casters };
}
type Shape = ReturnType<typeof collect>;

/** The same casters in about a sixth of the triangles: corners in one cell of a grid fall together. */
function simplify({ positions, index, casters }: Shape): Pick<Shape, 'index' | 'casters'> {
  const simple = new Uint32Array(index.length);
  const cell = (value: number) => Math.round(value / COARSE) + 512;
  let cursor = 0;
  const simpler = casters.map((caster) => {
    const start = cursor;
    const cells = new Map<number, number>();
    const cornerAt = (i: number) => {
      const at = index[i] * 4;
      const key = (cell(positions[at]) * 1024 + cell(positions[at + 1])) * 1024 + cell(positions[at + 2]);
      if (!cells.has(key)) cells.set(key, index[i]);
      return cells.get(key)!;
    };
    for (let i = caster.start; i < caster.start + caster.count; i += 3) {
      const [a, b, c] = [cornerAt(i), cornerAt(i + 1), cornerAt(i + 2)];
      if (a === b || b === c || c === a) continue;
      simple.set([a, b, c], cursor);
      cursor += 3;
    }
    return { ...caster, start, count: cursor - start };
  });
  return { index: simple.slice(0, cursor), casters: simpler };
}

const cornersOf = ({ min, max }: THREE.Box3) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) => new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z),
  );

/** World to light space, 0 to 1 each way, for looking at a box from a direction. */
function lookAlong(direction: THREE.Vector3, corners: THREE.Vector3[], target: THREE.Matrix4) {
  const right = (Math.abs(direction.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0))
    .cross(direction)
    .normalize();
  const up = direction.clone().cross(right);
  const away = direction.clone().negate();
  const [x, y, z] = [right, up, away].map((axis) => {
    const at = corners.map((corner) => corner.dot(axis));
    const margin = 0.02;
    const from = Math.min(...at) - margin;
    const size = Math.max(...at) + margin - from;
    return [axis.x / size, axis.y / size, axis.z / size, -from / size] as const;
  });
  return target.set(...x, ...y, ...z, 0, 0, 0, 1);
}
const toClip = new THREE.Matrix4().set(2, 0, 0, -1, 0, 2, 0, -1, 0, 0, 2, -1, 0, 0, 0, 1);

/** What was measured, in whole numbers up to 255. The floor keeps the square root, which is kinder to the shade. */
interface Light {
  surface: Uint8Array<ArrayBuffer>;
  floor: Uint8Array<ArrayBuffer>;
  /** Whether the model had to be simplified to get there. */
  slow: boolean;
}
/** The light of the last few figures, so that a reader who scrolls back to one does not wait for it again. */
const measured = new Map<number, Light>();
const KEPT = 3;

/** A number that changes with any detail of a model. */
function checksum(...lists: ArrayBufferLike[]) {
  let sum = 0;
  for (const list of lists) {
    const words = new Uint32Array(list);
    for (let i = 0; i < words.length; i++) {
      sum = Math.imul(sum ^ words[i], 0x01000193);
      sum ^= sum >>> 15;
    }
  }
  return sum;
}

interface Occlusion {
  /** Open sky over the floor: past everything, past the parts alone, and both again for one large light overhead. */
  floor: THREE.Texture;
  /** Whether this computer draws so slowly that pictures should be made with less effort, too. */
  slow: boolean;
  dispose(): void;
}

/**
 * Gives every mesh of the car and of the parts an `occl` attribute: how open it
 * is to the light with everything in place, among the solid parts alone, as a part
 * on its own, and on its back.
 */
export async function bakeOcclusion(
  renderer: THREE.WebGLRenderer,
  model: Model,
  signal: AbortSignal,
): Promise<Occlusion> {
  const shape = model.inPlace(() => collect(model));
  const { items, positions, normals, index, casters } = shape;
  const casting = Uint32Array.from(casters, ({ ghost, count }) => (ghost ? 0 : count));
  const key = checksum(positions.buffer, normals.buffer, index.buffer, casting.buffer);
  const light = measured.get(key) ?? (await measure(renderer, shape, signal));
  // The latest goes to the end, and the first makes room.
  measured.delete(key);
  measured.set(key, light);
  if (measured.size > KEPT) measured.delete(measured.keys().next().value!);

  for (const { mesh, start, count } of items) {
    // Wheels share their geometry; the light around each of them differs.
    const { index, attributes, groups, boundingBox, boundingSphere } = mesh.geometry;
    const own = Object.assign(new THREE.BufferGeometry(), { index, groups, boundingBox, boundingSphere });
    for (const [name, attribute] of Object.entries(attributes)) own.setAttribute(name, attribute);
    own.setAttribute(
      'occl',
      new THREE.BufferAttribute(light.surface.subarray(start * 4, (start + count) * 4), 4, true),
    );
    mesh.geometry = own;
  }
  const squares = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat((i / 255) ** 2));
  const open = new Uint16Array(light.floor.length);
  for (let i = 0; i < open.length; i++) open[i] = squares[light.floor[i]];
  const floor = new THREE.DataTexture(open, ...FLOOR, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(floor, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  return { floor, slow: light.slow, dispose: () => floor.dispose() };
}

async function measure(renderer: THREE.WebGLRenderer, shape: Shape, signal: AbortSignal): Promise<Light> {
  const { rows, positions, normals } = shape;
  let { index, casters } = shape;
  const allCorners = cornersOf(casters.reduce((all, { box }) => all.union(box), new THREE.Box3()));
  const cornersOfEach = casters.map(({ box }) => (box.isEmpty() ? allCorners : cornersOf(box)));
  const used: { dispose(): void }[] = [];
  const use = <T extends { dispose(): void }>(item: T) => {
    used.push(item);
    return item;
  };

  const geometry = use(new THREE.BufferGeometry());
  const corners = new THREE.InterleavedBuffer(positions, 4);
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(corners, 3, 0));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const uMatrix = { value: new THREE.Matrix4() };
  const caster = new THREE.Mesh(
    geometry,
    use(
      new THREE.ShaderMaterial({
        vertexShader: 'uniform mat4 uMatrix; void main() { gl_Position = uMatrix * vec4(position, 1.); }',
        fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
        uniforms: { uMatrix },
        side: THREE.DoubleSide,
        colorWrite: false,
        blending: THREE.NoBlending,
      }),
    ),
  );
  caster.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.matrixWorldAutoUpdate = false;
  stage.add(caster);
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
  const depth = (size: number) => {
    const depthTexture = use(Object.assign(new THREE.DepthTexture(size, size, THREE.UnsignedIntType), nearest));
    return use(new THREE.WebGLRenderTarget(size, size, { depthTexture, format: THREE.RedFormat }));
  };
  const all = depth(1536);
  const parts = depth(1024);
  const each = depth(2048);
  const exact = {
    ...nearest,
    type: renderer.extensions.has('EXT_float_blend') ? THREE.FloatType : THREE.HalfFloatType,
  };
  const surfaceSum = use(hdrTarget(ROW, rows, exact));
  const floorSum = use(hdrTarget(FLOOR[0], FLOOR[1], exact));
  const floor = use(hdrTarget(FLOOR[0], FLOOR[1]));
  const table = (data: Float32Array<ArrayBuffer>) => {
    const texture = use(new THREE.DataTexture(data, ROW, rows, THREE.RGBAFormat, THREE.FloatType));
    texture.needsUpdate = true;
    return { value: texture };
  };
  const uAll = { value: new THREE.Matrix4() };
  const uEach = { value: Array.from({ length: PARTS }, () => new THREE.Matrix4()) };
  const uDirection = { value: new THREE.Vector3() };
  const uExtent = { value: new THREE.Vector2(...floorExtent) };
  const uWeights = { value: new THREE.Vector2() };
  const maps = { tAll: { value: all.depthTexture }, tParts: { value: parts.depthTexture } };
  const additive = {
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    transparent: true,
  } as const;
  const addSurface = use(
    new Pass(
      surfaceFragment,
      {
        ...maps,
        tPosition: table(positions),
        tNormal: table(normals),
        tEach: { value: each.depthTexture },
        tFloor: { value: floor.texture },
        uAll,
        uEach,
        uDirection,
        uExtent,
        uWeight: { value: 0 },
        uLift: { value: LIFT.exact },
      },
      additive,
    ),
  );
  const addFloor = use(new Pass(floorFragment, { ...maps, uAll, uDirection, uExtent, uWeights }, additive));
  const finishFloor = use(
    new Pass(finishFragment, {
      tSum: { value: floorSum.texture },
      uTexel: { value: new THREE.Vector2(1 / FLOOR[0], 1 / FLOOR[1]) },
    }),
  );

  // The figure may be drawn between two batches, so each one starts and ends cleanly.
  const batch = (work: () => void) => {
    const { autoClear, shadowMap } = renderer;
    const { enabled } = shadowMap;
    const colour = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);
    work();
    renderer.autoClear = autoClear;
    shadowMap.enabled = enabled;
    renderer.setClearColor(colour, alpha);
    renderer.setRenderTarget(null);
  };
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const asked: (WebGLSync | null)[] = [];
  /** Has the graphics card do the work, with at most this many turns still waiting for it afterwards. */
  const turn = async (work: () => void, waiting = 1) => {
    batch(work);
    asked.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
    gl.flush();
    while (asked.length > waiting) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
      while (asked.length && (!asked[0] || gl.clientWaitSync(asked[0], 0, 0) !== gl.TIMEOUT_EXPIRED))
        gl.deleteSync(asked.shift()!);
    }
  };
  const clear = (target: THREE.WebGLRenderTarget) => {
    renderer.setRenderTarget(target);
    renderer.clear(true, true, false);
  };
  const cast = (target: THREE.WebGLRenderTarget, { start, count }: { start: number; count: number }) => {
    if (!count) return;
    renderer.setRenderTarget(target);
    geometry.setDrawRange(start, count);
    renderer.render(stage, eye);
  };
  const castFrom = (direction: THREE.Vector3) => {
    uDirection.value.copy(direction);
    lookAlong(direction, allCorners, uAll.value);
    uMatrix.value.multiplyMatrices(toClip, uAll.value);
    clear(all);
    cast(all, { start: 0, count: index.length });
    // The car comes first in the merged mesh, then the solid parts, and the ghosts last.
    const [{ count: start }, ...others] = casters;
    clear(parts);
    cast(parts, { start, count: others.reduce((sum, { ghost, count }) => sum + (ghost ? 0 : count), 0) });
  };

  try {
    batch(() => [surfaceSum, floorSum].forEach(clear));
    /** Milliseconds for one direction, as the average of so many. */
    const time = async (count: number) => {
      const start = performance.now();
      await turn(() => sky(count).forEach(castFrom), 0);
      return (performance.now() - start) / count;
    };
    // The first one also sends the model to the graphics card.
    await time(1);
    let cost = await time(4);
    const total = directions.surface + directions.floor;
    const affordable = () => BUDGET / (cost * total);
    // The page may just have been busy with something else, so a bad result is checked.
    if (affordable() < FEWEST) cost = Math.min(cost, await time(1));
    const slow = affordable() < FEWEST;
    if (slow) {
      ({ index, casters } = simplify(shape));
      geometry.dispose();
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      addSurface.uniforms.uLift.value = LIFT.coarse;
      await time(1);
      cost = await time(4);
    }
    const share = THREE.MathUtils.clamp(affordable(), FEWEST, 1);
    const size = Math.max(1, Math.round(TURN / cost));
    const inTurns = async (list: THREE.Vector3[], work: (direction: THREE.Vector3) => void) => {
      for (let i = 0; i < list.length; i += size) await turn(() => list.slice(i, i + size).forEach(work));
    };

    const overhead = sky(Math.round(directions.floor * share));
    const lobe = overhead.reduce((total, { y }) => total + y ** OVERHEAD, 0);
    await inTurns(overhead, (direction) => {
      castFrom(direction);
      uWeights.value.set(1 / overhead.length, direction.y ** OVERHEAD / lobe);
      addFloor.draw(renderer, floorSum);
    });
    batch(() => finishFloor.draw(renderer, floor));
    const tile = each.width / TILES;
    const around = sphere(Math.round(directions.surface * share));
    addSurface.uniforms.uWeight.value = 4 / around.length;
    await inTurns(around, (direction) => {
      castFrom(direction);
      clear(each);
      casters.slice(1, PARTS + 1).forEach((caster, i) => {
        lookAlong(direction, cornersOfEach[i + 1], uEach.value[i]);
        uMatrix.value.multiplyMatrices(toClip, uEach.value[i]);
        each.viewport.set((i % TILES) * tile, Math.floor(i / TILES) * tile, tile, tile);
        cast(each, caster);
      });
      each.viewport.set(0, 0, each.width, each.height);
      addSurface.draw(renderer, surfaceSum);
    });
    const read = async ({ texture, width, height }: THREE.WebGLRenderTarget, kept: string) => {
      const bytes = new Uint8Array(width * height * 4);
      const target = use(new THREE.WebGLRenderTarget(width, height, { depthBuffer: false }));
      const pack = use(
        new Pass(
          `uniform sampler2D tSum;
          void main() { vec4 sum = clamp(texelFetch(tSum, ivec2(gl_FragCoord.xy), 0), 0., 1.); gl_FragColor = ${kept}; }`,
          { tSum: { value: texture } },
        ),
      );
      batch(() => pack.draw(renderer, target));
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height, bytes);
      return bytes;
    };
    const [surface, ground] = await Promise.all([read(surfaceSum, 'sum'), read(floor, 'sqrt(sum)')]);
    signal.throwIfAborted();
    return { surface, floor: ground, slow };
  } finally {
    used.forEach((item) => item.dispose());
  }
}
