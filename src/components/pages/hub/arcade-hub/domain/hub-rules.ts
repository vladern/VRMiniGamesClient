import type { GameInfo, MatchRoom, ScoreEntry } from '../../../../../legacy/models';
import { HUB_CATALOG, type DeviceFilter, type HubGameMeta, type PlayModeId } from './hub-catalog';

export const GUEST_HANDLE = 'GuestPlayer';
export const BOARD_SIZE = 5;
/** Same limit as the server: a host waiting longer than this has most likely left. */
export const WAITING_ROOM_TTL_MS = 10 * 60 * 1000;

export interface PlayTarget {
  path: string;
  queryParams: Record<string, string>;
}

/** Returns the catalog entry for a game by its ID. */
export function findMeta(gameId: string): HubGameMeta | undefined {
  return HUB_CATALOG.find((g) => g.id === gameId);
}

/** Filters games to those that have a catalog entry and match the device filter. */
export function filterGamesByDevice(games: GameInfo[], filter: DeviceFilter): GameInfo[] {
  return games.filter((game) => {
    const meta = findMeta(game.id);
    return !!meta && (filter === 'all' || meta.devices.includes(filter));
  });
}

/** Returns the game ID to use for a room, falling back to cyber-pong if rooms aren't supported. */
export function roomGameFor(gameId: string): string {
  return findMeta(gameId)?.supportsRooms ? gameId : 'cyber-pong';
}

/** Constructs the navigation target for playing a game in a specific mode. */
export function playTarget(gameId: string, mode: Exclude<PlayModeId, 'online'>): PlayTarget {
  return {
    path: findMeta(gameId)?.path ?? '/',
    queryParams: mode === 'local' ? { mode: '2p' } : {},
  };
}

/** Constructs the navigation target for a room with a specific role. */
export function roomTarget(room: Pick<MatchRoom, 'id' | 'gameId'>, role: 'host' | 'guest'): PlayTarget {
  return room.gameId === 'neon-tetris'
    ? { path: '/play/blocks', queryParams: { room: room.id, role } }
    : { path: '/play/volley', queryParams: { room: room.id, role, mode: '2p' } };
}

/** Checks if the current user is the host of a room. */
export function isOwnRoom(room: MatchRoom, handle: string): boolean {
  return room.hostName === handle;
}

/** True for waiting rooms nobody has touched within the TTL. */
export function isWaitingRoomStale(room: MatchRoom, nowMs: number): boolean {
  return room.status === 'WAITING' && nowMs - Date.parse(room.updatedAt || room.createdAt) > WAITING_ROOM_TTL_MS;
}

/** Filters rooms to show fresh waiting rooms and own matches in progress. */
export function visibleRooms(rooms: MatchRoom[], handle: string, nowMs = Date.now()): MatchRoom[] {
  return rooms.filter((r) => (r.status === 'WAITING' && !isWaitingRoomStale(r, nowMs)) || (r.status === 'PLAYING' && isOwnRoom(r, handle)));
}

/** Shortens a room code by trimming, uppercasing, and removing a leading 'ROOM-'. */
export function shortRoomCode(id: string): string {
  return id.trim().toUpperCase().replace(/^ROOM-/, '');
}

/** Converts room error messages into user-friendly next steps. */
export function roomErrorMessage(raw: string | null, code: string, offline: boolean): string {
  const short = shortRoomCode(code);
  if (!short) return 'Type the code your friend sent you.';
  if (raw?.includes('full')) return `Room ${short} is full. Ask your friend for a new code.`;
  if (raw?.includes('finished')) return `Room ${short} has ended. Ask your friend for a new code.`;
  if (offline) return `You're offline, so we can't reach room ${short}. Check your connection and try again.`;
  return `We couldn't find room ${short}. Check the code, or ask your friend for a new one.`;
}

/** Checks if a player handle is a named player (not the default guest). */
export function isNamedPlayer(handle: string): boolean {
  const trimmed = handle.trim();
  return trimmed !== '' && trimmed !== GUEST_HANDLE;
}

/** Formats a score value with thousands separators. */
export function formatScore(value: number): string {
  return value.toLocaleString('en-US');
}

/** Finds the best score for a player, ignoring case and trimming names. */
export function bestScoreFor(rows: ScoreEntry[], handle: string): number | null {
  const target = handle.trim().toUpperCase();
  if (!target) return null;
  const matches = rows.filter((r) => r.playerName.trim().toUpperCase() === target);
  if (matches.length === 0) return null;
  return Math.max(...matches.map((m) => m.score));
}

/** Checks if there is an empty spot on the board for a player. */
export function showEmptySpot(rows: ScoreEntry[], handle: string): boolean {
  const best = bestScoreFor(rows, handle);
  return rows.length < BOARD_SIZE && best === null;
}

/** Converts authentication errors into user-friendly messages. */
export function authErrorMessage(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('invalid')) {
    return "That username and password don't match. Check them, or create an account.";
  }
  if (lower.includes('exists')) {
    return "That username is taken. Try another one, or sign in if it's yours.";
  }
  if (lower.includes('enter a username') || lower.includes('required')) {
    return 'Fill in both your username and your password.';
  }
  if (lower.includes('unavailable')) {
    return "We can't reach the server. Try again in a moment, or pick a name and play as a guest.";
  }
  return 'Something went wrong. Wait a moment and try again.';
}
