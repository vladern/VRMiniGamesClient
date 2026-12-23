import type { Vec3 } from '../../domain/volt-bow.types';

export type Side = 'left' | 'right';

/** A controller, in world space. */
export interface HandPose {
  pos: Vec3;
  /** Where the fist points. */
  forward: Vec3;
  /** Over the thumb. */
  up: Vec3;
}

export type HandPoses = Record<Side, HandPose | null>;

/** Everything the scene needs to draw the bow and its arrow. */
export interface BowHold {
  /** Point of the bow the arrow rests on. */
  rest: Vec3;
  forward: Vec3;
  up: Vec3;
  /** From 0 to 1. */
  pull: number;
  isDrawing: boolean;
  isCharged: boolean;
  /** Free hand, with the next arrow; null while it draws, and on a flat screen. */
  arrowHand: HandPose | null;
  /** The free hand is close enough to take the string. */
  isInReach: boolean;
}
