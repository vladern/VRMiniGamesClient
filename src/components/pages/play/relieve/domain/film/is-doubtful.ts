import type { Likeness } from './likeness.types';
import { middle } from './middle';

/** Halves of normal films are less alike than this. */
const DOUBTFUL = 0.55;
const LEAST_MOMENTS = 3;

/** Whether a few more moments could still show that a film is 3D. */
export function isDoubtful({ across, down }: Likeness): boolean {
  return [across, down].some((likeness) => likeness.length < LEAST_MOMENTS || middle(likeness) >= DOUBTFUL);
}
