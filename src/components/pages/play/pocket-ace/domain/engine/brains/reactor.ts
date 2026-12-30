import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { EnemyKind, PocketAceEnemy } from '../../pocket-ace.types';
import { fan, ring } from '../bullet-patterns';
import type { BulletLaunch, EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { aimSweep, stepSweep } from '../lasers';
import { callHelp } from './call-help';
import { countdown } from './countdown';
import { spiral } from './spiral';

const DEG = Math.PI / 180;
const SPIRAL_S = 3;
const SPIRAL_ARMS = 4;
const REST_S = 1;
const SWEEP_S = 5;
const SPARKS_EVERY_S = 3.5;
/** Behind its plates, with its core bare, and nearly beaten. */
const HELP: readonly (readonly EnemyKind[])[] = [['bloom', 'fan'], ['bloom', 'bloom', 'sower'], ['fan', 'fan', 'sower']];

/** The last boss: rings behind its plates, then spirals, and lasers and sparks on top when it is nearly beaten. */
export function stepReactor(enemy: PocketAceEnemy, view: EnemyView, dt: number): EnemyAction {
  enemy.isShielded = view.parts.length > 0;
  if (enemy.isShielded) return act(rings(enemy, view, dt), { spawns: callHelp(enemy, 0, HELP) });
  if (enemy.hp > enemy.maxHp / 2) return act(spirals(enemy, view, dt), { spawns: callHelp(enemy, 1, HELP) });
  const isLaserOn = stepSweep(enemy, SWEEP_S, dt);
  enemy.laser ??= aimSweep(enemy.pos, view.ship, 3, 28, view.rng);
  const isCalling = countdown(enemy, 'callS', SPARKS_EVERY_S, dt);
  const sparks = isCalling ? [{ kind: 'spark' as const, pos: { ...enemy.pos } }] : [];
  return act(rings(enemy, view, dt), { isLaserOn, spawns: [...sparks, ...callHelp(enemy, 2, HELP)] });
}

/** A wide ring and a tight one, turning against each other, with a fan aimed at the ship. */
function rings(enemy: PocketAceEnemy, { ship }: EnemyView, dt: number): BulletLaunch[] {
  if (!countdown(enemy, 'fireS', ENEMY_STATS.reactor.fireEveryS, dt)) return [];
  enemy.spin += 9 * DEG;
  return [
    ...ring(enemy.pos, ship, 14, 0.85, enemy.spin, 0.04),
    ...ring(enemy.pos, ship, 6, 0.85, -enemy.spin, 0.035, 0.2),
    ...fan(enemy.pos, ship, 5, 50 * DEG, 1.2, 0.03),
  ];
}

/** Long spirals, and a fan in each rest so standing still is never safe. */
function spirals(enemy: PocketAceEnemy, view: EnemyView, dt: number): BulletLaunch[] {
  if (enemy.burstS > 0) {
    enemy.burstS -= dt;
    return spiral(enemy, view, dt, SPIRAL_ARMS);
  }
  if (!countdown(enemy, 'fireS', REST_S, dt)) return [];
  enemy.burstS = SPIRAL_S;
  return fan(enemy.pos, view.ship, 7, 60 * DEG, 1.2, 0.03);
}
