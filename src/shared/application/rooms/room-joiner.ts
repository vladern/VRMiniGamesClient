import type { RoomRepository } from '../../domain/ports/room-repository.port';
import { isLocalRoom, isSameRoom, normalizeRoomCode } from '../../domain/room/room';
import { ServerRejectedError } from '../../domain/server-rejected.error';
import type { ArcadeState } from '../arcade-state';
import type { MatchRoom } from '../../domain/room/room.types';

/** Joins a room by code. Resolves to null when it can't, with the reason in `lastRoomError`. */
export class RoomJoiner {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly state: ArcadeState
  ) {}

  async run(roomCode: string, fallbackGameId = 'neon-tetris'): Promise<MatchRoom | null> {
    this.state.lastRoomError.set(null);
    const roomId = normalizeRoomCode(roomCode);
    if (!roomId) {
      this.state.lastRoomError.set('Enter a room code.');
      return null;
    }
    const handle = this.state.playerHandle();
    const known = this.state.rooms().find((r) => isSameRoom(r, roomId));
    const guestName = known && known.hostName === handle ? `${handle} (P2)` : handle;

    if (isLocalRoom(roomId)) {
      return this.joinKnownRoom(roomId, guestName) ?? this.addLocalRoom(roomId, guestName, fallbackGameId);
    }

    try {
      const joined = await this.rooms.join(roomId, guestName);
      this.state.rooms.update((list) =>
        list.some((r) => isSameRoom(r, roomId))
          ? list.map((r) => (isSameRoom(r, roomId) ? joined : r))
          : [joined, ...list]
      );
      return joined;
    } catch (err) {
      if (err instanceof ServerRejectedError) {
        this.state.lastRoomError.set(err.message);
        return null;
      }
      this.state.serverStatus.set('offline');
      return this.joinKnownRoom(roomId, guestName);
    }
  }

  /** Takes the guest seat of a room already on the list, without asking the server. */
  private joinKnownRoom(roomId: string, guestName: string): MatchRoom | null {
    const known = this.state.rooms().find((r) => isSameRoom(r, roomId));
    if (!known) return null;
    const updated: MatchRoom = { ...known, guestName, status: 'PLAYING' };
    this.state.rooms.update((list) => list.map((r) => (r === known ? updated : r)));
    return updated;
  }

  private addLocalRoom(roomId: string, guestName: string, gameId: string): MatchRoom {
    const room: MatchRoom = {
      id: roomId,
      gameId,
      hostName: 'Host',
      guestName,
      status: 'PLAYING',
      hostScore: 0,
      guestScore: 0,
      createdAt: new Date().toISOString(),
    };
    this.state.rooms.update((list) => [room, ...list]);
    return room;
  }
}
