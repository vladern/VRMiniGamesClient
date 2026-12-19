import type { EnemyKind, WaveGroup, WaveSpec } from '../pocket-ace.types';

/** What each enemy costs from the budget of a wave, and the first wave it can come in. */
const MENU: readonly { kind: EnemyKind; cost: number; fromWave: number }[] = [
  { kind: 'spark', cost: 1, fromWave: 0 },
  { kind: 'bloom', cost: 3, fromWave: 1 },
  { kind: 'fan', cost: 3, fromWave: 2 },
  { kind: 'scissor', cost: 5, fromWave: 4 },
  { kind: 'sower', cost: 5, fromWave: 6 },
  { kind: 'warden', cost: 7, fromWave: 8 },
];
const PACE_PER_WAVE = 0.08;
const MAX_PACE = 2;
const MAX_BUDGET = 40;
/** The three sectors take turns as scenery, this many waves each. */
const WAVES_PER_SCENERY = 5;

/** Wave number `index`, from 0, of the endless mode: more enemies and faster fire each time. */
export function arcadeWave(index: number, rng: () => number): WaveSpec {
  const unlocked = MENU.filter(({ fromWave }) => fromWave <= index);
  let budget = Math.min(MAX_BUDGET, 7 + index * 2.5);
  const counts = new Map<EnemyKind, number>();
  while (budget >= 1) {
    const affordable = unlocked.filter(({ cost }) => cost <= budget);
    const pick = affordable[Math.floor(rng() * affordable.length)];
    counts.set(pick.kind, (counts.get(pick.kind) ?? 0) + 1);
    budget -= pick.cost;
  }
  const groups: WaveGroup[] = [...counts].map(([kind, count], i) => ({
    kind,
    count,
    everyS: kind === 'spark' ? 1 : 2.6,
    delayS: i * 1.5,
  }));
  const sector = Math.floor(index / WAVES_PER_SCENERY) % 3;
  return { name: `WAVE ${index + 1}`, groups, sector, pace: Math.min(MAX_PACE, 1 + index * PACE_PER_WAVE) };
}
