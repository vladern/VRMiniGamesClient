/** The best run of this player on this device. */
export interface BestRun {
  score: number;
  wave: number;
}

export interface VoltBowBest {
  load(): BestRun | null;
  save(run: BestRun): void;
}

/** Where it is kept: texts by key, null when there is none. */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}
