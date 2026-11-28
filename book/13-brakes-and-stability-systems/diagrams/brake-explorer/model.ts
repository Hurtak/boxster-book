import * as THREE from 'three';
import { wheelBoltCircleRadius } from '../../../../interactive/models/boxster/wheel.ts';
import { annulus, box, cylinder, group, material, mesh, tube, wheel } from '../../../../interactive/models/geometry.ts';

// Nominal front friction-ring envelope is 318 × 28 mm. Other geometry is illustrative.
export function brakeAssembly() {
  const root = group('front-brake-assembly');
  root.userData = {
    units: 'metres',
    kind: 'educational schematic',
    discDiameterMm: 318,
    discThicknessMm: 28,
  };
  const steel = material('#abb5c2', 0.75, 0.4);
  const black = material('#24272c', 0.25, 0.45);
  const padMaterial = material('#8f6546', 0.05, 0.9);
  wheel(root, 'wheel', [0, 0, 0], steel);
  const rotor = group('disc', root);
  annulus(rotor, 0.159, 0.079, 0.009, steel, [-0.0095, 0, 0], true).name = 'inner-friction-ring';
  annulus(rotor, 0.159, 0.079, 0.009, steel, [0.0095, 0, 0], true).name = 'outer-friction-ring';
  for (let i = 0; i < 30; i++) {
    const angle = (i * Math.PI * 2) / 30;
    box(rotor, [0.01, 0.076, 0.003], steel, [0, Math.cos(angle) * 0.119, Math.sin(angle) * 0.119], [angle, 0, 0]);
  }
  // Raised hat: skirt joins the friction ring to the outboard mounting face.
  // Depth is illustrative. The openings line up with the wheel's bolt circle.
  annulus(rotor, 0.08, 0.073, 0.047, steel, [0.0235, 0, 0]).name = 'hat-skirt';
  const hat = new THREE.Shape();
  hat.absarc(0, 0, 0.08, 0, Math.PI * 2, false);
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.035, 0, Math.PI * 2, true);
  hat.holes.push(bore);
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const hole = new THREE.Path();
    hole.absarc(
      -Math.sin(angle) * wheelBoltCircleRadius,
      Math.cos(angle) * wheelBoltCircleRadius,
      0.007,
      0,
      Math.PI * 2,
      true,
    );
    hat.holes.push(hole);
  }
  const hatGeometry = new THREE.ExtrudeGeometry(hat, { depth: 0.012, bevelEnabled: false, curveSegments: 32 });
  hatGeometry.translate(0, 0, -0.006);
  mesh(rotor, hatGeometry, steel, [0.052, 0, 0], [0, Math.PI / 2, 0]).name = 'hat-mounting-face';
  const hub = group('hub', root, [0.022, 0, 0]);
  cylinder(hub, 0.033, 0.066, steel);
  // This car uses removable wheel bolts, not studs protruding from the hub.
  // The flange is illustrative. Its bolt openings follow the wheel pattern.
  const flange = new THREE.Shape();
  flange.absarc(0, 0, 0.08, 0, Math.PI * 2, false);
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const hole = new THREE.Path();
    hole.absarc(
      -Math.sin(angle) * wheelBoltCircleRadius,
      Math.cos(angle) * wheelBoltCircleRadius,
      0.007,
      0,
      Math.PI * 2,
      true,
    );
    flange.holes.push(hole);
  }
  const flangeGeometry = new THREE.ExtrudeGeometry(flange, {
    depth: 0.024,
    bevelEnabled: false,
    curveSegments: 32,
  });
  flangeGeometry.translate(0, 0, -0.012);
  mesh(hub, flangeGeometry, steel, [0.012, 0, 0], [0, Math.PI / 2, 0]);
  for (const [name, x] of [
    ['inner-pad', -0.024],
    ['outer-pad', 0.024],
  ] as const) {
    const pad = group(name, root, [x, 0, -0.12]);
    box(pad, [0.014, 0.135, 0.045], padMaterial);
    box(pad, [0.005, 0.14, 0.045], steel, [Math.sign(x) * 0.01, 0, 0]);
  }
  const caliper = group('caliper', root, [0, 0, -0.13]);
  // Curved monobloc cheeks follow the trailing disc arc, with machined piston-bore
  // recesses on the inner faces and smooth outer bridges across the pad window.
  const cheekShape = new THREE.Shape();
  cheekShape.moveTo(-0.044, -0.094);
  cheekShape.quadraticCurveTo(-0.056, -0.055, -0.058, 0);
  cheekShape.quadraticCurveTo(-0.056, 0.055, -0.044, 0.094);
  cheekShape.quadraticCurveTo(-0.015, 0.1, 0.024, 0.092);
  cheekShape.quadraticCurveTo(0.036, 0.088, 0.036, 0.072);
  cheekShape.lineTo(0.036, -0.072);
  cheekShape.quadraticCurveTo(0.036, -0.088, 0.024, -0.092);
  cheekShape.quadraticCurveTo(-0.015, -0.1, -0.044, -0.094);
  const cheekGeometry = new THREE.ExtrudeGeometry(cheekShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 3,
    curveSegments: 24,
  });
  cheekGeometry.translate(0, 0, -0.018);
  const recessMaterial = material('#16191d', 0.2, 0.7);
  for (const side of [-1, 1]) {
    mesh(caliper, cheekGeometry, black, [side * 0.065, 0, 0], [0, Math.PI / 2, 0]).name =
      `caliper-cheek-${side < 0 ? 'inboard' : 'outboard'}`;
    for (const y of [-0.043, 0.043]) {
      // Subtle recessed bore ring on the pad-facing cheek and machined outer boss.
      annulus(caliper, 0.027, 0.023, 0.005, black, [side * 0.045, y, 0.01]);
      cylinder(caliper, 0.023, 0.003, recessMaterial, [side * 0.0455, y, 0.01]);
      cylinder(caliper, 0.023, 0.005, black, [side * 0.084, y, 0.01]);
    }
  }
  // Curved outer monobloc bridges tie both cheeks together as one rigid casting.
  // Each bridge overlaps the cheeks' outer faces (z ≥ -0.039 m), so no gap
  // suggests a bolted or floating centre piece.
  const bridge = (name: string, widthY: number, z: number, thicknessZ: number, y = 0) => {
    const profile = new THREE.Shape();
    const hy = widthY / 2;
    const hz = thicknessZ / 2;
    profile.moveTo(-hz, -hy);
    profile.quadraticCurveTo(-hz - 0.008, 0, -hz, hy);
    profile.lineTo(hz, hy);
    profile.quadraticCurveTo(hz - 0.004, 0, hz, -hy);
    profile.closePath();
    const geometry = new THREE.ExtrudeGeometry(profile, {
      depth: 0.164,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 16,
    });
    geometry.translate(0, 0, -0.082);
    mesh(caliper, geometry, black, [0, y, z], [0, Math.PI / 2, 0]).name = name;
  };
  bridge('caliper-bridge-centre', 0.052, -0.059, 0.038, 0);
  for (const y of [-0.075, 0.075]) bridge(`caliper-bridge-${y < 0 ? 'lower' : 'upper'}`, 0.032, -0.053, 0.034, y);
  const pistons = group('pistons', root, [0, 0, -0.12]);
  for (const side of [-1, 1])
    for (const y of [-0.043, 0.043]) {
      const piston = cylinder(pistons, 0.022, 0.026, steel, [side * 0.042, y, 0]);
      piston.name = `piston-${side < 0 ? 'inboard' : 'outboard'}-${y < 0 ? 'lower' : 'upper'}`;
    }
  // PET 602-000 item 3: a stationary cover behind the disc, open around the trailing caliper.
  // The outline is an explanatory sector, not a tracing or a measured clearance.
  const cover = group('cover-plate', root, [-0.028, 0, 0]);
  const coverShape = new THREE.Shape();
  coverShape.absarc(0, 0, 0.151, Math.PI * 0.2, Math.PI * 1.8, false);
  coverShape.absarc(0, 0, 0.075, Math.PI * 1.8, Math.PI * 0.2, true);
  coverShape.closePath();
  const coverGeometry = new THREE.ExtrudeGeometry(coverShape, {
    depth: 0.002,
    bevelEnabled: false,
    curveSegments: 32,
  });
  coverGeometry.translate(0, 0, -0.001);
  mesh(cover, coverGeometry, material('#59616a', 0.45, 0.65), [0, 0, 0], [0, Math.PI / 2, 0]);

  // PET 602-000 item 15 groups the pin, spring and securing hardware.
  const retainers = group('pad-retainers', root, [0, 0, -0.177]);
  cylinder(retainers, 0.0035, 0.15, steel);
  box(retainers, [0.072, 0.057, 0.002], steel, [0, 0, -0.003]);
  for (const side of [-1, 1])
    box(retainers, [0.02, 0.057, 0.002], steel, [side * 0.043, 0, 0.003], [0, -side * 0.4, 0]);

  // Separate electrical wear lead and hydraulic supply: colours identify function.
  const wearLead = group('wear-lead', root);
  const wire = material('#496a42', 0.1, 0.7);
  tube(
    wearLead,
    [
      [0.029, 0.05, -0.14],
      [0.09, 0.08, -0.17],
      [0.08, 0.13, -0.23],
      [-0.07, 0.13, -0.23],
      [-0.11, 0.13, -0.15],
    ],
    0.0025,
    wire,
  );
  tube(
    wearLead,
    [
      [-0.029, 0.05, -0.14],
      [-0.09, 0.08, -0.16],
      [-0.11, 0.13, -0.15],
    ],
    0.0025,
    wire,
  );
  box(wearLead, [0.023, 0.012, 0.012], black, [-0.12, 0.13, -0.15]);
  for (const side of [-1, 1]) box(wearLead, [0.008, 0.014, 0.009], black, [side * 0.029, 0.05, -0.14]);

  const supply = group('brake-hose', root);
  tube(
    supply,
    [
      [-0.084, -0.04, -0.13],
      [-0.12, -0.04, -0.13],
      [-0.17, -0.02, -0.08],
    ],
    0.003,
    steel,
  );
  const hosePoints = [
    [-0.17, -0.02, -0.08],
    [-0.23, 0.05, -0.08],
    [-0.23, 0.16, -0.05],
    [-0.19, 0.22, 0.03],
  ];
  tube(supply, hosePoints, 0.005, black);
  const hoseCurve = new THREE.CatmullRomCurve3(hosePoints.map((p) => new THREE.Vector3(...p)));
  for (const t of [0.03, 0.97]) {
    const pos = hoseCurve.getPoint(t);
    const tangent = hoseCurve.getTangent(t).normalize();
    const crimp = mesh(supply, new THREE.CylinderGeometry(0.008, 0.008, 0.018, 24), steel, pos.toArray());
    crimp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  }
  // One bleed valve is shown on the standard front caliper; the PET's external
  // front crossover pipe is PR:450, so it is deliberately absent from this model.
  cylinder(caliper, 0.004, 0.012, steel, [-0.064, 0.102, -0.005], [0, 0, 0]);
  return root;
}
