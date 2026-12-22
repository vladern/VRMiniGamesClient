export interface AttackFlash {
  dir: 'out' | 'in';
  count: number;
}

/** What each player sends to the other. */
export interface TetrisPacket extends Record<string, unknown> {
  board: string;
  score: number;
  lines: number;
  level: number;
  crystalsSent: number;
  gameOver: boolean;
}
