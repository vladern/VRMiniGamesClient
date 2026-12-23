import type { BestRun } from '../../domain/ports/volt-bow-best.port';
import { GATE_MAX } from '../../domain/volt-bow.constants';
import type { VoltBowState } from '../../domain/volt-bow.types';
import type { BoardText } from './board-text.types';

const CYAN = '#5ff3ff';
const AMBER = '#ffc24a';
const RED = '#ff5a5a';
const BLOCKS = 10;

/** The lines of the board over the gate. */
export function boardText(state: VoltBowState, isPaused: boolean, best: BestRun | null = null): BoardText {
  const { status, wave, score, multiplier, gate, breakS, volleys } = state;
  if (isPaused) return { lines: ['PAUSED', 'TRIGGER TO GO ON'], color: AMBER };
  switch (status) {
    case 'ready':
      return { lines: ['SHOOT THE GONG', best ? `BEST: WAVE ${best.wave} · ${best.score}` : 'TO START'], color: AMBER };
    case 'break':
      return { lines: [`WAVE ${wave} CLEAR`, `NEXT ONE IN ${Math.ceil(breakS)}`], color: CYAN };
    case 'gameover':
      return { lines: [`WAVE ${wave} · ${score} · ${accuracy(state)}% HITS`, best && best.score > score ? `BEST: WAVE ${best.wave} · ${best.score}` : 'NEW RECORD', 'GONG: TRY AGAIN'], color: best && best.score > score ? RED : AMBER };
    case 'wave': {
      const full = Math.ceil((gate / GATE_MAX) * BLOCKS);
      const bar = '█'.repeat(full) + '░'.repeat(BLOCKS - full);
      const bonus = volleys > 0 ? ` · TRIPLE ${volleys}` : multiplier > 1 ? ` · x${multiplier}` : '';
      return { lines: [`WAVE ${wave} · ${score}${bonus}`, `GATE ${bar}`], color: gate > 35 ? CYAN : RED };
    }
  }
}

export function accuracy({ hits, shots }: VoltBowState): number {
  return shots > 0 ? Math.round((hits / shots) * 100) : 0;
}
