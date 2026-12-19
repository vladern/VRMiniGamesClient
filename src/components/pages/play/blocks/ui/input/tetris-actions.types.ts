export type TetrisAction = 'moveLeft' | 'moveRight' | 'softDrop' | 'hardDrop' | 'rotate' | 'togglePause' | 'restart';

/** What keyboard, touch and controllers can ask the game to do. */
export type TetrisActions = Record<TetrisAction, () => void>;
