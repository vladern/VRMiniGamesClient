import { BOARD_COLS, BOARD_ROWS } from '../../domain/tetris.constants';
import { createPiece } from '../../domain/tetris-piece';
import type { PieceType, TetrisState } from '../../domain/tetris.types';

/** Size of a board cell on the 2D canvas, in pixels. */
export const CELL_SIZE = 26;
const NEXT_CELL = 20;
const BACKGROUND = '#060811';

export function drawBoard(canvas: HTMLCanvasElement | undefined, state: TetrisState, ghostY: number): void {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const { board, active } = state;
  drawGrid(ctx, CELL_SIZE, 'rgba(255,255,255,0.04)');
  board.forEach((row, r) => row.forEach((color, c) => color && drawCell(ctx, c, r, color, 1)));
  forEachCell(active.matrix, (c, r) => drawCell(ctx, active.x + c, ghostY + r, active.color, 0.2));
  forEachCell(active.matrix, (c, r) => drawCell(ctx, active.x + c, active.y + r, active.color, 1));
}

/** The rival's board: smaller and without glow. */
export function drawOpponentBoard(canvas: HTMLCanvasElement | undefined, board: (string | null)[][]): void {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const cell = canvas.width / BOARD_COLS;
  drawGrid(ctx, cell, 'rgba(255, 46, 151, 0.08)');
  board.forEach((row, r) =>
    row.forEach((color, c) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
    })
  );
}

export function drawNextPiece(canvas: HTMLCanvasElement | undefined, type: PieceType): void {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const { matrix, color } = createPiece(type);
  const left = (canvas.width - matrix[0].length * NEXT_CELL) / 2;
  const top = (canvas.height - matrix.length * NEXT_CELL) / 2;
  ctx.fillStyle = color;
  forEachCell(matrix, (c, r) =>
    ctx.fillRect(left + c * NEXT_CELL + 2, top + r * NEXT_CELL + 2, NEXT_CELL - 4, NEXT_CELL - 4)
  );
}

function forEachCell(matrix: number[][], fn: (col: number, row: number) => void): void {
  matrix.forEach((row, r) => row.forEach((filled, c) => filled && fn(c, r)));
}

function drawGrid(ctx: CanvasRenderingContext2D, cell: number, color: string): void {
  const width = BOARD_COLS * cell;
  const height = BOARD_ROWS * cell;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  for (let x = 0; x <= BOARD_COLS; x++) drawLine(ctx, x * cell, 0, x * cell, height);
  for (let y = 0; y <= BOARD_ROWS; y++) drawLine(ctx, 0, y * cell, width, y * cell);
}

function drawLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawCell(ctx: CanvasRenderingContext2D, col: number, row: number, color: string, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = alpha === 1 ? 8 : 0;
  ctx.fillRect(col * CELL_SIZE + 2, row * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
  ctx.restore();
}
