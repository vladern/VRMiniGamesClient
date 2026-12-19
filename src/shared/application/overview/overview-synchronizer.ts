import { mergeGameMetadata } from '../../domain/game/game-catalog';
import type { OverviewRepository } from '../../domain/ports/overview-repository.port';
import type { ArcadeState } from '../arcade-state';

/** Refreshes the games and open rooms shown on the hub. */
export class OverviewSynchronizer {
  constructor(
    private readonly overview: OverviewRepository,
    private readonly state: ArcadeState
  ) {}

  async run(): Promise<void> {
    try {
      const { games, rooms } = await this.overview.fetch();
      if (games?.length) this.state.games.set(mergeGameMetadata(games));
      if (rooms) this.state.rooms.set(rooms);
    } catch {
      this.state.serverStatus.set('offline');
    }
  }
}
