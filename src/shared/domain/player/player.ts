export interface AuthUser {
  id: string;
  username: string;
  email?: string | null;
}

/** Signed-in user as persisted; `token` is absent for sessions stored by older versions. */
export type StoredSession = AuthUser & { token?: string };

export const GUEST_HANDLE = 'GuestPlayer';

/** Checks if a player handle is a named player (not the default guest). */
export function isNamedPlayer(handle: string): boolean {
  const trimmed = handle.trim();
  return trimmed !== '' && trimmed !== GUEST_HANDLE;
}
