import { accuracy, formatTime, runRank } from '../domain/ablast-report';
import type { AblastState } from '../domain/ablast.types';
import type { Moment, RunEnd } from '../../../../shared/vr-menu/vr-menu.types';

export function momentOf(status: AblastState['status']): Moment {
  if (status === 'menu') return 'ready';
  return status === 'playing' ? 'playing' : 'over';
}

/** What the end card of the headset says. */
export function runEnd(state: AblastState): RunEnd {
  const details = `${formatTime(state.time)} · ${state.enemiesKilled} kills · ${accuracy(state)}% accuracy`;
  return state.status === 'victory'
    ? { title: 'Mission complete', note: `Rank ${runRank(state)} · ${details}`, score: String(state.score) }
    : { title: 'Shields depleted', note: details, score: String(state.score) };
}
