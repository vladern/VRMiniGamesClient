import { expect, it } from 'vitest';
import type { KeptMap } from '../ports/kept-depth.port';
import { unbrokenRun } from './unbroken-run';

const map = (time: number, run = 1): KeptMap => ({ note: { time, shot: null, span: { min: 0, max: 1 }, width: 2, height: 2 }, run, squeezed: new Uint8Array(1) });
const times = (maps: readonly KeptMap[]): number[] => maps.map(({ note }) => note.time);

it('goes on from the map before the viewer up to the first hole', () => {
  const kept = [0, 1, 2, 3.04, 4, 14, 15].map((time) => map(time));
  expect(times(unbrokenRun(kept, 2.5))).toEqual([2, 3.04, 4]);
  expect(times(unbrokenRun(kept, 0))).toEqual([0, 1, 2, 3.04, 4]);
});

it('is of no use when nothing was kept where the film goes on', () => {
  expect(unbrokenRun([], 0)).toEqual([]);
  expect(unbrokenRun([map(0), map(1)], 60)).toEqual([]);
  expect(unbrokenRun([map(20)], 5)).toEqual([]);
});

it('starts a shot where another run of the AI begins', () => {
  const [, first, second] = unbrokenRun([map(0), map(1), map(2, 2)], 0);
  expect(first.note.shot).toBeNull();
  expect(second.note.shot).toEqual({ after: 1, from: 2 });
});
