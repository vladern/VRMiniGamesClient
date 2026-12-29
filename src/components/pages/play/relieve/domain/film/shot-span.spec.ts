import { expect, it } from 'vitest';
import { betweenSpans } from './between-spans';
import { shotSpan } from './shot-span';

const map = (time: number, max: number, startsShot = false) => ({ time, span: { min: 0, max }, shot: startsShot ? { after: time - 0.04, from: time } : null });

it('leaves out the shots before and after', () => {
  const maps = [map(0, 90), map(1, 10, true), map(1.5, 10), map(2, 50, true)];
  expect(shotSpan(maps, 1, 1).max).toBeCloseTo(10);
  expect(shotSpan(maps, 2, 1.9).max).toBeCloseTo(10);
  expect(shotSpan(maps, 3, 2).max).toBeCloseTo(50);
});

it('knows from the first picture what comes later in the shot', () => {
  const maps = [map(0, 10, true), map(0.5, 20), map(1, 20), map(1.5, 20)];
  expect(shotSpan(maps, 0, 0).max).toBeGreaterThan(16);
});

it('changes little by little along the shot', () => {
  const maps = Array.from({ length: 20 }, (_, i) => map(i / 2, i < 10 ? 10 : 20));
  const along = Array.from({ length: 200 }, (_, i) => shotSpan(maps, Math.floor(i / 10), i / 20).max);
  along.slice(1).forEach((max, i) => expect(Math.abs(max - along[i])).toBeLessThan(0.2));
});

it('takes a value from one span to another', () => {
  const [gain, offset] = betweenSpans({ min: 2, max: 6 }, { min: 0, max: 8 });
  expect([0, 1].map((value) => value * gain + offset)).toEqual([0.25, 0.75]);
  expect(betweenSpans({ min: 0, max: 1 }, { min: 3, max: 3 })).toEqual([0, 0.5]);
});
