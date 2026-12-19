import type { RoomRepository } from '../../domain/ports/room-repository.port';
import { cleanRoomId, isLocalRoom, isSameRoom } from '../../domain/room/room';
import type { ArcadeState } from '../arcade-state';
import type { MatchRoom } from '../../domain/room/room.types';

export class RoomFinder {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly state: ArcadeState
  ) {}

  /** Asks the server, and falls back to the last known copy when it can't be reached. */
  async run(roomId: string): Promise<MatchRoom | null> {
    const id = cleanRoomId(roomId);
    const fetched = isLocalRoom(id) ? undefined : await this.fetch(id);
    return fetched === undefined ? (this.state.rooms().find((r) => isSameRoom(r, id)) ?? null) : fetched;
  }

  /** `null` means the server answered that the room does not exist; `undefined` means it could not be asked. */
  async fetch(roomId: string): Promise<MatchRoom | null | undefined> {
    const id = cleanRoomId(roomId);
    try {
      const room = await this.rooms.find(id);
      if (room) {
        this.state.rooms.update((list) =>
          list.some((r) => isSameRoom(r, id)) ? list.map((r) => (isSameRoom(r, id) ? room : r)) : [room, ...list]
        );
      }
      return room;
    } catch {
      return undefined;
    }
  }
}
