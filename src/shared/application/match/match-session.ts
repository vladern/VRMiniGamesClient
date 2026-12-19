import type { PeerLink, PeerLinks } from '../../domain/ports/peer-links.port';
import type { TabChannel, TabChannels } from '../../domain/ports/tab-channels.port';
import type { Cell, ReadCell, Reactivity } from '../../domain/reactivity';
import type {
  FloatingReaction,
  MatchPacket,
  MultiplayerGameId,
  MultiplayerRole,
  MultiplayerStatus,
  MultiplayerTransport,
  RoomChatMessage,
  SocialEnvelope,
} from '../../domain/room/match';
import { type MatchRoom, isLocalRoom, normalizeRoomCode } from '../../domain/room/room';
import type { ArcadeState } from '../arcade-state';
import type { RoomCreator } from '../rooms/room-creator';
import type { RoomFinder } from '../rooms/room-finder';
import type { RoomJoiner } from '../rooms/room-joiner';
import type { RoomSynchronizer } from '../rooms/room-synchronizer';

/** Well inside the server's 10-minute limit for waiting rooms. */
export const ROOM_KEEP_ALIVE_MS = 60_000;
/** One miss can be a server restart or another instance answering, so wait before calling a room gone. */
export const ROOM_GONE_AFTER_MS = 10_000;

/** How long another tab has to answer before we give up on finding the host there. */
const TAB_PROBE_MS = 350;

export interface MatchSessionDeps {
  reactivity: Reactivity;
  state: ArcadeState;
  roomCreator: Pick<RoomCreator, 'run'>;
  roomJoiner: Pick<RoomJoiner, 'run'>;
  roomFinder: Pick<RoomFinder, 'run' | 'fetch'>;
  roomSynchronizer: Pick<RoomSynchronizer, 'syncState' | 'postSignal'>;
  tabChannels: TabChannels;
  peerLinks: PeerLinks;
}

/**
 * One online match: who plays, how the two sides talk and what they said. Packets travel over the
 * fastest link available (WebRTC, then another tab, then polling the room on the server).
 */
export class MatchSession {
  readonly roomId: Cell<string | null>;
  readonly gameId: Cell<MultiplayerGameId | null>;
  readonly role: Cell<MultiplayerRole | null>;
  readonly status: Cell<MultiplayerStatus>;
  readonly transport: Cell<MultiplayerTransport>;
  readonly hostName: Cell<string>;
  readonly guestName: Cell<string | null>;
  readonly opponentState: Cell<Record<string, unknown> | null>;
  readonly error: Cell<string | null>;
  readonly messages: Cell<RoomChatMessage[]>;
  readonly myReaction: Cell<FloatingReaction | null>;
  readonly opponentReaction: Cell<FloatingReaction | null>;
  readonly hostWins: Cell<number>;
  readonly guestWins: Cell<number>;
  readonly rematchRequestedBy: Cell<MultiplayerRole | null>;
  readonly rematchRound: Cell<number>;
  private readonly roomMissing: Cell<boolean>;
  /** The host is still waiting, but the server no longer has the room, so nobody can join it. */
  readonly roomExpired: ReadCell<boolean>;
  readonly localName: ReadCell<string>;
  readonly opponentName: ReadCell<string>;
  readonly myWins: ReadCell<number>;
  readonly opponentWins: ReadCell<number>;

  private channel: TabChannel | null = null;
  private peerLink: PeerLink | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private missingSince: number | null = null;
  private lastGraphqlSyncAt = 0;
  private lastAppliedOpponentStateJson = '';
  private appliedRemoteSignal = '';
  private rtcStarted = false;
  private lastSentState: Record<string, unknown> = {};
  private lastSentScore: number | undefined;
  private lastSentFinished = false;
  private myRecentChat: RoomChatMessage[] = [];
  private seenMessageIds = new Set<string>();
  private myReactionTimer: ReturnType<typeof setTimeout> | null = null;
  private opponentReactionTimer: ReturnType<typeof setTimeout> | null = null;
  private messageSeq = 0;
  private awaitingRematchServerReset = false;

