import { Injectable, computed, inject, signal } from '@angular/core';
import type { MatchRoom } from '../../../legacy/models';
import { GraphqlGateway, normalizeRoomCode } from '../../../legacy/graphql.gateway';

export type MultiplayerGameId = 'neon-tetris' | 'cyber-pong';
export type MultiplayerRole = 'host' | 'guest';
export type MultiplayerStatus = 'idle' | 'waiting' | 'connected' | 'finished';
export type MultiplayerTransport = 'idle' | 'local-tab' | 'webrtc' | 'graphql';

export interface RoomChatMessage {
  id: string;
  senderRole: MultiplayerRole;
  senderName: string;
  text: string;
  kind: 'chat' | 'emote' | 'system';
  createdAt: number;
}

export interface FloatingReaction {
  id: string;
  senderRole: MultiplayerRole;
  senderName: string;
  text: string;
  kind: 'chat' | 'emote';
  expiresAt: number;
}

interface SocialEnvelope {
  chat?: RoomChatMessage[];
  rematchBy?: MultiplayerRole | null;
  rematchRound?: number;
}

interface ChannelPacket {
  kind: 'join' | 'join-ack' | 'ping' | 'state' | 'leave' | 'chat' | 'rematch';
  senderRole: MultiplayerRole;
  name?: string;
  payload?: Record<string, unknown>;
  score?: number;
  finished?: boolean;
  message?: RoomChatMessage;
  rematchAccepted?: boolean;
  rematchRound?: number;
}

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

