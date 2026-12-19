import type { AuthUser, StoredSession } from '../player/player.types';

export interface AccountSession {
  token: string;
  user: AuthUser;
}

/** Player accounts. Rejects with `ServerRejectedError` when the server refuses the credentials. */
export interface AccountRepository {
  register(username: string, password: string): Promise<AccountSession>;
  login(username: string, password: string): Promise<AccountSession>;
}

/** Remembers the signed-in player between visits. */
export interface SessionStorage {
  load(): StoredSession | null;
  save(session: StoredSession): void;
  clear(): void;
}
