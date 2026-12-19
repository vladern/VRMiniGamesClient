import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { seededRandom } from '../../../domain/engine/rng';

const SIZE = 128;
const OCTAVES = [8, 16, 32] as const;

/** Soft clouds that repeat without seams, a different one in each color channel. Cheaper to read than to compute per pixel. */
export function buildNoiseTexture(T: Three): ThreeObject {
  const data = new Uint8Array(SIZE * SIZE * 4).fill(255);
  for (let channel = 0; channel < 3; channel++) {
    cloud(channel + 1).forEach((value, i) => (data[i * 4 + channel] = Math.round(value * 255)));
  }
  const texture = new T.DataTexture(data, SIZE, SIZE, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Several sizes of value noise added together and stretched to fill 0 to 1. */
function cloud(seed: number): Float32Array {
  const rng = seededRandom(seed);
  const total = new Float32Array(SIZE * SIZE);
  OCTAVES.forEach((cells, octave) => {
    const grid = Array.from({ length: cells * cells }, rng);
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
    for (let i = 0; i < total.length; i++) {
      const x = ((i % SIZE) / SIZE) * cells;
      const y = (Math.floor(i / SIZE) / SIZE) * cells;
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const [u, v] = [smooth(x - left), smooth(y - top)];
      const upper = at(left, top) * (1 - u) + at(left + 1, top) * u;
      const lower = at(left, top + 1) * (1 - u) + at(left + 1, top + 1) * u;
      total[i] += (upper * (1 - v) + lower * v) / 2 ** octave;
    }
  });
  const low = total.reduce((a, b) => Math.min(a, b));
  const high = total.reduce((a, b) => Math.max(a, b));
  return total.map((value) => (value - low) / (high - low));
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
