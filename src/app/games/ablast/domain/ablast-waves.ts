import type { AblastEnemyType } from './ablast.engine';
import type { AblastWeaponId } from './ablast-weapons';

export type AblastWaveKind = 'normal' | 'warden' | 'hive';

/** One wave of the campaign. See docs/ablast-design-v2.md for the reasoning behind the numbers. */
export interface AblastWaveSpec {
  kind: AblastWaveKind;
  /** Spawn order. Boss waves list the boss first, then its escort. */
  roster: AblastEnemyType[];
  /** Max enemies alive at once; the rest trickle in as slots free up. */
  field: number;
  /** Seconds between two trickle spawns. */
  spawnGap: number;
  /** Divides every enemy's shoot interval (higher = more fire). */
  fireRate: number;
  /** Multiplies every enemy bullet speed. */
  shotSpeed: number;
  /** Max enemy bullets alive at once (fire budget). */
  maxShots: number;
  /** Weapon core this wave can drop, and on which kills (every Nth kill). */
  drop: AblastWeaponId | null;
  dropEvery: number;
  /** Shield restored after clearing the wave. */
  shieldRestore: number;
}

const S: AblastEnemyType = 'scout';
const K: AblastEnemyType = 'striker';
const H: AblastEnemyType = 'heavy';

function normal(
  roster: AblastEnemyType[],
  field: number,
  fireRate: number,
  shotSpeed: number,
  maxShots: number,
  drop: AblastWeaponId | null = null,
  dropEvery = 3
): AblastWaveSpec {
  return { kind: 'normal', roster, field, spawnGap: 0.9, fireRate, shotSpeed, maxShots, drop, dropEvery, shieldRestore: 1 };
}

export const ABLAST_WAVES: readonly AblastWaveSpec[] = [
  normal([S, S, S, S], 3, 0.75, 0.8, 2),
  normal([S, S, S, S, S, S], 4, 0.8, 0.85, 3, 'spread', 3),
  normal([S, S, K, S, S, K, S], 4, 0.85, 0.9, 3, 'spread', 4),
  normal([S, K, S, K, S, K, S, K], 5, 0.9, 0.92, 3, 'rapid', 3),
  {
    kind: 'warden',
    // The Warden brings its own 3 shield nodes; two scouts join later.
    roster: ['warden', S, S],
    field: 6,
    spawnGap: 6,
    fireRate: 0.9,
    shotSpeed: 0.95,
    maxShots: 5,
    drop: 'spread',
    dropEvery: 3,
    shieldRestore: 2,
  },
  normal([S, K, S, H, K, S, K, S], 5, 0.95, 1.0, 4, 'rapid', 4),
  normal([S, K, H, K, S, K, H, S, K], 5, 0.98, 1.03, 4, 'rail', 3),
  normal([K, S, H, K, S, H, K, S, K], 5, 1.0, 1.05, 5, 'rail', 4),
  normal([K, H, S, K, H, K, S, K, H, S], 5, 1.03, 1.07, 4, 'spread', 4),
  {
    kind: 'hive',
    // The Hive Mother summons her own scouts.
    roster: ['hive'],
    field: 8,
    spawnGap: 1.2,
    fireRate: 1.08,
    shotSpeed: 1.1,
    maxShots: 6,
    drop: 'rapid',
    dropEvery: 3,
    shieldRestore: 2,
  },
];

/** Spec for wave `n` (1-based). Waves past the table repeat the hardest normal wave. */
export function waveSpec(n: number): AblastWaveSpec {
  const idx = Math.max(1, Math.floor(n)) - 1;
  if (idx < ABLAST_WAVES.length) return ABLAST_WAVES[idx];
  return ABLAST_WAVES[ABLAST_WAVES.length - 2];
}

/** Spec used when a game is shorter than the table: its last wave is always a boss wave. */
export function waveSpecFor(n: number, maxWaves: number): AblastWaveSpec {
  if (maxWaves < ABLAST_WAVES.length && n >= maxWaves) {
    const boss = ABLAST_WAVES.find((w) => w.kind === 'warden')!;
    return boss;
  }
  return waveSpec(n);
}
