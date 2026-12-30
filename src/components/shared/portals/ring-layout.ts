import type { GameInfo } from '../../../shared/domain/game/game.types';
import type { PortalSpot } from './portals.types';

/** Between the middles of two portals. */
const STEP = 0.62;

/** Every game but the one being played: the first in front and the rest by turns at its right and its left. */
export function ringLayout(games: readonly GameInfo[], hereId: string): PortalSpot[] {
  return games
    .filter(({ id }) => id !== hereId)
    .map((game, place) => ({
      gameId: game.id,
      title: game.title,
      color: game.accentColor,
      cover: game.coverImage ?? '',
      angle: place === 0 ? 0 : (place % 2 ? 1 : -1) * Math.ceil(place / 2) * STEP,
    }));
}
