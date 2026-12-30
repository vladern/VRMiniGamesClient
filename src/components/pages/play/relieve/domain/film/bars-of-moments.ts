import { BAR_ROOM } from './bar-room';
import type { BarSight, Bars, SeenBars } from './bars.types';

/** Moments that have to show the edge of the picture. */
const LEAST_MOMENTS = 2;

/** The bars of a film from several moments of it: what is black in all of them. */
export function barsOfMoments(moments: readonly SeenBars[]): Bars {
  return { across: common(moments.map(({ across }) => across)), down: common(moments.map(({ down }) => down)) };
}

function common(seen: readonly (BarSight | null)[]): number {
  const told = seen.filter((sight) => sight !== null);
  const size = Math.min(...told.map((sight) => sight.size));
  // Dark scenes seem to have larger bars, so only those that end where the smallest does count.
  const agreeing = told.filter((sight) => sight.isSharp && sight.size - size <= BAR_ROOM);
  return agreeing.length >= LEAST_MOMENTS ? size : 0;
}
