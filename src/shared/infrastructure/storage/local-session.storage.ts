import type { SessionStorage } from '../../domain/ports/account-repository.port';
import { browserStorage } from './browser-storage';
import type { StoredSession } from '../../domain/player/player.types';

const USER_KEY = 'vrmg_user_v2';
/** Older versions kept offline accounts here with plaintext passwords; it is only ever deleted now. */
const LEGACY_USERS_KEY = 'vrmg_local_users_v1';

export class LocalSessionStorage implements SessionStorage {
  constructor() {
    browserStorage.remove(LEGACY_USERS_KEY);
  }

  load(): StoredSession | null {
    try {
      const raw = browserStorage.get(USER_KEY);
      return raw ? (JSON.parse(raw) as StoredSession) : null;
    } catch {
      return null;
    }
  }

  save(session: StoredSession): void {
    browserStorage.set(USER_KEY, JSON.stringify(session));
  }

  clear(): void {
    browserStorage.remove(USER_KEY);
  }
}
