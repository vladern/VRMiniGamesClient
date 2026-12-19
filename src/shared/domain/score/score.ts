export interface ScoreEntry {
  id: string;
  gameId: string;
  playerName: string;
  score: number;
  level: number;
  createdAt: string;
}

/** Formats a score value with thousands separators. */
export function formatScore(value: number): string {
  return value.toLocaleString('en-US');
}

/** Finds the best score for a player, ignoring case and trimming names. */
export function bestScoreFor(rows: ScoreEntry[], handle: string): number | null {
  const target = handle.trim().toUpperCase();
  if (!target) return null;
  const matches = rows.filter((r) => r.playerName.trim().toUpperCase() === target);
  if (matches.length === 0) return null;
  return Math.max(...matches.map((m) => m.score));
}
