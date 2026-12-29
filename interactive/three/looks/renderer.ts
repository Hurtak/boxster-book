import * as THREE from 'three';
import {
  crowdFragment,
  drawingFragment,
  drawingInputs,
  linesFragment,
  sceneryFragment,
  setDrawing,
  tallyFragment,
} from './drawing.ts';
import { Composite, undevelop } from './finish.ts';
import { drawPlan, type Plan } from './floor-plan.ts';
import type { Links } from './links.ts';
import { change, GLASS, type Model } from './model.ts';
import { hdrTarget, hexToLinear, hexToSrgb, Pass } from './pass.ts';
import { photoFragment } from './resolve.ts';
import type { Room } from './room.ts';
import type { Look } from './types.ts';

/** Direction and distance of what is visible, and what it is. */
const outlineTarget = (width: number, height: number) =>
  new THREE.WebGLRenderTarget(width, height, {
    count: 2,
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });

/** In a drawing every point belongs to one thing, or lines would get a rim of mixed colours. */
function createTargets(width: number, height: number, drawn: boolean, slow: boolean) {
  // Without a graphics card, smooth edges take longer than all the rest of a picture.
  const smooth = { samples: drawn || slow ? 0 : 4, depthBuffer: true };
  const lines = () => new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
  const [w, h] = [width, height].map((size) => Math.max(2, Math.round(size * 0.6)));
  const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  Object.assign(depthTexture, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  return {
    /** The room, the car and the parts, lit. */
    beauty: hdrTarget(width, height, smooth),
    /** The same from under a polished floor. */
    mirror: hdrTarget(w, h, { ...smooth, depthTexture }),
    outlines: outlineTarget(width, height),
    skin: hdrTarget(width, height, smooth),
    carOutlines: outlineTarget(width, height),
    /** Where this sample found lines of a drawing to start, how often all of them did, and what is drawn from that. */
    ...(drawn && { edges: lines(), known: lines(), lines: lines(), carKnown: lines(), carLines: lines() }),
    /** The picture so far. */
    sum: hdrTarget(width, height),
  };
}

/** Positions that fill a square evenly, however many are taken. */
const halton = (index: number, base: number) => {
  let [f, r] = [1, 0];
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
};

/** What a shader reads to turn the renderings of one layer into a picture. */
const pictureInputs = () => ({
  tBeauty: { value: null as THREE.Texture | null },
  tShell: { value: null as THREE.Texture | null },
  tNormal: { value: null as THREE.Texture | null },
  tInfo: { value: null as THREE.Texture | null },
  tCarNormal: { value: null as THREE.Texture | null },
  tCarInfo: { value: null as THREE.Texture | null },
  uShell: { value: new THREE.Vector2() },
  uShellColour: { value: new THREE.Vector3() },
  uTexel: { value: new THREE.Vector2() },
  uScale: { value: 1 },
});
/** Adds its picture to the sum by a share that is set for each layer. */
const mixing = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.ConstantAlphaFactor,
  blendDst: THREE.OneMinusConstantAlphaFactor,
  transparent: true,
} as const;

