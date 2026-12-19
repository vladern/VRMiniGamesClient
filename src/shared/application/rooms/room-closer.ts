import type { RoomRepository } from '../../domain/ports/room-repository.port';
import { cleanRoomId, isLocalRoom, isSameRoom } from '../../domain/room/room';
import type { ArcadeState } from '../arcade-state';

export class RoomCloser {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly state: ArcadeState
  ) {}

  /** Removes the room at once; the server drops abandoned rooms by itself if it misses the request. */
  run(roomId: string): void {
    const id = cleanRoomId(roomId);
    this.state.rooms.update((list) => list.filter((r) => !isSameRoom(r, id)));
    if (!isLocalRoom(id)) void this.rooms.close(id).catch(() => undefined);
  }
}
