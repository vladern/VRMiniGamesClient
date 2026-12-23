import { BARRIER_MAX } from '../../domain/volt-bow.constants';
import type { VoltBowState } from '../../domain/volt-bow.types';
import type { BoardText } from './board-text.types';

const CYAN = '#5ff3ff';
const AMBER = '#ffc24a';
const RED = '#ff5a5a';
const BLOCKS = 10;

/** The two lines of the board on the torii. */
export function boardText(state: VoltBowState, isPaused: boolean): BoardText {
  const { status, wave, waves, score, multiplier, barrier, breakS, volleys } = state;
  if (isPaused) return { lines: ['PAUSED', 'TRIGGER TO GO ON'], color: AMBER };
  switch (status) {
    case 'ready':
      return { lines: ['SHOOT THE GONG', 'TO START THE NIGHT'], color: AMBER };
    case 'break':
      return { lines: [`WAVE ${wave} CLEAR`, `NEXT ONE IN ${Math.ceil(breakS)}`], color: CYAN };
    case 'gameover':
      return { lines: [`THE BARRIER FELL · ${score}`, 'GONG: TRY AGAIN'], color: RED };
    case 'victory':
      return { lines: [`THE STREET IS SAFE · ${score}`, `${accuracy(state)}% HITS · ${state.headshots} HEADSHOTS`], color: AMBER };
    case 'wave': {
      const full = Math.ceil((barrier / BARRIER_MAX) * BLOCKS);
      const bar = '█'.repeat(full) + '░'.repeat(BLOCKS - full);
      const bonus = volleys > 0 ? ` · TRIPLE ${volleys}` : multiplier > 1 ? ` · x${multiplier}` : '';
      return { lines: [`WAVE ${wave}/${waves} · ${score}${bonus}`, `BARRIER ${bar}`], color: barrier > 35 ? CYAN : RED };
    }
  }
}

export function accuracy({ hits, shots }: VoltBowState): number {
  return shots > 0 ? Math.round((hits / shots) * 100) : 0;
}