/** Draws the figure in a look, one sample at a time. */
export class LookRenderer {
  private readonly eye = new THREE.PerspectiveCamera();
  private readonly below = new THREE.PerspectiveCamera();
  private readonly inputs = pictureInputs();
  private readonly ink = drawingInputs();
  /** These two turn the renderings of one layer into a picture. */
  private readonly photo: Pass;
  private readonly drawing: Pass;
  private readonly edges: Pass;
  private readonly tally: Pass;
  private readonly crowd: Pass;
  private readonly scenery: THREE.ShaderMaterial;
  private readonly composite = new Composite();
  private targets?: ReturnType<typeof createTargets>;
  private readonly size = new THREE.Vector2();
  private plan?: Plan;
  private look!: Look;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly room: Room,
    private readonly model: Model,
    private readonly links: Links,
    openFloor: THREE.Texture,
    /** Whether to leave the edges of a moving picture rough, because this computer draws slowly. */
    private readonly slow: boolean,
  ) {
    room.uniforms.tFloorOcc.value = openFloor;
    const all = { ...room.uniforms, ...this.inputs, ...this.ink };
    this.photo = new Pass(photoFragment, all, mixing);
    this.drawing = new Pass(drawingFragment, all, mixing);
    this.edges = new Pass(linesFragment, all);
    this.tally = new Pass(tallyFragment, this.ink, mixing);
    this.crowd = new Pass(crowdFragment, all);
    this.scenery = room.material(sceneryFragment, this.ink);
  }

  set(look: Look) {
    this.look = look;
    const { renderer, scene, room, model } = this;
    // The last look would leave its mark on the plan for the floor, so the settings of this one go first.
    model.set(look);
    if (look.studio.floor?.plan && model.figure.car) {
      const roots = [model.figure.car, model.figure.assembly];
      this.plan ??= this.hold(() =>
        model.inPlace(() => drawPlan(renderer, scene, roots, model.outlines, room.uniforms)),
      );
    }
    room.set(look, this.plan);
    this.links.set(look.tone === 'dark');

    const { drawing, finish = {}, shell } = look;
    this.composite.configure(finish, !!drawing);
    this.inputs.uShellColour.value.set(...(drawing ? hexToLinear(shell) : undevelop(hexToSrgb(shell), finish)));
    if (drawing) setDrawing(this.ink, drawing);
    room.backdrop.material = drawing ? this.scenery : room.photographed;
  }

  /** Leaves the renderer as it was, however it is used in between. */
  private hold<T>(work: () => T): T {
    const { renderer } = this;
    const { autoClear, shadowMap } = renderer;
    const { autoUpdate } = shadowMap;
    const alpha = renderer.getClearAlpha();
    const colour = renderer.getClearColor(new THREE.Color());
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    shadowMap.autoUpdate = false;
    try {
      return work();
    } finally {
      renderer.autoClear = autoClear;
      renderer.setClearColor(colour, alpha);
      shadowMap.autoUpdate = autoUpdate;
      renderer.setRenderTarget(null);
    }
  }

  private fit() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const drawn = !!this.look.drawing;
    if (this.targets && size.equals(this.size) && drawn === !!this.targets.lines) return this.targets;
    this.size.copy(size);
    this.disposeTargets();
    this.composite.setSize(size.x, size.y);
    return (this.targets = createTargets(size.x, size.y, drawn, this.slow));
  }

  /**
   * Draws the picture. Sample 0 starts a new one; the samples after it refine its
   * edges, shadows and blur, each from a slightly different place.
   */
  draw(camera: THREE.PerspectiveCamera, target: THREE.Vector3, index: number) {
    const targets = this.fit();
    this.hold(() => {
      this.sample(targets, camera, target, index);
      this.composite.draw(this.renderer, targets.sum.texture);
      if (this.links.shown) this.drawLinks(camera);
    });
  }

  /** The parts hide the links that run behind them, so their depth has to be there first. */
  private drawLinks(camera: THREE.PerspectiveCamera) {
    const { renderer, scene, model, links } = this;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.clearDepth();
    model.show([]);
    const undo = [change(scene, { overrideMaterial: model.skin }), change(model.skin, { colorWrite: false })];
    renderer.render(scene, camera);
    undo.forEach((put) => put());
    model.show(model.figure.groups);
    links.draw(renderer, camera);
  }

  private sample(
    targets: ReturnType<typeof createTargets>,
    camera: THREE.PerspectiveCamera,
    target: THREE.Vector3,
    index: number,
  ) {
    const { renderer, scene, room, model, look, eye, size, inputs: r } = this;
    const { uniforms: u, floor, backdrop, key } = room;
    const drawn = !!look.drawing;
    eye.copy(camera);
    const steady = eye.projectionMatrix.clone();
    if (index) {
      const e = eye.projectionMatrix.elements;
      e[8] += ((halton(index, 2) - 0.5) * 2) / size.x;
      e[9] += ((halton(index, 3) - 0.5) * 2) / size.y;
    } else room.face(camera, target);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    eye.updateMatrixWorld();
    u.uSeed.value = index;
    u.uUnproject.value.copy(eye.projectionMatrixInverse);
    u.uCamera.value.setFromMatrix4(eye.matrixWorld);
    u.uEye.value.setFromMatrixPosition(eye.matrixWorld);

    const layers = model.layers();
    const spread = model.spread();
    const level = model.lowest();
    const ground = floor.uGround.value;
    const at = model.uniforms.uFloorAt.value;
    ground.x = at.x = level;
    const mirrors = floor.uGloss.value.x > 0 && u.uEye.value.y > level + 0.05;
    floor.uMirrorScale.value.z = mirrors ? 1 : 0;
    // The plan on the floor steps back as the body dissolves into glass, and further behind small parts.
    const plan = floor.tPlan.value && look.studio.floor?.plan;
    const gone = layers.reduce((rest, { closed, weight }) => rest - (closed ? weight : 0), 1);
    if (plan) floor.uPlan.value.x = THREE.MathUtils.lerp(plan.open, plan.apart, spread) ** gone;

    const pass = drawn ? this.drawing : this.photo;
    r.tBeauty.value = targets.beauty.texture;
    r.tShell.value = targets.skin.texture;
    [r.tNormal.value, r.tInfo.value] = targets.outlines.textures;
    [r.tCarNormal.value, r.tCarInfo.value] = targets.carOutlines.textures;
    r.uTexel.value.set(1 / size.x, 1 / size.y);
    r.uScale.value = renderer.getPixelRatio();
    this.ink.tLines.value = targets.lines?.texture ?? null;
    this.ink.tCarLines.value = targets.carLines?.texture ?? null;

    // Each layer is finished on its own and then mixed into the sum, so that a
    // drawn picture dissolves like a photograph does.
    const shares: number[] = [];
    let rest = 1;
    for (let i = layers.length - 1; i >= 0; i--) {
      shares[i] = i || index ? Math.min(1, layers[i].weight / (index + 1) / rest) : 1;
      rest *= 1 - shares[i];
    }
    const outline = (into: THREE.WebGLRenderTarget, material: THREE.ShaderMaterial) => {
      scene.overrideMaterial = material;
      renderer.setRenderTarget(into);
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
    };
    layers.forEach((layer, i) => {
      const withCar = layer.show.length ? 1 : 0;
      model.show(layer.show);
      // Glass still darkens the floor a little. A body drawn as an outline hardly does.
      ground.y = at.y = withCar || layer.shell * (drawn ? 0.2 : 0.55);
      ground.z = 1 - spread;
      const closed = layer.closed ? 1 : 0;
      model.uniforms.uOccMix.value.set(closed, (1 - closed) * (1 - spread), (1 - closed) * spread);
      model.uniforms.uOccOpen.value = 1 - closed;
      // Shadows and reflections stay the same while a single layer is refined.
      const changed = !index || layers.length > 1;
      renderer.shadowMap.needsUpdate = changed;
      eye.layers.set(0);
      eye.layers.enable(GLASS);
      backdrop.visible = false;
      if (!key.shadow.map) {
        // The backdrop reads the shadows, so there have to be some first.
        renderer.setRenderTarget(targets.beauty);
        renderer.render(scene, eye);
      }
      floor.tKey.value = key.shadow.map!.depthTexture;
      if (mirrors && changed) this.mirror(targets.mirror, steady, level);
      backdrop.visible = true;
      renderer.setRenderTarget(targets.beauty);
      renderer.render(scene, eye);
      backdrop.visible = false;
      eye.layers.set(0);
      if (drawn || layer.shell > 0) outline(targets.outlines, model.outlines);
      const faint = drawn && !layer.closed && model.faint.size > 0;
      if (layer.shell > 0) {
        model.show(model.figure.groups, false);
        if (!drawn) outline(targets.skin, model.skin);
        // A drawing takes the strength of a line from the line itself, because faint parts have their own.
        else model.strength = layer.shell;
        outline(targets.carOutlines, model.outlines);
        model.strength = 1;
      }
      if (faint) {
        // Over the car's own lines, which may be in front of them.
        model.show([]);
        model.lines = 'faint';
        renderer.setRenderTarget(targets.carOutlines);
        renderer.clear(layer.shell <= 0);
        renderer.autoClear = false;
        outline(targets.carOutlines, model.outlines);
        renderer.autoClear = true;
        model.lines = 'solid';
      }
      r.uShell.value.set(drawn ? Number(layer.shell > 0 || faint) : layer.shell, look.tone === 'dark' ? 1 : 0);
      if (targets.lines) {
        const share = changed ? 1 : 1 / (index + 1);
        this.startLines(targets, targets.outlines, targets.known!, targets.lines, share);
        if (r.uShell.value.x > 0)
          this.startLines(targets, targets.carOutlines, targets.carKnown!, targets.carLines!, share);
        [r.tNormal.value, r.tInfo.value] = targets.outlines.textures;
      }
      pass.material.blendAlpha = shares[i];
      pass.draw(renderer, targets.sum);
    });
    model.show(model.figure.groups);
  }

  /** Finds where the lines of a drawing start. */
  private startLines(
    { edges }: ReturnType<typeof createTargets>,
    outlines: THREE.WebGLRenderTarget,
    known: THREE.WebGLRenderTarget,
    lines: THREE.WebGLRenderTarget,
    share: number,
  ) {
    const { renderer, ink } = this;
    [this.inputs.tNormal.value, this.inputs.tInfo.value] = outlines.textures;
    this.edges.draw(renderer, edges!);
    ink.tEdges.value = edges!.texture;
    this.tally.material.blendAlpha = share;
    this.tally.draw(renderer, known);
    ink.tKnown.value = known.texture;
    this.crowd.draw(renderer, lines);
  }

  private mirror(into: THREE.WebGLRenderTarget, projection: THREE.Matrix4, level: number) {
    const { renderer, scene, eye, below } = this;
    const { floor } = this.room;
    const position = new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld);
    const forward = new THREE.Vector3().setFromMatrixColumn(eye.matrixWorld, 2).negate();
    const up = new THREE.Vector3().setFromMatrixColumn(eye.matrixWorld, 1);
    below.position.set(position.x, 2 * level - position.y, position.z);
    below.up.set(up.x, -up.y, up.z);
    below.lookAt(below.position.x + forward.x, below.position.y - forward.y, below.position.z + forward.z);
    below.projectionMatrix.copy(projection);
    below.projectionMatrixInverse.copy(projection).invert();
    below.updateMatrixWorld();
    below.layers.mask = eye.layers.mask;
    renderer.setRenderTarget(into);
    renderer.render(scene, below);
    floor.tMirror.value = into.texture;
    floor.tMirrorDepth.value = into.depthTexture;
    floor.uMirrorMatrix.value.multiplyMatrices(projection, below.matrixWorldInverse);
    floor.uMirrorInverse.value.copy(floor.uMirrorMatrix.value).invert();
    floor.uMirrorScale.value.setX(projection.elements[0] / 2).setY(projection.elements[5] / 2);
  }

  private disposeTargets() {
    for (const target of Object.values(this.targets ?? {})) {
      target.depthTexture?.dispose();
      target.dispose();
    }
  }
  dispose() {
    this.disposeTargets();
    for (const pass of [this.photo, this.drawing, this.edges, this.tally, this.crowd]) pass.dispose();
    this.scenery.dispose();
    this.composite.dispose();
    this.plan?.texture.dispose();
  }
}
