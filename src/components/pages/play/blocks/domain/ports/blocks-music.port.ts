/** Music that follows the clock of the game: its kick drum sounds each time the piece falls. */
export interface BlocksMusic {
  /** Call it from a user gesture: browsers only let audio start then. */
  wake(): void;
  /** Keeps the song at `beat` going at the tempo of `level`. `intensity` goes from 0 (only the base) to 1 (every layer). */
  follow(beat: number, level: number, intensity: number): void;
  /** Fades out; `follow` brings it back. */
  hush(): void;
  dispose(): void;
}
