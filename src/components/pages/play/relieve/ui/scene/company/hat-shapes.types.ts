import type { BufferGeometry } from 'three';

export interface HatShape {
  still: BufferGeometry;
  /** The part that goes round, if any. */
  spinning: BufferGeometry | null;
}
