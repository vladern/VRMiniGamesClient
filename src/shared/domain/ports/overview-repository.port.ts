import type { GameInfo } from '../game/game.types';
import type { MatchRoom } from '../room/room.types';

export interface ArcadeOverview {
  games: GameInfo[];
  rooms: MatchRoom[];
}

export interface OverviewRepository {
  fetch(): Promise<ArcadeOverview>;
}
