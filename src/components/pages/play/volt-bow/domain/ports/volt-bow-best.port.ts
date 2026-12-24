/** The best run of this player on this device. */
export interface BestRun {
  score: number;
  wave: number;
}

/** Two bows get further than one, so each has its own record. */
export type Crew = 'solo' | 'duo';

export interface VoltBowBest {
  load(crew: Crew): BestRun | null;
  save(run: BestRun, crew: Crew): void;
}

/** Where it is kept: texts by key, null when there is none. */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}
