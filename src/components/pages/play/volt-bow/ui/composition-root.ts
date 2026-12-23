import { InjectionToken, type Provider } from '@angular/core';
import { AudioOutput } from '../../../../../shared/infrastructure/audio/audio-output';
import { LayeredMusicPlayer } from '../../../../../shared/infrastructure/audio/layered-music.player';
import type { VoltBowMusic, VoltBowSamples, VoltBowTrack } from '../domain/ports/volt-bow-audio.port';
import type { VoltBowSounds } from '../domain/ports/volt-bow-sounds.port';
import { VoltBowSamplePlayer } from '../infrastructure/volt-bow-sample.player';
import { VoltBowSynth } from '../infrastructure/volt-bow-synth';

export const VOLT_BOW_SOUNDS = new InjectionToken<VoltBowSounds>('VOLT_BOW_SOUNDS');
export const VOLT_BOW_SAMPLES = new InjectionToken<VoltBowSamples>('VOLT_BOW_SAMPLES');
export const VOLT_BOW_MUSIC = new InjectionToken<VoltBowMusic>('VOLT_BOW_MUSIC');

/** Each visit to the game gets its own players, disposed with the page. */
export function provideVoltBow(): Provider[] {
  return [
    { provide: VOLT_BOW_SOUNDS, useFactory: () => new VoltBowSynth(new AudioOutput()) },
    { provide: VOLT_BOW_SAMPLES, useFactory: () => new VoltBowSamplePlayer() },
    { provide: VOLT_BOW_MUSIC, useFactory: () => new LayeredMusicPlayer<VoltBowTrack>('/volt-bow/music') },
  ];
}
