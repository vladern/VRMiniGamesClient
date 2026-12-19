import type { PeerLinks } from '../../domain/ports/peer-links.port';
import type { TabChannels } from '../../domain/ports/tab-channels.port';
import type { Reactivity } from '../../domain/ports/reactivity.port';
import type { ArcadeState } from '../arcade-state';
import type { RoomCreator } from '../rooms/room-creator';
import type { RoomFinder } from '../rooms/room-finder';
import type { RoomJoiner } from '../rooms/room-joiner';
import type { RoomSynchronizer } from '../rooms/room-synchronizer';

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
