import { expect, it } from 'vitest';
import { reliefOf } from './relief-of';

it('tells a wall from a scene with depth', () => {
  expect(reliefOf(new Uint8Array(100).fill(128))).toBe(0);
  expect(reliefOf(Uint8Array.from({ length: 100 }, (_, i) => (i % 2) * 255))).toBeCloseTo(1);
  expect(reliefOf(Uint8Array.from({ length: 256 }, (_, i) => i))).toBeCloseTo(0.58, 1);
});
