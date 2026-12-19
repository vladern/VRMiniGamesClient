import type { EnemyKind } from '../pocket-ace.types';

export interface QueuedSpawn {
  kind: EnemyKind;
  atS: number;
}
