import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { PALETTE } from '../pocket-ace-palette.constants';
import type { EnemyPaint } from './enemy-parts.types';

/** Glowing parts share one material, so the enemy can flash as a whole; the hull is dark metal. */
export function enemyPaint(T: Three, color: string, reflections: ThreeObject): EnemyPaint {
  return {
    glow: new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, flatShading: true, roughness: 0.4 }),
    hull: new T.MeshStandardMaterial({ color: PALETTE.hull, metalness: 0.85, roughness: 0.32, flatShading: true, envMap: reflections }),
  };
}

/** Adds a mesh to `parent`, moved and turned, and returns it. */
export function addPart(
  T: Three,
  parent: ThreeObject,
  geometry: ThreeObject,
  material: ThreeObject,
  at: readonly [number, number, number] = [0, 0, 0],
  turn: readonly [number, number, number] = [0, 0, 0]
): ThreeObject {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}
