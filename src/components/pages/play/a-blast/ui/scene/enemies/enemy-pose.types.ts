import type { ThreeObject } from '../../../../../../shared/aframe/three.types';

/** What a body is doing right now, all smoothed. */
export interface EnemyMood {
  timeS: number;
  /** Different for each enemy, so they don't move in step. */
  seed: number;
  /** 0 calm, 1 about to fire. */
  charge: number;
  /** 1 right after a shot, then back to 0. */
  recoil: number;
  /** 1 right after a hit, then back to 0. */
  hurt: number;
  /** Speed sideways and up, in m/s. */
  vx: number;
  vy: number;
  /** Seconds spent charging so far. What speeds up with the charge adds this: `timeS * charge` would jump. */
  rushS: number;
  /** Meters moved sideways so far. */
  walkedM: number;
  /** 0 to 1: folded for an attack run. */
  dive: number;
  /** Boss: 0 to 1, its armor is open. */
  open: number;
}

/** Turns a part (radians, around its hinge) and stretches it. Parts a model doesn't have are ignored. */
export type PosePart = (part: string, x: number, y: number, z: number, stretchY?: number) => void;

/** Moves the parts of one kind of body. */
export type BodyPose = (mood: EnemyMood, pose: PosePart) => void;

/** A moving part and the turn it had when it was exported. */
export interface Joint {
  node: ThreeObject;
  x: number;
  y: number;
  z: number;
}
