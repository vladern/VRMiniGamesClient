import { expect, it } from 'vitest';
import { enoughToStart } from './enough-to-start';

it('waits for little when the depth is made faster than the film goes, and for more the slower it is', () => {
  expect(enoughToStart(7200, 1.5, 600)).toBe(180);
  expect(enoughToStart(1200, 0.8, 600)).toBeGreaterThan(240);
  expect(enoughToStart(1200, 0.8, 600)).toBeLessThan(400);
  expect(enoughToStart(7200, 0.5, 600)).toBe(600);
  expect(enoughToStart(NaN, 1.5, 600)).toBe(600);
});
