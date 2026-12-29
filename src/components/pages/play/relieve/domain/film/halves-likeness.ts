import { correlation } from '../correlation';

/** Halves with less contrast than this (black, fades) say nothing. */
const LEAST_SPREAD = 8;

/** How alike the halves of a small grey picture are, or null if it has too little to compare. */
export function halvesLikeness(grey: ArrayLike<number>, width: number, height: number, direction: 'across' | 'down'): number | null {
  const first: number[] = [];
  const second: number[] = [];
  const columns = direction === 'across' ? width >> 1 : width;
  const rows = direction === 'down' ? height >> 1 : height;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      first.push(grey[y * width + x]);
      second.push(direction === 'across' ? grey[y * width + x + columns] : grey[(y + rows) * width + x]);
    }
  }
  return Math.min(spread(first), spread(second)) < LEAST_SPREAD ? null : correlation(Float32Array.from(first), Float32Array.from(second));
}

function spread(values: readonly number[]): number {
  const middle = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
}
