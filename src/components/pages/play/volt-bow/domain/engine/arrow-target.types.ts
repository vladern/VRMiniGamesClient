import type { Battery, Lantern, Raider, TrapId, Vec3, VoltBowState } from '../volt-bow.types';
import type { RaiderHit } from './raider-hit.types';

/** What an arrow has found on its way. */
export type ArrowTarget =
  | { what: 'gong' }
  | { what: 'yard'; normal: Vec3 }
  | { what: 'trap'; id: TrapId }
  | { what: 'raider'; raider: Raider; hit: RaiderHit }
  | { what: 'battery'; battery: Battery }
  | { what: 'lantern'; lantern: Lantern };

/** Everything that moves or changes, and can be hit. */
export type YardNow = Pick<VoltBowState, 'status' | 'raiders' | 'batteries' | 'lanterns' | 'traps'>;

export interface ArrowHit {
  at: Vec3;
  target: ArrowTarget;
}
