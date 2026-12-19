import type { BossKind, EnemyKind } from '../pocket-ace.types';

export function isBoss(kind: EnemyKind): kind is BossKind {
  return kind === 'hive' || kind === 'prism' || kind === 'reactor';
}
