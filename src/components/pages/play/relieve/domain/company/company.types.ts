import type { Seat } from '../room/seat.types';
import type { Point } from '../snacks/snacks.types';

/** Where a head or a hand is in the cinema, and how it is turned: a quaternion as x, y, z, w. */
export interface Pose {
  at: Point;
  turn: readonly [number, number, number, number];
}

export type HatName = 'none' | 'headphones' | 'viking' | 'space' | 'top-hat' | 'party' | 'crown' | 'cowboy' | 'propeller' | 'popcorn' | 'cone' | 'wizard';

export interface Hat {
  name: HatName;
  label: string;
}

/** How somebody looks to the others. */
export interface Presence {
  seat: Seat;
  /** Null for who watches without a headset. */
  head: Pose | null;
  /** Left and right. */
  hands: readonly [Pose | null, Pose | null];
  hat: HatName;
  hasMic: boolean;
}

/** Sound that comes from somebody. Only who made it knows what is inside. */
export interface Voice {
  readonly id: string;
}

export interface Neighbour {
  name: string;
  here: Presence;
  voice: Voice | null;
  /** How loud they talk right now, from 0 to 1. */
  loudness: number;
}
