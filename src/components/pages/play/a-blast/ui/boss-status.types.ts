export interface BossStatus {
  name: string;
  /** Health left, 0 to 1. */
  health: number;
  /** Health at which it changes phase. */
  marks: number[];
  shielded: boolean;
}
