const LIVE_MAPS_KEPT = 6;
/** Beyond the ones ahead, so that going back a little doesn't throw them away. */
const EXTRA_SECONDS = 6;
/** Copies of pictures a graphics chip can keep together. */
const MOST_MAPS = 2000;
/** Every change of shot asks for one more map, and a trailer has many. */
const ROOM_FOR_CUTS = 2;

/** Depth maps to keep. A short film needs few, and there is no use in taking the memory of a long one. */
export function mapRoom(aheadSeconds: number, duration: number, mapsPerSecond: number): number {
  const seconds = Math.min(aheadSeconds, Number.isFinite(duration) && duration > 0 ? duration : aheadSeconds) + EXTRA_SECONDS;
  return Math.min(MOST_MAPS, Math.max(LIVE_MAPS_KEPT, Math.ceil(seconds * mapsPerSecond * ROOM_FOR_CUTS)));
}
