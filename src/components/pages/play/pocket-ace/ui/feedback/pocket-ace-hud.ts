import { BOMB_MIN_MULTIPLIER, OVERDRIVE_CHARGES } from '../../domain/pocket-ace.constants';
import type { PocketAceState } from '../../domain/pocket-ace.types';
import type { HudCell } from './pocket-ace-hud.types';
import { hintFor } from './pocket-ace-hints';

/** What the flat screen tells: wave, score, and shields and charges or the multiplier. */
export function hudCells(state: PocketAceState): HudCell[] {
  const { mode, score, shields, charges, multiplier } = state;
  const common: HudCell[] = [waveCell(state), { label: 'SCORE', value: String(score) }];
  if (mode === 'arcade') {
    const bomb = multiplier >= BOMB_MIN_MULTIPLIER ? 'READY' : '-';
    return [...common, { label: 'MULTIPLIER', value: `x${multiplier}` }, { label: 'BOMB', value: bomb }];
  }
  const charge = charges >= OVERDRIVE_CHARGES ? 'READY' : `${charges}/${OVERDRIVE_CHARGES}`;
  return [...common, { label: 'SHIELDS', value: 'O'.repeat(Math.max(0, shields)) || '-' }, { label: 'OVERDRIVE', value: charge }];
}

/** Small line of the LED wall. Shields and charges are around the ship itself. */
export function wallLine(state: PocketAceState): string {
  return state.status === 'menu' ? '' : `${waveText(state)}  ${state.score}`;
}

/** Big text of the LED wall: the wave, the count of points, a hint or the end of the run. */
export function wallTitle(state: PocketAceState, isPaused: boolean, specialKey: string): string {
  if (isPaused) return 'PAUSED';
  switch (state.status) {
    case 'menu':
      return 'POCKET ACE';
    case 'gameover':
      return 'GAME OVER';
    case 'victory':
      return `CAMPAIGN CLEAR\n${state.banner}`;
    default:
      return state.bannerS > 0 ? state.banner : hintFor(state, specialKey);
  }
}

function waveCell({ mode, sector, wave, waveInSector }: PocketAceState): HudCell {
  return mode === 'arcade'
    ? { label: 'WAVE', value: String(wave + 1) }
    : { label: 'SECTOR', value: `${sector + 1}-${waveInSector}` };
}

function waveText(state: PocketAceState): string {
  const { label, value } = waveCell(state);
  return `${label} ${value}`;
}
