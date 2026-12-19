import { InjectionToken, type Provider } from '@angular/core';
import { LayeredMusicPlayer } from '../../../../../shared/infrastructure/audio/layered-music.player';
import type { AblastMusic, AblastTrack } from '../domain/ports/music-player.port';

export const ABLAST_MUSIC = new InjectionToken<AblastMusic>('ABLAST_MUSIC');

/** Each visit to the game gets its own player, disposed with the page. */
export function provideAblast(): Provider[] {
  return [{ provide: ABLAST_MUSIC, useFactory: () => new LayeredMusicPlayer<AblastTrack>('/ablast/music') }];
}
