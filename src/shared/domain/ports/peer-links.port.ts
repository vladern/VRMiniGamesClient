import type { MatchPacket } from '../room/match.types';

export interface PeerLinkEvents {
  onOpen(): void;
  onPacket(packet: MatchPacket): void;
  onClose(): void;
}

/** Direct connection with the rival. Signals are opaque strings the players swap through the room. */
export interface PeerLink {
  createOffer(): Promise<string | null>;
  answerOffer(offerSignal: string): Promise<string | null>;
  acceptAnswer(answerSignal: string): Promise<void>;
  /** Does nothing until the link is open. */
  send(packet: MatchPacket): void;
  close(): void;
}

export interface PeerLinks {
  isSupported(): boolean;
  create(events: PeerLinkEvents): PeerLink;
}
