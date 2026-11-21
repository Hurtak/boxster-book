import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { satinSilverFinish } from './finishes.ts';

// The optional Boxster S II (408) summer fitment. The origin is the rim
// centre plane and +X points outboard, so ET places the mounting face at +X.
const sizes = {
  front: { width: 0.2032, offset: 0.057, section: 0.235, sidewall: 0.094 },
  rear: { width: 0.2286, offset: 0.043, section: 0.265, sidewall: 0.106 },
} as const;

export type RoadWheelAxle = keyof typeof sizes;
export const wheelBoltCircleRadius = 0.065;

const beadRadius = 0.2286;
const spokePitch = (Math.PI * 2) / 5;
const aroundAxle = [0, 0, -Math.PI / 2];
const faceOutward = [0, Math.PI / 2, 0];

function tyreSections(radius: number, halfWidth: number, rimHalfWidth: number) {
  const height = radius - beadRadius;
  const inner = [
    [beadRadius, -rimHalfWidth],
    [beadRadius + height * 0.26, -halfWidth * 0.97],
    [beadRadius + height * 0.53, -halfWidth],
    [beadRadius + height * 0.79, -halfWidth * 0.91],
    [radius - 0.006, -halfWidth * 0.74],
    [radius - 0.0018, -halfWidth * 0.63],
    [radius, -halfWidth * 0.47],
  ];
  return [...inner, ...inner.map(([r, x]) => [r, -x]).reverse()];
}

// The barrel profile returns along the inside wall to join both rim flanges.
function rimProfile(halfWidth: number) {
  const lip = halfWidth + 0.009;
  const sections = [
    [0.235, -lip],
    [0.24, -lip + 0.002],
    [0.24, -halfWidth + 0.003],
    [beadRadius, -halfWidth + 0.006],
    [beadRadius, -halfWidth + 0.023],
    [0.222, -halfWidth + 0.038],
    [0.222, halfWidth - 0.046],
    [beadRadius, halfWidth - 0.026],
    [beadRadius, halfWidth - 0.005],
    [0.24, halfWidth - 0.002],
    [0.241, lip - 0.004],
    [0.238, lip],
    [0.233, lip],
    [0.23, halfWidth + 0.004],
    [0.221, halfWidth - 0.005],
    [0.217, halfWidth - 0.02],
    [0.216, -halfWidth + 0.038],
    [0.221, -halfWidth + 0.023],
    [0.227, -halfWidth + 0.007],
    [0.232, -lip + 0.002],
  ];
  return [...sections, sections[0]];
}

const lathe = (profile: number[][]) =>
  new THREE.LatheGeometry(
    profile.map(([radius, x]) => new THREE.Vector2(radius, x)),
    128,
  );

function rotatePath(path: THREE.Path, angle: number) {
  const origin = new THREE.Vector2();
  return new THREE.Path(path.getPoints(10).map((point) => point.rotateAround(origin, angle)));
}

