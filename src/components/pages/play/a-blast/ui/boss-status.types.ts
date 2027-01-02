export interface BossStatus {
  name: string;
  /** Health left, 0 to 1. */
  health: number;
  /** Health at which it changes phase. */
  marks: number[];
  /** Closed: nothing hurts it. */
  shielded: boolean;
  /** What to do now. */
  tip: string;
}
