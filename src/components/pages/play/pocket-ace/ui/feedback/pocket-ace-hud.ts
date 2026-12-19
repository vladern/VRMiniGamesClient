import { BOMB_MIN_MULTIPLIER, OVERDRIVE_CHARGES } from '../../domain/pocket-ace.constants';
import type { PocketAceState } from '../../domain/pocket-ace.types';
import { hintFor } from './pocket-ace-hints';

/** One line over the flat screen: wave, score, and shields and charges or the multiplier. */
export function hudLine(state: PocketAceState): string {
  const { mode, score, shields, charges, multiplier } = state;
  if (mode === 'arcade') {
    const bomb = multiplier >= BOMB_MIN_MULTIPLIER ? 'READY' : '-';
    return `${waveText(state)}   SCORE ${score}   MULTIPLIER x${multiplier}   BOMB ${bomb}`;
  }
  const charge = charges >= OVERDRIVE_CHARGES ? 'READY' : `${charges}/${OVERDRIVE_CHARGES}`;
  return `${waveText(state)}   SCORE ${score}   SHIELDS ${'O'.repeat(Math.max(0, shields)) || '-'}   OVERDRIVE ${charge}`;
}

/** Small line of the LED wall. Shields and charges are around the ship itself. */
export function wallLine(state: PocketAceState): string {
  return state.status === 'menu' ? '' : `${waveText(state)}  ${state.score}`;
}

/** Big text of the LED wall: the wave, the count of points, a hint or the end of the run. */
export function wallTitle(state: PocketAceState, isPaused: boolean): string {
  if (isPaused) return 'PAUSED';
  switch (state.status) {
    case 'menu':
      return 'POCKET ACE';
    case 'gameover':
      return 'GAME OVER';
    case 'victory':
      return `CAMPAIGN CLEAR\n${state.banner}`;
    default:
      return state.bannerS > 0 ? state.banner : hintFor(state);
  }
}

function waveText({ mode, sector, wave, waveInSector }: PocketAceState): string {
  return mode === 'arcade' ? `WAVE ${wave + 1}` : `SECTOR ${sector + 1}-${waveInSector}`;
}
