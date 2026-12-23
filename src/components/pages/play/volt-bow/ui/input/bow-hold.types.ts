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

/** The next arrow, not shot yet. */
export interface HeldArrow {
  nock: Vec3;
  dir: Vec3;
}

/** Everything the scene needs to draw the bow and its arrow. */
export interface BowHold {
  /** Point of the bow the arrow lies on. */
  rest: Vec3;
  forward: Vec3;
  up: Vec3;
  /** From 0 to 1. */
  pull: number;
  isDrawing: boolean;
  isCharged: boolean;
  /** In the free hand, on its way to the bow or on the string; null until the next one comes. */
  arrow: HeldArrow | null;
  /** The free hand can take the string. */
  isInReach: boolean;
  /** Held in the right hand: the open side for the arrow goes to the other side. */
  isMirrored: boolean;
}
