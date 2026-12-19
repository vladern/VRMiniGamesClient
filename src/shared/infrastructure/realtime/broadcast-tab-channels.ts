import type { TabChannel, TabChannels } from '../../domain/ports/tab-channels.port';
import type { MatchPacket } from '../../domain/room/match.types';

export class BroadcastTabChannels implements TabChannels {
  open(roomId: string, onPacket: (packet: MatchPacket) => void): TabChannel | null {
    if (typeof BroadcastChannel === 'undefined') return null;
    try {
      const channel = new BroadcastChannel(`vrmg-room-${roomId}`);
      channel.onmessage = (ev: MessageEvent<MatchPacket>) => {
        if (ev.data) onPacket(ev.data);
      };
      return {
        post: (packet) => channel.postMessage(packet),
        close: () => channel.close(),
      };
    } catch {
      return null;
    }
  }
}
