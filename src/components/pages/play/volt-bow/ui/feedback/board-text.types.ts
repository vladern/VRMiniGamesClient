import type { BestRun } from '../../domain/ports/volt-bow-best.port';

export interface BoardText {
  lines: readonly string[];
  color: string;
}

/** What the board tells besides the run itself. */
export interface BoardNews {
  /** Why the game waits, when it does. */
  stopped?: readonly string[] | null;
  best?: BestRun | null;
  /** Of the last run, on the shared list. */
  place?: number | null;
  seat?: number;
}
