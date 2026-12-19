import type { GameInfo } from '../game/game';
import type { MatchRoom } from '../room/room';

export interface ArcadeOverview {
  games: GameInfo[];
  rooms: MatchRoom[];
}

export interface OverviewRepository {
  fetch(): Promise<ArcadeOverview>;
}
