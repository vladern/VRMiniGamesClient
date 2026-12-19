import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { EnemyKind } from '../../domain/pocket-ace.types';
import { ENEMY_COLOR, PALETTE } from './pocket-ace-palette.constants';

/* Simple meshes, built in code; the ships stand in until their models load. Every model points its nose along +Z, as `lookAt` expects. */

function glowMaterial(T: Three, color: string, intensity = 0.6): ThreeObject {
  return new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, flatShading: true, roughness: 0.6 });
}

/** Dark dome of triangular panels around the player, and a ring on the floor. */
export function buildArena(T: Three): ThreeObject {
  const group = new T.Group();
  const shell = new T.Mesh(new T.SphereGeometry(4.05, 24, 16), new T.MeshBasicMaterial({ color: PALETTE.night, side: T.BackSide }));
  const panels = new T.LineSegments(
    new T.EdgesGeometry(new T.IcosahedronGeometry(4, 2)),
    new T.LineBasicMaterial({ color: PALETTE.domeLines, transparent: true, opacity: 0.55 })
  );
  const floor = new T.Mesh(new T.RingGeometry(0.5, 1.4, 24), new T.MeshBasicMaterial({ color: PALETTE.floor, side: T.DoubleSide }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  group.add(shell, panels, floor);
  return group;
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

/** One enemy, with its own material so it can flash and glow on its own. */
export function buildEnemy(T: Three, kind: EnemyKind): ThreeObject {
  const material = glowMaterial(T, ENEMY_COLOR[kind]);
  switch (kind) {
    case 'spark': {
      const mesh = new T.Mesh(new T.ConeGeometry(0.04, 0.12, 3), material);
      mesh.geometry.rotateX(Math.PI / 2);
      return mesh;
    }
    case 'bloom':
      return new T.Mesh(new T.IcosahedronGeometry(0.13, 0), material);
    case 'fan': {
      const mesh = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.06, 7, 1, false, 0, Math.PI), material);
      mesh.geometry.rotateX(Math.PI / 2);
      return mesh;
    }
    case 'hive': {
      const group = new T.Group();
      const core = new T.Mesh(new T.IcosahedronGeometry(0.26, 0), material);
      const halo = new T.Mesh(new T.TorusGeometry(0.45, 0.06, 5, 10), material);
      group.add(core, halo);
      group.userData['material'] = material;
      return group;
    }
  }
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

/** Health bar that floats over the boss. */
export function buildBossBar(T: Three): ThreeObject {
  const group = new T.Group();
  const back = new T.Mesh(new T.PlaneGeometry(1, 0.05), new T.MeshBasicMaterial({ color: '#33111a' }));
  const fill = new T.Mesh(new T.PlaneGeometry(1, 0.05), new T.MeshBasicMaterial({ color: ENEMY_COLOR.hive }));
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
