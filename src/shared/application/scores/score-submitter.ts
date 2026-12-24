import type { LocalScoreStorage, ScoreRepository } from '../../domain/ports/score-repository.port';
import { ServerRejectedError } from '../../domain/server-rejected.error';
import type { ArcadeState } from '../arcade-state';
import type { ScoreEntry } from '../../domain/score/score.types';

/** Saves a finished run, of one player or of two together. Resolves to null when there is nothing to save or the server refuses it. */
export class ScoreSubmitter {
  constructor(
    private readonly scores: ScoreRepository,
    private readonly localScores: LocalScoreStorage,
    private readonly state: ArcadeState
  ) {}

  async run(gameId: string, score: number, level = 1, partnerName?: string): Promise<ScoreEntry | null> {
    if (!Number.isFinite(score) || score <= 0) return null;
    const playerName = this.state.playerHandle();
    try {
      return await this.scores.submit({ gameId, playerName, score, level, ...(partnerName && { partnerName }) }, this.state.sessionToken);
    } catch (err) {
      // The server answered and refused the score: it is not offline, so don't pretend it was saved.
      if (err instanceof ServerRejectedError) return null;
      this.state.serverStatus.set('offline');
      const entry: ScoreEntry = {
        id: `local-${Date.now()}`,
        gameId,
        playerName: partnerName ? `${playerName} + ${partnerName}` : playerName,
        score,
        level,
        createdAt: new Date().toISOString(),
      };
      this.localScores.add(entry);
      return entry;
    }
  }
}
