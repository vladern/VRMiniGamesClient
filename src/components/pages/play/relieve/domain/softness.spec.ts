import { expect, it } from 'vitest';
import { softness } from './softness';

it('softens more only when the views are far apart', () => {
  expect([0, 0.25, 0.4].map(softness)).toEqual([1, 1, 1]);
  expect(softness(1)).toBeCloseTo(1.99, 2);
});
