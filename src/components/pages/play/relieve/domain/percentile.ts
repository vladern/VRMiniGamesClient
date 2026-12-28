/** Nearest-rank percentile, with `ratio` from 0 to 1. Returns 0 when there are no values. */
export function percentile(values: readonly number[], ratio: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(ratio * sorted.length) - 1))];
}
