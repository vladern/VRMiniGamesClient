import { DEFAULT_HEAD, DEFAULT_SHIP, START_SHIELDS } from '../pocket-ace.constants';
import type { PocketAceState, RunMode } from '../pocket-ace.types';
import { copy } from './vec';

/** State of a run before its first wave. */
export function freshRun(status: PocketAceState['status'], mode: RunMode, waveCount: number): PocketAceState {
  return {
    status,
    mode,
    sector: 0,
    wave: 0,
    waveCount,
    waveInSector: 1,
    boss: null,
    waveS: 0,
    pace: 1,
    slowS: 0,
    banner: '',
    bannerS: 0,
    ship: { pos: copy(DEFAULT_SHIP), dir: { x: 0, y: 0, z: -1 } },
    head: copy(DEFAULT_HEAD),
    shields: mode === 'arcade' ? 1 : START_SHIELDS,
    invulnerableS: 0,
    score: 0,
    grazes: 0,
    charges: 0,
    multiplier: 1,
    overdriveS: 0,
    arrivals: [],
    enemies: [],
    lasers: [],
    bullets: [],
    shots: [],
    pickups: [],
    pending: 0,
    waveDamaged: false,
    waveStartScore: 0,
    waveGrazes: 0,
  };
}
