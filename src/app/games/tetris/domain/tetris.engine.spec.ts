import { describe, expect, it } from 'vitest';
import { BOARD_COLS, BOARD_ROWS, TetrisEngine, rotateMatrixCW } from './tetris.engine';

describe('TetrisEngine', () => {
  it('initializes an empty 10x20 board with an active piece', () => {
    const engine = new TetrisEngine('T', 'I');
    const state = engine.getState();

    expect(state.board).toHaveLength(BOARD_ROWS);
    expect(state.board[0]).toHaveLength(BOARD_COLS);
    expect(state.active.type).toBe('T');
    expect(state.nextType).toBe('I');
    expect(state.score).toBe(0);
    expect(state.gameOver).toBe(false);
  });

  it('moves left/right within bounds and blocks out-of-bounds movement', () => {
    const engine = new TetrisEngine('O', 'T');
    const startX = engine.getState().active.x;

    expect(engine.move(-1, 0)).toBe(true);
    expect(engine.getState().active.x).toBe(startX - 1);

    for (let i = 0; i < 12; i++) {
      engine.move(-1, 0);
    }
    expect(engine.getState().active.x).toBe(0);
    expect(engine.move(-1, 0)).toBe(false);
  });

  it('rotates matrices clockwise and hard drops to lock a piece', () => {
    const rotated = rotateMatrixCW([
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ]);
    expect(rotated).toEqual([
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ]);

    const engine = new TetrisEngine('O', 'I');
    const dropped = engine.hardDrop();
    expect(dropped).toBe(BOARD_ROWS - 2);
    expect(engine.getState().score).toBe(dropped * 2);
    expect(engine.getState().active.type).toBe('I');
  });

  it('clears completed rows and awards line points', () => {
    const engine = new TetrisEngine('I', 'O');
    const state = engine.getState();

    // Fill bottom row except columns 3..6 (where horizontal I piece lands)
    for (let c = 0; c < BOARD_COLS; c++) {
      if (c < 3 || c > 6) {
        state.board[BOARD_ROWS - 1][c] = '#ffffff';
      }
    }

    engine.hardDrop();
    expect(engine.getState().lines).toBe(1);
    expect(engine.getState().score).toBeGreaterThanOrEqual(100);
    expect(engine.consumeClearedRows()).toEqual([BOARD_ROWS - 1]);
    expect(engine.consumeClearedRows()).toEqual([]);
  });

  it('awards +1 point on manual softDrop and ignores softDrop while paused', () => {
    const engine = new TetrisEngine('T', 'O');
    expect(engine.softDrop()).toBe(true);
    expect(engine.getState().score).toBe(1);

    engine.togglePause();
    expect(engine.softDrop()).toBe(false);
    expect(engine.getState().score).toBe(1);
  });
});
