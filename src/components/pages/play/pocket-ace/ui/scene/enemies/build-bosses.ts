import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { addPart } from './enemy-parts';
import type { EnemyPaint } from './enemy-parts.types';

const HALF = Math.PI / 2;

/** A tall crystal in a metal frame, with the core inside. */
export function buildPrism(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  const crystal = new T.MeshStandardMaterial({
    color: '#9fe8ff',
    emissive: '#2a6cff',
    emissiveIntensity: 0.5,
    metalness: 0.2,
    roughness: 0.08,
    transparent: true,
    opacity: 0.42,
    flatShading: true,
    depthWrite: false,
    envMap: hull.envMap,
  });
  addPart(T, group, new T.IcosahedronGeometry(0.13, 1), glow);
  const shell = addPart(T, group, new T.OctahedronGeometry(0.33, 0), crystal);
  shell.scale.y = 1.35;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addPart(T, group, new T.ConeGeometry(0.035, 0.2, 4), hull, [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [0, -a, -HALF]);
  }
  for (const side of [-1, 1]) addPart(T, group, new T.ConeGeometry(0.07, 0.14, 4), hull, [0, side * 0.46, 0], [side < 0 ? Math.PI : 0, 0, 0]);
  const ring = addPart(T, group, new T.TorusGeometry(0.42, 0.018, 6, 36), hull, [0, 0, 0], [HALF, 0, 0]);
  ring.name = 'ring_0';
}

/** A burning core inside two turning rings. Its plates are enemies of their own. */
export function buildReactor(T: Three, group: ThreeObject, { glow, hull }: EnemyPaint): void {
  addPart(T, group, new T.IcosahedronGeometry(0.2, 1), glow);
  const cage = new T.IcosahedronGeometry(0.27, 0);
  addPart(T, group, cage, new T.MeshStandardMaterial({ color: '#8c93b8', metalness: 0.9, roughness: 0.3, wireframe: true, envMap: hull.envMap }));
  for (const [i, radius] of [0.34, 0.39].entries()) {
    const ring = addPart(T, group, new T.TorusGeometry(radius, 0.022, 6, 24), hull, [0, 0, 0], [HALF * (i + 0.6), i * 0.7, 0]);
    ring.name = `ring_${i}`;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      addPart(T, ring, new T.BoxGeometry(0.05, 0.05, 0.07), k % 2 ? glow : hull, [Math.cos(a) * radius, Math.sin(a) * radius, 0], [0, 0, a]);
    }
  }
}
