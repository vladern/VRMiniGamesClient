/** A place in the cinema, in metres. */
export interface Point {
  x: number;
  y: number;
  z: number;
}

export type SnackName = 'popcorn' | 'drink';

/** What a hand can have: one of them, or some popcorn between the fingers. */
export type SnackHold = SnackName | 'handful';

export interface HandNow {
  /** The same for as long as it is the same hand. */
  id: string;
  point: Point;
  /** What it has just begun to do: pick with the fingers, or grab with the whole hand. */
  press: 'pick' | 'grab' | null;
  isClosed: boolean;
}

export interface Snack {
  /** The middle of its base. It always stands up. */
  point: Point;
  /** From 1, full, to 0. */
  left: number;
  heldBy: string | null;
}

export interface SnackEvent {
  kind: 'take' | 'grab' | 'put' | 'crunch' | 'sip' | 'slurp' | 'fill';
  /** The hand it has to do with, if any. */
  hand: string | null;
}

/** Popcorn in the air. */
export interface Crumb {
  point: Point;
  speed: Point;
  age: number;
}
