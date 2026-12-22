import { describe, expect, it } from 'vitest';
import { TetrisEngine } from './tetris.engine';
import { BAG, BOARD_COLS, BOARD_ROWS, CRYSTAL_COLOR, PIECE_COLORS, SHAPES } from './tetris.constants';
import { TetrisBag } from './tetris-bag';
import { rotateMatrixCW } from './tetris-piece';
import { crystalsFor, landingRow } from './tetris-board';
import { deserializeBoard, serializeBoard } from './tetris-board-codec';

describe('TetrisEngine', () => {
  it('initializes an empty 12x16 board with an active piece', () => {
    const engine = new TetrisEngine('cross', 'bar');
    const state = engine.getState();

    expect(state.board).toHaveLength(BOARD_ROWS);
    expect(state.board[0]).toHaveLength(BOARD_COLS);
    expect(state.active.type).toBe('cross');
    expect(state.nextType).toBe('bar');
    expect(state.score).toBe(0);
    expect(state.gameOver).toBe(false);
  });

  it('moves left/right within bounds and blocks out-of-bounds movement', () => {
    const engine = new TetrisEngine('corner', 'cross');
    const startX = engine.getState().active.x;

    expect(engine.move(-1, 0)).toBe(true);
    expect(engine.getState().active.x).toBe(startX - 1);

    for (let i = 0; i < BOARD_COLS; i++) {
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

    const engine = new TetrisEngine('corner', 'bar');
    const { matrix } = engine.getState().active;
    engine.rotate(-1);
    expect(engine.getState().active.rotation).toBe(3);
    engine.rotate();
    expect(engine.getState().active.matrix).toEqual(matrix);
    const dropped = engine.hardDrop();
    expect(dropped).toBe(BOARD_ROWS - 2);
    expect(engine.getState().score).toBe(dropped * 2);
    expect(engine.getState().active.type).toBe('bar');
  });

  it('clears completed rows and awards line points', () => {
    const engine = new TetrisEngine('bar', 'corner');
    const state = engine.getState();

    // Fill bottom row except columns 4..6, where the bar lands
    for (let c = 0; c < BOARD_COLS; c++) {
      if (c < 4 || c > 6) {
        state.board[BOARD_ROWS - 1][c] = '#ffffff';
      }
    }

    engine.hardDrop();
    // The full row waits for the next fall, with no piece in play.
    expect(engine.getState().clearing).toEqual([BOARD_ROWS - 1]);
    expect(engine.move(1, 0) || engine.rotate() || engine.softDrop()).toBe(false);
    expect(engine.consumeClearedRows()).toEqual([]);
    engine.addCrystals(1, [0]);
    expect(engine.getState().gameOver).toBe(false);

    engine.tick();
    expect(engine.getState().clearing).toEqual([]);
    expect(engine.getState().active.type).toBe('corner');
    expect(engine.getState().lines).toBe(1);
    expect(engine.getState().score).toBeGreaterThanOrEqual(100);
    expect(engine.consumeClearedRows()).toEqual([BOARD_ROWS - 1]);
    expect(engine.consumeClearedRows()).toEqual([]);
  });

  it('adds the points of a release on the beat', () => {
    const engine = new TetrisEngine('corner', 'bar');
    const dropped = engine.hardDrop(20);
    expect(engine.getState().score).toBe(dropped * 2 + 20);
  });

  it('awards +1 point on manual softDrop and ignores softDrop while paused', () => {
    const engine = new TetrisEngine('cross', 'corner');
    expect(engine.softDrop()).toBe(true);
    expect(engine.getState().score).toBe(1);

    engine.togglePause();
    expect(engine.softDrop()).toBe(false);
    expect(engine.getState().score).toBe(1);
  });

  it('uses pieces of three and five cubes, never four', () => {
    for (const shape of Object.values(SHAPES)) {
      expect([3, 5]).toContain(shape.flat().filter(Boolean).length);
    }
  });

  it('deals every piece in each bag', () => {
    const bag = new TetrisBag();
    const dealt = BAG.map(() => bag.draw());
    expect([...dealt].sort()).toEqual([...BAG].sort());
    expect(new Set(dealt).size).toBe(Object.keys(SHAPES).length);
  });

  it('sends crystals for two rows or more', () => {
    expect([1, 2, 3].map(crystalsFor)).toEqual([0, 2, 4]);
  });

  it('drops crystals on top of the stack, one per column', () => {
    const engine = new TetrisEngine('bar', 'corner');
    const { board } = engine.getState();
    board[BOARD_ROWS - 1][0] = PIECE_COLORS.bar;
    expect(engine.addCrystals(2, [0, 3, 5])).toBe(true);
    expect(board[BOARD_ROWS - 2][0]).toBe(CRYSTAL_COLOR);
    expect(board[BOARD_ROWS - 1][3]).toBe(CRYSTAL_COLOR);
    expect(board[BOARD_ROWS - 1][5]).toBeNull();
    expect(engine.getState().gameOver).toBe(false);
  });

  it('never completes a row with a crystal and skips full columns', () => {
    const engine = new TetrisEngine('bar', 'corner');
    const { board } = engine.getState();
    for (let c = 1; c < BOARD_COLS; c++) board[BOARD_ROWS - 1][c] = PIECE_COLORS.bar;
    for (let r = 0; r < BOARD_ROWS; r++) board[r][11] = PIECE_COLORS.bar;
    expect(landingRow(board, 11)).toBe(-1);
    engine.addCrystals(2, [0, 11, 1]);
    expect(board[BOARD_ROWS - 1][0]).toBeNull();
    expect(board[BOARD_ROWS - 2][1]).toBe(CRYSTAL_COLOR);
  });

  it('pushes the falling piece up when a crystal lands under it, and ends the game when there is no room', () => {
    const engine = new TetrisEngine('bar', 'corner');
    const { active, board } = engine.getState();
    active.y = BOARD_ROWS - 2;
    engine.addCrystals(1, [active.x]);
    expect(active.y).toBe(BOARD_ROWS - 3);
    for (let r = 2; r < BOARD_ROWS; r++) board[r][active.x] = PIECE_COLORS.bar;
    active.y = 0;
    engine.addCrystals(1, [active.x]);
    expect(engine.getState().gameOver).toBe(true);
  });

  it('sends a board to the rival and back', () => {
    const engine = new TetrisEngine('bar', 'corner');
    engine.addCrystals(2, [0, 4]);
    const { board, active } = engine.getState();
    const encoded = serializeBoard(board);
    expect(encoded).toHaveLength(BOARD_ROWS * BOARD_COLS);
    expect(deserializeBoard(encoded)).toEqual(board);
    const withActive = deserializeBoard(serializeBoard(board, active));
    expect(withActive[active.y + 1][active.x]).toBe(active.color);
    expect(board[active.y + 1][active.x]).toBeNull();
  });
});
