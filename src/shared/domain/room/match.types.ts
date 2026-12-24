import type { RoomRole } from './room.types';

export type MultiplayerGameId = 'neon-tetris' | 'cyber-pong' | 'volt-bow';
export type MultiplayerRole = RoomRole;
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

/** Chat and rematch data that travels inside the room state when there is no direct channel. */
export interface SocialEnvelope {
  chat?: RoomChatMessage[];
  rematchBy?: MultiplayerRole | null;
  rematchRound?: number;
}

/** Message two players exchange over a direct channel (another tab or WebRTC). */
export interface MatchPacket {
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
