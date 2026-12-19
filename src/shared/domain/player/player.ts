export const GUEST_HANDLE = 'GuestPlayer';

/** Checks if a player handle is a named player (not the default guest). */
export function isNamedPlayer(handle: string): boolean {
  const trimmed = handle.trim();
  return trimmed !== '' && trimmed !== GUEST_HANDLE;
}
