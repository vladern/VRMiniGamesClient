import { FALL_S, GATE_MAX } from '../../domain/volt-bow.constants';
import type { Archer, VoltBowState } from '../../domain/volt-bow.types';
import type { BoardNews, BoardText } from './board-text.types';

const CYAN = '#5ff3ff';
const AMBER = '#ffc24a';
const RED = '#ff5a5a';
const BLOCKS = 10;

/** The lines of the board over the gate. */
export function boardText(state: VoltBowState, { stopped, best = null, place = null, seat = 0 }: BoardNews = {}): BoardText {
  const { status, wave, score, gate, breakS, fallenS, archers } = state;
  const me = archers[seat] ?? archers[0];
  if (stopped) return { lines: stopped, color: AMBER };
  switch (status) {
    case 'ready':
      return { lines: ['SHOOT THE GONG', best ? `BEST: WAVE ${best.wave} · ${best.score}` : 'TO START'], color: AMBER };
    case 'break':
      return { lines: [`WAVE ${wave} CLEAR`, `NEXT ONE IN ${Math.ceil(breakS)}`], color: CYAN };
    case 'gameover': {
      if (fallenS < FALL_S) return { lines: ['THE GATE HAS FALLEN', `YOU HELD OUT UNTIL WAVE ${wave}`], color: RED };
      const isRecord = !best || best.score <= score;
      const rank = place ? ` · WORLD #${place}` : '';
      return { lines: [`WAVE ${wave} · ${score} · ${accuracy(me)}% HITS`, `${isRecord ? 'NEW RECORD' : `BEST: WAVE ${best.wave} · ${best.score}`}${rank}`, 'GONG: TRY AGAIN'], color: isRecord ? AMBER : RED };
    }
    case 'wave': {
      const full = Math.ceil((gate / GATE_MAX) * BLOCKS);
      const bar = '█'.repeat(full) + '░'.repeat(BLOCKS - full);
      const bonus = me.volleys > 0 ? ` · TRIPLE ${me.volleys}` : me.multiplier > 1 ? ` · x${me.multiplier}` : '';
      return { lines: [`WAVE ${wave} · ${score}${bonus}`, `GATE ${bar}`], color: gate > 35 ? CYAN : RED };
    }
  }
}

export function accuracy({ hits, shots }: Archer): number {
  return shots > 0 ? Math.round((hits / shots) * 100) : 0;
}
