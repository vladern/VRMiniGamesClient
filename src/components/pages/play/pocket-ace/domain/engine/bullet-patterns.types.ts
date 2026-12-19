import type { EnemyKind, Vec3 } from '../pocket-ace.types';

/** A bullet about to be fired. */
export interface BulletLaunch {
  pos: Vec3;
  vel: Vec3;
  radius: number;
}

/** What an enemy does in one step. */
export interface EnemyAction {
  bullets: BulletLaunch[];
  spawns: { kind: EnemyKind; pos: Vec3 }[];
  /** True when it ends itself, as a mine does when it bursts. */
  isSpent: boolean;
  /** True when its lasers have just lit up. */
  isLaserOn: boolean;
}

/** What an enemy knows about the game when it decides. */
export interface EnemyView {
  ship: Vec3;
  pace: number;
  rng: () => number;
  /** Its own parts still alive: pods of the Hive, plates of the Reactor. */
  parts: readonly Vec3[];
}
