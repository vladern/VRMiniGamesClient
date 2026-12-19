import type { AccountRepository } from '../../domain/ports/account-repository.port';
import { ServerRejectedError } from '../../domain/server-rejected.error';
import type { ArcadeState } from '../arcade-state';
import { MISSING_CREDENTIALS, type PlayerAuthenticator, SERVER_UNAVAILABLE } from './player-authenticator';
import type { PlayerSession } from './player-session';

/** Must match the server's error message. */
const USERNAME_TAKEN = 'Username already exists.';

/** Creates an account and signs it in. Resolves to an error message, or null when it worked. */
export class PlayerRegistrar {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly authenticator: PlayerAuthenticator,
    private readonly session: PlayerSession,
    private readonly state: ArcadeState
  ) {}

  async run(username: string, password: string): Promise<string | null> {
    const clean = username.trim();
    if (!clean || !password) return MISSING_CREDENTIALS;
    try {
      this.session.start(await this.accounts.register(clean, password));
      return null;
    } catch (err) {
      if (err instanceof ServerRejectedError) {
        // A slow first attempt can create the account after we stopped waiting, and then the retry
        // finds the name taken. If these credentials open it, the account is this player's.
        if (err.message === USERNAME_TAKEN && (await this.authenticator.run(clean, password)) === null) {
          return null;
        }
        return err.message;
      }
      this.state.serverStatus.set('offline');
      return SERVER_UNAVAILABLE;
    }
  }
}
