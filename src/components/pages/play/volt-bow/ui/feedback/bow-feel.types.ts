import type { VoltBowSound, VoltBowSoundPlace } from '../../domain/ports/volt-bow-sounds.port';

export interface BowPulse {
  hand: 'bow' | 'string';
  intensity: number;
  durationMs: number;
}

export interface BowFeedback {
  pulses: BowPulse[];
  sounds: [VoltBowSound, VoltBowSoundPlace][];
}
