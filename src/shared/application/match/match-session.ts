import type {
  MatchPacket,
  MultiplayerGameId,
  MultiplayerRole,
  SocialEnvelope,
} from '../../domain/room/match.types';
import { isLocalRoom, normalizeRoomCode } from '../../domain/room/room';
import type { MatchRoom } from '../../domain/room/room.types';
import { MatchChat } from './match-chat';
import type { MatchSessionDeps } from './match-session.types';
import { MatchState } from './match-state';
import { RivalLink } from './rival-link';
import { RoomWatcher } from './room-watcher';
import { TabLink } from './tab-link';

/** How often the state goes to the server: as a backup of a direct channel, or as the only way. */
const BACKUP_SYNC_MS = 2000;
const SYNC_MS: Record<MultiplayerGameId, number> = { 'cyber-pong': 140, 'neon-tetris': 250, 'volt-bow': 200 };

/**
 * One online match: who plays, how the two sides talk and what they said. Packets travel over the
 * fastest link available (WebRTC, then another tab, then polling the room on the server).
 */
export class MatchSession extends MatchState {
  private readonly chat: MatchChat;
  private readonly tab: TabLink;
  private readonly rival: RivalLink;
  private readonly watcher: RoomWatcher;
  readonly messages: MatchChat['messages'];
  readonly myReaction: MatchChat['myReaction'];
  readonly opponentReaction: MatchChat['opponentReaction'];

  private lastSyncAt = 0;
  private lastSent: { state: Record<string, unknown>; score?: number } = { state: {} };
  private lastOpponentJson = '';
  /** The room still says "finished" until the server hears about the rematch. */
  private awaitingServerReset = false;

  constructor(private readonly deps: MatchSessionDeps) {
    super(deps.reactivity, () => deps.state.playerName());
    this.chat = new MatchChat(deps.reactivity);
    this.messages = this.chat.messages;
    this.myReaction = this.chat.myReaction;
    this.opponentReaction = this.chat.opponentReaction;
    this.tab = new TabLink(deps.tabChannels);
    this.rival = new RivalLink(deps.peerLinks, deps.roomSynchronizer, {
      onOpen: () => {
        this.transport.set('webrtc');
        this.markConnected();
      },
      onPacket: (packet) => {
        if (packet.senderRole === this.role()) return;
        this.transport.set('webrtc');
        this.receive(packet);
      },
      onClose: () => {
        if (this.transport() === 'webrtc' && this.roomId()) this.transport.set('graphql');
      },
    });
    this.watcher = new RoomWatcher(deps.roomFinder, {
      onRoom: (room) => this.readRoom(room),
      onMissing: (isMissing) => this.roomMissing.set(isMissing),
      onKeepAlive: () => {
        if (this.status() === 'waiting' && !this.roomExpired()) this.syncNow();
      },
      hasDirectChannel: () => this.hasDirectChannel(),
    });
  }

  async hostMatch(gameId: MultiplayerGameId): Promise<MatchRoom> {
    this.leave();
    this.error.set(null);
    const room = await this.deps.roomCreator.run(gameId);
    this.start(room.id, gameId, 'host', room.hostName, room.guestName);
    return room;
  }

  async joinMatch(roomId: string, gameId: MultiplayerGameId): Promise<MatchRoom | null> {
    const id = normalizeRoomCode(roomId);
    if (!id) {
      this.error.set('Enter a room code.');
      return null;
    }
    this.leave();
    this.error.set(null);
    const room = (await this.deps.roomJoiner.run(id, gameId)) ?? (await this.joinTab(id, gameId));
    if (!room) {
      this.error.set(this.deps.state.lastRoomError() || `Could not join room ${id}.`);
      return null;
    }
    this.start(room.id, gameId, 'guest', room.hostName, room.guestName);
    return room;
  }

