import type { Vec3 } from '../../../domain/ablast.types';
import type { EnemyRig } from '../enemies/enemy-rig';

/** What the wreck needs from the view of an enemy. */
export interface WreckSource {
  /** Where it was last drawn. */
  enemyPosition(): Vec3;
  release(): EnemyRig | null;
}
