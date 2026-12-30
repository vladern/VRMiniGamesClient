import { ENEMY_STATS, TELEGRAPH_S } from '../pocket-ace.constants';
import type { EnemyKind, PocketAceEnemy, Vec3 } from '../pocket-ace.types';
import { BOSS_ANCHOR, anchorPoint, bendPoint } from './spawn-points';
import { copy } from './vec';

/** An enemy that starts at `pos`. Bosses go to the middle, the rest to a point of their own. */
export function newEnemy(id: number, kind: EnemyKind, pos: Vec3, isBoss: boolean, rng: () => number): PocketAceEnemy {
  const { hp, radius, fireEveryS } = ENEMY_STATS[kind];
  const anchor = isBoss ? copy(BOSS_ANCHOR) : anchorPoint(rng);
  return {
    id,
    kind,
    pos: copy(pos),
    vel: { x: 0, y: 0, z: 0 },
    from: copy(pos),
    bend: isBoss ? copy(anchor) : bendPoint(pos, anchor, rng),
    anchor,
    hp,
    maxHp: hp,
    radius,
    ageS: 0,
    // A first volley soon after arriving, then the regular rhythm.
    fireS: TELEGRAPH_S + rng() * fireEveryS,
    callS: isBoss ? 3 : 0.3,
    burstS: 0,
    calls: 0,
    isShielded: false,
    laser: null,
    ownerId: null,
    orbit: Math.atan2(pos.x, -pos.z),
    spin: kind === 'sower' ? -Math.sign(pos.x) || 1 : rng() * Math.PI,
    flashS: 0,
    committed: false,
  };
}
