import { InjectionToken } from '@angular/core';
import type { SoundPlayer } from '../domain/ports/sound-player.port';

export const SOUND_PLAYER = new InjectionToken<SoundPlayer>('SOUND_PLAYER');
