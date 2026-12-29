/** Above this the headset would have too little time for each refresh. */
const MOST = 90;
const TOLERANCE = 0.02;

/**
 * The refresh rate at which every picture of the film stays as long as the others: at 72, those of a film of 30 per second
 * would stay two refreshes or three in turns. The usual one if it fits, or if none does.
 */
export function matchingRate(picturesPerSecond: number, rates: readonly number[], usual: number): number {
  const fits = (rate: number): boolean => {
    const times = rate / picturesPerSecond;
    return Math.round(times) > 0 && Math.abs(times - Math.round(times)) < TOLERANCE * Math.round(times);
  };
  if (fits(usual)) return usual;
  return rates.filter((rate) => rate <= MOST && rate >= usual && fits(rate)).sort((a, b) => a - b)[0] ?? usual;
}
