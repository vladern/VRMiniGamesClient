import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { PALETTE } from './pocket-ace-palette.constants';

/* Simple meshes, built in code; the ships stand in until their models load. Every model points its nose along +Z, as `lookAt` expects. */

function glowMaterial(T: Three, color: string, intensity = 0.6): ThreeObject {
  return new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, flatShading: true, roughness: 0.6 });
}

/** The drone in the hand: a dart-shaped hull, two rotors and the red core that can be hit. */
export function buildShip(T: Three): ThreeObject {
  const group = new T.Group();
  const hull = new T.Mesh(new T.ConeGeometry(0.028, 0.09, 4), glowMaterial(T, PALETTE.ship, 0.25));
  hull.rotation.x = Math.PI / 2;
  const rotorGeometry = new T.CylinderGeometry(0.02, 0.02, 0.005, 10);
  const rotorMaterial = glowMaterial(T, PALETTE.shipGlow, 0.9);
  for (const side of [-1, 1]) {
    const rotor = new T.Mesh(rotorGeometry, rotorMaterial);
    rotor.position.set(side * 0.048, 0, -0.012);
    const arm = new T.Mesh(new T.BoxGeometry(0.03, 0.004, 0.008), glowMaterial(T, PALETTE.ship, 0.2));
    arm.position.set(side * 0.026, 0, -0.012);
    group.add(rotor, arm);
  }
  const core = new T.Mesh(new T.SphereGeometry(0.012, 10, 8), new T.MeshBasicMaterial({ color: PALETTE.core, depthTest: false }));
  core.renderOrder = 10;
  group.add(hull, core);
  return group;
}

/** Many copies of one small mesh, drawn in a single call. */
export function buildSwarm(T: Three, geometry: ThreeObject, color: string, max: number): ThreeObject {
  const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ color, toneMapped: false }), max);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}

/** Many copies of a loaded model: one instanced mesh for each of its materials. */
export function buildModelSwarm(T: Three, model: ThreeObject, max: number): ThreeObject[] {
  const parts: ThreeObject[] = [];
  model.updateMatrixWorld(true);
  model.traverse((node: ThreeObject) => {
    if (!node.isMesh) return;
    const part = new T.InstancedMesh(node.geometry.clone().applyMatrix4(node.matrixWorld), node.material, max);
    part.count = 0;
    part.frustumCulled = false;
    parts.push(part);
  });
  return parts;
}

/** The overdrive beam: a thin cylinder one metre long, stretched along Y when drawn. */
export function buildBeam(T: Three): ThreeObject {
  const material = new T.MeshBasicMaterial({ color: PALETTE.beam, transparent: true, opacity: 0.8, depthWrite: false });
  const beam = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1, 10), material);
  beam.visible = false;
  return beam;
}

/** Health bar that floats over the boss, in its color. */
export function buildBossBar(T: Three): ThreeObject {
  const group = new T.Group();
  const back = new T.Mesh(new T.PlaneGeometry(1, 0.05), new T.MeshBasicMaterial({ color: '#33111a' }));
  const fill = new T.Mesh(new T.PlaneGeometry(1, 0.05), new T.MeshBasicMaterial({ color: '#ffffff' }));
  fill.position.z = 0.001;
  group.add(back, fill);
  group.userData['fill'] = fill;
  group.visible = false;
  return group;
}

/** A flash and a ring around it, for an explosion. */
export function buildBurst(T: Three): ThreeObject {
  const group = new T.Group();
  const glow = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide };
  // Bright in the middle and black, so invisible, at the edge.
  const disc = new T.CircleGeometry(0.13, 20);
  const shades = Array.from({ length: disc.attributes.position.count * 3 }, (_, i) => (i < 3 ? 1 : 0));
  disc.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  const flash = new T.Mesh(disc, new T.MeshBasicMaterial({ color: PALETTE.burst, vertexColors: true, ...glow }));
  const ring = new T.Mesh(new T.RingGeometry(0.1, 0.115, 28), new T.MeshBasicMaterial({ color: PALETTE.burst, ...glow }));
  group.add(flash, ring);
  return group;
}
