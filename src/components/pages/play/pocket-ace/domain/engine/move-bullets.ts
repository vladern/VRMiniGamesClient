import { ARENA_CENTER, ARENA_R, BULLET_HIT_SCALE, BULLET_LIFE_S, GRAZE_R, HEAD_CLEAR_R, HITBOX_R } from '../pocket-ace.constants';
import type { PocketAceState, Vec3 } from '../pocket-ace.types';
import type { BulletContact } from './move-bullets.types';

/**
 * Moves every bullet, drops the ones that are done and tells what they touched.
 * Written without temporary vectors, because hundreds of bullets go through it in each frame.
 */
export function moveBullets(s: PocketAceState, lastShip: Vec3, dt: number): BulletContact {
  const { head, bullets } = s;
  // Measured against the path the core swept this step, so a fast hand cannot pass through a bullet.
  const dx = s.ship.pos.x - lastShip.x;
  const dy = s.ship.pos.y - lastShip.y;
  const dz = s.ship.pos.z - lastShip.z;
  const swept = dx * dx + dy * dy + dz * dz;
  const grazes: Vec3[] = [];
  let isHit = false;
  let kept = 0;
  for (const bullet of bullets) {
    const { pos, vel } = bullet;
    bullet.ageS += dt;
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    pos.z += vel.z * dt;
    const toHead = Math.hypot(pos.x - head.x, pos.y - head.y, pos.z - head.z);
    if (bullet.ageS > BULLET_LIFE_S || toHead < HEAD_CLEAR_R) continue;
    // The wall of the dome stops it.
    if (Math.hypot(pos.x - ARENA_CENTER.x, pos.y - ARENA_CENTER.y, pos.z - ARENA_CENTER.z) > ARENA_R) continue;
    const x = pos.x - lastShip.x;
    const y = pos.y - lastShip.y;
    const z = pos.z - lastShip.z;
    const t = swept > 0 ? Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / swept)) : 0;
    const gap = Math.hypot(x - dx * t, y - dy * t, z - dz * t) - bullet.radius * BULLET_HIT_SCALE;
    if (gap < HITBOX_R && s.invulnerableS <= 0 && !isHit) {
      isHit = true;
      continue;
    }
    if (gap < GRAZE_R && !bullet.grazed) {
      bullet.grazed = true;
      grazes.push({ ...pos });
    }
    bullets[kept] = bullet;
    kept += 1;
  }
  bullets.length = kept;
  return { grazes, isHit };
}
