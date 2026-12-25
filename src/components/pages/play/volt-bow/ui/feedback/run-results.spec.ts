import { describe, expect, it, vi } from 'vitest';
import type { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import type { VoltBowBest } from '../../domain/ports/volt-bow-best.port';
import { RunResults } from './run-results';

function setUp() {
  const storage: VoltBowBest = { load: (crew) => (crew === 'solo' ? { score: 1000, wave: 4 } : null), save: vi.fn() };
  const board = { submit: vi.fn().mockResolvedValue(3), startRun: vi.fn() };
  return { storage, board, results: new RunResults(storage, board as unknown as GameLeaderboard) };
}

describe('RunResults', () => {
  it('only keeps a run that is better, and each crew has its own best', () => {
    const { results, storage } = setUp();
    expect(results.keep({ score: 1000, wave: 5 }, 'solo')).toBe(false);
    expect(results.keep({ score: 400, wave: 2 }, 'duo')).toBe(true);
    expect(storage.save).toHaveBeenCalledWith({ score: 400, wave: 2 }, 'duo');
    expect(results.best('solo')).toEqual({ score: 1000, wave: 4 });
    expect(results.keep({ score: 0, wave: 1 }, 'duo')).toBe(false);
  });

  it('shares the run with the name of the friend and learns its place', async () => {
    const { results, board } = setUp();
    await results.share({ score: 900, wave: 6 }, 'Leo');
    expect(board.submit).toHaveBeenCalledWith(900, 6, 'Leo');
    expect(results.place).toBe(3);
  });

  it('celebrates for a while, or until the next run', () => {
    const { results } = setUp();
    results.celebrate({ score: 2400, wave: 9 });
    // The gate falls first.
    expect(results.cheer).toEqual([]);
    expect([results.step(4), results.step(1), results.step(1)]).toEqual([false, true, false]);
    expect(results.cheer[0]).toBe('CONGRATULATIONS!');
    expect(results.cheer[1]).toContain('2400');
    results.step(30);
    expect(results.cheer).toEqual([]);
    results.celebrate({ score: 2400, wave: 9 });
    results.start();
    expect(results.cheer).toEqual([]);
  });
});
