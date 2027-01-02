export type AblastBossType = 'brute' | 'warden' | 'hive';

/**
 * burst: aimed shots in quick succession, keep moving. fan: spread aimed shots.
 * wall: a row at head height with one gap, sidestep or duck. ring: opens around you, hold still.
 * scouts / divers: summons.
 * hoppers, weavers, bombs, spitters, nurses: the young of the Hive Mother, see engine/spiders.ts.
 * net: a big slow web that glues a gun; three hits break it.
 * open: lowers its armor for a few seconds, the only time it can be hurt.
 */
export type AblastBossAttack = 'burst' | 'fan' | 'wall' | 'ring' | 'scouts' | 'divers' | AblastBroodAttack | 'net' | 'open';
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
  /**
   * What has to end before its armor opens. attacks: its cycle. nodes: its shield nodes, at any moment.
   * brood: its cycle, and then every spider around it.
   */
  guard: 'attacks' | 'nodes' | 'brood';
  /** Shield nodes each time it closes, and one more per phase. */
  nodes: number;
  /** Seconds it stays open, and how many openings its life lasts at least. */
  openS: number;
  openings: number;
  /** What it keeps doing while it is open. Without it, it is stunned. */
  openAttack?: AblastBossStep;
  /** What the visor asks for while it is closed. */
  closedTip: string;
}
