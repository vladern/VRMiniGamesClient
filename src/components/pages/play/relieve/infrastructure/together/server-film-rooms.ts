import type { RoomRepository } from '../../../../../../shared/domain/ports/room-repository.port';
import { normalizeRoomCode } from '../../../../../../shared/domain/room/room';
import type { MatchRoom } from '../../../../../../shared/domain/room/room.types';
import { ServerRejectedError } from '../../../../../../shared/domain/server-rejected.error';
import type { FilmRooms, PartyLine, RoomDoor, RoomDoorEvents } from '../../domain/ports/film-rooms.port';
import type { NewLine, Signal } from './server-film-rooms.types';

const GAME = 'relieve';
/** The server has one seat for a guest. All use the same name, so it lets them all in. */
const SEAT = 'Guest';
const LOOK_EVERY_MS = 1200;
/** The server forgets rooms nobody touches for ten minutes. */
const KEEP_ALIVE_MS = 4 * 60_000;
const OPEN_LIMIT_MS = 10_000;
/** Two that answer at once get in each other's way, and one has to try again. */
const TRIES = 4;

const readSignal = (json: string | null | undefined): Signal | null => (json ? (JSON.parse(json) as Signal) : null);

/** Uses the rooms of the games only to find each other: the film and the rest go straight from one to the other. */
export class ServerFilmRooms implements FilmRooms {
  constructor(
    private readonly rooms: RoomRepository,
    private readonly newLine: () => NewLine,
    private readonly wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)),
  ) {}

  async open(events: RoomDoorEvents): Promise<RoomDoor> {
    const first = await this.create();
    events.onCode(first.id);
    let isOpen = true;
    void this.receive(first, events, () => isOpen).catch(() => undefined);
    return { close: () => (isOpen = false) };
  }

  async join(code: string): Promise<PartyLine> {
    const id = normalizeRoomCode(code);
    if (!id) throw new Error('Type the code of the room.');
    let room = await this.rooms.join(id, SEAT).catch((error: unknown) => {
      throw new Error(error instanceof ServerRejectedError ? 'There is no room with that code. Ask for a new one.' : "The server doesn't answer. Check the connection and try again.");
    });
    if (room.gameId !== GAME) throw new Error('That room is for another game.');
    let tried = '';
    for (let tries = 0; tries < TRIES; ) {
      const offer = readSignal(room.hostSignal);
      if (offer && offer.id !== tried) {
        tried = offer.id;
        tries++;
        const line = this.newLine();
        const sdp = await line.answer(offer.sdp).catch(() => null);
        if (sdp) await this.rooms.postSignal(room.id, 'guest', JSON.stringify({ id: offer.id, sdp } satisfies Signal)).catch(() => undefined);
        if (sdp && (await this.opens(line))) return line;
        line.close();
      } else {
        // The host may be about to leave a new one, or the room may be full.
        tries += 0.25;
        await this.wait(LOOK_EVERY_MS);
      }
      room = (await this.rooms.find(room.id).catch(() => room)) ?? room;
    }
    throw new Error("Couldn't connect with the room. It may be full, or one of the networks doesn't allow it.");
  }

  /** Always has an offer waiting, and makes another one when somebody takes it. */
  private async receive(room: MatchRoom, events: RoomDoorEvents, isOpen: () => boolean): Promise<void> {
    let line: NewLine | null = null;
    let offer: Signal | null = null;
    let postedAt = 0;
    let coming = 0;
    while (isOpen()) {
      if (!offer && events.hasRoom(coming)) {
        line = this.newLine();
        offer = { id: crypto.randomUUID(), sdp: await line.offer() };
        postedAt = 0;
      }
      if (offer && Date.now() - postedAt > KEEP_ALIVE_MS) {
        await this.rooms.postSignal(room.id, 'host', JSON.stringify(offer)).then(() => (postedAt = Date.now()), () => undefined);
      }
      await this.wait(LOOK_EVERY_MS);
      if (!isOpen()) break;
      if (!offer || !line) continue;
      const seen = await this.rooms.find(room.id).catch(() => undefined);
      if (seen === null) {
        // The server started again. Who is inside doesn't notice.
        const again = await this.create().catch(() => null);
        if (again) {
          room = again;
          postedAt = 0;
          events.onCode(room.id);
        }
        continue;
      }
      const answer = readSignal(seen?.guestSignal);
      if (answer?.id !== offer.id) continue;
      coming++;
      void this.letIn(line, answer.sdp, events).finally(() => coming--);
      line = null;
      offer = null;
    }
    line?.close();
    void this.rooms.close(room.id).catch(() => undefined);
  }

  private async letIn(line: NewLine, answer: string, events: RoomDoorEvents): Promise<void> {
    const isIn = await line.accept(answer).then(() => this.opens(line), () => false);
    if (!isIn) {
      line.close();
      return;
    }
    events.onArrival(line);
    line.listen();
  }

  private async create(): Promise<MatchRoom> {
    return this.rooms.create(GAME, 'Host').catch(() => {
      throw new Error("The room couldn't be opened. Check the connection and try again.");
    });
  }

  private opens(line: NewLine): Promise<boolean> {
    return Promise.race([line.opened.then(() => true, () => false), this.wait(OPEN_LIMIT_MS).then(() => false)]);
  }
}
