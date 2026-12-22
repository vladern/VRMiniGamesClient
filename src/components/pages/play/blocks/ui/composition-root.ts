import { InjectionToken, type Provider } from '@angular/core';
import type { BlocksMusic } from '../domain/ports/blocks-music.port';
import { BlocksMusicPlayer } from '../infrastructure/blocks-music.player';

export const BLOCKS_MUSIC = new InjectionToken<BlocksMusic>('BLOCKS_MUSIC');

/** Each visit to the game gets its own music, disposed with the page. */
export function provideBlocksMusic(): Provider {
  return { provide: BLOCKS_MUSIC, useFactory: () => new BlocksMusicPlayer() };
}
