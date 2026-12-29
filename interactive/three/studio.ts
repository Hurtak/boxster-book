import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;

// Radiance of the backdrop by elevation: a grey floor that darkens underneath,
// like the ground in a car's own shadow, a dark band at the horizon that gives
// the bodywork its waistline, then an even bright ceiling.
function backdrop(height: number) {
  if (height < 0) return lerp(0.2, 0.08, smoothstep(-height, 0.05, 0.6));
  return lerp(lerp(0.2, 0.72, smoothstep(height, 0.05, 0.45)), 0.42, smoothstep(height, 0.6, 1));
}

function studioRoom() {
  const room = new THREE.Scene();
  const dome = new THREE.SphereGeometry(20, 48, 48);
  const position = dome.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) colours.fill(backdrop(position.getY(i) / 20), i * 3, i * 3 + 3);
  dome.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  room.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // Softboxes: one long panel overhead, a strip down either flank and a small
  // panel beyond each end of the car.
  for (const [width, length, at, radiance] of [
    [2.4, 10, [0, 9, 0.5], 4.5],
    [1.3, 12, [-9.5, 5.6, 0], 7],
    [1.3, 12, [9.5, 5.6, 0], 7],
    [5, 1.3, [0, 5, 11], 5],
    [5, 1.3, [0, 5, -11], 5],
  ] as const) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(radiance, radiance, radiance), side: THREE.DoubleSide }),
    );
    panel.position.fromArray(at);
    // Turn each panel towards the middle, keeping its long side along the car.
    const facing = panel.position.clone().normalize();
    const long = Math.abs(at[2]) > 5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    const across = long.clone().cross(facing).normalize();
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, facing.clone().cross(across), facing));
    room.add(panel);
  }
  return room;
}

// The one lighting setup shared by the diagrams, their posters and the workbench.
export function studioLighting(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const room = studioRoom();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.03);
  room.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    object.material.dispose();
  });
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.72;
  scene.add(new THREE.HemisphereLight(0xf7f8ff, 0x7b8584, 0.45));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(3, 3, -4);
  scene.add(rim);
  return { key, dispose: () => environment.dispose() };
}
