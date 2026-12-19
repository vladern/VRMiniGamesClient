import { describe, expect, it } from 'vitest';
import { bestScoreFor, formatScore } from './score';
import type { ScoreEntry } from './score.types';

const score = (playerName: string, value: number) => ({ id: playerName + value, playerName, score: value }) as ScoreEntry;

describe('scores', () => {
  it('formats scores with thousands separators', () => {
    expect(formatScore(4200)).toBe('4,200');
    expect(formatScore(7)).toBe('7');
  });

  it('finds the best score of a player, ignoring case', () => {
    const rows = [score('Neo', 900), score('vlad', 300), score('Vlad', 4200)];
    expect(bestScoreFor(rows, 'VLAD')).toBe(4200);
    expect(bestScoreFor(rows, 'nobody')).toBeNull();
    expect(bestScoreFor([], 'Vlad')).toBeNull();
  });
});
