import * as THREE from 'three';
import type { Lamp, SurfaceKind } from '../../models/boxster/surfaces.ts';
import { lookShader, plainShader } from './materials.ts';
import { hexToLinear, type Uniforms } from './pass.ts';
import { tone } from './room.ts';
import type { Figure } from './stage.ts';
import type { Look } from './types.ts';

/** Layer of whatever can be seen through. Lines are drawn without it. */
export const GLASS = 2;
/** How much a clear lamp cover hides once its reflections are drawn over it. */
const CLEAR = 0.07;
/** The faintest the figure draws the car around its parts. A look has its clear shell for that. */
const GHOST = 0.082;
/** A part shown less than this no longer hides what is behind it, and a drawn look gives it faint lines. */
const SOLID = 0.35;

const lampColours: Record<Lamp, string> = { head: '#fff1d6', day: '#eaf2ff', tail: '#ff1608' };

/** Assigns the values and returns how to put the previous ones back. */
export function change<T extends object>(object: T, values: Partial<T>) {
  const before = (Object.keys(values) as (keyof T)[]).map((key) => [key, object[key]] as const);
  Object.assign(object, values);
  return () => before.forEach(([key, value]) => (object[key] = value));
}

const outlineVertex = /* glsl */ `
attribute float panel;
uniform float uShown;
varying vec3 vN; varying vec3 vP; flat varying float vPanel;
void main() {
  vPanel = panel;
  vec4 w = modelMatrix * vec4(position, 1.);
  vN = transpose(inverse(mat3(modelMatrix))) * normal;
  vP = w.xyz;
  gl_Position = uShown < .5 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * w;
}`;
const facing = /* glsl */ `
varying vec3 vN; varying vec3 vP; flat varying float vPanel;
vec3 facing() { vec3 n = normalize(vN); return dot(n, cameraPosition - vP) < 0. ? -n : n; }
layout(location = 0) out vec4 gNormal;`;

/** What the model says a surface is, if a look treats it in its own way. */
const kindOf = (material: THREE.Material) => material.userData.surface as SurfaceKind | undefined;

interface Surface {
  glass: boolean;
  lamp?: Lamp;
  /** As the model was made. */
  opacity: number;
  transmission: number;
  /** How much of it the figure shows now. */
  shown: number;
  /** Its own light, how much of it is shaded, and all that the shader of a look reads. */
  lampLight: THREE.Vector3;
  shade: { value: number };
  inputs: Uniforms;
}

