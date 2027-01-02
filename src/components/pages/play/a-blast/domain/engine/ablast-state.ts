import { MAX_SHIELD } from '../ablast.constants';
import type { AblastState } from '../ablast.types';

/** A fresh run, still on the menu. */
export function createAblastState(maxWaves: number): AblastState {
  return {
    status: 'menu',
    wave: 0,
    maxWaves,
    score: 0,
    combo: 0,
    health: MAX_SHIELD,
    maxHealth: MAX_SHIELD,
    shotsFired: 0,
    shotsHit: 0,
    enemiesKilled: 0,
    playerX: 0,
    playerZ: 0,
    hurtFlash: 0,
    waveBannerTimer: 0,
    sector: 0,
    time: 0,
    hitsTaken: 0,
    waveEnemiesLeft: 0,
    weapon: 'pulse',
    weaponTimer: 0,
    webbed: { left: 0, right: 0, desktop: 0 },
    deflectorUp: false,
    deflectorEnergy: 1,
    deflectFlash: 0,
    pickups: [],
    enemies: [],
    bullets: [],
    explosions: [],
  };
}
