export type VoltBowSound =
  | 'creak' | 'loose' | 'clank' | 'shield' | 'crack' | 'wreck' | 'gong' | 'blast' | 'barrier' | 'charge' | 'lantern' | 'horn' | 'clear' | 'thud' | 'lost' | 'won';

export interface VoltBowSoundPlace {
  /** From -1, left, to 1, right. */
  pan?: number;
  /** From 0 to 1. */
  volume?: number;
  /** 1 is the normal pitch. */
  pitch?: number;
}

export interface VoltBowSounds {
  play(sound: VoltBowSound, place?: VoltBowSoundPlace): void;
}
