/** Soundtrack of a game, with a layer that gets louder with the fight. `Track` lists its songs. */
export interface LayeredMusic<Track extends string> {
  /** Starts (or crossfades to) a track and preloads the next one. Call it from a user gesture the first time. */
  play(track: Track, next?: Track): void;
  /** 0..1 */
  setIntensity(level: number): void;
  /** Volume of `count` bands now, low notes first, from 0 to 1. Null while nothing sounds. */
  levels(count: number): readonly number[] | null;
  stop(fadeSeconds?: number): void;
  dispose(): void;
}
