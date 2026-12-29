import { describe, expect, it, vi } from 'vitest';
import type { RoomRepository } from '../../../../../../shared/domain/ports/room-repository.port';
import type { MatchRoom } from '../../../../../../shared/domain/room/room.types';
import { ServerRejectedError } from '../../../../../../shared/domain/server-rejected.error';
import type { PartyLine } from '../../domain/ports/film-rooms.port';
import { ServerFilmRooms } from './server-film-rooms';
import type { NewLine } from './server-film-rooms.types';

/** A server with its rooms in memory. */
function server() {
  const rooms = new Map<string, MatchRoom>();
  let count = 0;
  const change = (id: string, part: Partial<MatchRoom>): MatchRoom => {
    const room = rooms.get(id);
    if (!room) throw new ServerRejectedError('Room not found');
    rooms.set(id, { ...room, ...part });
    return rooms.get(id)!;
  };
  const repository: RoomRepository = {
    create: async (gameId, hostName) => {
      const room = { id: `ROOM-${++count}`, gameId, hostName, guestName: null, status: 'WAITING', hostScore: 0, guestScore: 0, createdAt: '' };
      rooms.set(room.id, room);
      return room;
    },
    join: async (id, guestName) => change(id, { guestName }),
    find: async (id) => rooms.get(id) ?? null,
    syncState: async (id) => change(id, {}),
    postSignal: async (id, role, signal) => change(id, { [role === 'host' ? 'hostSignal' : 'guestSignal']: signal }),
    close: async (id) => void rooms.delete(id),
  };
  return { rooms, repository };
}

/** Connections that open when each side has the words of the other. */
function lines() {
  const waiting = new Map<string, () => void>();
  let count = 0;
  return (): NewLine => {
    const name = `line-${++count}`;
    let open = (): void => undefined;
    const opened = new Promise<void>((resolve) => (open = resolve));
    return {
      onTalk: () => undefined, onParcel: () => undefined, onClose: () => undefined,
      say: vi.fn(), sendParcel: vi.fn(), drained: () => Promise.resolve(), close: vi.fn(), listen: vi.fn(),
      opened,
      offer: async () => name,
      answer: async () => (waiting.set(name, open), name),
      accept: async (answer) => (waiting.get(answer)!(), open()),
    };
  };
}

const quick = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms > 5000 ? 300 : 1));

describe('ServerFilmRooms', () => {
  it('lets several people in with the same code, also when they come at once', async () => {
    const { repository } = server();
    const rooms = new ServerFilmRooms(repository, lines(), quick);
    const arrivals: PartyLine[] = [];
    let code = '';
    const door = await rooms.open({ onCode: (given) => (code = given), onArrival: (line) => arrivals.push(line), hasRoom: (coming) => arrivals.length + coming < 3 });
    await Promise.all([rooms.join(code.replace('ROOM-', '')), rooms.join(code)]);
    await rooms.join(code);
    await vi.waitFor(() => expect(arrivals).toHaveLength(3));
    await expect(rooms.join(code)).rejects.toThrow('full');
    door.close();
  });

  it('opens the room again if the server forgets it, and closes it at the end', async () => {
    const { repository, rooms: kept } = server();
    const codes: string[] = [];
    const door = await new ServerFilmRooms(repository, lines(), quick).open({ onCode: (code) => codes.push(code), onArrival: () => undefined, hasRoom: () => true });
    kept.clear();
    await vi.waitFor(() => expect(codes).toEqual(['ROOM-1', 'ROOM-2']));
    door.close();
    await vi.waitFor(() => expect(kept.size).toBe(0));
  });

  it('says what is wrong with a code', async () => {
    const { repository } = server();
    const rooms = new ServerFilmRooms(repository, lines(), quick);
    await expect(rooms.join(' ')).rejects.toThrow('Type the code');
    await expect(rooms.join('XXXX')).rejects.toThrow('no room with that code');
    const { id } = await repository.create('volt-bow', 'Host');
    await expect(rooms.join(id)).rejects.toThrow('another game');
  });
});
