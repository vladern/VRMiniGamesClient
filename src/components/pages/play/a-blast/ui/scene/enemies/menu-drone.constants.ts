import type { AblastEnemy } from '../../../domain/ablast.types';

/** The drone that waits in front of the player before a run. */
export const MENU_DRONE: AblastEnemy = {
  id: -1, type: 'scout', x: 0, y: 1.75, z: -4.6, vx: 0, vy: 0, hp: 1, maxHp: 1, radius: 0.45, points: 0, color: '#ffb703',
  shootTimer: 1, shootInterval: 1, isCharging: false, hitFlash: 0, phase: 0, baseX: 0, baseY: 1.75,
};
