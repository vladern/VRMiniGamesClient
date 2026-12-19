import type { LocalScoreStorage, ScoreRepository } from '../../domain/ports/score-repository.port';
import type { ArcadeState } from '../arcade-state';
import type { ScoreEntry } from '../../domain/score/score.types';

/** Best scores of a game, from this browser when the server is unreachable. */
export class LeaderboardFinder {
  constructor(
    private readonly scores: ScoreRepository,
    private readonly localScores: LocalScoreStorage,
    private readonly state: ArcadeState
  ) {}

  async run(gameId: string, limit = 8): Promise<ScoreEntry[]> {
    try {
      return (await this.scores.leaderboard(gameId, limit)).filter((s) => s.score > 0);
    } catch {
      this.state.serverStatus.set('offline');
      return this.localScores
        .all()
        .filter((s) => s.gameId === gameId && s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    }
  }
}
