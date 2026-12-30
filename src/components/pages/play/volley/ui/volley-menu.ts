import type { RunEnd, StripData } from '../../../../shared/vr-menu/vr-menu.types';
import type { PongAiDifficulty } from '../domain/pong.types';
import { WIN_SCORE_TABLE } from '../domain/table-pong.constants';
import { DIFFICULTIES } from './volley-difficulties.constants';
import type { VolleyStats } from './volley-stats';

export function difficultyLabel(difficulty: PongAiDifficulty): string {
  return DIFFICULTIES.find(({ id }) => id === difficulty)?.label ?? '';
}

export function difficultyAfter(difficulty: PongAiDifficulty): PongAiDifficulty {
  const at = DIFFICULTIES.findIndex(({ id }) => id === difficulty);
  return DIFFICULTIES[(at + 1) % DIFFICULTIES.length].id;
}

/** The strip of data of the headset. */
export function volleyStrip(stats: VolleyStats, room: { role(): string | null; opponentName(): string }, difficulty: PongAiDifficulty): StripData {
  const rival = room.role() ? room.opponentName() : `${difficultyLabel(difficulty)} AI`;
  return { left: `VS ${rival.toUpperCase()}`, score: `${stats.p1Score()} - ${stats.p2Score()}`, right: `FIRST TO ${WIN_SCORE_TABLE}` };
}

/** What the end card of the headset says. `roomTitle` names the winner of a room. */
export function volleyEnd(stats: VolleyStats, roomTitle: string | null): RunEnd {
  const title = roomTitle ?? (stats.winner() === 'P1' ? 'You win!' : 'The AI wins');
  return { title, note: `Best rally ${stats.bestRally()}`, score: `${stats.p1Score()} - ${stats.p2Score()}` };
}

/** The line under the winner on the flat page. */
export function volleyResult(stats: VolleyStats, room: { role(): string | null; myWins(): number; opponentWins(): number }): string {
  const series = room.role() ? ` · Series ${room.myWins()} - ${room.opponentWins()}` : '';
  return `${stats.p1Score()} — ${stats.p2Score()} · Best Rally ${stats.bestRally()}${series}`;
}
