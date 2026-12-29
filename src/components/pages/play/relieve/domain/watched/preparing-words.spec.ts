import { expect, it } from 'vitest';
import { preparingWords } from './preparing-words';

it('tells how much is done and about how long is left', () => {
  expect(preparingWords({ share: 0.049, secondsLeft: null })).toBe('Getting the 3D ready: 4 %');
  expect(preparingWords({ share: 0.5, secondsLeft: 71 })).toBe('Getting the 3D ready: 50 % · about 1:15 left');
  expect(preparingWords({ share: 0.99, secondsLeft: 0.2 })).toContain('about 0:05 left');
});
