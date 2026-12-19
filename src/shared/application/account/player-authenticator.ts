import type { AccountRepository } from '../../domain/ports/account-repository.port';
import { ServerRejectedError } from '../../domain/server-rejected.error';
import type { ArcadeState } from '../arcade-state';
import type { PlayerSession } from './player-session';

export const MISSING_CREDENTIALS = 'Enter a username and password.';
export const SERVER_UNAVAILABLE = 'Server unavailable.';

/** Signs a player in. Resolves to an error message, or null when it worked. */
export class PlayerAuthenticator {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly session: PlayerSession,
    private readonly state: ArcadeState
  ) {}

  async run(username: string, password: string): Promise<string | null> {
    const clean = username.trim();
    if (!clean || !password) return MISSING_CREDENTIALS;
    try {
      this.session.start(await this.accounts.login(clean, password));
      return null;
    } catch (err) {
      if (err instanceof ServerRejectedError) return err.message;
      this.state.serverStatus.set('offline');
      return SERVER_UNAVAILABLE;
    }
  }
}
