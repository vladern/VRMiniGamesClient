import type { PeerLink, PeerLinkEvents, PeerLinks } from '../../domain/ports/peer-links.port';
import type { MatchPacket, MultiplayerRole } from '../../domain/room/match.types';
import type { MatchRoom } from '../../domain/room/room.types';
import type { RoomSynchronizer } from '../rooms/room-synchronizer';

/** Direct connection with the rival. Both sides swap the signals that open it through the room on the server. */
export class RivalLink {
  private link: PeerLink | null = null;
  private isStarted = false;
  private appliedSignal = '';

  constructor(
    private readonly peerLinks: PeerLinks,
    private readonly rooms: Pick<RoomSynchronizer, 'postSignal'>,
    private readonly events: PeerLinkEvents
  ) {}

  /** The host starts; the guest waits to see the offer in the room. */
  offer(roomId: string): void {
    void this.connect(roomId, 'host', (link) => link.createOffer());
  }

  /** Takes the signal of the rival from the room, once. */
  readSignals(room: MatchRoom, myRole: MultiplayerRole): void {
    const signal = myRole === 'host' ? room.guestSignal : room.hostSignal;
    if (!signal || signal === this.appliedSignal) return;
    if (myRole === 'host') {
      this.appliedSignal = signal;
      void this.accept(signal);
    } else if (!this.isStarted) {
      this.appliedSignal = signal;
      void this.connect(room.id, 'guest', (link) => link.answerOffer(signal));
    }
  }

  send(packet: MatchPacket): void {
    try {
      this.link?.send(packet);
    } catch {
      // The packet also goes over the other channels.
    }
  }

  close(): void {
    this.link?.close();
    this.link = null;
    this.isStarted = false;
    this.appliedSignal = '';
  }

  private async connect(
    roomId: string,
    role: MultiplayerRole,
    negotiate: (link: PeerLink) => Promise<string | null>
  ): Promise<void> {
    if (this.isStarted || !this.peerLinks.isSupported()) return;
    this.isStarted = true;
    try {
      const link = this.peerLinks.create(this.events);
      this.link = link;
      const signal = await negotiate(link);
      // The player may have left the room meanwhile.
      if (signal && this.link === link) await this.rooms.postSignal(roomId, role, signal);
    } catch {
      // The match goes on through the server.
    }
  }

  private async accept(signal: string): Promise<void> {
    try {
      await this.link?.acceptAnswer(signal);
    } catch {
      // A repeated or broken answer: the match goes on through the server.
    }
  }
}
