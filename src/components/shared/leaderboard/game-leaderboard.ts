import { signal } from '@angular/core';
import type { LeaderboardFinder } from '../../../shared/application/scores/leaderboard-finder';
import type { ScoreSubmitter } from '../../../shared/application/scores/score-submitter';
import type { ScoreEntry } from '../../../shared/domain/score/score.types';

/** Top scores of a game and the state of its "submit score" button. */
export class GameLeaderboard {
  readonly entries = signal<ScoreEntry[]>([]);
  readonly submitting = signal(false);
  readonly submitted = signal(false);

  constructor(
    private readonly gameId: string,
    private readonly size: number,
    private readonly finder: LeaderboardFinder,
    private readonly submitter: ScoreSubmitter
  ) {}

  async load(): Promise<void> {
    this.entries.set(await this.finder.run(this.gameId, this.size));
  }

  /** Resolves to the place of the run on the list, from 1; null when it was not saved or is not among the top ones. */
  async submit(score: number, level: number, partnerName?: string): Promise<number | null> {
    if (score <= 0) return null;
    this.submitting.set(true);
    try {
      const saved = await this.submitter.run(this.gameId, score, level, partnerName);
      if (!saved) return null;
      this.submitted.set(true);
      await this.load();
      return this.entries().findIndex(({ id }) => id === saved.id) + 1 || null;
    } finally {
      this.submitting.set(false);
    }
  }

  /** A new run can be submitted again. */
  startRun(): void {
    this.submitted.set(false);
  }
}
