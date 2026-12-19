import type { Cell, ReadCell, Reactivity } from '../../domain/ports/reactivity.port';
import type {
  MultiplayerGameId,
  MultiplayerRole,
  MultiplayerStatus,
  MultiplayerTransport,
} from '../../domain/room/match.types';

/** Everything the screens can read about a match. */
export class MatchState {
  readonly roomId: Cell<string | null>;
  readonly gameId: Cell<MultiplayerGameId | null>;
  readonly role: Cell<MultiplayerRole | null>;
  readonly status: Cell<MultiplayerStatus>;
  readonly transport: Cell<MultiplayerTransport>;
  readonly hostName: Cell<string>;
  readonly guestName: Cell<string | null>;
  readonly opponentState: Cell<Record<string, unknown> | null>;
  readonly error: Cell<string | null>;
  readonly hostWins: Cell<number>;
  readonly guestWins: Cell<number>;
  readonly rematchRequestedBy: Cell<MultiplayerRole | null>;
  readonly rematchRound: Cell<number>;
  /** The host is still waiting, but the server no longer has the room, so nobody can join it. */
  readonly roomExpired: ReadCell<boolean>;
  readonly localName: ReadCell<string>;
  readonly opponentName: ReadCell<string>;
  readonly myWins: ReadCell<number>;
  readonly opponentWins: ReadCell<number>;
  protected readonly roomMissing: Cell<boolean>;

  constructor({ cell, derived }: Reactivity, playerName: ReadCell<string>) {
    this.roomId = cell<string | null>(null);
    this.gameId = cell<MultiplayerGameId | null>(null);
    this.role = cell<MultiplayerRole | null>(null);
    this.status = cell<MultiplayerStatus>('idle');
    this.transport = cell<MultiplayerTransport>('idle');
    this.hostName = cell('');
    this.guestName = cell<string | null>(null);
    this.opponentState = cell<Record<string, unknown> | null>(null);
    this.error = cell<string | null>(null);
    this.hostWins = cell(0);
    this.guestWins = cell(0);
    this.rematchRequestedBy = cell<MultiplayerRole | null>(null);
    this.rematchRound = cell(0);
    this.roomMissing = cell(false);

    const isHost = () => this.role() === 'host';
    this.roomExpired = derived(() => this.roomMissing() && isHost() && this.status() === 'waiting');
    this.localName = derived(() =>
      isHost() ? this.hostName() || 'Host' : this.guestName() || playerName().trim() || 'Guest'
    );
    this.opponentName = derived(() =>
      isHost() ? this.guestName() || 'Waiting...' : this.hostName() || 'Host'
    );
    this.myWins = derived(() => (isHost() ? this.hostWins() : this.guestWins()));
    this.opponentWins = derived(() => (isHost() ? this.guestWins() : this.hostWins()));
  }

  protected clearMatch(): void {
    this.roomId.set(null);
    this.gameId.set(null);
    this.role.set(null);
    this.status.set('idle');
    this.transport.set('idle');
    this.hostName.set('');
    this.guestName.set(null);
    this.opponentState.set(null);
    this.hostWins.set(0);
    this.guestWins.set(0);
    this.rematchRequestedBy.set(null);
    this.rematchRound.set(0);
    this.roomMissing.set(false);
  }
}
