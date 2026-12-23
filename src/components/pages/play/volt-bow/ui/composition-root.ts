import { InjectionToken, type Provider } from '@angular/core';
import { AudioOutput } from '../../../../../shared/infrastructure/audio/audio-output';
import type { VoltBowSounds } from '../domain/ports/volt-bow-sounds.port';
import { VoltBowSynth } from '../infrastructure/volt-bow-synth';

export const VOLT_BOW_SOUNDS = new InjectionToken<VoltBowSounds>('VOLT_BOW_SOUNDS');

export function provideVoltBow(): Provider {
  return { provide: VOLT_BOW_SOUNDS, useFactory: () => new VoltBowSynth(new AudioOutput()) };
}
