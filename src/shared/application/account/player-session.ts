import { GUEST_HANDLE } from '../../domain/player/player';
import type { AccountSession, SessionStorage } from '../../domain/ports/account-repository.port';
import type { ArcadeState } from '../arcade-state';

/** Opens and closes the signed-in session, in memory and in storage. */
export class PlayerSession {
  constructor(
    private readonly state: ArcadeState,
    private readonly storage: SessionStorage
  ) {}

  start({ user, token }: AccountSession): void {
    this.state.currentUser.set(user);
    this.state.playerName.set(user.username);
    this.state.sessionToken = token;
    this.storage.save({ ...user, token });
  }

  end(): void {
    this.state.sessionToken = null;
    this.state.currentUser.set(null);
    this.state.playerName.set(GUEST_HANDLE);
    this.storage.clear();
  }
}
