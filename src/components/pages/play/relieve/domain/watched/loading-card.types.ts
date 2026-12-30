import type { Preparation } from './preparation.types';

/** The AI is on its way. */
export interface Loading {
  /** How much of its download is done, from 0 to 1, or null while there is nothing to measure. */
  share: number | null;
}

/** What tells whether somebody has to wait. */
export interface Wait {
  phase: 'preparing' | 'waiting' | 'playing' | 'paused' | 'ended';
  wantsPlay: boolean;
  /** Null when there is no AI on its way. */
  loading: Loading | null;
  preparation: Preparation | null;
  /** What the film waits for, if it is the others in the room. */
  others: string;
}

/** What somebody who waits is told, the same on the page and in the headset. */
export interface LoadingCard {
  title: string;
  /** From 0 to 100, or null when nobody knows. */
  percent: number | null;
  /** How long is left, or empty. */
  time: string;
  /** What happens next, or why this takes time. */
  note: string;
  /** Whether the film could start without the rest. */
  canStart: boolean;
}
