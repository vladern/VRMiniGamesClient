import { describe, expect, it } from 'vitest';
import type { GameInfo, MatchRoom, ScoreEntry } from '../../../../../legacy/models';
import {
  WAITING_ROOM_TTL_MS,
  authErrorMessage,
  bestScoreFor,
  filterGamesByDevice,
  findMeta,
  formatScore,
  isNamedPlayer,
  isOwnRoom,
  playTarget,
  roomErrorMessage,
  roomGameFor,
  roomTarget,
  shortRoomCode,
  showEmptySpot,
  visibleRooms,
} from './hub-rules';

const game = (id: string) => ({ id, slug: id, title: id }) as GameInfo;
const room = (id: string, hostName: string, status: string, gameId = 'cyber-pong') =>
  ({ id, hostName, status, gameId, guestName: null }) as MatchRoom;
const score = (playerName: string, value: number) => ({ id: playerName + value, playerName, score: value }) as ScoreEntry;

describe('hub catalog lookups', () => {
  it('lists the modes each game supports', () => {
    const modes = (id: string) => findMeta(id)?.modes.map((m) => m.id);
    expect(modes('neon-tetris')).toEqual(['solo', 'online']);
    expect(modes('cyber-pong')).toEqual(['solo', 'online', 'local']);
    expect(modes('a-blast')).toEqual(['solo']);
    expect(findMeta('nope')).toBeUndefined();
  });

  it('filters by device and drops games without a page', () => {
    const games = ['neon-tetris', 'cyber-pong', 'a-blast', 'mystery'].map(game);
    const ids = (f: 'all' | 'vr' | 'mobile') => filterGamesByDevice(games, f).map((g) => g.id);
    expect(ids('all')).toEqual(['neon-tetris', 'cyber-pong', 'a-blast']);
    expect(ids('vr')).toEqual(['neon-tetris', 'cyber-pong', 'a-blast']);
    expect(ids('mobile')).toEqual(['neon-tetris', 'cyber-pong']);
  });

  it('falls back to Cyber Volley when the featured game has no rooms', () => {
    expect(roomGameFor('neon-tetris')).toBe('neon-tetris');
    expect(roomGameFor('cyber-pong')).toBe('cyber-pong');
    expect(roomGameFor('a-blast')).toBe('cyber-pong');
  });
});

describe('navigation targets', () => {
  it('only passes query params the game pages read', () => {
    expect(playTarget('neon-tetris', 'solo')).toEqual({ path: '/play/blocks', queryParams: {} });
    expect(playTarget('cyber-pong', 'solo')).toEqual({ path: '/play/volley', queryParams: {} });
    expect(playTarget('cyber-pong', 'local')).toEqual({ path: '/play/volley', queryParams: { mode: '2p' } });
    expect(playTarget('a-blast', 'solo')).toEqual({ path: '/play/a-blast', queryParams: {} });
  });

  it('keeps the room query params identical to the previous hub', () => {
    expect(roomTarget({ id: 'ROOM-AB12', gameId: 'neon-tetris' }, 'host')).toEqual({
      path: '/play/blocks',
      queryParams: { room: 'ROOM-AB12', role: 'host' },
    });
    expect(roomTarget({ id: 'ROOM-AB12', gameId: 'cyber-pong' }, 'guest')).toEqual({
      path: '/play/volley',
      queryParams: { room: 'ROOM-AB12', role: 'guest', mode: '2p' },
    });
  });
});

