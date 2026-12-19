/** What the controller buttons ask the game to do. */
export interface VolleyHandActions {
  /** Trigger: also picks the hand that holds the paddle. */
  trigger: () => void;
  /** A or X. */
  pause: () => void;
  /** B or Y. */
  restart: () => void;
  /** Grip of the paddle hand: puts the table at that height. */
  setTableTop: (y: number) => void;
}

export interface HandPosition {
  x: number;
  y: number;
  z: number;
}
