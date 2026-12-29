/** How far the depth of a film is, before it can start. */
export interface Preparation {
  /** 0 to 1. */
  share: number;
  /** Seconds the viewer still has to wait, or null while it can't be told. */
  secondsLeft: number | null;
}
