import { describe, expect, it, vi } from 'vitest';
import type { LeaderboardFinder } from '../../../shared/application/scores/leaderboard-finder';
import type { ScoreSubmitter } from '../../../shared/application/scores/score-submitter';
import { GameLeaderboard } from './game-leaderboard';

const entry = { id: '1', gameId: 'g', playerName: 'A', score: 5, level: 1, createdAt: '' };

describe('GameLeaderboard', () => {
  const setUp = (saved: unknown) => {
    const finder = { run: vi.fn().mockResolvedValue([entry]) };
    const submitter = { run: vi.fn().mockResolvedValue(saved) };
    const board = new GameLeaderboard(
      'g',
      5,
      finder as unknown as LeaderboardFinder,
      submitter as unknown as ScoreSubmitter
    );
    return { finder, submitter, board };
  };

  it('reloads the list after saving a score', async () => {
    const { board, submitter, finder } = setUp(entry);
    expect(await board.submit(5, 2)).toBe(1);
    expect(submitter.run).toHaveBeenCalledWith('g', 5, 2, undefined);
    expect(finder.run).toHaveBeenCalledWith('g', 5);
    expect([board.submitted(), board.submitting(), board.entries()]).toEqual([true, false, [entry]]);
    board.startRun();
    expect(board.submitted()).toBe(false);
  });

  it('can be retried when the server refuses the score, and ignores empty runs', async () => {
    const { board, submitter } = setUp(null);
    expect(await board.submit(5, 1)).toBeNull();
    expect([board.submitted(), board.submitting()]).toEqual([false, false]);
    await board.submit(0, 1);
    expect(submitter.run).toHaveBeenCalledTimes(1);
  });
});
