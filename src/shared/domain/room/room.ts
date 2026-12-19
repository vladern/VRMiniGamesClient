export type RoomRole = 'host' | 'guest';
export type RoomStatus = 'WAITING' | 'PLAYING' | 'FINISHED';

export interface MatchRoom {
  id: string;
  gameId: string;
  hostName: string;
  guestName: string | null;
  status: string;
  hostScore: number;
  guestScore: number;
  hostState?: string | null;
  guestState?: string | null;
  hostSignal?: string | null;
  guestSignal?: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** Rooms created while offline; they only exist in this browser. */
export const LOCAL_ROOM_PREFIX = 'LOCAL-';

export function isLocalRoom(roomId: string): boolean {
  return roomId.startsWith(LOCAL_ROOM_PREFIX);
}

/** Canonical form of a room id that already carries its prefix. */
export function cleanRoomId(roomId: string): string {
  return roomId.trim().toUpperCase();
}

/** Turns what a player typed into a room id, adding the `ROOM-` prefix to short codes. */
export function normalizeRoomCode(input: string): string {
  const clean = cleanRoomId(input);
  if (!clean) return '';
  return clean.includes('-') ? clean : `ROOM-${clean}`;
}

export function isSameRoom(room: MatchRoom, roomId: string): boolean {
  return room.id.toUpperCase() === roomId;
}
