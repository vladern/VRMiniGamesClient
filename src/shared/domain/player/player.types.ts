export interface AuthUser {
  id: string;
  username: string;
  email?: string | null;
}

/** Signed-in user as persisted; `token` is absent for sessions stored by older versions. */
export type StoredSession = AuthUser & { token?: string };
