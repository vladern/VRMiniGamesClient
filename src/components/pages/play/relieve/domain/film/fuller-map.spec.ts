import { expect, it } from 'vitest';
import { fullerMap } from './fuller-map';

it('leaves out the map of a picture too dark to have depth', () => {
  const dark = { min: 1, max: 2 };
  const full = { min: 0, max: 5 };
  expect(fullerMap(dark, full, 0.2)).toBe(1);
  expect(fullerMap(full, dark, 0.8)).toBe(0);
  expect(fullerMap(full, { min: 0, max: 4 }, 0.3)).toBe(0.3);
});
