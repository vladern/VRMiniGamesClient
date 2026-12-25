import type { Shot, Vec3, VoltBowEvent, VoltBowState } from '../volt-bow.types';

/** How a player stands and holds the bow, in the space of the yard. */
export interface ArcherPose {
  eye: Vec3;
  ahead: Vec3;
  /** Null while the controllers are off. */
  bow: BowPose | null;
}

export interface BowPose {
  rest: Vec3;
  forward: Vec3;
  up: Vec3;
  pull: number;
  isCharged: boolean;
  isMirrored: boolean;
  /** The other hand, with the next arrow or without it. */
  hand: Vec3;
  /** Where the arrow points; null until the next one comes. */
  arrow: Vec3 | null;
}

/** The run as the host sends it: only what the guest can't work out alone. */
export type SharedRun = Pick<VoltBowState, 'status' | 'wave' | 'score' | 'gate' | 'waiting' | 'breakS' | 'archers' | 'raiders' | 'arrows' | 'stuck' | 'loose' | 'traps' | 'lanterns' | 'fallenS'> & {
  /** Batteries that are still whole. */
  whole: readonly number[];
};

/** With a number, so that one that arrives twice is played once. */
export interface NumberedEvent {
  n: number;
  event: VoltBowEvent;
}

export interface NumberedShot {
  n: number;
  shot: Shot;
}

/** A list of numbers that stands for one thing; see tuples.ts. */
export type Tuple = readonly number[];

export type RunLists = Record<'raiders' | 'arrows' | 'stuck' | 'loose' | 'lanterns', readonly Tuple[]>;

/** The run as it travels. */
export type RunPacket = Omit<SharedRun, keyof RunLists> & RunLists;
