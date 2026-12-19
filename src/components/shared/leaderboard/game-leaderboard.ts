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

  async submit(score: number, level: number): Promise<void> {
    if (score <= 0) return;
    this.submitting.set(true);
    try {
      if (await this.submitter.run(this.gameId, score, level)) {
        this.submitted.set(true);
        await this.load();
      }
    } finally {
      this.submitting.set(false);
    }
  }

  /** A new run can be submitted again. */
  startRun(): void {
    this.submitted.set(false);
  }
}
