import { correlation } from '../correlation';
import type { GreyPicture } from './bars.types';

/** Halves with less contrast than this (black, fades) say nothing. */
const LEAST_SPREAD = 8;
/** What is near or far is not in the same place in both views. This is how far apart they are looked for, as a share of their width. */
const MOST_SHIFT = 0.08;

/** How alike the halves of a small picture are, or null if it has too little to compare. */
export function halvesLikeness({ grey, width, height }: GreyPicture, direction: 'across' | 'down'): number | null {
  const columns = direction === 'across' ? width >> 1 : width;
  const rows = direction === 'down' ? height >> 1 : height;
  const second = direction === 'across' ? columns : rows * width;
  const cut = (from: number, count: number): Float32Array => {
    const out = new Float32Array(count * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < count; x++) out[y * count + x] = grey[from + y * width + x];
    return out;
  };
  if (Math.min(spread(cut(0, columns)), spread(cut(second, columns))) < LEAST_SPREAD) return null;
  const most = Math.round(columns * MOST_SHIFT);
  let best = -1;
  for (let shift = -most; shift <= most; shift++) {
    const count = columns - Math.abs(shift);
    best = Math.max(best, correlation(cut(Math.max(0, -shift), count), cut(second + Math.max(0, shift), count)));
  }
  return best;
}

function spread(values: Float32Array): number {
  const middle = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
}
