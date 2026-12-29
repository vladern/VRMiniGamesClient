import { describe, expect, it, vi } from 'vitest';
import type { PartyLine } from '../../domain/ports/film-rooms.port';
import { squeeze } from '../../domain/together/squeeze';
import type { Voice } from '../../domain/company/company.types';
import type { DepthNote, HostPace, Parcel, Talk } from '../../domain/together/together.types';
import { PartyGuest } from './party-guest';
import { PartyHost } from './party-host';
import type { GuestFilm, HostFilm } from './party.types';

/** Both ends of a connection. What one says, the other hears a moment later. */
function wire(): [PartyLine, PartyLine] {
  const ends: PartyLine[] = [];
  // The voice each end sends arrives at the other one.
  const voices: Voice[][] = [[], []];
  const end = (other: number): PartyLine => {
    const line: PartyLine = {
      onTalk: () => undefined,
      onParcel: () => undefined,
      onClose: () => undefined,
      say: (talk: Talk) => queueMicrotask(() => ends[other].onTalk(talk)),
      sayNow: (talk: Talk) => queueMicrotask(() => ends[other].onTalk(talk)),
      voices: voices[1 - other],
      setVoice: (slot, voice) => void (voice ? (voices[other][slot] = voice) : delete voices[other][slot]),
      sendParcel: (parcel: Parcel) => queueMicrotask(() => ends[other].onParcel(parcel)),
      drained: () => Promise.resolve(),
      close: () => {
        for (const { onClose } of ends) onClose();
      },
    };
    return line;
  };
  ends.push(end(1), end(0));
  return [ends[0], ends[1]];
}

const pace = (change: Partial<HostPace> = {}): HostPace => ({ wantsPlay: true, runs: true, position: 0, preparation: null, hasDepth: true, isDone: true, ...change });
const note = (time: number): DepthNote => ({ time, shot: null, span: { min: 0, max: 1 }, width: 2, height: 2 });
const film = (text: string): HostFilm => ({ id: text, title: text, layout: 'mono', from: 'file', mapRoom: 50, data: new Blob([text.repeat(50_000)], { type: 'video/mp4' }), captions: [{ name: 'en', captions: [] }] });
const bytes = (...values: number[]): Uint8Array<ArrayBuffer> => Uint8Array.from(values);

function party(names: string[]) {
  const host = new PartyHost('Ana', () => undefined);
  const guests = names.map((name) => {
    const films: (GuestFilm | null)[] = [];
    const [near, far] = wire();
    host.add(near);
    return { films, line: far, side: new PartyGuest(far, name, () => undefined, (arrived) => films.push(arrived)) };
  });
  return { host, guests };
}

