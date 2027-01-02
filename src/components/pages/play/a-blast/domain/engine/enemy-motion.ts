import type { AblastEnemy } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import type { MotionTarget } from './enemy-motion.types';

/** Where each enemy type wants to be right now. */
function motionTarget(enemy: AblastEnemy, parent: AblastEnemy | undefined): MotionTarget {
  const { baseX: x, baseY: y, z, phase } = enemy;
  if (enemy.type === 'node' && parent) {
    const a = (enemy.orbitAngle ?? 0) + phase * 0.9;
    return { x: parent.x + Math.cos(a) * 1.9, y: parent.y + Math.sin(a) * 1.3, z: parent.z + 0.6, follow: 7 };
  }
  if ((enemy.type === 'bomb' || enemy.type === 'nurse') && parent) {
    // They cling to their mother; their base is the offset from her.
    return { x: parent.x + x, y: parent.y + y, z: parent.z + 0.9, follow: 4 };
  }
  switch (enemy.type) {
    case 'hopper':
    case 'spitter':
      // Hanging from a thread.
      return { x: x + Math.sin(phase * 1.1) * 0.35, y, z, follow: 3 };
    case 'weaver':
      return { x, y, z, follow: 3 };
    case 'diver':
      return { x: x + Math.sin(phase * 3) * 0.5, y, z, follow: 3.5 };
    case 'brute':
      // Lunges closer between attacks.
      return { x: x + Math.sin(phase * 0.7) * 2.2, y, z: -8 + Math.max(0, Math.sin(phase * 0.55)) * 2.6, follow: 2.4 };
    case 'warden':
      return { x: x + Math.sin(phase * 0.45) * 2.4, y: y + Math.sin(phase * 0.9) * 0.4, z, follow: 3.5 };
    case 'hive':
      return { x: x + Math.sin(phase * 0.42) * 3.6, y: y + Math.sin(phase * 0.7) * 0.4, z, follow: 3.5 };
    case 'scout':
      return { x: x + Math.sin(phase * 1.4) * 0.9, y: y + Math.cos(phase * 1.2) * 0.5, z, follow: 3.5 };
    case 'striker':
      return { x: x + Math.sin(phase * 2.1) * 1.8, y: y + Math.sin(phase * 1.1) * 0.35, z, follow: 3.5 };
    default:
      return { x: x + Math.sin(phase * 0.9) * 1.1, y: y + Math.cos(phase * 0.7) * 0.45, z, follow: 3.5 };
  }
}

export function moveEnemy(world: AblastWorld, enemy: AblastEnemy, dt: number): void {
  const parent = enemy.orbitOf !== undefined ? world.state.enemies.find((e) => e.id === enemy.orbitOf) : undefined;
  const target = motionTarget(enemy, parent);
  enemy.vx = (target.x - enemy.x) * target.follow;
  enemy.vy = (target.y - enemy.y) * target.follow;
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.z += (target.z - enemy.z) * Math.min(1, target.follow * dt);
}
