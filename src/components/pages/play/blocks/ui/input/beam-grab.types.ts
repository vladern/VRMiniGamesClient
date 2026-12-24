export type Hand = 'left' | 'right';
/** What can hold the piece: a controller, or the mouse or a finger on a flat screen. */
export type Holder = Hand | 'pointer';

/** Where a controller points on the board, in cells; `y` grows downwards. */
export interface BoardAim {
  x: number;
  y: number;
}

export interface BeamHand {
  hand: Holder;
  isPressed: boolean;
  /** Its laser is on a button, so the trigger belongs to it. */
  isOnButton: boolean;
  aim: BoardAim | null;
}

export type GrabEvent = 'none' | 'grab' | 'slam';

/** What the hands ask for in this frame. */
export interface GrabStep {
  event: GrabEvent;
  /** Column where the piece should be, while a hand holds it. */
  column: number | null;
}
