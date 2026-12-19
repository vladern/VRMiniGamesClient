import type { AblastEnemyType, AblastState } from '../../domain/ablast.engine';

export type AblastTrack = 'orbit' | 'foundry' | 'hive' | 'boss' | 'final' | 'victory';

export interface AblastSector {
  name: string;
  /** Equirect panorama and the yaw that puts its best part ahead and its seam behind the player. */
  sky: string;
  skyYaw: number;
  /** Neon trim, visor and warp colour. */
  accent: string;
  /** Fill light coming from the scenery. */
  fill: string;
  /** Distant prop model, or null for open space. */
  prop: string | null;
  track: AblastTrack;
}

export const SECTORS: readonly AblastSector[] = [
  {
    name: 'NEON ORBIT', sky: '/ablast/sky-orbit.jpg', skyYaw: -90, accent: '#00f5d4', fill: '#9fe8ff', prop: null, track: 'orbit',
  },
  {
    name: 'EMBER FOUNDRY', sky: '/ablast/sky-foundry.jpg', skyYaw: -90, accent: '#ff9a3c', fill: '#ffb27a',
    prop: '/models/ablast/asteroid.glb', track: 'foundry',
  },
  {
    name: 'HIVE REEF', sky: '/ablast/sky-hive.jpg', skyYaw: -90, accent: '#ff5fd2', fill: '#c79bff',
    prop: '/models/ablast/hive-pod.glb', track: 'hive',
  },
];

/** Where the distant props float: x, y, z, scale. Always beyond the enemies and off the firing line. */
export const PROP_SPOTS: readonly (readonly [number, number, number, number])[] = [
  [-26, 9, -34, 8],
  [24, 5, -38, 9],
  [-40, -4, -18, 11],
  [42, 12, -14, 10],
  [9, 21, -46, 7],
  [-12, -9, -40, 8],
];

export function bossTrack(type: AblastEnemyType): AblastTrack {
  return type === 'hive' ? 'final' : 'boss';
}

/** 0..1: how busy the fight is; drives the volume of the music's second layer. */
export function musicIntensity(s: Pick<AblastState, 'enemies' | 'health' | 'maxHealth'>): number {
  const boss = s.enemies.find((e) => e.maxHp >= 50);
  // Boss fights start at half and peak in the last phase.
  if (boss) return Math.min(1, 0.5 + 0.25 * (boss.bossPhase ?? 0));
  const crowd = Math.min(1, s.enemies.length / 5);
  const danger = s.health <= s.maxHealth * 0.3 && s.enemies.length > 0 ? 0.3 : 0;
  return Math.min(1, crowd + danger);
}
