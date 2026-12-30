import type { RelaySession, RelaySource, SessionWishes } from './portals.types';

const IMMERSIVE = 'immersive-vr';

/**
 * Hands the open headset session from one game to the next. The game that leaves believes that its session ended, so
 * it cleans up as always, and the one that arrives gets the same session when it asks for a new one.
 */
export class SessionRelay {
  private readonly listeners = new Map<RelaySession, { type: string; listener: unknown }[]>();
  private readonly ends = new WeakMap<RelaySession, () => Promise<void>>();
  private kept: RelaySession | null = null;

  /** Sits between the games and the browser. Call it once, before any game asks for a session. */
  constructor(source: RelaySource) {
    const request = source.requestSession.bind(source);
    source.requestSession = async (mode, init) => {
      const session = mode === IMMERSIVE ? this.take() : null;
      return session ?? this.follow(await request(mode, init), mode);
    };
    if (!source.offerSession) return;
    const offer = source.offerSession.bind(source);
    source.offerSession = async (mode: string, init?: SessionWishes) => {
      // A-Frame offers one for each new scene; in the middle of a trip nobody can answer it.
      if (this.kept) return new Promise<RelaySession>(() => undefined);
      return this.follow(await offer(mode, init), mode);
    };
  }

  get isCarrying(): boolean {
    return this.kept !== null;
  }

  /** From now on, when the game ends the session only the game notices. */
  keep(session: RelaySession): boolean {
    if (!this.listeners.has(session)) return false;
    this.kept = session;
    session.end = async () => this.tellEnd(session);
    return true;
  }

  /** The controllers were on before the new game came, so the browser won't announce them again. */
  introduceHands(session: RelaySession): void {
    const event = { type: 'inputsourceschange', session, added: [...(session.inputSources ?? [])], removed: [] };
    this.tell(session, 'inputsourceschange', event);
  }

  /** Nobody took the session: the player goes back to the page. */
  async drop(): Promise<void> {
    await this.take()?.end();
  }

  private take(): RelaySession | null {
    const session = this.kept;
    this.kept = null;
    const end = session && this.ends.get(session);
    if (end) session.end = end;
    return session;
  }

  private follow(session: RelaySession, mode: string): RelaySession {
    if (mode !== IMMERSIVE || this.listeners.has(session)) return session;
    const known: { type: string; listener: unknown }[] = [];
    this.listeners.set(session, known);
    this.ends.set(session, session.end.bind(session));
    const add = session.addEventListener.bind(session);
    const remove = session.removeEventListener.bind(session);
    session.addEventListener = (type, listener, options) => {
      known.push({ type, listener });
      add(type, listener, options);
    };
    session.removeEventListener = (type, listener, options) => {
      const at = known.findIndex((one) => one.type === type && one.listener === listener);
      if (at >= 0) known.splice(at, 1);
      remove(type, listener, options);
    };
    // The player took the headset off or left with its own button.
    add('end', () => {
      this.listeners.delete(session);
      if (this.kept === session) this.kept = null;
    });
    return session;
  }

  private tellEnd(session: RelaySession): void {
    this.tell(session, 'end', { type: 'end', session, target: session });
    for (const { type, listener } of [...(this.listeners.get(session) ?? [])]) session.removeEventListener(type, listener);
  }

  private tell(session: RelaySession, type: string, event: object): void {
    for (const one of [...(this.listeners.get(session) ?? [])]) {
      if (one.type === type && typeof one.listener === 'function') one.listener(event);
    }
  }
}