  constructor(private readonly deps: MatchSessionDeps) {
    const { cell, derived } = deps.reactivity;
    this.roomId = cell<string | null>(null);
    this.gameId = cell<MultiplayerGameId | null>(null);
    this.role = cell<MultiplayerRole | null>(null);
    this.status = cell<MultiplayerStatus>('idle');
    this.transport = cell<MultiplayerTransport>('idle');
    this.hostName = cell('');
    this.guestName = cell<string | null>(null);
    this.opponentState = cell<Record<string, unknown> | null>(null);
    this.error = cell<string | null>(null);
    this.messages = cell<RoomChatMessage[]>([]);
    this.myReaction = cell<FloatingReaction | null>(null);
    this.opponentReaction = cell<FloatingReaction | null>(null);
    this.hostWins = cell(0);
    this.guestWins = cell(0);
    this.rematchRequestedBy = cell<MultiplayerRole | null>(null);
    this.rematchRound = cell(0);
    this.roomMissing = cell(false);
    this.roomExpired = derived(() => this.roomMissing() && this.role() === 'host' && this.status() === 'waiting');
    this.localName = derived(() =>
      this.role() === 'host'
        ? this.hostName() || 'Host'
        : this.guestName() || this.deps.state.playerName().trim() || 'Guest'
    );
    this.opponentName = derived(() =>
      this.role() === 'host' ? this.guestName() || 'Waiting...' : this.hostName() || 'Host'
    );
    this.myWins = derived(() => (this.role() === 'host' ? this.hostWins() : this.guestWins()));
    this.opponentWins = derived(() => (this.role() === 'host' ? this.guestWins() : this.hostWins()));
  }

  async hostMatch(gameId: MultiplayerGameId): Promise<MatchRoom> {
    this.leave();
    this.error.set(null);
    const room = await this.deps.roomCreator.run(gameId);
    this.startSession(room.id, gameId, 'host', room.hostName, room.guestName);
    return room;
  }

  async joinMatch(roomId: string, gameId: MultiplayerGameId): Promise<MatchRoom | null> {
    const cleanId = normalizeRoomCode(roomId);
    if (!cleanId) {
      this.error.set('Enter a room code.');
      return null;
    }
    this.leave();
    this.error.set(null);
    const room = await this.deps.roomJoiner.run(cleanId, gameId);
    if (room) {
      this.startSession(room.id, gameId, 'guest', room.hostName, room.guestName);
      return room;
    }

    const ackHost = await this.probeTabHost(cleanId);
    if (ackHost) {
      const guestName = this.deps.state.playerHandle();
      const fallbackRoom: MatchRoom = {
        id: cleanId,
        gameId,
        hostName: ackHost,
        guestName,
        status: 'PLAYING',
        hostScore: 0,
        guestScore: 0,
        createdAt: new Date().toISOString(),
      };
      this.startSession(cleanId, gameId, 'guest', ackHost, guestName);
      return fallbackRoom;
    }

    this.error.set(this.deps.state.lastRoomError() || `Could not join room ${cleanId}.`);
    return null;
  }

  async attachRoom(roomId: string, gameId: MultiplayerGameId, role: MultiplayerRole): Promise<void> {
    const cleanId = normalizeRoomCode(roomId);
    if (!cleanId) return;
    if (this.roomId() === cleanId && this.role() === role && this.status() !== 'idle') {
      return;
    }
    this.leave();
    this.error.set(null);
    const fetched = await this.deps.roomFinder.run(cleanId);
    const fallbackName = this.deps.state.playerHandle();
    const hostName = fetched?.hostName ?? (role === 'host' ? fallbackName : 'Host');
    const guestName = fetched?.guestName ?? (role === 'guest' ? fallbackName : null);
    this.startSession(cleanId, gameId, role, hostName, guestName);
    if (fetched) {
      this.ingestRoomSnapshot(fetched);
    }
  }

