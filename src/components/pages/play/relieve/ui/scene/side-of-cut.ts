import type { ShotStart } from '../../domain/film/shot.types';

/** 0 before the cut and 1 after it. Null for a frame that nobody looked at, so it may be on either side. */
export function sideOfCut({ after, from }: ShotStart, time: number): 0 | 1 | null {
  // The times of the same frame in two players may differ by a hair.
  if (time >= from - 0.001) return 1;
  return time <= after + 0.001 ? 0 : null;
}
