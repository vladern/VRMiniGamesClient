/** Goals of phase 0, taken from the specification. */
export const TARGETS = {
  refreshHz: 72,
  /** The spec asks for "stable" 72 Hz; this is how the bench reads it. */
  maxMissedRefreshRatio: 0.01,
  maxDroppedVideoRatio: 0.01,
  minDepthMapsPerSecond: 12,
  minAheadSeconds: 2,
  maxAudioVideoOffsetMs: 45,
  /** Drop between the first and last five minutes that counts as thermal throttling. */
  maxSustainedDropRatio: 0.1,
  sessionMinutes: 20,
} as const;
