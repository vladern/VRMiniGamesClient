import type { Raider, RaiderKind, Vec3 } from '../../../domain/volt-bow.types';

export interface LegSpec {
  /** Joint of the leg, and the place of its foot when it stands still: meters to the side and ahead of the raider. */
  hip: { x: number; z: number };
  foot: { x: number; z: number };
  /** When it takes its step, as a share of the whole cycle. */
  turn: number;
  /** Where the knee goes: to the side, ahead and, for a spider, up. */
  knee: { x: number; y?: number; z: number };
}

export interface GaitSpec {
  legs: readonly LegSpec[];
  hipY: number;
  thigh: number;
  shin: number;
  /** From the ground to the joint of the foot. */
  ankle: number;
  /** Meters run while every leg takes one step. */
  stride: number;
  /** Share of the cycle that a foot is in the air: over a half, there are moments with no foot on the ground. */
  air: number;
  /** How high the foot goes. */
  step: number;
  /** How much the toes hang when the foot goes up, in radians. */
  toes: number;
  /** The weight goes away from the foot in the air: meters to the side for each meter of its distance. */
  sway: number;
  /** The body is at its lowest at this moment of the cycle and half a cycle later, and flies between them: meters up and down. */
  low: number;
  bounce: number;
  /** Turns of the body at the rhythm of the legs, in radians: forward all the time, up and down, and around the vertical. */
  lean: number;
  rock: number;
  twist: number;
  /** Share of its blow that the ram on its back does, instead of the whole body. */
  ram: number;
}

export interface Foot {
  /** In the world, on the ground or in the air. */
  at: Vec3;
  /** Where it was before this step. */
  from: Vec3;
  /** From 0 to 1 along its step; null while it stands. */
  air: number | null;
  /** Share of its turn that had gone by when it left the ground. */
  late: number;
}

/** What the feet need to know of a raider. */
export type Walker = Pick<Raider, 'id' | 'kind' | 'pos' | 'yaw' | 'walked'>;

/** How a raider is moving: it lasts from one frame to the next. */
export interface Walk {
  phase: number;
  walked: number;
  /** Where the body looks; it follows the way softly. */
  yaw: number;
  /** 1 while it runs, 0 when it stands. */
  pace: number;
  feet: Foot[];
  /** Seconds since it shouted. */
  shoutS: number;
}

/** A foot that has just met the ground. */
export interface Footstep {
  kind: RaiderKind;
  at: Vec3;
}
