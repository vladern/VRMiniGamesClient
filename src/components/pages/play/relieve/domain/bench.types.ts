/** What one measuring window saw. */
export interface BenchWindow {
  second: number;
  refreshHz: number;
  missedRefreshRatio: number;
  worstFrameMs: number;
  videoFps: number;
  droppedVideoRatio: number;
  depthMapsPerSecond: number;
  inferenceMs: number;
  inferenceP95Ms: number;
  depthLatencyMs: number;
  audioVideoOffsetMs: number;
  batteryPercent: number | null;
  /** Seconds of film with their depth ready, when it is worked out ahead. Null once it reached the end. */
  aheadSeconds?: number | null;
}

export interface BenchCheck {
  name: string;
  value: string;
  target: string;
  passed: boolean;
}

export interface BenchReport {
  id: string;
  startedAt: string;
  finished: boolean;
  seconds: number;
  settings: Record<string, string | number | boolean>;
  device: Record<string, string | number | boolean | null>;
  /** One line per test when several settings were compared. */
  tuning: string[];
  windows: BenchWindow[];
  checks: BenchCheck[];
  passed: boolean;
}