/** The car and the chapter's parts, and all that a look changes about them. */
export class Model {
  readonly uniforms = {
    uOccMix: { value: new THREE.Vector3(1, 0, 0) },
    uOccOpen: { value: 0 },
    uLightGain: { value: new THREE.Vector2() },
    uFloorAt: { value: new THREE.Vector2() },
    uPartLight: { value: new THREE.Vector4() },
    // For a drawing.
    uColours: { value: new THREE.Vector3() },
    uGleam: { value: new THREE.Vector4() },
    uPane: { value: new THREE.Vector4() },
    uCover: { value: 0 },
    cPaint: { value: new THREE.Vector3() },
    cChosen: { value: new THREE.Vector3() },
    cInk: { value: new THREE.Vector3() },
  };
  /** Of the mesh whose outline is drawn: number, role, strength of its lines, whether it has panels, and whether it is there at all. */
  private readonly outline = { uInfo: { value: new THREE.Vector4() }, uShown: { value: 1 } };
  /** Draws direction and distance of whatever `lines` names, and its number, role and strength of line. */
  readonly outlines = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: outlineVertex,
    fragmentShader: /* glsl */ `${facing}
    layout(location = 1) out vec4 gInfo;
    uniform vec4 uInfo;
    void main() { gNormal = vec4(facing(), length(cameraPosition - vP)); gInfo = vec4(uInfo.x + uInfo.w * vPanel, uInfo.yz, 1.); }`,
    uniforms: this.outline,
    side: THREE.DoubleSide,
  });
  /** Draws the direction of the car's skin, with soft edges. */
  readonly skin = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: outlineVertex,
    fragmentShader: /* glsl */ `${facing}
    void main() { gNormal = vec4(facing(), 1.); }`,
    uniforms: this.outline,
    side: THREE.DoubleSide,
  });
  private readonly surfaces = new Map<THREE.Material, Surface>();
  /** Lamp covers, which are drawn like anything solid. */
  private readonly covers: THREE.Mesh[] = [];
  private readonly meshes: THREE.Mesh[] = [];
  private readonly body?: THREE.Object3D;
  /** The car itself, and whatever wraps its groups inside it. */
  private readonly wrappers: THREE.Object3D[] = [];
  /** Height of each part's underside above its own origin. */
  private readonly undersides = new Map<THREE.Object3D, number>();
  /** What gets outlines: solid parts, those that can be seen through, or all of them. */
  lines: 'solid' | 'faint' | 'all' = 'solid';
  /** Strength of the outlines of solid parts. */
  strength = 1;
  /** Parts that can be seen through at the moment. */
  readonly faint = new Set<THREE.Object3D>();
  /** Groups of the car that whoever owns the figure has hidden. */
  private absent: THREE.Object3D[] = [];
  /** Whether the look draws its picture instead of photographing it. */
  private drawn = false;
  private undo: (() => void)[] = [];
  private readonly edition = `figure-look-${performance.now()}`;

  constructor(
    readonly figure: Figure,
    private readonly room: Uniforms,
  ) {
    const { car, groups, installed } = figure;
    this.body = groups.find(({ name }) => name === 'body') ?? groups[0];
    for (let at = groups[0]?.parent; at && this.wrappers.at(-1) !== car; at = at.parent) this.wrappers.push(at);
    if (car) this.adopt(car, false);
    installed.forEach((_, part) => this.adopt(part, true));
    this.inPlace(() =>
      installed.forEach((at, part) => {
        const box = new THREE.Box3().setFromObject(part);
        if (!box.isEmpty()) this.undersides.set(part, box.min.y - at.y);
      }),
    );
  }

  private adopt(root: THREE.Object3D, isPart: boolean) {
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const lamp = isPart ? undefined : (object.userData.lamp as Lamp | undefined);
      if (lamp) {
        // A lamp shares its material with unlit trim; give it one of its own.
        const own = (material: THREE.Material) => material.clone();
        object.material = Array.isArray(object.material) ? object.material.map(own) : own(object.material);
      }
      const materials = [object.material].flat();
      for (const material of materials) {
        if (this.surfaces.has(material)) continue;
        const { originalOpacity, originalTransmission } = material.userData as Record<string, number | undefined>;
        const opacity = originalOpacity ?? material.opacity;
        const transmission =
          originalTransmission ?? (material instanceof THREE.MeshPhysicalMaterial ? material.transmission : 0);
        const lampLight = new THREE.Vector3();
        const shade = { value: 1 };
        const inputs = {
          ...this.room,
          ...this.uniforms,
          uIsPart: { value: isPart ? 1 : 0 },
          uLamp: { value: lampLight },
          uShade: shade,
          uKind: { value: drawingOf(material) },
          // A drawing fills it with ink.
          uIsPrint: { value: kindOf(material) === 'print' ? 1 : 0 },
        };
        const glass = opacity < 1 || transmission > 0;
        this.surfaces.set(material, { glass, lamp, opacity, transmission, shown: 1, lampLight, shade, inputs });
        if (material instanceof THREE.MeshStandardMaterial) Object.assign(material, plainShader(material, inputs));
      }
      this.meshes.push(object);
      if (materials.every((material) => kindOf(material) === 'lamp cover' && this.surfaces.get(material)!.glass))
        this.covers.push(object);
      // Neighbours get numbers far apart, so that a line can be drawn between them.
      const number = ((this.meshes.length * 0.61803398875) % 1) * 0.98 + 0.01;
      const pen = penFor(object, isPart);
      // Between two panels there is one too, even where the gap itself is too narrow to be seen.
      const hasPanels = !isPart && materials.some((material) => kindOf(material) === 'paint');
      if (hasPanels) numberPanels(object.geometry);
      object.onBeforeRender = (renderer, _scene, camera, _geometry, material) => {
        if (!(material === this.outlines || material === this.skin)) return;
        const { uInfo, uShown } = this.outline;
        const own = [object.material].flat()[0];
        const shown = this.surfaces.get(own)?.shown ?? 1;
        // The figure marks the chosen part by letting it glow blue.
        const chosen =
          isPart && own instanceof THREE.MeshStandardMaterial && own.emissiveIntensity > 0 && own.emissive.b > 0.01;
        const width = this.drawn ? pen?.(renderer, camera) : 1;
        const strength = this.weight(shown) * (width ?? 0);
        uInfo.value.set(number, chosen ? 1 : isPart ? 0.5 : 0, strength, hasPanels ? 1 : 0);
        const wanted = this.lines === 'all' || shown >= SOLID === (this.lines === 'solid');
        uShown.value = wanted && width !== undefined ? 1 : 0;
        (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
      };
    });
  }

  /** Strength of a part's lines. A drawn look gives a faint part's about half of it, which is where a solid one's end. */
  private weight(shown: number) {
    const { smoothstep, lerp } = THREE.MathUtils;
    if (this.lines === 'all') return 1;
    if (this.lines === 'faint') return Math.min(1, shown / 0.16) * lerp(0.6, 1, smoothstep(shown, 0.2, SOLID));
    return this.strength * lerp(0.5, 1, smoothstep(shown, SOLID, 0.6));
  }

  /** Glass lets light through. */
  blocksLight(mesh: THREE.Mesh) {
    return [mesh.material].flat().every((material) => {
      const { opacity, transmission } = this.surfaces.get(material)!;
      return opacity > 0.6 && transmission < 0.5;
    });
  }

  /** Makes the materials ready for a look. */
  enter() {
    for (const [material, { glass, opacity, transmission, inputs }] of this.surfaces) {
      const values: Partial<THREE.Material> = {
        shadowSide: THREE.DoubleSide,
        opacity: transmission > 0.5 ? CLEAR : opacity,
        transparent: glass,
        depthWrite: !glass,
        premultipliedAlpha: glass,
        forceSinglePass: glass || material.forceSinglePass,
      };
      if (material instanceof THREE.MeshStandardMaterial)
        Object.assign(values, lookShader(inputs, false, this.edition));
      this.undo.push(change(material, values));
      if (material instanceof THREE.MeshPhysicalMaterial) this.undo.push(change(material, { transmission: 0 }));
      material.needsUpdate = true;
      this.undo.push(() => (material.needsUpdate = true));
    }
    for (const mesh of this.meshes) {
      const glass = [mesh.material].flat().map((material) => this.surfaces.get(material)!.glass);
      this.undo.push(change(mesh, { castShadow: !glass.includes(true) }));
      if (!glass.includes(false)) this.undo.push(change(mesh.layers, { mask: 1 << GLASS }));
    }
    this.drawn = false;
  }
  leave() {
    this.undo.splice(0).forEach((put) => put());
    this.show(this.figure.groups);
  }

  /** Shows a part as much as the figure asks. The car dissolves as a whole picture instead. */
  fade(root: THREE.Object3D, amount: number) {
    for (let at: THREE.Object3D | null = root; at; at = at.parent)
      if (at === this.figure.car) {
        root.visible = true;
        return;
      }
    if (amount > 0.01 && amount < SOLID) this.faint.add(root);
    else this.faint.delete(root);
    // In a drawing, lines alone show what can be seen through. Faint shading would look like a stain.
    const shade = this.drawn ? THREE.MathUtils.smoothstep(amount, SOLID, 0.6) : amount;
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      let solid = true;
      for (const material of [object.material].flat()) {
        const surface = this.surfaces.get(material);
        if (!surface) continue;
        const { glass, opacity, transmission } = surface;
        const value = shade * (transmission > 0.5 ? CLEAR : opacity);
        const faded = value < 0.995;
        // Flat colours fade by holes, because their opacity tells the light.
        const holes = this.drawn && !glass;
        const clear = glass || (faded && !holes);
        if (material.transparent !== clear) material.needsUpdate = true;
        Object.assign(material, {
          transparent: clear,
          opacity: value,
          alphaTest: holes && faded ? 0.5 : 0,
          depthWrite: !glass && (holes || value > 0.5),
        });
        surface.shown = amount;
        surface.shade.value = shade;
        if (glass || value < 0.95) solid = false;
      }
      object.castShadow = solid;
    });
    root.visible = amount > 0.01;
  }

  set({ studio, drawing }: Look) {
    const { uniforms: u } = this;
    const drawn = !!drawing;
    const changed = drawn !== this.drawn;
    this.drawn = drawn;
    this.figure.presence.forEach((amount, root) => this.fade(root, amount));
    const { gain = [1, 0.15], parts, lamps } = studio;
    u.uLightGain.value.set(...gain);
    u.uPartLight.value.set(...tone(parts?.rim ?? 0), parts?.gain ?? 1);
    if (drawing) {
      const { colours, chosen, glass, covers, gleam, line } = drawing;
      u.uColours.value.set(colours.lift, colours.greys, colours.strength);
      u.cPaint.value.set(...hexToLinear(colours.paint));
      u.cChosen.value.set(...hexToLinear(chosen));
      u.cInk.value.set(...hexToLinear(line.colour));
      u.uPane.value.set(...hexToLinear(glass[0]), glass[1]);
      u.uCover.value = covers;
      u.uGleam.value.set(gleam.from, gleam.paint, gleam.metal, gleam.glass);
    }
    if (changed) {
      for (const [material, { inputs }] of this.surfaces) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        Object.assign(material, lookShader(inputs, drawn, this.edition));
        material.needsUpdate = true;
      }
      this.covers.forEach((cover) => cover.layers.set(drawn ? 0 : GLASS));
    }
    for (const { lamp, lampLight } of this.surfaces.values())
      if (lamp) lampLight.set(...tone([lampColours[lamp], lamps?.[lamp] ?? 0]));
  }

  /** How much of a group the figure shows, with what it asks of the groups around it. */
  private amount(object: THREE.Object3D) {
    let amount = 1;
    for (let at: THREE.Object3D | null = object; at; at = at.parent) amount *= this.figure.presence.get(at) ?? 1;
    return amount;
  }
  /** The most that is shown of any group of the car. */
  carPresence() {
    return Math.max(0, ...this.figure.groups.map((group) => this.amount(group)));
  }

  /**
   * The picture as a stack of whole renderings that dissolve into each other:
   * with the car, and without it but inside its clear shell.
   */
  layers() {
    const { body } = this;
    this.absent = this.figure.groups.filter(({ visible }) => !visible);
    const groups = this.figure.groups.filter((group) => !this.absent.includes(group));
    const layers: { show: THREE.Object3D[]; closed: boolean; weight: number; shell: number }[] = [];
    const shell = body ? Math.min(1, this.amount(body) / GHOST) : 0;
    const keep = new Map(
      groups.map((group) => [group, Math.round(THREE.MathUtils.smoothstep(this.amount(group), GHOST, 1) * 50) / 50]),
    );
    const levels = [...new Set(keep.values())].filter((level) => level > 0).sort((a, b) => a - b);
    while (levels.length > 2) {
      // Each step is one more rendering, so the two that are most alike dissolve together.
      const gaps = levels.slice(1).map((level, i) => level - levels[i]);
      const i = gaps.indexOf(Math.min(...gaps));
      keep.forEach((level, group) => level === levels[i] && keep.set(group, levels[i + 1]));
      levels.splice(i, 1);
    }
    let below = 0;
    for (const level of levels) {
      const show = groups.filter((group) => keep.get(group)! >= level);
      const closed = !!body && show.includes(body);
      layers.push({ show, closed, weight: level - below, shell: closed ? 0 : shell });
      below = level;
    }
    if (below < 0.999) layers.push({ show: [], closed: false, weight: 1 - below, shell });
    return layers;
  }
  show(groups: THREE.Object3D[], assembly = true) {
    this.wrappers.forEach((wrapper) => (wrapper.visible = groups.length > 0));
    this.figure.groups.forEach((group) => (group.visible = groups.includes(group) && !this.absent.includes(group)));
    this.figure.assembly.visible = assembly;
  }

  /** 0 while the parts are installed, 1 once they have moved clear of each other. */
  spread() {
    const far = [...this.figure.installed].map(([part, at]) => part.position.distanceTo(at));
    return THREE.MathUtils.clamp(Math.max(0, ...far) / 0.35, 0, 1);
  }
  /** The floor sinks when a part is moved below the road. */
  lowest() {
    let low = 0;
    for (const [part, underside] of this.undersides)
      low = Math.min(low, part.position.y + underside + (part.parent?.matrixWorld.elements[13] ?? 0) - 0.12);
    return low;
  }

  /** Works on the complete car as it really is: every part installed, none of them faded. */
  inPlace<T>(work: () => T): T {
    const parts = [...this.figure.installed].map(([part, at]) => ({ part, at, now: part.position.clone() }));
    const update = () => [this.figure.car, this.figure.assembly].forEach((root) => root?.updateMatrixWorld(true));
    const undo = [...this.wrappers, ...this.figure.groups, this.figure.assembly, ...this.figure.installed.keys()].map(
      (object) => change(object, { visible: true }),
    );
    parts.forEach(({ part, at }) => part.position.copy(at));
    update();
    this.lines = 'all';
    try {
      return work();
    } finally {
      this.lines = 'solid';
      parts.forEach(({ part, now }) => part.position.copy(now));
      undo.forEach((put) => put());
      update();
    }
  }

  dispose() {
    this.outlines.dispose();
    this.skin.dispose();
  }
}

