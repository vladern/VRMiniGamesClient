import type { StripData } from '../../../../../shared/vr-menu/vr-menu.types';
import { BOMB_MIN_MULTIPLIER, START_SHIELDS } from '../../domain/pocket-ace.constants';
import type { PocketAceState } from '../../domain/pocket-ace.types';

/** The strip of data of the headset. */
export function aceStrip({ mode, sector, wave, waveInSector, score, shields, multiplier }: PocketAceState): StripData {
  if (mode === 'arcade') {
    return { left: `WAVE ${wave + 1}`, score: String(score), right: multiplier >= BOMB_MIN_MULTIPLIER ? `x${multiplier} BOMB` : `x${multiplier}` };
  }
  return { left: `SECTOR ${sector + 1}-${waveInSector}`, score: String(score), right: 'SHIELDS', fill: shields / START_SHIELDS };
}