  sendState(state: Record<string, unknown>, score?: number, finished = false): void {
    const activeRoom = this.roomId();
    const activeRole = this.role();
    if (!activeRoom || !activeRole) return;

    if (finished) {
      this.status.set('finished');
    }

    this.lastSentState = state;
    this.lastSentScore = score;
    this.lastSentFinished = finished;

    const packet: MatchPacket = {
      kind: 'state',
      senderRole: activeRole,
      payload: state,
      score,
      finished,
    };
    this.broadcastPacket(packet);

    const now = Date.now();
    const hasFastChannel = this.transport() === 'webrtc' || this.transport() === 'local-tab';
    const minInterval = hasFastChannel
      ? 2000
      : this.gameId() === 'cyber-pong'
        ? 140
        : 250;

    if (!isLocalRoom(activeRoom) && (finished || now - this.lastGraphqlSyncAt >= minInterval)) {
      this.lastGraphqlSyncAt = now;
      const roomStatus = finished ? 'FINISHED' : undefined;
      const snapshotPayload = this.buildGraphqlStatePayload(state);
      void this.deps.roomSynchronizer.syncState(activeRoom, activeRole, JSON.stringify(snapshotPayload), score, roomStatus);
    }
  }

  sendChat(rawText: string): boolean {
    return this.dispatchSocialMessage(rawText, 'chat');
  }

  sendEmote(label: string): boolean {
    return this.dispatchSocialMessage(label, 'emote');
  }

  recordRoundWin(winnerRole: MultiplayerRole): void {
    if (winnerRole === 'host') {
      this.hostWins.update((w) => w + 1);
    } else {
      this.guestWins.update((w) => w + 1);
    }
  }

  requestRematch(): void {
    const activeRoom = this.roomId();
    const activeRole = this.role();
    if (!activeRoom || !activeRole) return;

    const pending = this.rematchRequestedBy();
    if (pending && pending !== activeRole) {
      const nextRound = this.rematchRound() + 1;
      this.rematchRequestedBy.set(null);
      this.rematchRound.set(nextRound);
      this.lastSentFinished = false;
      this.awaitingRematchServerReset = true;
      this.status.set('connected');
      this.broadcastPacket({
        kind: 'rematch',
        senderRole: activeRole,
        rematchAccepted: true,
        rematchRound: nextRound,
      });
      this.syncSocialSnapshotToGraphql('PLAYING');
      return;
    }

    this.rematchRequestedBy.set(activeRole);
    this.broadcastPacket({
      kind: 'rematch',
      senderRole: activeRole,
      rematchAccepted: false,
      rematchRound: this.rematchRound(),
    });
    this.syncSocialSnapshotToGraphql();
  }

  leave(): void {
    const activeRoom = this.roomId();
    const activeRole = this.role();
    if (this.channel && activeRoom && activeRole) {
      try {
        const bye: MatchPacket = { kind: 'leave', senderRole: activeRole };
        this.channel.post(bye);
      } catch {
        // ignore
      }
    }
    this.teardownTransports();
    if (this.myReactionTimer) {
      clearTimeout(this.myReactionTimer);
      this.myReactionTimer = null;
    }
    if (this.opponentReactionTimer) {
      clearTimeout(this.opponentReactionTimer);
      this.opponentReactionTimer = null;
    }
    this.roomId.set(null);
    this.gameId.set(null);
    this.role.set(null);
    this.status.set('idle');
    this.transport.set('idle');
    this.hostName.set('');
    this.guestName.set(null);
    this.opponentState.set(null);
    this.messages.set([]);
    this.myReaction.set(null);
    this.opponentReaction.set(null);
    this.hostWins.set(0);
    this.guestWins.set(0);
    this.rematchRequestedBy.set(null);
    this.rematchRound.set(0);
    this.lastAppliedOpponentStateJson = '';
    this.appliedRemoteSignal = '';
    this.rtcStarted = false;
    this.lastSentState = {};
    this.lastSentScore = undefined;
    this.lastSentFinished = false;
    this.myRecentChat = [];
    this.seenMessageIds.clear();
    this.awaitingRematchServerReset = false;
  }

  private startSession(
    roomId: string,
    gameId: MultiplayerGameId,
    role: MultiplayerRole,
    hostName: string,
    guestName: string | null
  ): void {
    this.roomId.set(roomId);
    this.gameId.set(gameId);
    this.role.set(role);
    this.hostName.set(hostName);
    this.guestName.set(guestName);
    this.status.set(role === 'guest' || Boolean(guestName) ? 'connected' : 'waiting');
    this.transport.set(isLocalRoom(roomId) ? 'local-tab' : 'graphql');

    this.openTabChannel(roomId, role);

    if (!isLocalRoom(roomId)) {
      this.startPolling(roomId, gameId);
      if (role === 'host') {
        this.startKeepAlive();
        void this.offerPeerLink(roomId);
      }
    }
  }

