import type { DepthSpan } from './depth-span.types';

/** With less than this share of the depth of the other one, a map says nothing: its picture was too dark, as in a fade. */
const EMPTY = 0.6;

/** How much the later of two maps of a shot counts: `mix`, unless only one of them has any depth in it. */
export function fullerMap(before: DepthSpan, after: DepthSpan, mix: number): number {
  const [first, second] = [before.max - before.min, after.max - after.min];
  if (first < second * EMPTY) return 1;
  return second < first * EMPTY ? 0 : mix;
}
