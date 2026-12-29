/** Where a change of shot is, in seconds of film. Frames in between, if any, went by unseen. */
export interface ShotStart {
  /** The last frame seen of the shot before. */
  after: number;
  /** The first one seen of the new shot. */
  from: number;
}