function castFace(hubFace: number, shoulder: number, depth: number) {
  const face = new THREE.Shape();
  face.absarc(0, 0, 0.233, 0, Math.PI * 2, false);
  const centre = new THREE.Path();
  centre.absarc(0, 0, 0.0358, 0, Math.PI * 2, true);
  face.holes.push(centre);

  // The two cut-outs alternate around a single casting with uninterrupted roots.
  const window = new THREE.Path();
  const arc = 0.4;
  const outerY = Math.cos(arc) * 0.213;
  const outerZ = Math.sin(arc) * 0.213;
  // Leave a bridge between the rounded window and its neighbouring bolt well.
  window.moveTo(0.094, 0);
  window.bezierCurveTo(0.094, -0.036, 0.138, -0.06, 0.183, -0.093);
  window.quadraticCurveTo(0.195, -0.101, outerY, -outerZ);
  window.absarc(0, 0, 0.213, -arc, arc, false);
  window.quadraticCurveTo(0.195, 0.101, 0.183, 0.093);
  window.bezierCurveTo(0.138, 0.06, 0.094, 0.036, 0.094, 0);

  const slot = new THREE.Path();
  slot.moveTo(0.113, 0);
  slot.quadraticCurveTo(0.113, -0.0055, 0.123, -0.0068);
  slot.bezierCurveTo(0.15, -0.0082, 0.18, -0.01, 0.201, -0.0118);
  slot.quadraticCurveTo(0.207, -0.012, 0.207, -0.006);
  slot.lineTo(0.207, 0.006);
  slot.quadraticCurveTo(0.207, 0.012, 0.201, 0.0118);
  slot.bezierCurveTo(0.18, 0.01, 0.15, 0.0082, 0.123, 0.0068);
  slot.quadraticCurveTo(0.113, 0.0055, 0.113, 0);
  for (let i = 0; i < 5; i++) {
    const angle = i * spokePitch;
    const pocket = new THREE.Path();
    pocket.absarc(
      Math.cos(angle) * wheelBoltCircleRadius,
      Math.sin(angle) * wheelBoltCircleRadius,
      0.015,
      0,
      2 * Math.PI,
      true,
    );
    face.holes.push(rotatePath(window, angle), rotatePath(slot, angle + spokePitch / 2), pocket);
  }

  const extruded = new THREE.ExtrudeGeometry(face, {
    depth,
    bevelOffset: -0.0056,
    bevelSize: 0.009,
    bevelThickness: 0.011,
    bevelSegments: 6,
    curveSegments: 20,
  });
  extruded.deleteAttribute('uv');
  extruded.deleteAttribute('normal');
  const plate = mergeVertices(extruded, 1e-6);
  extruded.dispose();
  plate.computeVertexNormals();
  const geometry = new TessellateModifier(0.023, 10).modify(plate);
  plate.dispose();

  // The tall bevel models the rounded spoke crowns. Dish the whole casting
  // towards the rim lip, carrying the normals with the radial deformation.
  const points = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3();
  const rise = shoulder - hubFace;
  const dishStart = 0.078;
  const dishLength = 0.155;
  for (let i = 0; i < points.count; i++) {
    const y = points.getX(i);
    const z = points.getY(i);
    const layer = points.getZ(i);
    const radius = Math.hypot(y, z);
    const t = THREE.MathUtils.clamp((radius - dishStart) / dishLength, 0, 1);
    const height = rise * t * t * (3 - 2 * t);
    const gradient = (rise * 6 * t * (1 - t)) / (dishLength * radius);
    // Keep the inboard mounting pad flat with a shallow edge break.
    const backBevel = layer < 0 ? 0.14 : 1;
    const nx = normals.getZ(i) / backBevel;
    normal.set(nx, normals.getX(i) - nx * gradient * y, normals.getY(i) - nx * gradient * z).normalize();
    points.setXYZ(i, hubFace - depth + layer * backBevel + height, y, z);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geometry;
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

  const { width, offset, section, sidewall } = sizes[axle];
  const halfWidth = width / 2;
  const tyreHalfWidth = section / 2;
  const radius = beadRadius + sidewall;
  const rubber = new THREE.MeshStandardMaterial({ name: 'Tyre rubber', color: '#111315', roughness: 0.94 });
  const groove = new THREE.MeshStandardMaterial({ color: '#07090a', roughness: 1, side: THREE.DoubleSide });
  const face = alloy.clone();
  face.setValues({ ...satinSilverFinish, name: 'Boxster S II silver' });

  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position = [0, 0, 0],
    rotation = [0, 0, 0],
  ) => {
    const object = new THREE.Mesh(geometry, material);
    object.position.fromArray(position);
    object.rotation.set(rotation[0], rotation[1], rotation[2]);
    root.add(object);
  };

  add(lathe(tyreSections(radius, tyreHalfWidth, halfWidth)), rubber, [0, 0, 0], aroundAxle);
  for (const fraction of [-0.38, -0.14, 0.14, 0.38]) {
    add(new THREE.TorusGeometry(radius, 0.0013, 4, 128), groove, [tyreHalfWidth * fraction, 0, 0], faceOutward);
  }

  const cuts = new THREE.BufferGeometry();
  const tread = [],
    indices = [];
  for (let i = 0; i < 96; i++) {
    const angle = (i * Math.PI * 2) / 96;
    for (const side of [-1, 1]) {
      const first = tread.length / 3;
      for (const [fraction, rotation] of [
        [0.19, angle - 0.002],
        [0.19, angle + 0.002],
        [0.66, angle + side * 0.034 - 0.002],
        [0.66, angle + side * 0.034 + 0.002],
      ]) {
        const treadRadius = fraction < 0.47 ? radius + 0.0003 : radius - 0.0025;
        tread.push(side * tyreHalfWidth * fraction, Math.cos(rotation) * treadRadius, Math.sin(rotation) * treadRadius);
      }
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  cuts.setAttribute('position', new THREE.Float32BufferAttribute(tread, 3));
  cuts.setIndex(indices);
  cuts.computeVertexNormals();
  add(cuts, groove);
  add(lathe(rimProfile(halfWidth)), face, [0, 0, 0], aroundAxle);

  const faceDepth = 0.026;
  const hubFace = offset + faceDepth;
  add(castFace(hubFace, halfWidth - 0.004, faceDepth), face);
  const boltMaterial = new THREE.MeshStandardMaterial({ color: '#52585e', metalness: 0.63, roughness: 0.34 });
  for (let i = 0; i < 5; i++) {
    const angle = i * spokePitch;
    const y = Math.cos(angle) * wheelBoltCircleRadius;
    const z = Math.sin(angle) * wheelBoltCircleRadius;
    add(new THREE.CylinderGeometry(0.009, 0.0105, 0.009, 6), boltMaterial, [hubFace - 0.01, y, z], aroundAxle);
  }

  const cap = new THREE.MeshStandardMaterial({ color: '#bfc5cb', metalness: 0.58, roughness: 0.34 });
  add(new THREE.CylinderGeometry(0.037, 0.034, 0.007, 48), cap, [hubFace + 0.006, 0, 0], aroundAxle);
  const shield = new THREE.Shape([
    new THREE.Vector2(-0.012, 0.016),
    new THREE.Vector2(0.012, 0.016),
    new THREE.Vector2(0.009, -0.006),
    new THREE.Vector2(0, -0.017),
    new THREE.Vector2(-0.009, -0.006),
  ]);
  add(new THREE.ShapeGeometry(shield), boltMaterial, [hubFace + 0.0098, 0, 0], faceOutward);
  const valve = 2 * spokePitch;
  add(
    new THREE.CylinderGeometry(0.0035, 0.004, 0.016, 12),
    rubber,
    [halfWidth + 0.006, Math.cos(valve) * 0.219, Math.sin(valve) * 0.219],
    [valve, 0, -Math.PI / 2 - 0.3],
  );
  return root;
}
