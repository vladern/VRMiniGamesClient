import type { AblastEnemyType } from './ablast.engine';

export type AblastBossType = 'brute' | 'warden' | 'hive';
/**
 * burst: aimed shots in quick succession, keep moving. fan: spread aimed shots.
 * wall: a row at head height with one gap, sidestep or duck. ring: opens around you, hold still.
 * scouts / divers: summons.
 */
export type AblastBossAttack = 'burst' | 'fan' | 'wall' | 'ring' | 'scouts' | 'divers';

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

const a = (attack: AblastBossAttack, n: number, gap: number): AblastBossStep => ({ attack, n, gap });

export const BOSSES: Record<AblastBossType, AblastBossSpec> = {
  brute: {
    name: 'BRUTE',
    thresholds: [0.5],
    nodes: 0,
    phases: [
      [a('burst', 3, 1.9), a('fan', 3, 1.9)],
      [a('burst', 4, 1.6), a('divers', 2, 1.8), a('fan', 5, 1.7)],
    ],
  },
  warden: {
    name: 'WARDEN',
    thresholds: [0.66, 0.33],
    nodes: 3,
    phases: [
      [a('fan', 3, 1.9), a('wall', 9, 2.3), a('burst', 3, 1.8)],
      [a('wall', 9, 2), a('fan', 5, 1.7), a('burst', 4, 1.6)],
      [a('wall', 9, 1.5), a('burst', 5, 1.6), a('wall', 9, 1.5), a('fan', 7, 1.6)],
    ],
  },
  hive: {
    name: 'HIVE MOTHER',
    thresholds: [0.66, 0.33],
    nodes: 0,
    phases: [
      [a('scouts', 2, 1.6), a('ring', 12, 2), a('burst', 3, 1.8)],
      [a('divers', 2, 1.6), a('ring', 14, 1.6), a('wall', 9, 2), a('burst', 4, 1.6)],
      [a('divers', 3, 1.4), a('wall', 9, 1.5), a('ring', 14, 1.3), a('burst', 5, 1.5), a('scouts', 2, 1.2), a('fan', 7, 1.5)],
    ],
  },
};

export function bossSpec(type: AblastEnemyType): AblastBossSpec | null {
  return (BOSSES as Partial<Record<AblastEnemyType, AblastBossSpec>>)[type] ?? null;
}

/** 0-based phase for an HP fraction. */
export function bossPhase(spec: AblastBossSpec, hpFraction: number): number {
  return spec.thresholds.filter((t) => hpFraction <= t).length;
}

/** What the visor tells the player to do about an attack (null: nothing special). */
export const ATTACK_HINT: Record<AblastBossAttack, string | null> = {
  burst: 'KEEP MOVING',
  fan: null,
  wall: 'SIDESTEP OR DUCK',
  ring: 'HOLD STILL',
  scouts: 'REINFORCEMENTS',
  divers: 'DIVERS INCOMING',
};
