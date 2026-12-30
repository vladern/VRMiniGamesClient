import { InjectionToken } from '@angular/core';
import type { PlayerMemory } from '../domain/ports/player-memory.port';

export const PLAYER_MEMORY = new InjectionToken<PlayerMemory>('PLAYER_MEMORY');
