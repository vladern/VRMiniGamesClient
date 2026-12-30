import { FALL_S } from '../../domain/volt-bow.constants';
import type { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import type { BestRun, Crew, VoltBowBest } from '../../domain/ports/volt-bow-best.port';

const CHEER_S = 16;
/** The gate falls first, and then comes the party. */
const CHEER_AFTER_S = FALL_S;

/** What happens with the points when a run ends: the best run of this device, the shared list and the party for a record. */
export class RunResults {
  /** Place of the last run on the shared list; null when it is not there. */
  place: number | null = null;
  private readonly bests: Record<Crew, BestRun | null>;
  private cheerS = 0;
  private words: readonly string[] = [];

  constructor(
    private readonly storage: VoltBowBest,
    private readonly board: GameLeaderboard
  ) {
    this.bests = { solo: storage.load('solo'), duo: storage.load('duo') };
  }

  best(crew: Crew): BestRun | null {
    return this.bests[crew];
  }

  /** Big words, while the party lasts. */
  get cheer(): readonly string[] {
    return this.cheerS > 0 && this.cheerS <= CHEER_S ? this.words : [];
  }

  /** True when the party starts. */
  step(dt: number): boolean {
    const wasWaiting = this.cheerS > CHEER_S;
    this.cheerS = Math.max(0, this.cheerS - dt);
    return wasWaiting && this.cheer.length > 0;
  }

  /** A new run: the party is over. */
  start(): void {
    this.cheerS = 0;
    this.place = null;
    this.board.startRun();
  }

  /** Keeps the run on this device. True when it is the best one. */
  keep(run: BestRun, crew: Crew): boolean {
    if (run.score <= (this.bests[crew]?.score ?? 0)) return false;
    this.bests[crew] = run;
    this.storage.save(run, crew);
    return true;
  }

  /** Sends it to the shared list and tells its place there, with the name of the friend when there is one. */
  async share({ score, wave }: BestRun, partnerName?: string): Promise<number | null | false> {
    const place = await this.board.save(score, wave, partnerName);
    this.place = place || null;
    return place;
  }

  celebrate({ score, wave }: BestRun): void {
    this.words = ['CONGRATULATIONS!', `NEW RECORD: ${score} · WAVE ${wave}`];
    this.cheerS = CHEER_AFTER_S + CHEER_S;
  }
}
