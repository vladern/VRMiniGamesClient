import type { MatchRoom, RoomRole, RoomStatus } from '../room/room.types';

/** Rooms on the server. Rejects with `ServerRejectedError` when the server refuses a request. */
export interface RoomRepository {
  create(gameId: string, hostName: string): Promise<MatchRoom>;
  join(roomId: string, guestName: string): Promise<MatchRoom>;
  find(roomId: string): Promise<MatchRoom | null>;
  syncState(roomId: string, role: RoomRole, stateJson: string, score?: number, status?: RoomStatus): Promise<MatchRoom>;
  postSignal(roomId: string, role: RoomRole, signalJson: string): Promise<MatchRoom>;
  close(roomId: string): Promise<void>;
}
