import { sectorOf } from '../ablast-waves';
import { BREATHER_S, SECTOR_BREATHER_S } from '../ablast.constants';
import type { AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { setupWave } from './enemy-spawner';

/** Once the field is clear: the next wave, or the victory after the last one. */
export function advanceWave(world: AblastWorld, events: AblastEvent[]): void {
  const { state } = world;
  if (state.enemies.length > 0 || world.spawnQueue.length > 0 || state.status !== 'playing') return;
  if (state.wave >= state.maxWaves) {
    state.status = 'victory';
    events.push({ type: 'victory' });
    return;
  }
  state.health = Math.min(state.maxHealth, state.health + world.wave.shieldRestore);
  state.wave++;
  const sector = sectorOf(state.wave);
  const breather = sector !== state.sector ? SECTOR_BREATHER_S : BREATHER_S;
  if (sector !== state.sector) {
    state.sector = sector;
    events.push({ type: 'sector-change' });
  }
  state.waveBannerTimer = breather;
  setupWave(world, state.wave, breather);
  events.push({ type: 'wave-clear' });
}
