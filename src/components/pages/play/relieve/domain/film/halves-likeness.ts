import { correlation } from '../correlation';
import type { GreyPicture } from './bars.types';
import { middle } from './middle';

/** Halves are compared patch by patch: what is near has moved one way between both views, and what is far has moved the other. */
const PATCH = { width: 16, height: 12 };
/** How far a patch is looked for, as a share of the width of the half. */
const MOST_SHIFT = 0.1;
/** Patches with less contrast than this (sky, black) are found anywhere. */
const LEAST_SPREAD = 6;
/** With fewer patches than this there is too little to compare. */
const LEAST_PATCHES = 8;

/** How alike the halves of a small picture are, or null if it has too little to compare. */
export function halvesLikeness({ grey, width, height }: GreyPicture, direction: 'across' | 'down'): number | null {
  const columns = direction === 'across' ? width >> 1 : width;
  const rows = direction === 'down' ? height >> 1 : height;
  const second = direction === 'across' ? columns : rows * width;
  const cut = (from: number): Float32Array => {
    const out = new Float32Array(PATCH.width * PATCH.height);
    for (let y = 0; y < PATCH.height; y++) for (let x = 0; x < PATCH.width; x++) out[y * PATCH.width + x] = grey[from + y * width + x];
    return out;
  };
  const most = Math.round(columns * MOST_SHIFT);
  const found: number[] = [];
  for (let y = 0; y + PATCH.height <= rows; y += PATCH.height) {
    for (let x = 0; x + PATCH.width <= columns; x += PATCH.width) {
      const patch = cut(y * width + x);
      if (spread(patch) < LEAST_SPREAD) continue;
      let best = -1;
      for (let at = Math.max(0, x - most); at <= Math.min(columns - PATCH.width, x + most); at++) best = Math.max(best, correlation(patch, cut(second + y * width + at)));
      found.push(best);
    }
  }
  return found.length < LEAST_PATCHES ? null : middle(found);
}

function spread(values: Float32Array): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}
