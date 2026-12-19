import type { AuthUser, StoredSession } from '../domain/player/player.types';

export function withoutToken({ token: _token, ...user }: StoredSession): AuthUser {
  return user;
}
