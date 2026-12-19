import type { Vec3 } from '../pocket-ace.types';

/** What the bullets touched in one step. */
export interface BulletContact {
  /** Where each new graze happened. */
  grazes: Vec3[];
  isHit: boolean;
}
