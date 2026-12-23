export interface BlastSpec {
  x: number;
  y: number;
  z: number;
  /** Accent of the fire, the sparks and the ring. */
  color: string;
  /** 1 is about a meter across. */
  size: number;
  /** 0 leaves out what flies: for people who asked for less motion. */
  sparks?: number;
  chunks?: number;
}

/** Something thrown by a blast. */
export interface Thrown {
  bornS: number;
  lifeS: number;
  from: readonly [number, number, number];
  speed: readonly [number, number, number];
  size: number;
  spin: number;
}

/** A blast on screen, with everything it threw. */
export interface Blast extends BlastSpec {
  bornS: number;
  seed: number;
  sparksOut: readonly Thrown[];
  chunksOut: readonly Thrown[];
}
