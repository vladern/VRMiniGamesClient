import type { LayeredMusic } from '../../../../../../shared/domain/ports/layered-music.port';

/** Songs of the game. `dome` is the quiet hum of the menu. */
export type PocketAceTrack = 'dome' | 'sector-1' | 'sector-2' | 'sector-3' | 'boss' | 'victory';

export type PocketAceMusic = LayeredMusic<PocketAceTrack>;

export type PocketAceSample =
  | 'shot'
  | 'graze'
  | 'arrival'
  | 'enemy-hit'
  | 'shield-hit'
  | 'enemy-down'
  | 'mine'
  | 'laser'
  | 'pickup'
  | 'overdrive'
  | 'bomb'
  | 'ship-hit'
  | 'wave-start'
  | 'wave-clear'
  | 'boss-down'
  | 'gameover';

/** Recorded effects of the game. */
export interface PocketAceSamples {
  /** Loads the files. Call it from a user gesture. */
  wake(): void;
  /** False when the sample is not ready, so something else can sound instead. `pan` goes from -1 to 1. */
  play(sample: PocketAceSample, pan?: number, volume?: number): boolean;
  dispose(): void;
}