  /** Enters a room this player already belongs to, such as after following a link. */
  async attachRoom(roomId: string, gameId: MultiplayerGameId, role: MultiplayerRole): Promise<void> {
    const id = normalizeRoomCode(roomId);
    if (!id) return;
    if (this.roomId() === id && this.role() === role && this.status() !== 'idle') return;
    this.leave();
    this.error.set(null);
    const room = await this.deps.roomFinder.run(id);
    const myName = this.deps.state.playerHandle();
    const hostName = room?.hostName ?? (role === 'host' ? myName : 'Host');
    const guestName = room?.guestName ?? (role === 'guest' ? myName : null);
    this.start(id, gameId, role, hostName, guestName);
    if (room) this.readRoom(room);
  }

  sendState(state: Record<string, unknown>, score?: number, finished = false): void {
    const senderRole = this.role();
    const gameId = this.gameId();
    if (!senderRole || !gameId) return;
    if (finished) this.status.set('finished');
    this.lastSent = { state, score };
    this.broadcast({ kind: 'state', senderRole, payload: state, score, finished });

    const interval = this.hasDirectChannel() ? BACKUP_SYNC_MS : SYNC_MS[gameId];
    if (finished || Date.now() - this.lastSyncAt >= interval) this.syncNow(finished ? 'FINISHED' : undefined);
  }

  sendChat(text: string): boolean {
    return this.say(text, 'chat');
  }

  sendEmote(label: string): boolean {
    return this.say(label, 'emote');
  }

  recordRoundWin(winner: MultiplayerRole): void {
    const wins = winner === 'host' ? this.hostWins : this.guestWins;
    wins.update((count) => count + 1);
  }

  /** Asks for another round, or starts it when the rival has asked already. */
  requestRematch(): void {
    const senderRole = this.role();
    if (!senderRole) return;
    const pending = this.rematchRequestedBy();
    if (pending && pending !== senderRole) {
      const rematchRound = this.rematchRound() + 1;
      this.startRound(rematchRound);
      this.broadcast({ kind: 'rematch', senderRole, rematchAccepted: true, rematchRound });
      this.syncNow('PLAYING');
      return;
    }
    this.rematchRequestedBy.set(senderRole);
    this.broadcast({ kind: 'rematch', senderRole, rematchAccepted: false, rematchRound: this.rematchRound() });
    this.syncNow();
  }

  leave(): void {
    const senderRole = this.role();
    if (senderRole) this.tab.send({ kind: 'leave', senderRole });
    this.watcher.stop();
    this.tab.close();
    this.rival.close();
    this.chat.clear();
    this.clearMatch();
    this.lastSent = { state: {} };
    this.lastOpponentJson = '';
    this.awaitingServerReset = false;
  }

  private start(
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
    this.status.set(role === 'guest' || guestName ? 'connected' : 'waiting');
    this.transport.set(isLocalRoom(roomId) ? 'local-tab' : 'graphql');

    const myName = this.deps.state.playerName().trim() || (role === 'host' ? 'Host' : 'Guest');
    this.tab.open(roomId, role, myName, (packet) => this.receive(packet));
    if (isLocalRoom(roomId)) return;
    this.watcher.start(roomId, gameId, role);
    if (role === 'host') this.rival.offer(roomId);
  }

  /** The server doesn't know the room, but its host may be in another tab. */
  private async joinTab(id: string, gameId: MultiplayerGameId): Promise<MatchRoom | null> {
    const guestName = this.deps.state.playerHandle();
    const hostName = await this.tab.findHost(id, guestName);
    if (!hostName) return null;
    const createdAt = new Date().toISOString();
    return { id, gameId, hostName, guestName, status: 'PLAYING', hostScore: 0, guestScore: 0, createdAt };
  }

  /** A packet of the rival, from another tab or from the direct connection. */
  private receive(packet: MatchPacket): void {
    if (this.transport() !== 'webrtc') this.transport.set('local-tab');
    switch (packet.kind) {
      case 'join':
      case 'ping':
        return this.greet(packet);
      case 'join-ack':
        if (packet.name) this.hostName.set(packet.name);
        return this.markConnected();
      case 'chat':
        if (packet.message) this.chat.receive(packet.message, this.role());
        return;
      case 'rematch':
        return this.readRematch(packet);
      case 'state':
        if (!packet.payload) return;
        this.markConnected();
        this.opponentState.set(packet.payload);
        if (packet.finished) this.status.set('finished');
        return;
      case 'leave':
        if (this.role() === 'host') this.guestName.set(null);
        this.status.set('waiting');
    }
  }

