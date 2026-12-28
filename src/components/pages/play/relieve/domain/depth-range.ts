const BINS = 256;

/** Range that leaves out the 1 % nearest and farthest values, so a few outliers don't flatten the relief. */
export function depthRange(depth: Float32Array, trim = 0.01): { min: number; max: number } {
  let low = Infinity;
  let high = -Infinity;
  for (const value of depth) {
    if (value < low) low = value;
    if (value > high) high = value;
  }
  if (!(high > low)) return { min: Number.isFinite(low) ? low : 0, max: Number.isFinite(low) ? low : 0 };

  const bins = new Uint32Array(BINS);
  const toBin = (BINS - 1) / (high - low);
  for (const value of depth) bins[Math.round((value - low) * toBin)]++;

  const skip = depth.length * trim;
  let first = 0;
  for (let seen = bins[0]; seen <= skip && first < BINS - 1; seen += bins[++first]);
  let last = BINS - 1;
  for (let seen = bins[last]; seen <= skip && last > first; seen += bins[--last]);
  return last > first ? { min: low + first / toBin, max: low + last / toBin } : { min: low, max: high };
}
