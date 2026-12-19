import type { RoomRepository } from '../../domain/ports/room-repository.port';
import { LOCAL_ROOM_PREFIX } from '../../domain/room/room';
import type { ArcadeState } from '../arcade-state';
import type { MatchRoom } from '../../domain/room/room.types';

/** Opens a room, or one that only works between tabs when the server is unreachable. */
export class RoomCreator {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly state: ArcadeState
  ) {}

  async run(gameId: string): Promise<MatchRoom> {
    const hostName = this.state.playerHandle();
    let room: MatchRoom;
    try {
      room = await this.rooms.create(gameId, hostName);
    } catch {
      this.state.serverStatus.set('offline');
      room = {
        id: `${LOCAL_ROOM_PREFIX}${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        gameId,
        hostName,
        guestName: null,
        status: 'WAITING',
        hostScore: 0,
        guestScore: 0,
        createdAt: new Date().toISOString(),
      };
    }
    this.state.rooms.update((list) => [room, ...list]);
    return room;
  }
}
