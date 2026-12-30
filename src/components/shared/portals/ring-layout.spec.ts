import { describe, expect, it } from 'vitest';
import { DEFAULT_GAMES } from '../../../shared/domain/game/game-catalog';
import { PLAY_PATHS } from '../../../shared/domain/game/play-paths';
import { ringLayout } from './ring-layout';

describe('ringLayout', () => {
  it.each(DEFAULT_GAMES.map(({ id }) => id))('leaves %s out and puts the others around, without overlap', (id) => {
    const spots = ringLayout(DEFAULT_GAMES, id);
    expect(spots).toHaveLength(DEFAULT_GAMES.length - 1);
    expect(spots.map(({ gameId }) => gameId)).not.toContain(id);
    expect(spots[0].angle).toBe(0);
    const angles = spots.map(({ angle }) => angle).sort((a, b) => a - b);
    for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeGreaterThan(0.55);
    expect(angles[angles.length - 1] - angles[0]).toBeLessThan(2 * Math.PI - 0.55);
  });

  it('knows where to play each game', () => {
    for (const { id } of DEFAULT_GAMES) expect(PLAY_PATHS).toHaveProperty(id);
  });
});
