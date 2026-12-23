import type { LayeredMusic } from '../../../../../../shared/domain/ports/layered-music.port';
import type { Vec3 } from '../volt-bow.types';

export type VoltBowTrack = 'march' | 'siege';

export type VoltBowMusic = LayeredMusic<VoltBowTrack>;

export type VoltBowSample = 'paw' | 'boot' | 'stomp' | 'howl' | 'order' | 'roar' | 'gate' | 'whine' | 'cannon' | 'freeze' | 'horn' | 'clear' | 'lost' | 'won';

/** The head of the player: where it is and the way it looks. */
export interface Ears {
  at: Vec3;
  ahead: Vec3;
}

/** Recorded effects that come from a place of the yard. */
export interface VoltBowSamples {
  /** Call it from a gesture of the player: before that, browsers keep the sound off. */
  wake(): void;
  listen(ears: Ears): void;
  /** Without a place, it sounds everywhere. False while the sound is not ready. */
  play(sample: VoltBowSample, at?: Vec3): boolean;
  dispose(): void;
}
