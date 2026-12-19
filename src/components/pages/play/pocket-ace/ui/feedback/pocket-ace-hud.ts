import { OVERDRIVE_CHARGES } from '../../domain/pocket-ace.constants';
import type { PocketAceState } from '../../domain/pocket-ace.types';

/** One line for the dome: score, shields and charges. */
export function hudLine(state: PocketAceState): string {
  const shields = 'O'.repeat(Math.max(0, state.shields)) || '-';
  const charge = state.charges >= OVERDRIVE_CHARGES ? 'READY' : `${state.charges}/${OVERDRIVE_CHARGES}`;
  return `SCORE ${state.score}   SHIELDS ${shields}   OVERDRIVE ${charge}`;
}

/** Big text in the dome: the wave name while its banner lasts, and the end of the run. */
export function bannerText(state: PocketAceState): string {
  switch (state.status) {
    case 'menu':
      return 'POCKET ACE\nPULL THE TRIGGER TO START';
    case 'gameover':
      return 'GAME OVER\nTRIGGER TO RETRY';
    case 'victory':
      return 'SECTOR CLEAR\nTRIGGER TO PLAY AGAIN';
    default:
      return state.bannerS > 0 ? state.banner : '';
  }
}
