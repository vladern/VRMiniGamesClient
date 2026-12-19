import type { AblastEnemyType } from './ablast.engine';
import type { AblastWeaponId } from './ablast-weapons';

export type AblastWaveKind = 'normal' | 'boss';

/** One wave of the campaign. See docs/ablast-design-v3.md for the reasoning behind the numbers. */
export interface AblastWaveSpec {
  kind: AblastWaveKind;
  /** Spawn order. */
  roster: AblastEnemyType[];
  /** Max enemies alive at once. */
  field: number;
  /** Enemies that arrive together. */
  squad: number;
  /** Seconds between squads; a nearly empty field calls the next squad at once. */
  squadGap: number;
  /** Divides every enemy's shoot interval (higher = more fire). */
  fireRate: number;
  /** Multiplies every enemy bullet speed. */
  shotSpeed: number;
  /** Max enemy bullets alive at once (boss patterns are not counted). */
  maxShots: number;
  /** Weapon cores this wave offers, in order. */
  drops: AblastWeaponId[];
  /** Normal waves: every Nth kill drops the next core. */
  dropEvery: number;
  /** Shield restored after clearing the wave. */
  shieldRestore: number;
}

const ENEMY_BY_LETTER: Record<string, AblastEnemyType> = { S: 'scout', K: 'striker', H: 'heavy', D: 'diver' };

/** 'SSK DDS' -> enemy list; spaces only help to read the squads. */
function roster(letters: string): AblastEnemyType[] {
  return [...letters.replace(/\s/g, '')].map((c) => ENEMY_BY_LETTER[c]);
}

function normal(
  squads: string,
  o: Pick<AblastWaveSpec, 'field' | 'squadGap' | 'fireRate' | 'shotSpeed' | 'maxShots' | 'drops' | 'dropEvery'>
): AblastWaveSpec {
  return { kind: 'normal', roster: roster(squads), squad: 3, shieldRestore: 2, ...o };
}

function boss(type: AblastEnemyType, fireRate: number, shotSpeed: number, drops: AblastWeaponId[]): AblastWaveSpec {
  return {
    kind: 'boss', roster: [type], field: 9, squad: 1, squadGap: 1, fireRate, shotSpeed, maxShots: 4, drops, dropEvery: 4, shieldRestore: 4,
  };
}

/** Three sectors of three waves: warm-up, crowd, boss. */
export const ABLAST_WAVES: readonly AblastWaveSpec[] = [
  // Sector 1
  normal('SSS SSS SSK', { field: 5, squadGap: 3.2, fireRate: 1, shotSpeed: 0.95, maxShots: 3, drops: ['spread'], dropEvery: 5 }),
  normal('SSK SKS KSS SKK', { field: 6, squadGap: 3, fireRate: 1.1, shotSpeed: 1, maxShots: 4, drops: ['rapid', 'spread'], dropEvery: 5 }),
  boss('brute', 1, 1, ['spread', 'rapid']),
  // Sector 2: divers force you to pick targets
  normal('SSK DKS SHK DSS KDK', { field: 6, squadGap: 2.8, fireRate: 1.15, shotSpeed: 1.03, maxShots: 5, drops: ['rail', 'rapid'], dropEvery: 6 }),
  normal('SKH DDS KHK SDS HKD KKS', { field: 7, squadGap: 2.6, fireRate: 1.2, shotSpeed: 1.06, maxShots: 5, drops: ['spread', 'rail'], dropEvery: 6 }),
  boss('warden', 1.05, 1.05, ['rail', 'rapid', 'spread']),
  // Sector 3
  normal('SKK DDK SHS KDK HDS KKH', { field: 7, squadGap: 2.4, fireRate: 1.25, shotSpeed: 1.08, maxShots: 6, drops: ['rapid', 'rail'], dropEvery: 6 }),
  normal('KDK HKD SDK HKH DDD KSK HDK', { field: 8, squadGap: 2.2, fireRate: 1.3, shotSpeed: 1.12, maxShots: 6, drops: ['rail', 'spread', 'rapid'], dropEvery: 6 }),
  boss('hive', 1.1, 1.1, ['rapid', 'rail', 'spread']),
];

export const WAVES_PER_SECTOR = 3;

/** Spec for wave `n` (1-based). Waves past the table repeat the hardest normal wave. */
export function waveSpec(n: number): AblastWaveSpec {
  const idx = Math.max(1, Math.floor(n)) - 1;
  return ABLAST_WAVES[idx] ?? ABLAST_WAVES[ABLAST_WAVES.length - 2];
}

/** Spec used when a game is shorter than the table: its last wave is always a boss wave. */
export function waveSpecFor(n: number, maxWaves: number): AblastWaveSpec {
  if (maxWaves < ABLAST_WAVES.length && n >= maxWaves) return ABLAST_WAVES.find((w) => w.kind === 'boss')!;
  return waveSpec(n);
}

/** 0-based sector of a wave. */
export function sectorOf(wave: number): number {
  return Math.min(2, Math.max(0, Math.floor((wave - 1) / WAVES_PER_SECTOR)));
}
