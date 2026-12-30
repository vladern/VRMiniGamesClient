import type { EnemyKind, PocketAceEnemy } from '../../pocket-ace.types';
import type { EnemyAction } from '../bullet-patterns.types';

/**
 * A boss calls the enemies of `groups[n]` when it gets to its phase `n`, once for each phase, so the fire
 * comes from more than one side.
 */
export function callHelp(boss: PocketAceEnemy, phase: number, groups: readonly (readonly EnemyKind[])[]): EnemyAction['spawns'] {
  if (boss.calls > phase) return [];
  boss.calls = phase + 1;
  return (groups[phase] ?? []).map((kind) => ({ kind, pos: { ...boss.pos } }));
}
