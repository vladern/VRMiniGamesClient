export type AblastTrack = 'orbit' | 'foundry' | 'hive' | 'boss' | 'final' | 'victory';

/** Campaign soundtrack that gets more intense with the fight. */
export interface AblastMusic {
  /** Starts (or crossfades to) a track and preloads the next one. Call it from a user gesture the first time. */
  play(track: AblastTrack, next?: AblastTrack): void;
  /** 0..1 */
  setIntensity(level: number): void;
  stop(fadeSeconds?: number): void;
  dispose(): void;
}
