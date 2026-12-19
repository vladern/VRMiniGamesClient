import { DEFAULT_GAMES } from '../../domain/game/game-catalog';
import { bestScoreFor } from '../../domain/score/score';
import type { LeaderboardFinder } from './leaderboard-finder';

const LEADERBOARD_LOOKUP = 50;

/** Highest score a player has on any leaderboard, or null without one. */
export class BestScoreFinder {
  constructor(private readonly leaderboards: LeaderboardFinder) {}

  async run(username: string): Promise<number | null> {
    const boards = await Promise.all(DEFAULT_GAMES.map((game) => this.leaderboards.run(game.id, LEADERBOARD_LOOKUP)));
    return bestScoreFor(boards.flat(), username);
  }
}