describe('watching together', () => {
  it('gives everybody the same file, its subtitles and its depth, also to who comes later', async () => {
    const { host, guests } = party(['Leo', 'Eva']);
    host.show(film('robots'));
    host.addDepth(note(0), await squeeze(bytes(1, 2, 3, 4), bytes(9, 9, 9, 255)));
    host.addDepth(note(1), await squeeze(bytes(5, 6, 7, 8), bytes(8, 8, 8, 255)));
    const [near, far] = wire();
    const late: (GuestFilm | null)[] = [];
    host.add(near);
    const third = new PartyGuest(far, 'Max', () => undefined, (arrived) => late.push(arrived));
    host.tell(pace(), 5000);
    await vi.waitFor(() => expect(third.hasAllDepth && late.length).toBeTruthy());
    await vi.waitFor(() => expect(guests.every(({ films }) => films.at(-1))).toBe(true));
    for (const arrived of [...guests.map(({ films }) => films.at(-1)!), late.at(-1)!]) {
      expect(arrived).toMatchObject({ title: 'robots', type: 'video/mp4', captions: [{ name: 'en' }] });
      expect(await arrived.data!.text()).toBe('robots'.repeat(50_000));
    }
    for (const { depth } of [third, ...guests.map(({ side }) => side)]) {
      expect(depth.map(({ time, data }) => [time, ...data])).toEqual([[0, 1, 2, 3, 4], [1, 5, 6, 7, 8]]);
    }
    expect(third.names).toEqual(['Ana', 'Leo', 'Eva', 'Max']);
  });

  it('seats everybody apart, and shows each one how the others look', async () => {
    const { host, guests: [leo, eva] } = party(['Leo', 'Eva']);
    const all = [host, leo.side, eva.side];
    leo.side.company.me.hat = 'viking';
    leo.side.company.me.person = 'wolf';
    for (let round = 0; round < 4; round++) {
      await Promise.resolve();
      await Promise.resolve();
      for (const { company } of all) company.tell(round * 2000);
    }
    await vi.waitFor(() => expect(eva.side.company.others.get(1)).toMatchObject({ name: 'Leo', here: { hat: 'viking', person: 'wolf' } }));
    expect(new Set(all.map(({ company }) => JSON.stringify(company.me.seat))).size).toBe(3);
    for (const { company } of all) expect(company.others.size).toBe(2);
    expect(eva.side.company.others.get(1)!.here.seat).toEqual(leo.side.company.me.seat);
    leo.line.close();
    await vi.waitFor(() => expect([...eva.side.company.others.keys()]).toEqual([0]));
  });

  it('lets everybody hear each other through the host', () => {
    const [toLeo, leo] = wire();
    const [toEva, eva] = wire();
    leo.setVoice(0, { id: 'leo' });
    eva.setVoice(0, { id: 'eva' });
    const host = new PartyHost('Ana', () => undefined);
    host.setVoice({ id: 'ana' });
    host.add(toLeo);
    host.add(toEva);
    expect(leo.voices.map(({ id }) => id)).toEqual(['ana', 'eva']);
    expect(eva.voices.map(({ id }) => id)).toEqual(['ana', 'leo']);
    host.setVoice(null);
    expect(leo.voices[0]).toBeUndefined();
  });

  it('waits until everybody is ready, unless the host goes on without them', async () => {
    const { host, guests: [leo, eva] } = party(['Leo', 'Eva']);
    host.show(film('a'));
    await vi.waitFor(() => expect(leo.films.at(-1) && eva.films.at(-1)).toBeTruthy());
    expect(host.isEveryoneReady).toBe(false);
    leo.side.tell(true, 1e6);
    await Promise.resolve();
    expect(host.isEveryoneReady).toBe(false);
    expect(host.words).toBe('Waiting for Eva…');
    host.goOn();
    expect(host.isEveryoneReady).toBe(true);
    // Once ready they are waited for again.
    eva.side.tell(true, 1e6);
    await Promise.resolve();
    eva.side.tell(false, 1e6 + 10);
    await Promise.resolve();
    expect(host.isEveryoneReady).toBe(false);
    eva.line.close();
    expect(host.isEveryoneReady).toBe(true);
    expect(host.people.map(({ name }) => name)).toEqual(['Leo']);
  });

  it('tells at once when the host stops or jumps, and little while it just plays', async () => {
    const { host, guests: [leo] } = party(['Leo']);
    host.show({ ...film('demo'), from: 'demo', data: null });
    await vi.waitFor(() => expect(leo.films).toHaveLength(1));
    const heard = vi.spyOn(leo.line, 'onTalk');
    const now = performance.now() + 5000;
    for (let i = 0; i <= 90; i++) host.tell(pace({ position: i / 100 }), now + i * 10);
    host.tell(pace({ position: 40 }), now + 910);
    host.tell(pace({ position: 40, runs: false }), now + 920);
    await Promise.resolve();
    expect(heard).toHaveBeenCalledTimes(3);
    expect(leo.side.host).toMatchObject({ position: 40, runs: false });
    expect(leo.side.positionAt(performance.now() + 9000)).toBe(40);
  });

  it('passes on what a guest presses, and throws the maps away when the host does', async () => {
    const { host, guests: [leo] } = party(['Leo']);
    host.show(film('a'));
    host.addDepth(note(0), await squeeze(bytes(1, 2, 3, 4), bytes(1, 1, 1, 1)));
    await vi.waitFor(() => expect(leo.side.depth).toHaveLength(1));
    leo.side.ask({ do: 'seek', time: 30 });
    leo.side.ask({ do: 'pause' });
    await Promise.resolve();
    expect(host.takeWishes()).toEqual([{ do: 'seek', time: 30 }, { do: 'pause' }]);
    expect(host.takeWishes()).toEqual([]);
    host.forgetDepth();
    host.addDepth(note(30), await squeeze(bytes(4, 3, 2, 1), bytes(1, 1, 1, 1)));
    await vi.waitFor(() => expect(leo.side.depth.map(({ time }) => time)).toEqual([30]));
  });

  it('doesn’t wait for somebody who says nothing any more', async () => {
    const { host } = party(['Leo']);
    await Promise.resolve();
    expect(host.isEveryoneReady).toBe(false);
    const now = performance.now();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(now + 8000);
    expect(host.isEveryoneReady).toBe(true);
    clock.mockRestore();
  });

  it('tells apart those with the same name', async () => {
    const { host } = party(['Ana', 'Ana']);
    await vi.waitFor(() => expect(host.people.map(({ name }) => name)).toEqual(['Ana 2', 'Ana 3']));
  });

  it('doesn’t download the same file again, and tells when there is no film', async () => {
    const { host, guests: [leo] } = party(['Leo']);
    host.show(film('a'));
    await vi.waitFor(() => expect(leo.films.at(-1)).toBeTruthy());
    const parcels = vi.spyOn(leo.line, 'onParcel');
    host.show(film('a'));
    await vi.waitFor(() => expect(leo.films).toHaveLength(2));
    expect(parcels).toHaveBeenCalledTimes(1);
    host.show(null);
    await vi.waitFor(() => expect(leo.films.at(-1)).toBeNull());
  });
});
