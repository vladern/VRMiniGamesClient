/** Latest item that isn't later than `time`; if all of them are, the earliest one. */
export function newestAt<T extends { time: number }>(items: readonly T[], time: number): T | null {
  let best: T | null = null;
  let earliest: T | null = null;
  for (const item of items) {
    if (item.time <= time && (!best || item.time > best.time)) best = item;
    if (!earliest || item.time < earliest.time) earliest = item;
  }
  return best ?? earliest;
}
