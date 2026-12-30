import { ENEMY_STATS } from '../../pocket-ace.constants';
import type { EnemyKind, PocketAceEnemy } from '../../pocket-ace.types';
import { fan, ring } from '../bullet-patterns';
import type { EnemyAction, EnemyView } from '../bullet-patterns.types';
import { act } from '../enemy-action';
import { callHelp } from './call-help';
import { countdown } from './countdown';

const DEG = Math.PI / 180;
const CALL_EVERY_S = 4;
const SPARKS_PER_CALL = 2;
/** From the start, and with half its life. */
const HELP: readonly (readonly EnemyKind[])[] = [[], ['bloom', 'fan']];

/** Rings of bullets, and a swarm that comes out of its pods: without pods there is no swarm. */
export function stepHive(enemy: PocketAceEnemy, { ship, parts }: EnemyView, dt: number): EnemyAction {
  const isRaging = enemy.hp < enemy.maxHp / 2;
  const isCalling = countdown(enemy, 'callS', CALL_EVERY_S, dt);
  const swarm = isCalling ? parts.slice(0, SPARKS_PER_CALL).map((pos) => ({ kind: 'spark' as const, pos })) : [];
  const spawns = [...swarm, ...callHelp(enemy, isRaging ? 1 : 0, HELP)];
  if (!countdown(enemy, 'fireS', ENEMY_STATS.hive.fireEveryS * (isRaging ? 0.8 : 1), dt)) return act([], { spawns });
  enemy.spin += 7 * DEG;
  const rings = ring(enemy.pos, ship, isRaging ? 16 : 12, 0.8, enemy.spin, 0.045);
  return act([...rings, ...fan(enemy.pos, ship, isRaging ? 5 : 3, 40 * DEG, 1.3, 0.03)], { spawns });
}