  private openTabChannel(roomId: string, role: MultiplayerRole): void {
    this.channel = this.deps.tabChannels.open(roomId, (packet) => {
      if (packet.senderRole !== role) this.handlePeerPacket(packet);
    });
    try {
      this.channel?.post({
        kind: 'join',
        senderRole: role,
        name: this.deps.state.playerName().trim() || (role === 'host' ? 'Host' : 'Guest'),
      });
    } catch {
      this.channel = null;
    }
  }

  /** Looks for the host in another tab of this browser. */
  private probeTabHost(roomId: string): Promise<string | null> {
    return new Promise((resolve) => {
      const probe = this.deps.tabChannels.open(roomId, (packet) => {
        if (packet.senderRole === 'host' && (packet.kind === 'join-ack' || packet.kind === 'join')) {
          finish(packet.name || 'Host');
        }
      });
      const finish = (host: string | null) => {
        clearTimeout(timer);
        try {
          probe?.close();
        } catch {
          // ignore
        }
        resolve(host);
      };
      const timer = setTimeout(() => finish(null), TAB_PROBE_MS);
      if (!probe) {
        finish(null);
        return;
      }
      try {
        probe.post({ kind: 'ping', senderRole: 'guest', name: this.deps.state.playerHandle() });
      } catch {
        finish(null);
      }
    });
  }

  private handlePeerPacket(msg: MatchPacket): void {
    if (this.transport() !== 'webrtc') {
      this.transport.set('local-tab');
    }
    if (msg.kind === 'join' || msg.kind === 'ping') {
      if (msg.senderRole === 'guest' && msg.name) {
        this.guestName.set(msg.name);
      } else if (msg.senderRole === 'host' && msg.name) {
        this.hostName.set(msg.name);
      }
      if (this.status() === 'waiting') {
        this.status.set('connected');
      }
      if (this.role() === 'host' && this.channel) {
        try {
          const ack: MatchPacket = {
            kind: 'join-ack',
            senderRole: 'host',
            name: this.hostName() || this.deps.state.playerName().trim() || 'Host',
          };
          this.channel.post(ack);
        } catch {
          // ignore
        }
      }
      return;
    }
    if (msg.kind === 'join-ack') {
      if (msg.name) {
        this.hostName.set(msg.name);
      }
      if (this.status() === 'waiting') {
        this.status.set('connected');
      }
      return;
    }
    if (msg.kind === 'chat' && msg.message) {
      this.recordChatMessage(msg.message, true);
      return;
    }
    if (msg.kind === 'rematch') {
      if (msg.rematchAccepted && typeof msg.rematchRound === 'number') {
        if (msg.rematchRound > this.rematchRound()) {
          this.rematchRound.set(msg.rematchRound);
          this.rematchRequestedBy.set(null);
          this.lastSentFinished = false;
          this.awaitingRematchServerReset = true;
          this.status.set('connected');
        }
      } else {
        this.rematchRequestedBy.set(msg.senderRole);
      }
      return;
    }
    if (msg.kind === 'state' && msg.payload) {
      if (this.status() === 'waiting') {
        this.status.set('connected');
      }
      this.opponentState.set(msg.payload);
      if (msg.finished) {
        this.status.set('finished');
      }
      return;
    }
    if (msg.kind === 'leave') {
      if (this.role() === 'host') {
        this.guestName.set(null);
      }
      this.status.set('waiting');
    }
  }

  private startPolling(roomId: string, gameId: MultiplayerGameId): void {
    const intervalMs = gameId === 'cyber-pong' ? 140 : 260;
    let lastSlowPollAt = 0;

    this.pollTimer = setInterval(() => {
      const now = Date.now();
      const fastChannelActive = this.transport() === 'webrtc' || this.transport() === 'local-tab';
      if (fastChannelActive && now - lastSlowPollAt < 2000) {
        return;
      }
      lastSlowPollAt = now;
      void this.pollOnce(roomId);
    }, intervalMs);

    void this.pollOnce(roomId);
  }

  private async pollOnce(roomId: string): Promise<void> {
    const room = await this.deps.roomFinder.fetch(roomId);
    if (room === undefined || this.roomId() !== roomId) return;
    this.trackMissingRoom(room === null);
    if (room) this.ingestRoomSnapshot(room);
  }

