import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';

/** The two materials of an enemy built in code. */
export interface EnemyPaint {
  readonly glow: ThreeObject;
  readonly hull: ThreeObject;
}

/** Puts the parts of one kind of enemy in its group. */
export type EnemyBuilder = (T: Three, group: ThreeObject, paint: EnemyPaint) => void;