describe('rooms', () => {
  it('recognises own rooms by host name', () => {
    expect(isOwnRoom(room('ROOM-1', 'Vlad', 'WAITING'), 'Vlad')).toBe(true);
    expect(isOwnRoom(room('ROOM-1', 'Vlad', 'WAITING'), 'Neo')).toBe(false);
  });

  it('shows waiting rooms plus own matches in progress', () => {
    const rooms = [
      room('ROOM-1', 'Neo', 'WAITING'),
      room('ROOM-2', 'Neo', 'PLAYING'),
      room('ROOM-3', 'Vlad', 'PLAYING'),
      room('ROOM-4', 'Vlad', 'FINISHED'),
    ];
    expect(visibleRooms(rooms, 'Vlad').map((r) => r.id)).toEqual(['ROOM-1', 'ROOM-3']);
  });

  it('hides waiting rooms past the limit, measured from the last update', () => {
    const now = Date.parse('2026-01-01T12:00:00.000Z');
    const aged = (id: string, createdMsAgo: number, updatedMsAgo?: number): MatchRoom => ({
      ...room(id, 'Neo', 'WAITING'),
      createdAt: new Date(now - createdMsAgo).toISOString(),
      updatedAt: updatedMsAgo === undefined ? undefined : new Date(now - updatedMsAgo).toISOString(),
    });
    const rooms = [
      aged('ROOM-LIMIT', WAITING_ROOM_TTL_MS),
      aged('ROOM-OLD', WAITING_ROOM_TTL_MS + 1),
      aged('ROOM-TOUCHED', WAITING_ROOM_TTL_MS * 3, 1000),
      aged('ROOM-SILENT', WAITING_ROOM_TTL_MS * 3, WAITING_ROOM_TTL_MS + 1),
    ];
    expect(visibleRooms(rooms, 'Vlad', now).map((r) => r.id)).toEqual(['ROOM-LIMIT', 'ROOM-TOUCHED']);
  });

  it('shortens shareable codes but keeps local ones joinable', () => {
    expect(shortRoomCode('ROOM-AB12')).toBe('AB12');
    expect(shortRoomCode(' ab12 ')).toBe('AB12');
    expect(shortRoomCode('LOCAL-XY99')).toBe('LOCAL-XY99');
  });

  it('turns room errors into next steps', () => {
    const msg = (raw: string | null, offline = false) => roomErrorMessage(raw, 'room-ab12', offline);
    expect(msg('Room ROOM-AB12 is already full')).toBe('Room AB12 is full. Ask your friend for a new code.');
    expect(msg('Room ROOM-AB12 is already finished')).toBe('Room AB12 has ended. Ask your friend for a new code.');
    expect(msg('Room not found: ROOM-AB12')).toBe("We couldn't find room AB12. Check the code, or ask your friend for a new one.");
    expect(msg(null)).toBe("We couldn't find room AB12. Check the code, or ask your friend for a new one.");
    expect(msg(null, true)).toBe("You're offline, so we can't reach room AB12. Check your connection and try again.");
    expect(roomErrorMessage('Enter a room code.', '', false)).toBe('Type the code your friend sent you.');
  });
});

describe('players and scores', () => {
  it('formats scores with thousands separators', () => {
    expect(formatScore(4200)).toBe('4,200');
    expect(formatScore(7)).toBe('7');
  });

  it('tells named players from the default guest', () => {
    expect(isNamedPlayer('GuestPlayer')).toBe(false);
    expect(isNamedPlayer('  ')).toBe(false);
    expect(isNamedPlayer('NeonFox')).toBe(true);
  });

  it('finds the best score of a player, ignoring case', () => {
    const rows = [score('Neo', 900), score('vlad', 300), score('Vlad', 4200)];
    expect(bestScoreFor(rows, 'VLAD')).toBe(4200);
    expect(bestScoreFor(rows, 'nobody')).toBeNull();
    expect(bestScoreFor([], 'Vlad')).toBeNull();
  });

  it('offers an empty spot only when the board has room and the player is missing', () => {
    const rows = [score('Neo', 900), score('Vlad', 300)];
    expect(showEmptySpot(rows, 'Fox')).toBe(true);
    expect(showEmptySpot(rows, 'vlad')).toBe(false);
    expect(showEmptySpot([], 'Fox')).toBe(true);
    expect(showEmptySpot([1, 2, 3, 4, 5].map((n) => score('P' + n, n)), 'Fox')).toBe(false);
  });

  it('turns auth errors into next steps', () => {
    expect(authErrorMessage('Invalid username or password.')).toBe("That username and password don't match. Check them, or create an account.");
    expect(authErrorMessage('Username already exists.')).toBe("That username is taken. Try another one, or sign in if it's yours.");
    expect(authErrorMessage('Enter a username and password.')).toBe('Fill in both your username and your password.');
    expect(authErrorMessage('Username and password are required.')).toBe('Fill in both your username and your password.');
    expect(authErrorMessage('Server unavailable.')).toBe("We can't reach the server. Try again in a moment, or pick a name and play as a guest.");
    expect(authErrorMessage('boom')).toBe('Something went wrong. Wait a moment and try again.');
  });
});
