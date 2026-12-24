import type { BestRun, Crew, KeyValueStorage, VoltBowBest } from '../domain/ports/volt-bow-best.port';

const KEYS: Record<Crew, string> = { solo: 'vrmg_volt_bow_best_v1', duo: 'vrmg_volt_bow_best_duo_v1' };

export class VoltBowBestStorage implements VoltBowBest {
  constructor(private readonly storage: KeyValueStorage) {}

  load(crew: Crew): BestRun | null {
    try {
      const { score, wave } = JSON.parse(this.storage.get(KEYS[crew]) ?? '{}') as Partial<BestRun>;
      return typeof score === 'number' && typeof wave === 'number' ? { score, wave } : null;
    } catch {
      return null;
    }
  }

  save({ score, wave }: BestRun, crew: Crew): void {
    this.storage.set(KEYS[crew], JSON.stringify({ score, wave }));
  }
}
