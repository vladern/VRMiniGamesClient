/** One pulse of the controller, with its strength from 0 to 1. */
export interface HapticPulse {
  readonly intensity: number;
  readonly durationMs: number;
}
