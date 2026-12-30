import type { GameInfo } from '../../../shared/domain/game/game.types';
import type { PortalSpot } from './portals.types';

/** Between the middles of two portals. */
const STEP = 0.62;

/** The game the player is in goes in front and the others take turns at its right and its left, in the order of the catalog. */
export function ringLayout(games: readonly GameInfo[], hereId: string): PortalSpot[] {
  const here = games.filter(({ id }) => id === hereId);
  const others = games.filter(({ id }) => id !== hereId);
  return [...here, ...others].map((game, i) => {
    const place = here.length ? i : i + 1;
    const side = place % 2 ? 1 : -1;
    return {
      gameId: game.id,
      title: game.title,
      color: game.accentColor,
      cover: game.coverImage ?? '',
      angle: place === 0 ? 0 : side * Math.ceil(place / 2) * STEP,
      isHere: game.id === hereId,
    };
  });
}
