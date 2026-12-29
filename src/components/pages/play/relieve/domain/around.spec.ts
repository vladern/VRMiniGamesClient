import { expect, it } from 'vitest';
import { around } from './around';

const items = [{ time: 1 }, { time: 2 }, { time: 4 }];

it('finds both neighbours and how far between them the time is', () => {
  expect(around(items, 3)).toEqual({ before: items[1], after: items[2], mix: 0.5 });
  expect(around(items, 2)).toEqual({ before: items[1], after: items[2], mix: 0 });
});

it('stays on the first or last item outside the list', () => {
  expect(around(items, 0)).toEqual({ before: items[0], after: items[0], mix: 0 });
  expect(around(items, 9)).toEqual({ before: items[2], after: items[2], mix: 0 });
  expect(around([], 1)).toBeNull();
});
