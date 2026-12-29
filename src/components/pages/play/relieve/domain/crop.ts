import type { PictureArea } from './picture-area.types';

/** The values inside `area` of a map `mapWidth` wide. */
export function crop(map: Float32Array, mapWidth: number, { left, top, width, height }: PictureArea): Float32Array {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const start = (top + y) * mapWidth + left;
    out.set(map.subarray(start, start + width), y * width);
  }
  return out;
}
