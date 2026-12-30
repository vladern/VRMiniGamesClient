import { describe, expect, it } from 'vitest';
import { loadingCard } from './loading-card';
import type { Wait } from './loading-card.types';
import { timeToWait } from './time-to-wait';

const wait: Wait = { phase: 'waiting', wantsPlay: true, loading: null, preparation: null, others: '' };

describe('loadingCard', () => {
  it('says that the download is only the first time, and how far it is', () => {
    const card = loadingCard({ ...wait, phase: 'preparing', loading: { share: 0.426 } })!;
    expect(card).toMatchObject({ percent: 42, canStart: false });
    expect(card.note).toContain('Only the first time');
  });

  it.each([null, 1])('gives no figure while the AI starts (%s)', (share) => {
    expect(loadingCard({ ...wait, phase: 'preparing', loading: { share } })).toMatchObject({ title: 'Starting the 3D', percent: null });
  });

  it('doesn’t speak of 3D when there is no AI on its way', () => {
    expect(loadingCard({ ...wait, phase: 'preparing' })!.title).toBe('Opening…');
  });

  it('tells how far the 3D is, how long is left and what happens then', () => {
    const preparation = { share: 0.5, secondsLeft: 130 };
    expect(loadingCard({ ...wait, preparation })).toEqual({ title: 'Making your film 3D', percent: 50, time: 'About 2 minutes left', note: 'It starts by itself when it’s ready.', canStart: true });
    expect(loadingCard({ ...wait, phase: 'paused', wantsPlay: false, preparation })!.note).toContain('Press play');
  });

  it('never gets to 100 % before it is ready', () => {
    expect(loadingCard({ ...wait, preparation: { share: 0.999, secondsLeft: 1 } })!.percent).toBe(99);
  });

  it('says who the film waits for', () => {
    expect(loadingCard({ ...wait, others: 'Waiting for Eva…' })).toMatchObject({ title: 'Waiting for Eva…', percent: null, canStart: true });
  });

  it('leaves the film alone when there is nothing to wait for', () => {
    expect(loadingCard({ ...wait, phase: 'playing' })).toBeNull();
    expect(loadingCard(wait)).toBeNull();
  });
});

describe('timeToWait', () => {
  it.each([
    [null, 'Working out how long it takes…'], [0.2, 'About 5 seconds left'], [41, 'About 45 seconds left'], [55, 'About 1 minute left'], [89, 'About 1 minute left'], [600, 'About 10 minutes left'],
  ])('%s s', (seconds, words) => expect(timeToWait(seconds)).toBe(words));
});
