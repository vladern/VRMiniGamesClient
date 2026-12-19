import { ENEMY_STATS } from '../pocket-ace.constants';
import type { PocketAceEnemy, Vec3 } from '../pocket-ace.types';
import type { EnemyAction } from './bullet-patterns.types';
import { fan, ring } from './bullet-patterns';
import { add, distance, lerp, normalize, scale, sub } from './vec';

const DEG = Math.PI / 180;
const SPARK_SPEED = 1.1;
/** How fast a spark turns towards the ship, per second. Lower is easier to dodge. */
const SPARK_TURN = 1.6;
/** Closer than this a spark stops steering and flies straight, so one sharp dodge beats it. */
const SPARK_COMMIT_R = 0.8;
const ARRIVE_RATE = 1.4;
const HIVE_CALL_EVERY_S = 6;
const NONE: EnemyAction = { bullets: [], calls: 0 };

/** Moves one enemy and returns what it fires. Mutates the enemy. */
export function stepEnemy(enemy: PocketAceEnemy, ship: Vec3, dt: number): EnemyAction {
  enemy.ageS += dt;
  enemy.flashS = Math.max(0, enemy.flashS - dt);
  if (enemy.kind === 'spark') {
    homeIn(enemy, ship, dt);
    return NONE;
  }
  hover(enemy, dt);
  if (distance(enemy.pos, enemy.anchor) > 0.2 && enemy.ageS < 2.5) return NONE;
  return { bullets: fire(enemy, ship, dt), calls: callSparks(enemy, dt) };
}

/** The spark steers towards the ship, but can only turn so fast, and commits to its line when close. */
function homeIn(enemy: PocketAceEnemy, ship: Vec3, dt: number): void {
  if (distance(enemy.pos, ship) < SPARK_COMMIT_R && enemy.ageS > 0.5) enemy.committed = true;
  if (enemy.committed) {
    enemy.pos = add(enemy.pos, scale(enemy.vel, dt));
    return;
  }
  const wanted = scale(normalize(sub(ship, enemy.pos)), SPARK_SPEED);
  enemy.vel = lerp(enemy.vel, wanted, Math.min(1, SPARK_TURN * dt));
  enemy.pos = add(enemy.pos, scale(enemy.vel, dt));
}

/** Flies in to its anchor, then bobs gently around it. */
function hover(enemy: PocketAceEnemy, dt: number): void {
  const bob = Math.sin(enemy.ageS * 1.7 + enemy.id) * 0.12;
  const target = { ...enemy.anchor, y: enemy.anchor.y + bob };
  const next = lerp(enemy.pos, target, Math.min(1, ARRIVE_RATE * dt));
  enemy.vel = scale(sub(next, enemy.pos), 1 / Math.max(dt, 1e-6));
  enemy.pos = next;
}

function fire(enemy: PocketAceEnemy, ship: Vec3, dt: number): EnemyAction['bullets'] {
  enemy.fireS -= dt;
  if (enemy.fireS > 0) return [];
  const isRaging = enemy.kind === 'hive' && enemy.hp < enemy.maxHp / 2;
  enemy.fireS = ENEMY_STATS[enemy.kind].fireEveryS * (isRaging ? 0.8 : 1);
  switch (enemy.kind) {
    case 'bloom':
      enemy.spin += 11 * DEG;
      return ring(enemy.pos, ship, 8, 0.9, enemy.spin, 0.035);
    case 'fan':
      return fan(enemy.pos, ship, 5, 48 * DEG, 1.2, 0.03);
    case 'hive': {
      enemy.spin += 7 * DEG;
      const rings = ring(enemy.pos, ship, isRaging ? 16 : 12, 0.8, enemy.spin, 0.045);
      return isRaging ? [...rings, ...fan(enemy.pos, ship, 5, 40 * DEG, 1.3, 0.03)] : rings;
    }
    default:
      return [];
  }
}

/** The Hive calls two sparks every few seconds. */
function callSparks(enemy: PocketAceEnemy, dt: number): number {
  if (enemy.kind !== 'hive') return 0;
  enemy.callS -= dt;
  if (enemy.callS > 0) return 0;
  enemy.callS = HIVE_CALL_EVERY_S;
  return 2;
}
