export function nearestTo<T extends { time: number }>(items: readonly T[], time: number): T | null {
  let best: T | null = null;
  for (const item of items) {
    if (!best || Math.abs(item.time - time) < Math.abs(best.time - time)) best = item;
  }
  return best;
}
