import { describe, expect, it } from 'vitest';
import { panelHeading, panelHint, winnerHeading } from './volley-texts';
import type { MatchNames, RoomStatus } from './volley-texts.types';

const names = (role: 'host' | 'guest' | null) =>
  ({
    role: () => role,
    localName: () => 'Me',
    opponentName: () => 'Rival',
    hostName: () => 'Rival',
    guestName: () => 'Me',
  }) as unknown as MatchNames;
const room = (status: string, expired = false) =>
  ({ status: () => status, roomId: () => 'ROOM-1', roomExpired: () => expired }) as unknown as RoomStatus;

describe('volley texts', () => {
  it('names the winner of a local match', () => {
    expect(winnerHeading(null, 'ai', 'vr', names(null))).toBe('');
    expect(winnerHeading('P2', 'ai', 'vr', names(null))).toBe('AI Wins!');
    expect(winnerHeading('P2', '2p', '2d', names(null))).toBe('Player 2 Wins!');
  });

  it('knows that P1 is the local player in 3D and the host in 2D', () => {
    expect(winnerHeading('P1', '2p', 'vr', names('guest'))).toBe('Me Wins!');
    expect(winnerHeading('P1', '2p', '2d', names('guest'))).toBe('Rival Wins!');
  });

  it('explains the state inside the scene', () => {
    expect(panelHeading(room('waiting', true), '')).toBe('ROOM EXPIRED');
    expect(panelHeading(room('idle'), 'AI Wins!')).toBe('AI WINS!');
    expect(panelHint(room('waiting'), null, true)).toBe('Room ROOM-1 · share the code to play');
    expect(panelHint(room('idle'), '7 - 3', false)).toBe('7 - 3  ·  R: play again');
    expect(panelHint(room('idle'), null, false)).toBe('Space: resume  ·  R: reset');
  });
});
