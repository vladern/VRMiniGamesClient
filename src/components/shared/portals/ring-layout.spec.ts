import { describe, expect, it } from 'vitest';
import { DEFAULT_GAMES } from '../../../shared/domain/game/game-catalog';
import { PLAY_PATHS } from '../../../shared/domain/game/play-paths';
import { ringLayout } from './ring-layout';

describe('ringLayout', () => {
  it.each(DEFAULT_GAMES.map(({ id }) => id))('puts %s in front and every other game around, without overlap', (id) => {
    const spots = ringLayout(DEFAULT_GAMES, id);
    expect(spots).toHaveLength(DEFAULT_GAMES.length);
    expect(spots.filter(({ isHere }) => isHere).map(({ gameId, angle }) => [gameId, angle])).toEqual([[id, 0]]);
    const angles = spots.map(({ angle }) => angle).sort((a, b) => a - b);
    for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeGreaterThan(0.55);
    expect(angles[angles.length - 1] - angles[0]).toBeLessThan(2 * Math.PI - 0.55);
  });

  it('knows where to play each game', () => {
    for (const { id } of DEFAULT_GAMES) expect(PLAY_PATHS).toHaveProperty(id);
  });
});
