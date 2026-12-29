import { expect, it } from 'vitest';
import { matchingRate } from './matching-rate';

const QUEST = [72, 80, 90, 120];

it('makes every picture of the film last the same', () => {
  expect(matchingRate(24, QUEST, 72)).toBe(72);
  expect(matchingRate(23.976, QUEST, 72)).toBe(72);
  expect(matchingRate(29.97, QUEST, 72)).toBe(90);
  expect(matchingRate(30, QUEST, 72)).toBe(90);
});

it('stays as usual when nothing fits', () => {
  expect(matchingRate(25, QUEST, 72)).toBe(72);
  expect(matchingRate(60, QUEST, 72)).toBe(72);
  expect(matchingRate(30, [72], 72)).toBe(72);
});
