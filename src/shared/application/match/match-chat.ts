import type { Cell, Reactivity } from '../../domain/ports/reactivity.port';
import type { FloatingReaction, MultiplayerRole, RoomChatMessage } from '../../domain/room/match.types';

const MAX_TEXT = 120;
const MAX_MESSAGES = 40;
/** Messages of our own that go again with every room state, for rivals without a direct channel. */
const MAX_RESENT = 15;
const REACTION_MS = 4200;

/** What both players say: the list of messages and the last one of each, floating over the game. */
export class MatchChat {
  readonly messages: Cell<RoomChatMessage[]>;
  readonly myReaction: Cell<FloatingReaction | null>;
  readonly opponentReaction: Cell<FloatingReaction | null>;

  private readonly seenIds = new Set<string>();
  private readonly timers = new Map<Cell<FloatingReaction | null>, ReturnType<typeof setTimeout>>();
  private recent: RoomChatMessage[] = [];
  private sequence = 0;

  constructor({ cell }: Reactivity) {
    this.messages = cell<RoomChatMessage[]>([]);
    this.myReaction = cell<FloatingReaction | null>(null);
    this.opponentReaction = cell<FloatingReaction | null>(null);
  }

  /** The last messages of this player. */
  get recentOwn(): RoomChatMessage[] {
    return this.recent;
  }

  /** Adds a message of this player, or returns null when there is nothing to say. */
  write(
    senderRole: MultiplayerRole,
    senderName: string,
    rawText: string,
    kind: 'chat' | 'emote'
  ): RoomChatMessage | null {
    const text = rawText.trim().slice(0, MAX_TEXT);
    if (!text) return null;
    const createdAt = Date.now();
    const id = `${senderRole}-${createdAt}-${++this.sequence}`;
    const message: RoomChatMessage = { id, senderRole, senderName, text, kind, createdAt };
    this.recent = [...this.recent, message].slice(-MAX_RESENT);
    this.receive(message, senderRole);
    return message;
  }

  /** Each message may arrive several times, over different channels. */
  receive(message: RoomChatMessage, myRole: MultiplayerRole | null): void {
    if (!message.id || this.seenIds.has(message.id)) return;
    this.seenIds.add(message.id);
    this.messages.update((messages) => [...messages, message].slice(-MAX_MESSAGES));
    this.react(message, message.senderRole === myRole ? this.myReaction : this.opponentReaction);
  }

  clear(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    this.seenIds.clear();
    this.recent = [];
    this.messages.set([]);
    this.myReaction.set(null);
    this.opponentReaction.set(null);
  }

  private react(message: RoomChatMessage, reaction: Cell<FloatingReaction | null>): void {
    const { id, senderRole, senderName, text, kind } = message;
    if (kind !== 'chat' && kind !== 'emote') return;
    clearTimeout(this.timers.get(reaction));
    reaction.set({ id, senderRole, senderName, text, kind, expiresAt: Date.now() + REACTION_MS });
    this.timers.set(
      reaction,
      setTimeout(() => reaction.set(null), REACTION_MS)
    );
  }
}
