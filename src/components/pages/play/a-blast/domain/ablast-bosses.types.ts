export type AblastBossType = 'brute' | 'warden' | 'hive';

/**
 * burst: aimed shots in quick succession, keep moving. fan: spread aimed shots.
 * wall: a row at head height with one gap, sidestep or duck. ring: opens around you, hold still.
 * scouts / divers: summons.
 * hoppers, weavers, bombs, spitters, nurses: the young of the Hive Mother, see engine/spiders.ts.
 * net: a big slow web that glues a gun; three hits break it.
 */
export type AblastBossAttack = 'burst' | 'fan' | 'wall' | 'ring' | 'scouts' | 'divers' | AblastBroodAttack | 'net';
export type AblastBroodAttack = 'hoppers' | 'weavers' | 'bombs' | 'spitters' | 'nurses';

export interface AblastBossStep {
  attack: AblastBossAttack;
  /** Shots or minions. */
  n: number;
  /** Seconds until the next attack. */
  gap: number;
}

export interface AblastBossSpec {
  name: string;
  /** HP fractions at which phases 2, 3... start. */
  thresholds: number[];
  /** One attack cycle per phase. */
  phases: AblastBossStep[][];
  /** Shield nodes spawned on arrival and on every new phase (boss is invulnerable while any lives). */
  nodes: number;
}
