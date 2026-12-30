import type { PongMode } from '../domain/pong.types';
import type { MatchNames, RoomStatus } from './volley-texts.types';

export function winnerHeading(
  winner: 'P1' | 'P2' | null,
  mode: PongMode,
  view: 'vr' | '2d',
  names: MatchNames
): string {
  if (!winner) return '';
  if (names.role()) {
    // On the 3D table everyone is P1 on their own side; on the flat court the host is P1.
    const [p1, p2] =
      view === 'vr'
        ? [names.localName(), names.opponentName()]
        : [names.hostName() || 'Host', names.guestName() || 'Guest'];
    return `${winner === 'P1' ? p1 : p2} Wins!`;
  }
  if (winner === 'P1') return 'Player 1 Wins!';
  return mode === 'ai' ? 'AI Wins!' : 'Player 2 Wins!';
}

/** Title of the panel inside the scene while the room waits. */
export function roomHeading(room: RoomStatus): string {
  return room.roomExpired() ? 'ROOM EXPIRED' : 'WAITING FOR OPPONENT';
}

export function roomHint(room: RoomStatus): string {
  return room.roomExpired() ? 'Exit VR to create a new room' : `Room ${room.roomId() ?? ''} · share the code to play`;
}
