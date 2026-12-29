import type { DepthSpan } from './depth-span.types';

/** What to multiply by and then add to a value from 0 to 1 of the span `from`, to have it in the span `to`. */
export function betweenSpans(from: DepthSpan, to: DepthSpan): [number, number] {
  const size = to.max - to.min;
  return size > 0 ? [(from.max - from.min) / size, (from.min - to.min) / size] : [0, 0.5];
}
