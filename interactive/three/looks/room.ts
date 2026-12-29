import * as THREE from 'three';
import { backdropFragment } from './backdrop.ts';
import { undevelop } from './finish.ts';
import type { Plan } from './floor-plan.ts';
import { floorExtent } from './occlusion.ts';
import { hexToLinear, hexToSrgb, passVertex, type RGB, type Uniforms } from './pass.ts';
import { PANELS, world } from './shaders.ts';
import type { Look, Panel, Tone } from './types.ts';

export const tone = (value: Tone): RGB =>
  typeof value === 'number' ? [value, value, value] : (hexToLinear(value[0]).map((v) => v * value[1]) as RGB);

/**
 * The studio around the car. It turns with the viewer: its own axes run to the
 * right of the picture, up, and towards the viewer.
 */
export class Room {
  /** What the backdrop, the car's materials and the finishing passes know about the room. */
  readonly uniforms = {
    uPanel: { value: Array.from({ length: PANELS * 4 }, () => new THREE.Vector4()) },
    uPanels: { value: 0 },
    uDome: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uDomeAt: { value: new THREE.Vector4() },
    uFloorBounce: { value: new THREE.Vector3() },
    uRig: { value: new THREE.Matrix3() },
    uKeyRight: { value: new THREE.Vector4() },
    uKeyUp: { value: new THREE.Vector4() },
    uKeyAway: { value: new THREE.Vector4() },
    uKeySoft: { value: new THREE.Vector4() },
    uSeed: { value: 0 },
    tFloorOcc: { value: null as THREE.Texture | null },
    uFloorExtent: { value: new THREE.Vector2(...floorExtent) },
    // The eye.
    uUnproject: { value: new THREE.Matrix4() },
    uCamera: { value: new THREE.Matrix3() },
    uEye: { value: new THREE.Vector3() },
  };
  /** What only the backdrop needs. */
  readonly floor = {
    cNear: { value: new THREE.Vector3() },
    cFar: { value: new THREE.Vector3() },
    cWall: { value: new THREE.Vector3() },
    cTop: { value: new THREE.Vector3() },
    uPool: { value: new THREE.Vector4() },
    uBack: { value: new THREE.Vector4() },
    uAmbient: { value: new THREE.Vector3() },
    uGround: { value: new THREE.Vector4() },
    tKey: { value: null as THREE.Texture | null },
    tMirror: { value: null as THREE.Texture | null },
    tMirrorDepth: { value: null as THREE.Texture | null },
    tPlan: { value: null as THREE.Texture | null },
    uKeyMatrix: { value: new THREE.Matrix4() },
    uMirrorMatrix: { value: new THREE.Matrix4() },
    uMirrorInverse: { value: new THREE.Matrix4() },
    uGloss: { value: new THREE.Vector3() },
    uMirrorScale: { value: new THREE.Vector3() },
    uPlan: { value: new THREE.Vector3() },
    cPlan: { value: new THREE.Vector3() },
    uBeam: { value: 0 },
  };
  readonly backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** Draws floor and wall as a camera sees them. */
  readonly photographed: THREE.ShaderMaterial;
  readonly key = new THREE.DirectionalLight();
  private readonly rim = new THREE.DirectionalLight();
  /** Everything of the room that is part of the scene; hidden while no look is drawn. */
  readonly group = new THREE.Group();
  /** Directions the lights come from, in the room's own axes. */
  private readonly from = new Map<THREE.DirectionalLight, THREE.Vector3>();
  private readonly generator: THREE.PMREMGenerator;
  private reflections?: THREE.WebGLRenderTarget;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
  ) {
    this.generator = new THREE.PMREMGenerator(renderer);
    this.photographed = this.material(backdropFragment);
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.photographed);
    this.backdrop.frustumCulled = false;
    this.backdrop.renderOrder = -1000;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    Object.assign(this.key.shadow.camera, { left: -3.3, right: 3.3, top: 3.3, bottom: -3.3, near: 0.5, far: 20 });
    // three.js would do this with the first shadow, when the floor has already been told where to look for it.
    this.key.shadow.camera.updateProjectionMatrix();
    for (const light of [this.key, this.rim]) this.group.add(light, light.target);
    this.group.add(this.backdrop);
    this.group.visible = false;
    scene.add(this.group);
  }

  /** Draws what is behind the car, knowing all about the room. */
  material(fragmentShader: string, inputs: Uniforms = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: passVertex,
      fragmentShader,
      uniforms: { ...this.uniforms, ...this.floor, ...inputs },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  set({ studio, finish = {} }: Look, plan?: Plan) {
    const { uniforms: u, floor } = this;
    const { dome, key, floor: ground } = studio;
    this.setPanels(studio.panels);
    u.uDomeAt.value.set(...dome.at);
    dome.tones.forEach((value, i) => u.uDome.value[i].set(...tone(value)));
    u.uFloorBounce.value.set(...tone(studio.bounce));
    floor.uGround.value.w = studio.overhead ?? 0;
    floor.uBeam.value = studio.lamps ? 1 : 0;
    const { head, blur, fade } = ground?.gloss ?? { head: 0, blur: 0, fade: 0 };
    floor.uGloss.value.set(head, blur, fade);
    const drawn = ground?.plan ? plan : undefined;
    floor.tPlan.value = drawn?.texture ?? null;
    if (ground) {
      // The floor is asked for by its colour on the page, so undo what the finish will do to it.
      const colour = (hex: string) => undevelop(hexToSrgb(hex), finish);
      const { near, far, wall, top = wall, pool, back = 40, rise = [0, 3], shade, grain = 0 } = ground;
      floor.cNear.value.set(...colour(near));
      floor.cFar.value.set(...colour(far));
      floor.cWall.value.set(...colour(wall));
      floor.cTop.value.set(...colour(top));
      floor.uPool.value.set(...pool);
      floor.uBack.value.set(back, ...rise, grain);
      floor.uAmbient.value.set(...tone(shade));
      const [across, along] = drawn?.size ?? [0, 0];
      floor.uPlan.value.set(drawn ? 1 : 0, across / 2, along / 2);
      if (ground.plan) floor.cPlan.value.set(...colour(ground.plan.colour));
    }

    const { softness } = key;
    u.uKeySoft.value.set(softness, 0.004, Math.max(0.01, softness * 1.1), Math.max(0.02, softness * 0.9));
    for (const [light, beam] of [
      [this.key, key],
      [this.rim, studio.rim],
    ] as const) {
      this.from.set(light, new THREE.Vector3(...(beam?.from ?? [0, 1, 0])).normalize());
      light.color.setRGB(...hexToLinear(beam?.colour ?? '#ffffff'));
      light.intensity = beam?.power ?? 0;
    }
    this.capture();
  }

  private setPanels(panels: Panel[]) {
    const { uPanel, uPanels } = this.uniforms;
    if (panels.length > PANELS) throw new Error(`A room has at most ${PANELS} light panels`);
    uPanels.value = panels.length;
    panels.forEach((panel, i) => {
      const { at, size, aim, power, colour = '#ffffff', soft } = panel;
      const facing = new THREE.Vector3(...aim).sub(new THREE.Vector3(...at)).normalize();
      const right =
        Math.abs(facing.y) > 0.98
          ? new THREE.Vector3(1, 0, 0)
          : new THREE.Vector3(0, 1, 0).cross(facing).negate().normalize();
      const up = facing.clone().cross(right).negate();
      if (up.y < 0 || (Math.abs(up.y) < 0.05 && up.z > 0)) up.negate();
      right.multiplyScalar(size[0] / 2);
      up.multiplyScalar(size[1] / 2);
      const [centre, across, height, radiance] = uPanel.value.slice(i * 4);
      centre.set(...at, 0);
      across.set(...right.toArray(), soft);
      height.set(...up.toArray(), 0);
      radiance.set(...tone([colour, power]), 0);
    });
  }

  /** The room as a surface in the middle of the car reflects it. */
  private capture() {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
      varying vec3 vD; uniform vec3 uFrom;
      ${world}
      void main() {
        vec3 rd = normalize(vD);
        vec3 c = lookDome(vec3(rd.x, max(rd.y, 0.), rd.z), .02) + lookPanels(uFrom, rd, .012);
        gl_FragColor = vec4(min(mix(c, uFloorBounce, smoothstep(.01, -.03, rd.y)), vec3(200.)), 1.);
      }`,
      uniforms: { ...this.uniforms, uFrom: { value: new THREE.Vector3(0, 0.7, 0) } },
    });
    const box = new THREE.BoxGeometry(10, 10, 10);
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(box, material));
    const { shadowMap } = this.renderer;
    const { enabled } = shadowMap;
    shadowMap.enabled = false;
    this.reflections?.dispose();
    this.reflections = this.generator.fromScene(room, 0, 0.1, 100, { size: 256 });
    shadowMap.enabled = enabled;
    material.dispose();
    box.dispose();
    this.scene.environment = this.reflections.texture;
  }

  /** Turns the room to where the camera now stands. */
  face(camera: THREE.PerspectiveCamera, target: THREE.Vector3) {
    const { uniforms: u, key } = this;
    const angle = Math.atan2(camera.position.x - target.x, camera.position.z - target.z);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    u.uRig.value.set(c, 0, -s, 0, 1, 0, s, 0, c);
    this.scene.environmentRotation.set(0, angle, 0);
    const back = u.uRig.value.clone().transpose();
    for (const [light, from] of this.from) {
      light.target.position.set(0, 0.45, 0);
      light.position.copy(from).applyMatrix3(back).multiplyScalar(9).add(light.target.position);
      light.updateMatrixWorld();
      light.target.updateMatrixWorld();
    }
    key.shadow.updateMatrices(key);
    const { matrixWorld, right, left, top, bottom, near, far } = key.shadow.camera as THREE.OrthographicCamera;
    const axis = (i: number) => new THREE.Vector3().setFromMatrixColumn(matrixWorld, i);
    u.uKeyRight.value.set(...axis(0).toArray(), right - left);
    u.uKeyUp.value.set(...axis(1).toArray(), top - bottom);
    u.uKeyAway.value.set(...axis(2).negate().toArray(), far - near);
    this.floor.uKeyMatrix.value.copy(key.shadow.matrix);
  }

  /** Leaves the scene to its own lights. */
  leave() {
    const { group, key, scene } = this;
    group.visible = false;
    scene.environmentRotation.set(0, 0, 0);
    // The scene's own shadows are of another kind, and so would be the ones kept here.
    key.shadow.map?.dispose();
    key.shadow.map = null;
  }

  dispose() {
    this.reflections?.dispose();
    this.generator.dispose();
    this.key.shadow.dispose();
    this.backdrop.geometry.dispose();
    this.photographed.dispose();
    this.group.removeFromParent();
  }
}
