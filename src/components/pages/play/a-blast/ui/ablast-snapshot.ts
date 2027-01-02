import { isBossType } from '../domain/ablast-bosses';
import { deflectorCharges } from '../domain/ablast-deflector';
import type { AblastState } from '../domain/ablast.types';

/** Copy of the live state, so the templates see a new value. */
export function cloneState(state: AblastState): AblastState {
  return {
    ...state,
    enemies: state.enemies.map((enemy) => ({ ...enemy })),
    bullets: state.bullets.map((bullet) => ({ ...bullet })),
    pickups: state.pickups.map((pickup) => ({ ...pickup })),
    explosions: state.explosions.map((explosion) => ({ ...explosion })),
  };
}

/** Changes only when the templates have something new to show. Positions are left out: they move every frame. */
export function renderKey(state: AblastState): string {
  return [
    state.status,
    state.wave,
    state.score,
    state.combo,
    state.health,
    state.shotsFired,
    state.shotsHit,
    state.enemiesKilled,
    state.enemies.map((e) => `${e.id}:${e.isCharging ? 1 : 0}:${e.hitFlash > 0 ? 1 : 0}`).join(','),
    // A returned shot keeps its id and changes its looks.
    state.bullets.map((b) => (b.fromPlayer ? b.id : -b.id)).join(','),
    state.pickups.map((p) => p.id).join(','),
    state.enemies
      .filter((e) => isBossType(e.type))
      .map((e) => `${Math.ceil(e.hp)}:${e.invulnerable ? 1 : 0}`)
      .join(','),
    state.weapon,
    Math.ceil(state.weaponTimer),
    state.deflectorUp ? 1 : 0,
    deflectorCharges(state.deflectorEnergy),
    state.deflectFlash > 0 ? 1 : 0,
    state.explosions.length,
    state.hurtFlash > 0 ? state.hurtFlash.toFixed(1) : '0',
    state.waveBannerTimer > 0 ? 1 : 0,
    state.sector,
  ].join('|');
}
