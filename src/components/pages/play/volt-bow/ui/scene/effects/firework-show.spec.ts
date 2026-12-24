import { describe, expect, it } from 'vitest';
import { FireworkShow } from './firework-show';

const play = (show: FireworkShow, seconds: number, isOn: boolean) => Array.from({ length: seconds * 60 }, () => show.step(1 / 60, isOn)).flat();

describe('FireworkShow', () => {
  it('opens every rocket that goes up, over the yard', () => {
    const show = new FireworkShow();
    const events = play(show, 10, true);
    const opened = events.filter(({ type }) => type === 'firework');
    expect(opened.length).toBeGreaterThan(8);
    expect(opened.every(({ at }) => at.y > 4 && at.z < -14)).toBe(true);
    expect(show.bursts.length).toBeLessThan(9);
  });

  it('ends without cutting the ones in the sky', () => {
    const show = new FireworkShow(() => 0.5);
    play(show, 1, true);
    expect(play(show, 4, false).map(({ type }) => type)).toContain('firework');
    expect([show.rockets, show.bursts]).toEqual([[], []]);
  });
});
