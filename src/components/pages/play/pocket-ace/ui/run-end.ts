import type { Moment, RunEnd } from '../../../../shared/vr-menu/vr-menu.types';
import type { PocketAceState } from '../domain/pocket-ace.types';

export function momentOf(status: PocketAceState['status']): Moment {
  if (status === 'menu') return 'ready';
  return status === 'playing' ? 'playing' : 'over';
}

/** What the end card of the headset says. */
export function runEnd({ status, mode, sector, wave, score }: PocketAceState): RunEnd {
  const note = mode === 'arcade' ? `Arcade · wave ${wave + 1}` : `Campaign · sector ${sector + 1}`;
  return { title: status === 'victory' ? 'Campaign clear' : 'Game over', note, score: String(score) };
}
