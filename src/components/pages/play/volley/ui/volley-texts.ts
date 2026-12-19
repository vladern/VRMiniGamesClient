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

/** Title of the panel inside the scene, where the page overlays can't be seen. */
export function panelHeading(room: RoomStatus, winnerText: string): string {
  if (room.roomExpired()) return 'ROOM EXPIRED';
  if (room.status() === 'waiting') return 'WAITING FOR OPPONENT';
  return winnerText ? winnerText.toUpperCase() : 'PAUSED';
}

/** What the player can do from that panel, with controllers or with the keyboard. */
export function panelHint(room: RoomStatus, finalScore: string | null, headset: boolean): string {
  if (room.roomExpired()) return headset ? 'Exit VR to create a new room' : 'Press Esc to create a new room';
  if (room.status() === 'waiting') return `Room ${room.roomId() ?? ''} · share the code to play`;
  if (finalScore !== null) return `${finalScore}  ·  ${headset ? 'Trigger or A / X: play again' : 'R: play again'}`;
  return headset ? 'A / X: resume  ·  B / Y: reset  ·  Grip: table height' : 'Space: resume  ·  R: reset';
}
