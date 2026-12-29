import { describe, expect, it } from 'vitest';
import { LineUp } from './line-up';

/** Plays in steps of 10 ms until the views are nearer than `gap`, and says how long it took. */
function until(game: LineUp, gap: number, from: number): number {
  let now = from;
  do game.look((now += 10));
  while (Math.abs(game.gap) > gap || game.isTogether);
  return now;
}

describe('LineUp', () => {
  it('gives more the nearer both views are, and nothing for a miss', () => {
    const game = new LineUp();
    game.look(0);
    game.press();
    expect(game).toMatchObject({ last: 'missed', points: 0, streak: 0 });
    const now = until(game, 0.2, 0);
    game.press();
    expect(game).toMatchObject({ last: 'good', points: 1, streak: 1, gap: 0, isTogether: true });
    until(game, 0.03, now);
    game.press();
    expect(game).toMatchObject({ last: 'perfect', points: 4, streak: 2, round: 1, best: 4 });
  });

  it('shows the picture together before the next one, and pressing then does nothing', () => {
    const game = new LineUp();
    let now = until(game, 0.03, 0);
    game.press();
    game.press();
    expect(game.points).toBe(3);
    for (const end = now + 650; now < end; ) game.look((now += 10));
    expect(game).toMatchObject({ round: 0, isTogether: true });
    for (const end = now + 100; now < end; ) game.look((now += 10));
    expect(game).toMatchObject({ round: 1, isTogether: false });
  });

  it('gets faster with every hit, and slow again after a miss', () => {
    const game = new LineUp();
    game.streak = 100;
    const fast = until(game, 0.05, 0);
    const calm = until(new LineUp(), 0.05, 0);
    expect(fast).toBeLessThan(calm / 2);
    game.look(fast + 200);
    game.look(fast + 260);
    game.press();
    expect(game.streak).toBe(0);
  });

  it('doesn’t jump when a frame arrives late, and keeps the best of other days', () => {
    const game = new LineUp(12);
    game.look(0);
    game.look(5000);
    expect(game.gap).toBeGreaterThan(0.9);
    until(game, 0.03, 5000);
    game.press();
    expect(game.best).toBe(12);
  });
});