/**
 * Strength of a drawing's lines around a mesh. What is small in the picture is drawn with
 * a finer pen, a part on its own sooner than a detail of the car. Letters have no lines.
 */
function penFor(mesh: THREE.Mesh, isPart: boolean) {
  const { geometry, material } = mesh;
  if ([material].flat().every((surface) => ['print', 'lettering'].includes(kindOf(surface) ?? ''))) return undefined;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  mesh.updateWorldMatrix(true, false);
  const scale = mesh.matrixWorld.getMaxScaleOnAxis();
  const { center, radius } = geometry.boundingSphere!;
  // A long hose is as small as it is thin: a heavy line on each side would leave none of its colour.
  const reach = scale * (isPart ? Math.min(radius, width(geometry)) : radius);
  const [fine, full, least] = isPart ? [6, 70, 0.25] : [2, 11, 0.35];
  const at = new THREE.Vector3();
  const picture = new THREE.Vector2();
  return (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => {
    const distance = at.copy(center).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).length();
    const { height } = renderer.getSize(picture);
    const pixels = (reach / distance) * camera.projectionMatrix.elements[5] * (height / 2);
    return THREE.MathUtils.lerp(least, 1, THREE.MathUtils.smoothstep(pixels, fine, full));
  };
}

/** Finds what hangs together in a mesh, such as the bonnet in a body, and numbers it in a `panel` attribute. */
function numberPanels(geometry: THREE.BufferGeometry) {
  const { index, attributes } = geometry;
  if (attributes.panel) return;
  const { position } = attributes;
  const next = new Uint32Array(position.count);
  const find = (i: number) => {
    while (next[i] !== i) i = next[i] = next[next[i]];
    return i;
  };
  // A panel may have several corners in one place, to a tenth of a millimetre.
  const places = new Map<number, number>();
  for (let i = 0; i < next.length; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4) + 5e4);
    const place = (x * 1e5 + y) * 1e5 + z;
    next[i] = places.get(place) ?? i;
    if (next[i] === i) places.set(place, i);
  }
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((at) => find(index ? index.getX(at) : at));
    next[b] = next[c] = a;
  }
  const numbers = new Map<number, number>();
  const panels = Float32Array.from(next, (_, i) => {
    const first = find(i);
    if (!numbers.has(first)) numbers.set(first, numbers.size);
    return numbers.get(first)!;
  });
  geometry.setAttribute('panel', new THREE.BufferAttribute(panels, 1));
}

