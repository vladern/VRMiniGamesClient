import type { PongEngine } from '../../domain/pong.engine';
import type { PongState } from '../../domain/pong.types';
import type { TablePongEngine } from '../../domain/table-pong.engine';
import type { TablePongSnapshot } from '../../domain/table-pong.types';
import type { VolleyView } from './volley-view.types';

/** The host runs the match and sends it whole, with the view it is played in: only that one is running. */
export function hostPacket(table: TablePongEngine, court: PongEngine, view: VolleyView): Record<string, unknown> {
  return { view, snap3d: table.getSnapshot(), snap2d: court.getState() };
}

/** The guest only sends its paddle, and whether it wears a headset, where only the 3D table can be seen. */
export function guestPacket(table: TablePongEngine, court: PongEngine, headset: boolean): Record<string, unknown> {
  const { p1X, p1Z } = table.getState();
  return {
    headset,
    guestX: Number(p1X.toFixed(3)),
    guestZ: Number(p1Z.toFixed(3)),
    guestY2d: Math.round(court.getState().p2Y),
  };
}

export function applyGuestPacket(packet: Record<string, unknown>, table: TablePongEngine, court: PongEngine): void {
  const { guestX, guestZ, guestY2d } = packet;
  // The guest plays from the other end: turn its paddle around into host table space.
  if (typeof guestX === 'number' && typeof guestZ === 'number') table.setOpponentPaddle(-guestX, -guestZ);
  if (typeof guestY2d === 'number') court.setP2Y(guestY2d);
}

/** Returns which of the two games the packet updated. */
export function applyHostPacket(
  packet: Record<string, unknown>,
  table: TablePongEngine,
  court: PongEngine
): { table: boolean; court: boolean } {
  const snap3d = packet['snap3d'] as TablePongSnapshot | undefined;
  const snap2d = packet['snap2d'] as PongState | undefined;
  const hasCourt = typeof snap2d?.ballX === 'number';
  if (snap3d) table.applyMirroredHostSnapshot(snap3d);
  if (snap2d && hasCourt) court.applyRemoteSnapshot(snap2d, true);
  return { table: Boolean(snap3d), court: hasCourt };
}

/** The view that a match should change to after a packet, or null to stay as it is. */
export function viewAfter(
  packet: Record<string, unknown>,
  role: 'host' | 'guest',
  view: VolleyView,
  inHeadset: boolean
): VolleyView | null {
  const wanted = role === 'host' ? packet['headset'] === true && 'vr' : packet['view'];
  if (inHeadset || wanted === view) return null;
  return wanted === 'vr' || wanted === '2d' ? wanted : null;
}
