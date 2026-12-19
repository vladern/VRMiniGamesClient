import type { MatchRoom } from '../../domain/room/room.types';

export interface RoomWatcherEvents {
  onRoom: (room: MatchRoom) => void;
  /** Whether the server has lost the room for good. */
  onMissing: (isMissing: boolean) => void;
  /** Time to tell the server that the host is still there. */
  onKeepAlive: () => void;
  /** True while a direct channel carries the match, so the server is only a backup. */
  hasDirectChannel: () => boolean;
}
