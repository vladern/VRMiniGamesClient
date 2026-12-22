export type TetrisAction =
  | 'moveLeft'
  | 'moveRight'
  | 'softDrop'
  | 'hardDrop'
  | 'rotate'
  | 'rotateBack'
  | 'togglePause'
  | 'restart';

/** What keyboard, touch and controllers can ask the game to do. */
export type TetrisActions = Record<TetrisAction, () => void>;
