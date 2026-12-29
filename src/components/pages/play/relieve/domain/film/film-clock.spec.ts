import { expect, it } from 'vitest';
import { FilmClock } from './film-clock';

const REFRESH = 1000 / 72;

it('goes on evenly when the clock of the video trembles', () => {
  const clock = new FilmClock();
  const times = Array.from({ length: 200 }, (_, i) => clock.read(5 + (i * REFRESH) / 1000 + (i % 3) * 0.004, i * REFRESH));
  const steps = times.slice(1).map((time, i) => (time - times[i]) * 1000);
  expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(1);
  expect(times.at(-1)).toBeCloseTo(5 + (199 * REFRESH) / 1000, 1);
});

it('follows a jump at once, and starts afresh after a pause', () => {
  const clock = new FilmClock();
  clock.read(5, 0);
  expect(clock.read(60, 14)).toBe(60);
  clock.forget();
  expect(clock.read(60.1, 90_000)).toBe(60.1);
});
