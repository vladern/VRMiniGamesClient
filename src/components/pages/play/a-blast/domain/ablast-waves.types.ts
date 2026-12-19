import type { AblastWeaponId } from './ablast-weapons.types';
import type { AblastEnemyType } from './ablast.types';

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
