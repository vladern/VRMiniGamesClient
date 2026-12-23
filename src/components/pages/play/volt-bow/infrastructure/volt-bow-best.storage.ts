import type { BestRun, KeyValueStorage, VoltBowBest } from '../domain/ports/volt-bow-best.port';

const KEY = 'vrmg_volt_bow_best_v1';

export class VoltBowBestStorage implements VoltBowBest {
  constructor(private readonly storage: KeyValueStorage) {}

  load(): BestRun | null {
    try {
      const { score, wave } = JSON.parse(this.storage.get(KEY) ?? '{}') as Partial<BestRun>;
      return typeof score === 'number' && typeof wave === 'number' ? { score, wave } : null;
    } catch {
      return null;
    }
  }

  save({ score, wave }: BestRun): void {
    this.storage.set(KEY, JSON.stringify({ score, wave }));
  }
}
