import type { GameInfo } from '../domain/game/game';
import { DEFAULT_GAMES } from '../domain/game/game-catalog';
import { type AuthUser, GUEST_HANDLE, type StoredSession } from '../domain/player/player';
import type { Cell, Reactivity } from '../domain/reactivity';
import type { MatchRoom } from '../domain/room/room';

export type ServerStatus = 'connecting' | 'online' | 'offline';

/** State the whole arcade shares. Use cases write it and the interface reads it. */
export class ArcadeState {
  readonly games: Cell<GameInfo[]>;
  readonly rooms: Cell<MatchRoom[]>;
  readonly lastRoomError: Cell<string | null>;
  readonly serverStatus: Cell<ServerStatus>;
  readonly currentUser: Cell<AuthUser | null>;
  readonly playerName: Cell<string>;
  sessionToken: string | null;

  constructor(reactivity: Reactivity, stored: StoredSession | null) {
    this.games = reactivity.cell(DEFAULT_GAMES);
    this.rooms = reactivity.cell<MatchRoom[]>([]);
    this.lastRoomError = reactivity.cell<string | null>(null);
    this.serverStatus = reactivity.cell<ServerStatus>('connecting');
    this.currentUser = reactivity.cell(stored && withoutToken(stored));
    this.playerName = reactivity.cell(stored?.username ?? GUEST_HANDLE);
    this.sessionToken = stored?.token ?? null;
  }

  /** Name to send to other players; never empty. */
  playerHandle(): string {
    return this.playerName().trim() || GUEST_HANDLE;
  }
}

function withoutToken({ token: _token, ...user }: StoredSession): AuthUser {
  return user;
}
