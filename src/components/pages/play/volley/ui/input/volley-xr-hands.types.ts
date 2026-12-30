/** What the controller buttons ask the game to do. */
export interface VolleyHandActions {
  /** Grip of the paddle hand: puts the table at that height. */
  setTableTop: (y: number) => void;
}

export interface HandPosition {
  x: number;
  y: number;
  z: number;
}
