import type { Around } from './around.types';

/** The items on either side of `time`, out of a list in order, and how far between them it falls. */
export function around<T extends { time: number }>(items: readonly T[], time: number): Around<T> | null {
  if (items.length === 0) return null;
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (items[middle].time <= time) low = middle + 1;
    else high = middle;
  }
  const before = items[Math.max(0, low - 1)];
  const after = items[Math.min(low, items.length - 1)];
  const mix = after.time > before.time ? (time - before.time) / (after.time - before.time) : 0;
  return { before, after, mix: Math.min(1, Math.max(0, mix)) };
}