  private trackMissingRoom(missing: boolean): void {
    if (!missing) {
      this.missingSince = null;
      this.roomMissing.set(false);
      return;
    }
    this.missingSince ??= Date.now();
    if (Date.now() - this.missingSince >= ROOM_GONE_AFTER_MS) this.roomMissing.set(true);
  }

  /** The server drops waiting rooms nobody touches, and waiting alone sends nothing. */
  private startKeepAlive(): void {
    this.keepAliveTimer = setInterval(() => {
      if (this.status() === 'waiting' && !this.roomExpired()) this.syncSocialSnapshotToGraphql();
    }, ROOM_KEEP_ALIVE_MS);
  }

  private ingestRoomSnapshot(room: MatchRoom): void {
    this.hostName.set(room.hostName);
    if (room.guestName) {
      this.guestName.set(room.guestName);
      if (this.status() === 'waiting') {
        this.status.set('connected');
      }
    }
    if (room.status !== 'FINISHED') {
      this.awaitingRematchServerReset = false;
    } else if (!this.awaitingRematchServerReset) {
      this.status.set('finished');
    }

    const myRole = this.role();
    if (!myRole) return;

    // Swap the signals that open the direct link
    if (myRole === 'host' && room.guestSignal && room.guestSignal !== this.appliedRemoteSignal) {
      this.appliedRemoteSignal = room.guestSignal;
      void this.acceptPeerAnswer(room.guestSignal);
    } else if (myRole === 'guest' && room.hostSignal && !this.rtcStarted && room.hostSignal !== this.appliedRemoteSignal) {
      this.appliedRemoteSignal = room.hostSignal;
      void this.answerPeerOffer(room.id, room.hostSignal);
    }

    // Apply opponent state and social envelope from GraphQL snapshots
    const rawOpponentState = myRole === 'host' ? room.guestState : room.hostState;
    if (rawOpponentState && rawOpponentState !== this.lastAppliedOpponentStateJson) {
      this.lastAppliedOpponentStateJson = rawOpponentState;
      try {
        const parsed = JSON.parse(rawOpponentState) as Record<string, unknown>;
        const social = parsed['_social'] as SocialEnvelope | undefined;
        if (social) {
          this.applyRemoteSocialEnvelope(social, myRole);
        }
        if (this.transport() === 'graphql') {
          const cleanState = { ...parsed };
          delete cleanState['_social'];
          this.opponentState.set(cleanState);
        }
      } catch {
        // ignore malformed remote payload
      }
    }
  }

  private dispatchSocialMessage(rawText: string, kind: 'chat' | 'emote'): boolean {
    const activeRoom = this.roomId();
    const activeRole = this.role();
    if (!activeRoom || !activeRole) return false;

    const text = rawText.trim().slice(0, 120);
    if (!text) return false;

    const message: RoomChatMessage = {
      id: `${activeRole}-${Date.now()}-${++this.messageSeq}`,
      senderRole: activeRole,
      senderName: this.localName(),
      text,
      kind,
      createdAt: Date.now(),
    };
    this.myRecentChat = [...this.myRecentChat.slice(-14), message];
    this.recordChatMessage(message, true);
    this.broadcastPacket({ kind: 'chat', senderRole: activeRole, message });
    this.syncSocialSnapshotToGraphql();
    return true;
  }

  private recordChatMessage(msg: RoomChatMessage, triggerReaction: boolean): void {
    if (!msg.id || this.seenMessageIds.has(msg.id)) return;
    this.seenMessageIds.add(msg.id);
    this.messages.update((prev) => [...prev.slice(-39), msg]);

    if (!triggerReaction || (msg.kind !== 'chat' && msg.kind !== 'emote')) return;
    const reaction: FloatingReaction = {
      id: msg.id,
      senderRole: msg.senderRole,
      senderName: msg.senderName,
      text: msg.text,
      kind: msg.kind,
      expiresAt: Date.now() + 4200,
    };

    if (msg.senderRole === this.role()) {
      this.myReaction.set(reaction);
      if (this.myReactionTimer) clearTimeout(this.myReactionTimer);
      this.myReactionTimer = setTimeout(() => {
        if (this.myReaction()?.id === reaction.id) {
          this.myReaction.set(null);
        }
      }, 4200);
    } else {
      this.opponentReaction.set(reaction);
      if (this.opponentReactionTimer) clearTimeout(this.opponentReactionTimer);
      this.opponentReactionTimer = setTimeout(() => {
        if (this.opponentReaction()?.id === reaction.id) {
          this.opponentReaction.set(null);
        }
      }, 4200);
    }
  }

