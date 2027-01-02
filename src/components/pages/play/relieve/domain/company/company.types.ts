import type { Seat } from '../room/seat.types';
import type { Point } from '../snacks/snacks.types';

/** Where a head or a hand is in the cinema, and how it is turned: a quaternion as x, y, z, w. */
export interface Pose {
  at: Point;
  turn: readonly [number, number, number, number];
}

/** A head and its body, as a neck allows it. */
export interface Sitting {
  head: Pose;
  body: Pose;
  /** Where the shoulders look, as a turn around the vertical. */
  shoulders: number;
  /** How much longer the body is, to reach the seat. */
  stretch: number;
}

export type HatName = 'none' | 'headphones' | 'viking' | 'space' | 'top-hat' | 'party' | 'crown' | 'cowboy' | 'propeller' | 'popcorn' | 'cone' | 'wizard';

export interface Hat {
  name: HatName;
  label: string;
}

export type PersonName = 'cat' | 'robot' | 'bulldog' | 'chameleon' | 'wolf' | 'alien';

export interface Person {
  name: PersonName;
  label: string;
}

/** How bent each finger is, from 0, straight, to 1: thumb, index, middle, ring and little. The thumb goes from being up to lying across the palm. */
export type Fingers = readonly [number, number, number, number, number];

/** How somebody looks to the others. */
export interface Presence {
  seat: Seat;
  /** Null for who watches without a headset. */
  head: Pose | null;
  /** Left and right. */
  hands: readonly [Pose | null, Pose | null];
  /** How closed each hand is, from 0 to 1. It is all that older versions tell and understand. */
  grips: readonly [number, number];
  /** Left and right. Missing from older versions. */
  fingers?: readonly [Fingers | null, Fingers | null];
  /** Null until they choose. */
  person: PersonName | null;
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
