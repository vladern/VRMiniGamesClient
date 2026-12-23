export interface RaiderHit {
  part: 'eye' | 'body' | 'shield';
  /** Share of the step of the arrow, from 0 to 1. */
  t: number;
}
