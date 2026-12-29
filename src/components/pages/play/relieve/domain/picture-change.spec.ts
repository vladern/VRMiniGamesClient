import { expect, it } from 'vitest';
import { PictureChange } from './picture-change';

const WIDTH = 64;
const HEIGHT = 36;
const picture = (colour: (x: number, y: number) => number): Float32Array =>
  Float32Array.from({ length: WIDTH * HEIGHT * 3 }, (_, i) => colour(i % WIDTH, Math.floor(i / WIDTH) % HEIGHT));

it('tells a small movement from a new shot', () => {
  const change = new PictureChange();
  expect(change.measure(picture((x) => Math.sin(x / 8)), WIDTH, HEIGHT)).toBe(Infinity);
  expect(change.measure(picture((x) => Math.sin((x + 1) / 8)), WIDTH, HEIGHT)).toBeLessThan(0.1);
  expect(change.measure(picture((_, y) => Math.cos(y / 8)), WIDTH, HEIGHT)).toBeGreaterThan(0.4);
});
