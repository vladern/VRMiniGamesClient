export interface RaiderHit {
  part: 'eye' | 'body' | 'shield' | 'tank';
  /** Share of the step of the arrow, from 0 to 1. */
  t: number;
  /** Which canister. */
  tank?: number;
}
