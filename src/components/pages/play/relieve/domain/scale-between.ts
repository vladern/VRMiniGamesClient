/** Values under this share of the largest one are too far away to tell anything. */
const TOO_FAR = 0.1;
/** With less to compare than this share of the map, nothing can be said. */
const LEAST = 0.02;
/** One value out of these is enough. */
const STRIDE = 7;
const LIMITS = { min: 0.75, max: 1.33 };

/** What the values of a map have to be multiplied by to be in the scale of another. What moved is outvoted by the rest. */
export function scaleBetween(reference: Float32Array, map: Float32Array): number {
  const from = largest(reference) * TOO_FAR;
  const fromMap = largest(map) * TOO_FAR;
  const ratios: number[] = [];
  for (let i = 0; i < map.length; i += STRIDE) if (reference[i] > from && map[i] > fromMap) ratios.push(reference[i] / map[i]);
  if (ratios.length === 0 || ratios.length < (map.length / STRIDE) * LEAST) return 1;
  ratios.sort((a, b) => a - b);
  return Math.min(LIMITS.max, Math.max(LIMITS.min, ratios[ratios.length >> 1]));
}

function largest(values: Float32Array): number {
  let most = 0;
  for (const value of values) if (value > most) most = value;
  return most;
}
