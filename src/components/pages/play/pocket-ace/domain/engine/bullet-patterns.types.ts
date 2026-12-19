import type { Vec3 } from '../pocket-ace.types';

/** A bullet about to be fired. */
export interface BulletLaunch {
  pos: Vec3;
  vel: Vec3;
  radius: number;
}

/** What an enemy does in one step: bullets it fires and sparks it calls in. */
export interface EnemyAction {
  bullets: BulletLaunch[];
  calls: number;
}
