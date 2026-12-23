/** Pixels on each side of the grain texture. */
export const GRAIN_PX = 256;
/** Layers of noise: cells on each side of the texture and strength. */
const LAYERS = [
  [16, 0.28],
  [48, 0.3],
  [128, 0.42],
] as const;

/** Tileable noise around the middle gray. */
export function grainPixels(): Uint8Array {
  const pixels = new Uint8Array(GRAIN_PX * GRAIN_PX * 4);
  const cells = LAYERS.map(([count]) => Float32Array.from({ length: count * count }, () => Math.random()));
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  for (let y = 0; y < GRAIN_PX; y++) {
    for (let x = 0; x < GRAIN_PX; x++) {
      let value = 0;
      LAYERS.forEach(([count, strength], layer) => {
        const u = (x / GRAIN_PX) * count;
        const v = (y / GRAIN_PX) * count;
        const at = (i: number, j: number): number => cells[layer][(j % count) * count + (i % count)];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [a, b] = [smooth(u - i), smooth(v - j)];
        value += strength * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      });
      const at = (y * GRAIN_PX + x) * 4;
      pixels.fill(Math.round(value * 255), at, at + 3);
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}
