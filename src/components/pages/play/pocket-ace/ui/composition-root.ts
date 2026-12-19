import { InjectionToken, type Provider } from '@angular/core';
import { LayeredMusicPlayer } from '../../../../../shared/infrastructure/audio/layered-music.player';
import type { PocketAceMusic, PocketAceSamples, PocketAceTrack } from '../domain/ports/pocket-ace-audio.port';
import { PocketAceSamplePlayer } from '../infrastructure/pocket-ace-sample.player';

export const POCKET_ACE_MUSIC = new InjectionToken<PocketAceMusic>('POCKET_ACE_MUSIC');
export const POCKET_ACE_SAMPLES = new InjectionToken<PocketAceSamples>('POCKET_ACE_SAMPLES');

/** Each visit to the game gets its own players, disposed with the page. */
export function providePocketAce(): Provider[] {
  return [
    { provide: POCKET_ACE_MUSIC, useFactory: () => new LayeredMusicPlayer<PocketAceTrack>('/pocket-ace/music') },
    { provide: POCKET_ACE_SAMPLES, useFactory: () => new PocketAceSamplePlayer() },
  ];
}