  private applyRemoteSocialEnvelope(social: SocialEnvelope, myRole: MultiplayerRole): void {
    if (Array.isArray(social.chat)) {
      for (const msg of social.chat) {
        this.recordChatMessage(msg, true);
      }
    }
    if (typeof social.rematchRound === 'number' && social.rematchRound > this.rematchRound()) {
      this.rematchRound.set(social.rematchRound);
      this.rematchRequestedBy.set(null);
      this.lastSentFinished = false;
      this.awaitingRematchServerReset = true;
      this.status.set('connected');
      return;
    }
    if (social.rematchBy && social.rematchBy !== myRole) {
      this.rematchRequestedBy.set(social.rematchBy);
    }
  }

  private buildGraphqlStatePayload(state: Record<string, unknown>): Record<string, unknown> {
    return {
      ...state,
      _social: {
        chat: this.myRecentChat,
        rematchBy: this.rematchRequestedBy(),
        rematchRound: this.rematchRound(),
      } satisfies SocialEnvelope,
    };
  }

  private syncSocialSnapshotToGraphql(explicitStatus?: 'PLAYING' | 'FINISHED'): void {
    const activeRoom = this.roomId();
    const activeRole = this.role();
    if (!activeRoom || !activeRole || isLocalRoom(activeRoom)) return;
    this.lastGraphqlSyncAt = Date.now();
    const payload = this.buildGraphqlStatePayload(this.lastSentState);
    void this.deps.roomSynchronizer.syncState(
      activeRoom,
      activeRole,
      JSON.stringify(payload),
      this.lastSentScore,
      explicitStatus
    );
  }

  private broadcastPacket(packet: MatchPacket): void {
    try {
      this.peerLink?.send(packet);
    } catch {
      // fallback below
    }

    if (this.channel) {
      try {
        this.channel.post(packet);
      } catch {
        // ignore channel closed
      }
    }
  }

  private offerPeerLink(roomId: string): Promise<void> {
    return this.startPeerLink(roomId, 'host', (link) => link.createOffer());
  }

  private answerPeerOffer(roomId: string, hostSignal: string): Promise<void> {
    return this.startPeerLink(roomId, 'guest', (link) => link.answerOffer(hostSignal));
  }

  private async startPeerLink(
    roomId: string,
    role: MultiplayerRole,
    negotiate: (link: PeerLink) => Promise<string | null>
  ): Promise<void> {
    if (this.rtcStarted || !this.deps.peerLinks.isSupported()) return;
    this.rtcStarted = true;
    try {
      const link = this.createPeerLink();
      this.peerLink = link;
      const signal = await negotiate(link);
      if (this.roomId() !== roomId || !signal) return;
      await this.deps.roomSynchronizer.postSignal(roomId, role, signal);
    } catch {
      // GraphQL polling fallback stays active
    }
  }

  private async acceptPeerAnswer(guestSignal: string): Promise<void> {
    try {
      await this.peerLink?.acceptAnswer(guestSignal);
    } catch {
      // ignore invalid/duplicate answer
    }
  }

  private createPeerLink(): PeerLink {
    return this.deps.peerLinks.create({
      onOpen: () => {
        this.transport.set('webrtc');
        if (this.status() === 'waiting') {
          this.status.set('connected');
        }
      },
      onPacket: (packet) => {
        if (packet.senderRole !== this.role()) {
          this.transport.set('webrtc');
          this.handlePeerPacket(packet);
        }
      },
      onClose: () => {
        if (this.transport() === 'webrtc' && this.roomId()) {
          this.transport.set('graphql');
        }
      },
    });
  }

  private teardownTransports(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.keepAliveTimer !== null) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
    this.missingSince = null;
    this.roomMissing.set(false);
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.peerLink) {
      this.peerLink.close();
      this.peerLink = null;
    }
  }
}
