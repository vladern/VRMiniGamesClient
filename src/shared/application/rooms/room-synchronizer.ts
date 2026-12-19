import type { RoomRepository } from '../../domain/ports/room-repository.port';
import { cleanRoomId, isLocalRoom } from '../../domain/room/room';
import type { MatchRoom, RoomRole, RoomStatus } from '../../domain/room/room.types';

/** Best-effort updates of a running match: a lost one is replaced by the next, so failures resolve to null. */
export class RoomSynchronizer {
  constructor(private readonly rooms: RoomRepository) {}

  async syncState(
    roomId: string,
    role: RoomRole,
    stateJson: string,
    score?: number,
    status?: RoomStatus
  ): Promise<MatchRoom | null> {
    const id = cleanRoomId(roomId);
    if (isLocalRoom(id)) return null;
    return this.rooms.syncState(id, role, stateJson, score, status).catch(() => null);
  }

  async postSignal(roomId: string, role: RoomRole, signalJson: string): Promise<MatchRoom | null> {
    const id = cleanRoomId(roomId);
    if (isLocalRoom(id)) return null;
    return this.rooms.postSignal(id, role, signalJson).catch(() => null);
  }
}
