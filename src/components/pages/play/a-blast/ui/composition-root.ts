import { InjectionToken, type Provider } from '@angular/core';
import type { AblastMusic } from '../domain/ports/music-player.port';
import { AblastMusicPlayer } from '../infrastructure/ablast-music.player';

export const ABLAST_MUSIC = new InjectionToken<AblastMusic>('ABLAST_MUSIC');

/** Each visit to the game gets its own player, disposed with the page. */
export function provideAblast(): Provider[] {
  return [{ provide: ABLAST_MUSIC, useFactory: () => new AblastMusicPlayer() }];
}
