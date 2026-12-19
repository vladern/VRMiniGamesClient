import type { TabChannel } from '../../domain/ports/tab-channels.port';
import type { MatchPacket } from '../../domain/room/match.types';

/** Posts to a channel that may be missing or closed; tells whether it worked. */
export function post(channel: TabChannel | null, packet: MatchPacket): boolean {
  if (!channel) return false;
  try {
    channel.post(packet);
    return true;
  } catch {
    return false;
  }
}
