export interface Progress {
  isPreparing: boolean;
  isWaiting: boolean;
  isComparing: boolean;
  isFinished: boolean;
  /** Since it started, or null before that. */
  minutes: number | null;
  total: number;
}
