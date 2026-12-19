import { add, distance, normalize, scale, sub } from '../../domain/engine/vec';
import type { PocketAceEnemy, PocketAceShot, Vec3 } from '../../domain/pocket-ace.types';

/** Where the two lines of a shot meet when it has no enemy ahead, in metres. */
const OPEN_SKY_M = 2.5;
const MIN_M = 0.25;
/** Share of the way to the enemy where the lines join, so they reach it as a single one. */
const JOIN_AT = 0.65;

/** Distance ahead of a shot where its two lines join: a bit before the first enemy on its way. */
export function meetDistance({ pos, vel }: Pick<PocketAceShot, 'pos' | 'vel'>, enemies: readonly PocketAceEnemy[]): number {
  const dir = normalize(vel);
  let nearest = OPEN_SKY_M;
  let hasTarget = false;
  for (const enemy of enemies) {
    const toEnemy = sub(enemy.pos, pos);
    const ahead = toEnemy.x * dir.x + toEnemy.y * dir.y + toEnemy.z * dir.z;
    if (ahead <= 0 || distance(add(pos, scale(dir, ahead)), enemy.pos) > enemy.radius * 1.3) continue;
    const reach = (ahead - enemy.radius) * JOIN_AT;
    if (!hasTarget || reach < nearest) nearest = reach;
    hasTarget = true;
  }
  return Math.max(MIN_M, nearest);
}

/** Point of the straight line from a gun to the meeting point, when the shot has covered `t` of its way. Past it, both lines are one. */
export function twinPosition(gun: Vec3, meet: Vec3, shot: Vec3, t: number): Vec3 {
  if (t >= 1) return shot;
  return add(gun, scale(sub(meet, gun), t));
}
