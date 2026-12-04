export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;

export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export interface ActivePiece {
  type: PieceType;
  matrix: number[][];
  x: number;
  y: number;
  color: string;
  rotation: 0 | 1 | 2 | 3;
}

export interface TetrisState {
  board: (string | null)[][];
  active: ActivePiece;
  nextType: PieceType;
  score: number;
  lines: number;
  level: number;
  gameOver: boolean;
  paused: boolean;
}

export const PIECE_COLORS: Record<PieceType, string> = {
  I: '#00f5d4',
  O: '#ffb703',
  T: '#9b5de5',
  S: '#06d6a0',
  Z: '#ff2e97',
  J: '#3a86ff',
  L: '#fb5607',
};

const SHAPES: Record<PieceType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

const ALL_TYPES: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
const LINE_POINTS = [0, 100, 300, 500, 800];

export function createEmptyBoard(): (string | null)[][] {
  return Array.from({ length: BOARD_ROWS }, () => Array<string | null>(BOARD_COLS).fill(null));
}

export function cloneMatrix(matrix: number[][]): number[][] {
  return matrix.map((row) => [...row]);
}

export function rotateMatrixCW(matrix: number[][]): number[][] {
  const n = matrix.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => matrix[n - 1 - c][r])
  );
}

export function createPiece(type: PieceType): ActivePiece {
  const matrix = cloneMatrix(SHAPES[type]);
  return {
    type,
    matrix,
    x: Math.floor((BOARD_COLS - matrix[0].length) / 2),
    y: 0,
    color: PIECE_COLORS[type],
    rotation: 0,
  };
}

export class TetrisEngine {
  private bag: PieceType[] = [];
  private state: TetrisState;
  private lastClearedRows: number[] = [];

  constructor(initialType?: PieceType, nextType?: PieceType) {
    const first = initialType ?? this.drawFromBag();
    const second = nextType ?? this.drawFromBag();
    this.state = {
      board: createEmptyBoard(),
      active: createPiece(first),
      nextType: second,
      score: 0,
      lines: 0,
      level: 1,
      gameOver: false,
      paused: false,
    };
  }

  getState(): TetrisState {
    return this.state;
  }

  consumeClearedRows(): number[] {
    const rows = this.lastClearedRows;
    this.lastClearedRows = [];
    return rows;
  }

  getDropIntervalMs(): number {
    return Math.max(110, 760 - (this.state.level - 1) * 65);
  }

  togglePause(): void {
    if (!this.state.gameOver) {
      this.state.paused = !this.state.paused;
    }
  }

  reset(): void {
    this.bag = [];
    const first = this.drawFromBag();
    const second = this.drawFromBag();
    this.state = {
      board: createEmptyBoard(),
      active: createPiece(first),
      nextType: second,
      score: 0,
      lines: 0,
      level: 1,
      gameOver: false,
      paused: false,
    };
  }

  move(dx: number, dy: number): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    if (!this.collides(this.state.active.matrix, this.state.active.x + dx, this.state.active.y + dy)) {
      this.state.active.x += dx;
      this.state.active.y += dy;
      return true;
    }
    return false;
  }

  rotate(): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    const rotated = rotateMatrixCW(this.state.active.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (!this.collides(rotated, this.state.active.x + kick, this.state.active.y)) {
        this.state.active.matrix = rotated;
        this.state.active.x += kick;
        this.state.active.rotation = ((this.state.active.rotation + 1) % 4) as 0 | 1 | 2 | 3;
        return true;
      }
    }
    return false;
  }

  getGhostY(): number {
    let ghostY = this.state.active.y;
    while (!this.collides(this.state.active.matrix, this.state.active.x, ghostY + 1)) {
      ghostY++;
    }
    return ghostY;
  }

  hardDrop(): number {
    if (this.state.gameOver || this.state.paused) return 0;
    const targetY = this.getGhostY();
    const dropped = targetY - this.state.active.y;
    this.state.active.y = targetY;
    this.state.score += dropped * 2;
    this.lockAndSpawn();
    return dropped;
  }

  tick(): void {
    if (this.state.gameOver || this.state.paused) return;
    if (!this.move(0, 1)) {
      this.lockAndSpawn();
    }
  }

  softDrop(): boolean {
    if (this.state.gameOver || this.state.paused) return false;
    if (this.move(0, 1)) {
      this.state.score += 1;
      return true;
    }
    this.lockAndSpawn();
    return false;
  }

  private lockAndSpawn(): void {
    const { active, board } = this.state;
    for (let r = 0; r < active.matrix.length; r++) {
      for (let c = 0; c < active.matrix[r].length; c++) {
        if (active.matrix[r][c]) {
          const by = active.y + r;
          const bx = active.x + c;
          if (by >= 0 && by < BOARD_ROWS && bx >= 0 && bx < BOARD_COLS) {
            board[by][bx] = active.color;
          }
        }
      }
    }

    const cleared = this.clearFullRows();
    if (cleared > 0) {
      this.state.lines += cleared;
      this.state.score += (LINE_POINTS[cleared] ?? 800) * this.state.level;
      this.state.level = Math.floor(this.state.lines / 10) + 1;
    }

    const nextActive = createPiece(this.state.nextType);
    this.state.active = nextActive;
    this.state.nextType = this.drawFromBag();

    if (this.collides(nextActive.matrix, nextActive.x, nextActive.y)) {
      this.state.gameOver = true;
    }
  }

  private clearFullRows(): number {
    const clearedIndices: number[] = [];
    const remaining: (string | null)[][] = [];
    for (let r = 0; r < this.state.board.length; r++) {
      const row = this.state.board[r];
      if (row.some((cell) => cell === null)) {
        remaining.push(row);
      } else {
        clearedIndices.push(r);
      }
    }
    const cleared = clearedIndices.length;
    if (cleared > 0) {
      this.lastClearedRows = clearedIndices;
    }
    while (remaining.length < BOARD_ROWS) {
      remaining.unshift(Array<string | null>(BOARD_COLS).fill(null));
    }
    this.state.board = remaining;
    return cleared;
  }

  private collides(matrix: number[][], offsetX: number, offsetY: number): boolean {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const x = offsetX + c;
        const y = offsetY + r;
        if (x < 0 || x >= BOARD_COLS || y >= BOARD_ROWS) {
          return true;
        }
        if (y >= 0 && this.state.board[y][x] !== null) {
          return true;
        }
      }
    }
    return false;
  }

  private drawFromBag(): PieceType {
    if (this.bag.length === 0) {
      this.bag = [...ALL_TYPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }
}
