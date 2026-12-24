import type { ScoreEntry } from '../score/score.types';

export interface NewScore {
  gameId: string;
  playerName: string;
  score: number;
  level: number;
  /** The other player of a co-op run. */
  partnerName?: string;
}

/** Shared leaderboards. Rejects with `ServerRejectedError` when the server refuses a score. */
export interface ScoreRepository {
  leaderboard(gameId: string, limit: number): Promise<ScoreEntry[]>;
  submit(score: NewScore, sessionToken: string | null): Promise<ScoreEntry>;
}

/** Scores kept in this browser while the server is unreachable. */
export interface LocalScoreStorage {
  all(): ScoreEntry[];
  add(entry: ScoreEntry): void;
}
