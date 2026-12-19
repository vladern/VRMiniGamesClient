import type { MatchPacket } from '../room/match.types';

export interface TabChannel {
  post(packet: MatchPacket): void;
  close(): void;
}

/** Links the tabs of one browser that are in the same room. */
export interface TabChannels {
  /** Returns null when this browser cannot link tabs. */
  open(roomId: string, onPacket: (packet: MatchPacket) => void): TabChannel | null;
}
