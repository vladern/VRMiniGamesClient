import { InjectionToken } from '@angular/core';
import type { RoomRepository } from '../domain/ports/room-repository.port';

/** Rooms on the server, for sections that find each other through them but talk in their own way. */
export const ROOM_REPOSITORY = new InjectionToken<RoomRepository>('ROOM_REPOSITORY');
