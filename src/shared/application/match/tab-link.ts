import type { TabChannel, TabChannels } from '../../domain/ports/tab-channels.port';
import type { MatchPacket, MultiplayerRole } from '../../domain/room/match.types';
import { post } from './post-packet';

/** How long another tab has to answer before we give up on finding the host there. */
const PROBE_MS = 350;

/** Link with a rival in another tab of this browser. */
export class TabLink {
  private channel: TabChannel | null = null;

  constructor(private readonly channels: TabChannels) {}

  open(roomId: string, role: MultiplayerRole, name: string, onPacket: (packet: MatchPacket) => void): void {
    this.channel = this.channels.open(roomId, (packet) => {
      if (packet.senderRole !== role) onPacket(packet);
    });
    if (!this.send({ kind: 'join', senderRole: role, name })) this.channel = null;
  }

  /** Returns false when there is no working channel. */
  send(packet: MatchPacket): boolean {
    return post(this.channel, packet);
  }

  close(): void {
    this.channel?.close();
    this.channel = null;
  }

  /** Looks for the host of a room in the other tabs; resolves to their name. */
  findHost(roomId: string, guestName: string): Promise<string | null> {
    return new Promise((resolve) => {
      const finish = (host: string | null): void => {
        clearTimeout(timer);
        try {
          probe?.close();
        } catch {
          // It was closed already.
        }
        resolve(host);
      };
      const timer = setTimeout(() => finish(null), PROBE_MS);
      const probe = this.channels.open(roomId, ({ kind, senderRole, name }) => {
        if (senderRole === 'host' && (kind === 'join-ack' || kind === 'join')) finish(name || 'Host');
      });
      if (!post(probe, { kind: 'ping', senderRole: 'guest', name: guestName })) finish(null);
    });
  }
}
