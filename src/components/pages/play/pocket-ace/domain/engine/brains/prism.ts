import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { EnemyKind, PocketAceEnemy } from '../../pocket-ace.types';
import { fan, ring } from '../bullet-patterns';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { aimSweep, stepSweep } from '../lasers';
import { callHelp } from './call-help';
import { countdown } from './countdown';

const DEG = Math.PI / 180;
const SWEEP_S = 4;
const VOLLEY_EVERY_S = 0.9;
const CAGE_RING_EVERY_S = 1.2;
/** As soon as it arrives, and with half its life. */
const HELP: readonly (readonly EnemyKind[])[] = [
  ['bloom', 'fan', 'sower'],
  ['bloom', 'fan', 'sower', 'sower'],
];

/** Spins inside a cage of lasers, where nothing hurts it but it fires rings; its core is bare only while it stands still. */
export function stepPrism(enemy: PocketAceEnemy, { ship, rng }: EnemyView, dt: number): EnemyAction {
  const isRaging = enemy.hp < enemy.maxHp / 2;
  const spawns = callHelp(enemy, isRaging ? 1 : 0, HELP);
  if (enemy.laser) {
    const isLaserOn = stepSweep(enemy, SWEEP_S, dt);
    enemy.isShielded = enemy.laser !== null;
    if (!countdown(enemy, 'callS', CAGE_RING_EVERY_S, dt)) return act([], { isLaserOn, spawns });
    enemy.spin += 13 * DEG;
    return act(ring(enemy.pos, ship, isRaging ? 16 : 12, 0.8, enemy.spin, 0.04), { isLaserOn, spawns });
  }
  if (countdown(enemy, 'fireS', ENEMY_STATS.prism.fireEveryS, dt)) {
    enemy.laser = aimSweep(enemy.pos, ship, isRaging ? 4 : 3, 30, rng);
    enemy.isShielded = true;
    return act([], { spawns });
  }
  if (!countdown(enemy, 'callS', VOLLEY_EVERY_S, dt)) return act([], { spawns });
  enemy.spin += 13 * DEG;
  const volley = fan(enemy.pos, ship, isRaging ? 7 : 5, 55 * DEG, 1.15, 0.032);
  return act([...volley, ...ring(enemy.pos, ship, 8, 0.9, enemy.spin, 0.035, 0.2)], { spawns });
}