  private greet({ senderRole, name }: MatchPacket): void {
    if (name) (senderRole === 'guest' ? this.guestName : this.hostName).set(name);
    this.markConnected();
    if (this.role() !== 'host') return;
    const hostName = this.hostName() || this.deps.state.playerName().trim() || 'Host';
    this.tab.send({ kind: 'join-ack', senderRole: 'host', name: hostName });
  }

  private readRematch({ senderRole, rematchAccepted, rematchRound }: MatchPacket): void {
    if (!rematchAccepted || typeof rematchRound !== 'number') this.rematchRequestedBy.set(senderRole);
    else if (rematchRound > this.rematchRound()) this.startRound(rematchRound);
  }

  private startRound(round: number): void {
    this.rematchRound.set(round);
    this.rematchRequestedBy.set(null);
    this.awaitingServerReset = true;
    // Don't send the end of the last round again, or a rival who only sees the server would take it as this one's.
    this.lastSent = { state: {} };
    this.status.set('connected');
  }

  /** The room as the server has it. */
  private readRoom(room: MatchRoom): void {
    const role = this.role();
    if (!role) return;
    this.hostName.set(room.hostName);
    if (room.guestName) {
      this.guestName.set(room.guestName);
      this.markConnected();
    }
    if (room.status !== 'FINISHED') this.awaitingServerReset = false;
    else if (!this.awaitingServerReset) this.status.set('finished');
    this.rival.readSignals(room, role);
    this.readOpponentState(role === 'host' ? room.guestState : room.hostState, role);
  }

  private readOpponentState(json: string | null | undefined, myRole: MultiplayerRole): void {
    if (!json || json === this.lastOpponentJson) return;
    this.lastOpponentJson = json;
    try {
      const { _social, ...state } = JSON.parse(json) as Record<string, unknown>;
      if (_social) this.readSocial(_social as SocialEnvelope, myRole);
      if (this.transport() === 'graphql') this.opponentState.set(state);
    } catch {
      // Ignore a broken state; the next one replaces it.
    }
  }

  private readSocial({ chat, rematchBy, rematchRound }: SocialEnvelope, myRole: MultiplayerRole): void {
    if (Array.isArray(chat)) for (const message of chat) this.chat.receive(message, myRole);
    if (typeof rematchRound === 'number' && rematchRound > this.rematchRound()) this.startRound(rematchRound);
    else if (rematchBy && rematchBy !== myRole) this.rematchRequestedBy.set(rematchBy);
  }

  private say(text: string, kind: 'chat' | 'emote'): boolean {
    const senderRole = this.role();
    if (!senderRole) return false;
    const message = this.chat.write(senderRole, this.localName(), text, kind);
    if (!message) return false;
    this.broadcast({ kind: 'chat', senderRole, message });
    this.syncNow();
    return true;
  }

  private markConnected(): void {
    if (this.status() === 'waiting') this.status.set('connected');
  }

  private hasDirectChannel(): boolean {
    return this.transport() === 'webrtc' || this.transport() === 'local-tab';
  }

  private broadcast(packet: MatchPacket): void {
    this.rival.send(packet);
    this.tab.send(packet);
  }

  /** Saves the last state in the room, with the chat and the rematch for rivals who only see the server. */
  private syncNow(status?: 'PLAYING' | 'FINISHED'): void {
    const roomId = this.roomId();
    const role = this.role();
    if (!roomId || !role || isLocalRoom(roomId)) return;
    this.lastSyncAt = Date.now();
    const _social: SocialEnvelope = {
      chat: this.chat.recentOwn,
      rematchBy: this.rematchRequestedBy(),
      rematchRound: this.rematchRound(),
    };
    const json = JSON.stringify({ ...this.lastSent.state, _social });
    void this.deps.roomSynchronizer.syncState(roomId, role, json, this.lastSent.score, status);
  }
}