/** Well inside the server's 10-minute limit for waiting rooms. */
export const ROOM_KEEP_ALIVE_MS = 60_000;
/** One miss can be a server restart or another instance answering, so wait before calling a room gone. */
export const ROOM_GONE_AFTER_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class MultiplayerRoomService {
  private readonly gateway = inject(GraphqlGateway);

  readonly roomId = signal<string | null>(null);
  readonly gameId = signal<MultiplayerGameId | null>(null);
  readonly role = signal<MultiplayerRole | null>(null);
  readonly status = signal<MultiplayerStatus>('idle');
  readonly transport = signal<MultiplayerTransport>('idle');
  readonly hostName = signal<string>('');
  readonly guestName = signal<string | null>(null);
  readonly opponentState = signal<Record<string, unknown> | null>(null);
  readonly error = signal<string | null>(null);
  readonly messages = signal<RoomChatMessage[]>([]);
  readonly myReaction = signal<FloatingReaction | null>(null);
  readonly opponentReaction = signal<FloatingReaction | null>(null);
  readonly hostWins = signal<number>(0);
  readonly guestWins = signal<number>(0);
  readonly rematchRequestedBy = signal<MultiplayerRole | null>(null);
  readonly rematchRound = signal<number>(0);
  private readonly roomMissing = signal(false);
  /** The host is still waiting, but the server no longer has the room, so nobody can join it. */
  readonly roomExpired = computed(() => this.roomMissing() && this.role() === 'host' && this.status() === 'waiting');

  readonly localName = computed(() => {
    if (this.role() === 'host') {
      return this.hostName() || 'Host';
    }
    return this.guestName() || this.gateway.playerName().trim() || 'Guest';
  });

  readonly opponentName = computed(() => {
    if (this.role() === 'host') {
      return this.guestName() || 'Waiting...';
    }
    return this.hostName() || 'Host';
  });

  readonly myWins = computed(() => (this.role() === 'host' ? this.hostWins() : this.guestWins()));
  readonly opponentWins = computed(() => (this.role() === 'host' ? this.guestWins() : this.hostWins()));

  private channel: BroadcastChannel | null = null;
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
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

  async hostMatch(gameId: MultiplayerGameId): Promise<MatchRoom> {
    this.leave();
    this.error.set(null);
    const room = await this.gateway.createRoom(gameId);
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
    const room = await this.gateway.joinRoom(cleanId, gameId);
    if (room) {
      this.startSession(room.id, gameId, 'guest', room.hostName, room.guestName);
      return room;
    }

    const ackHost = await this.probeBroadcastHost(cleanId);
    if (ackHost) {
      const guestName = this.gateway.playerName().trim() || 'GuestPlayer';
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

    this.error.set(this.gateway.lastRoomError() || `Could not join room ${cleanId}.`);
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
    const fetched = await this.gateway.getRoom(cleanId);
    const fallbackName = this.gateway.playerName().trim() || 'GuestPlayer';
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

    const packet: ChannelPacket = {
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

    if (!activeRoom.startsWith('LOCAL-') && (finished || now - this.lastGraphqlSyncAt >= minInterval)) {
      this.lastGraphqlSyncAt = now;
      const roomStatus = finished ? 'FINISHED' : undefined;
      const snapshotPayload = this.buildGraphqlStatePayload(state);
      void this.gateway.syncRoomState(activeRoom, activeRole, JSON.stringify(snapshotPayload), score, roomStatus);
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
        const bye: ChannelPacket = { kind: 'leave', senderRole: activeRole };
        this.channel.postMessage(bye);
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
    this.transport.set(roomId.startsWith('LOCAL-') ? 'local-tab' : 'graphql');

    this.openBroadcastChannel(roomId, role);

    if (!roomId.startsWith('LOCAL-')) {
      this.startPolling(roomId, gameId);
      if (role === 'host') {
        this.startKeepAlive();
        void this.initiateWebRtcOffer(roomId);
      }
    }
  }

  private openBroadcastChannel(roomId: string, role: MultiplayerRole): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel(`vrmg-room-${roomId}`);
      this.channel = ch;
      ch.onmessage = (ev: MessageEvent<ChannelPacket>) => {
        const msg = ev.data;
        if (!msg || msg.senderRole === role) return;
        this.handlePeerPacket(msg);
      };
      const hello: ChannelPacket = {
        kind: 'join',
        senderRole: role,
        name: this.gateway.playerName().trim() || (role === 'host' ? 'Host' : 'Guest'),
      };
      ch.postMessage(hello);
    } catch {
      this.channel = null;
    }
  }

  private probeBroadcastHost(roomId: string): Promise<string | null> {
    if (typeof BroadcastChannel === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      let settled = false;
      let probe: BroadcastChannel | null = null;
      const finish = (host: string | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          probe?.close();
        } catch {
          // ignore
        }
        resolve(host);
      };
      const timer = setTimeout(() => finish(null), 350);
      try {
        probe = new BroadcastChannel(`vrmg-room-${roomId}`);
        probe.onmessage = (ev: MessageEvent<ChannelPacket>) => {
          const msg = ev.data;
          if (msg && msg.senderRole === 'host' && (msg.kind === 'join-ack' || msg.kind === 'join')) {
            finish(msg.name || 'Host');
          }
        };
        const ping: ChannelPacket = {
          kind: 'ping',
          senderRole: 'guest',
          name: this.gateway.playerName().trim() || 'GuestPlayer',
        };
        probe.postMessage(ping);
      } catch {
        finish(null);
      }
    });
  }

  private handlePeerPacket(msg: ChannelPacket): void {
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
          const ack: ChannelPacket = {
            kind: 'join-ack',
            senderRole: 'host',
            name: this.hostName() || this.gateway.playerName().trim() || 'Host',
          };
          this.channel.postMessage(ack);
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
    const room = await this.gateway.fetchRoom(roomId);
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

    // Handle WebRTC signaling exchange
    if (myRole === 'host' && room.guestSignal && room.guestSignal !== this.appliedRemoteSignal) {
      this.appliedRemoteSignal = room.guestSignal;
      void this.acceptWebRtcAnswer(room.guestSignal);
    } else if (myRole === 'guest' && room.hostSignal && !this.rtcStarted && room.hostSignal !== this.appliedRemoteSignal) {
      this.appliedRemoteSignal = room.hostSignal;
      void this.acceptWebRtcOfferAndAnswer(room.id, room.hostSignal);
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
    if (!activeRoom || !activeRole || activeRoom.startsWith('LOCAL-')) return;
    this.lastGraphqlSyncAt = Date.now();
    const payload = this.buildGraphqlStatePayload(this.lastSentState);
    void this.gateway.syncRoomState(
      activeRoom,
      activeRole,
      JSON.stringify(payload),
      this.lastSentScore,
      explicitStatus
    );
  }

  private broadcastPacket(packet: ChannelPacket): void {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      try {
        this.dataChannel.send(JSON.stringify(packet));
      } catch {
        // fallback below
      }
    }

    if (this.channel) {
      try {
        this.channel.postMessage(packet);
      } catch {
        // ignore channel closed
      }
    }
  }

  private async initiateWebRtcOffer(roomId: string): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined' || this.rtcStarted) return;
    this.rtcStarted = true;
    try {
      const pc = new RTCPeerConnection(ICE_CONFIG);
      this.peerConnection = pc;
      const dc = pc.createDataChannel('vrmg-sync', { ordered: false, maxRetransmits: 0 });
      this.bindDataChannel(dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this.waitForIceComplete(pc);

      if (this.roomId() !== roomId || !pc.localDescription) return;
      await this.gateway.postRoomSignal(roomId, 'host', JSON.stringify(pc.localDescription));
    } catch {
      // GraphQL polling fallback stays active
    }
  }

  private async acceptWebRtcOfferAndAnswer(roomId: string, hostSignalJson: string): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined' || this.rtcStarted) return;
    this.rtcStarted = true;
    try {
      const pc = new RTCPeerConnection(ICE_CONFIG);
      this.peerConnection = pc;
      pc.ondatachannel = (ev) => {
        this.bindDataChannel(ev.channel);
      };

      const remoteDesc = JSON.parse(hostSignalJson) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(remoteDesc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this.waitForIceComplete(pc);

      if (this.roomId() !== roomId || !pc.localDescription) return;
      await this.gateway.postRoomSignal(roomId, 'guest', JSON.stringify(pc.localDescription));
    } catch {
      // GraphQL polling fallback stays active
    }
  }

  private async acceptWebRtcAnswer(guestSignalJson: string): Promise<void> {
    if (!this.peerConnection) return;
    try {
      const remoteDesc = JSON.parse(guestSignalJson) as RTCSessionDescriptionInit;
      if (this.peerConnection.signalingState === 'have-local-offer') {
        await this.peerConnection.setRemoteDescription(remoteDesc);
      }
    } catch {
      // ignore invalid/duplicate answer
    }
  }

  private bindDataChannel(dc: RTCDataChannel): void {
    this.dataChannel = dc;
    dc.onopen = () => {
      this.transport.set('webrtc');
      if (this.status() === 'waiting') {
        this.status.set('connected');
      }
    };
    dc.onmessage = (ev: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(ev.data) as ChannelPacket;
        if (msg.senderRole !== this.role()) {
          this.transport.set('webrtc');
          this.handlePeerPacket(msg);
        }
      } catch {
        // ignore bad packet
      }
    };
    dc.onclose = () => {
      if (this.transport() === 'webrtc' && this.roomId()) {
        this.transport.set('graphql');
      }
    };
  }

  private waitForIceComplete(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      }, 1200);
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', onChange);
          resolve();
        }
      };
      pc.addEventListener('icegatheringstatechange', onChange);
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
    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
  }
}
