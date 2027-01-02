import type { AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';

/** Screen flash, wave banner and explosions, which also run outside of play. */
export function updateFlashes(world: AblastWorld, dt: number): void {
  const { state } = world;
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt);
  if (state.deflectFlash > 0) state.deflectFlash = Math.max(0, state.deflectFlash - dt);
  if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
  for (let i = state.explosions.length - 1; i >= 0; i--) {
    const explosion = state.explosions[i];
    explosion.age += dt;
    if (explosion.age >= explosion.maxAge) state.explosions.splice(i, 1);
  }
}

export function updateWeaponTimer(world: AblastWorld, dt: number, events: AblastEvent[]): void {
  const { state } = world;
  if (state.weaponTimer <= 0) return;
  state.weaponTimer = Math.max(0, state.weaponTimer - dt);
  if (state.weaponTimer > 0) return;
  state.weapon = 'pulse';
  events.push({ type: 'weapon-expire' });
}
