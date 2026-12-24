/** Size of the canvas of the 2D view, in pixels. */
export const COURT_WIDTH = 760;
export const COURT_HEIGHT = 460;
/** Pixels of something 1 m wide, 1 m away. */
export const COURT_FOCAL = 360;
/** Height of the horizon, as a share of the canvas. */
export const COURT_HORIZON = 0.56;
/** The 2D view looks from the head of the player, and from a bit behind it. */
export const COURT_EYE = { height: 1.55, behind: 0.5 } as const;
