import type { Moment, RunEnd, StripData } from '../../../../../shared/vr-menu/vr-menu.types';
import type { BestRun } from '../../domain/ports/volt-bow-best.port';
import { FALL_S, GATE_MAX } from '../../domain/volt-bow.constants';
import type { VoltBowState } from '../../domain/volt-bow.types';
import { accuracy } from './board-text';

/** The gate falls before the end card comes. */
export function momentOf({ status, fallenS }: VoltBowState): Moment {
  if (status === 'ready') return 'ready';
  return status === 'gameover' && fallenS >= FALL_S ? 'over' : 'playing';
}

/** What the end card of the headset says. */
export function runEnd({ wave, score, archers }: VoltBowState, seat: number, best: BestRun | null): RunEnd {
  const isRecord = !best || best.score <= score;
  const record = isRecord ? 'new record' : `best: ${best.score}`;
  return { title: 'The gate has fallen', note: `Wave ${wave} · ${accuracy(archers[seat] ?? archers[0])}% hits · ${record}`, score: String(score) };
}

export function bowStrip({ wave, score, gate, archers }: VoltBowState, seat: number): StripData {
  const { volleys, multiplier } = archers[seat] ?? archers[0];
  const bonus = volleys > 0 ? ` · TRIPLE ${volleys}` : multiplier > 1 ? ` · x${multiplier}` : '';
  return { left: `WAVE ${wave}${bonus}`, score: String(score), right: 'GATE', fill: gate / GATE_MAX };
}
