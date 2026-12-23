import type { Thrown } from '../../../../../../shared/effects/blast.types';

/** A piece of a broken cube. */
export interface Shard extends Thrown {
  color: string;
}