/** Half of how wide a shape looks on average: its surface, spread over its length and both sides. */
function width({ attributes: { position }, index, boundingBox }: THREE.BufferGeometry) {
  const corners = [0, 1, 2].map(() => new THREE.Vector3());
  const triangle = new THREE.Triangle(...(corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
  let area = 0;
  for (let i = 0; i < (index ?? position).count; i += 3) {
    corners.forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k));
    area += triangle.getArea();
  }
  const { x, y, z } = boundingBox!.getSize(new THREE.Vector3());
  return area / Math.max(x, y, z) / 4;
}

/**
 * What a drawing simplifies: the paint has one colour, and lamp covers hide most of what is behind them.
 * Paint, metal, a lamp cover, a window.
 */
function drawingOf(material: THREE.Material) {
  const kind = kindOf(material);
  if (kind === 'paint') return new THREE.Vector4(1, 0, 0, 0);
  if (kind === 'lamp cover') return new THREE.Vector4(0, 0, 1, 0);
  if (kind === 'pane') return new THREE.Vector4(0, 0, 0, 1);
  const metalness = material instanceof THREE.MeshStandardMaterial ? material.metalness : 0;
  return new THREE.Vector4(0, THREE.MathUtils.smoothstep(metalness, 0.4, 0.55), 0, 0);
}
