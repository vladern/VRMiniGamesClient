import type { PartyLine } from '../../domain/ports/film-rooms.port';
import type { Voice } from '../../domain/company/company.types';
import { voiceSlot } from '../../domain/company/voice-slot';
import type { ArrivedDepth, NamedCaptions, Pace, Parcel, RoomFilm, Talk, Wish } from '../../domain/together/together.types';
import { unsqueeze } from '../../domain/together/squeeze';
import { Company } from './company';
import type { GuestFilm } from './party.types';

const TELL_EVERY_MS = 1000;
const PING_EVERY_MS = 2000;
/** The pieces go together into a bigger one now and then, which the browser may keep out of memory. */
const FOLD_BYTES = 8 << 20;

/** The side of who joins: gets the film and its depth, and follows the pace of the host. */
export class PartyGuest {
  readonly role = 'guest';
  readonly company = new Company((here) => this.line.sayNow({ kind: 'here', who: this.id, here }));
  /** Maps that have arrived. The list is a new one when the host throws them away. */
  depth: ArrivedDepth[] = [];
  names: string[] = [];
  /** How much of the film has arrived, from 0 to 1. */
  share = 0;
  /** Which of the people in the room this is. The host tells. */
  private id = 0;
  private film: RoomFilm | null = null;
  private captions: NamedCaptions[] = [];
  private data: Blob | null = null;
  private dataOf = '';
  private folded: Blob[] = [];
  private loose: Uint8Array<ArrayBuffer>[] = [];
  private looseBytes = 0;
  private arrived = 0;
  private pace: Pace | null = null;
  private paceAt = 0;
  /** Milliseconds a message takes to arrive. */
  private delay = 0;
  /** Goes on without the film, so that the host knows there is somebody here. */
  private readonly pinging = setInterval(() => this.ping(), PING_EVERY_MS);
  private told = { film: 0, isReady: false, share: -1 };
  private toldAt = -Infinity;
  private unpacking = Promise.resolve();

  constructor(
    private readonly line: PartyLine,
    name: string,
    private readonly onChange: () => void,
    /** A film is ready to be opened, or null when the host took it away. */
    private readonly onFilm: (film: GuestFilm | null) => void,
  ) {
    line.onTalk = (talk) => this.hear(talk);
    line.onParcel = (parcel) => this.receive(parcel);
    line.say({ kind: 'hello', name });
    this.ping();
  }

  /** What the host says about the film that is open here, or null if nothing yet. */
  get host(): Pace | null {
    return this.pace && this.film && this.pace.film === this.film.number ? this.pace : null;
  }

  /** Where the host has to be by now. */
  positionAt(now: number): number {
    const { pace, paceAt, delay } = this;
    return pace ? pace.position + (pace.runs ? Math.max(0, now - paceAt + delay) / 1000 : 0) : 0;
  }

  /** All the maps the host made are here. */
  get hasAllDepth(): boolean {
    return this.host !== null && this.host.isDone && this.depth.length >= this.host.maps;
  }

  ask(wish: Wish): void {
    this.line.say({ kind: 'wish', wish });
  }

  /** Called on every frame. */
  tell(isReady: boolean, now: number): void {
    const film = this.film?.number ?? 0;
    const { told, share } = this;
    if (told.film === film && told.isReady === isReady && now - this.toldAt < TELL_EVERY_MS) return;
    this.toldAt = now;
    this.told = { film, isReady, share };
    this.line.say({ kind: 'ready', ...this.told });
  }

  get words(): string {
    return this.host?.wantsPlay ? 'Waiting for the others…' : '';
  }

  setVoice(voice: Voice | null): void {
    this.line.setVoice(0, voice);
  }

  close(): void {
    clearInterval(this.pinging);
    this.line.close();
  }

  private ping(): void {
    this.line.say({ kind: 'ping', at: performance.now() });
  }

  private hear(talk: Talk): void {
    if (talk.kind === 'pace') {
      this.pace = talk.pace;
      this.paceAt = performance.now();
    } else if (talk.kind === 'pong') {
      const trip = (performance.now() - talk.at) / 2;
      // One message that got stuck says little about the rest.
      this.delay = this.delay === 0 ? trip : Math.min(this.delay * 1.2 + 1, trip * 0.3 + this.delay * 0.7);
    } else if (talk.kind === 'here') {
      this.company.hear(talk.who, talk.here);
    } else if (talk.kind === 'people') {
      const { you, people } = talk;
      this.id = you;
      this.names = people.map(({ name }) => name);
      this.company.introduce(you, people, (id) => this.line.voices[voiceSlot(id, you)] ?? null);
      this.onChange();
    }
  }

  private receive({ header, body }: Parcel): void {
    if (header.kind === 'film') {
      this.announce(header.film, body);
      return;
    }
    if (header.film !== this.film?.number) return;
    if (header.kind === 'piece') this.keep(body);
    else if (header.kind === 'forget') this.inOrder(() => void (this.depth = []));
    else {
      const { note } = header;
      this.inOrder(async () => {
        const [data, picture] = await unsqueeze(body, note.width * note.height);
        // The list of the film this map belongs to.
        if (header.film === this.film?.number) this.depth.push({ ...note, data, picture });
      });
    }
  }

  private announce(film: RoomFilm | null, body: Uint8Array<ArrayBuffer>): void {
    if (film && film.number === this.film?.number) return;
    this.film = film;
    this.depth = [];
    this.folded = [];
    this.loose = [];
    this.looseBytes = 0;
    this.arrived = 0;
    this.share = 0;
    if (!film) {
      this.onFilm(null);
      this.onChange();
      return;
    }
    this.captions = JSON.parse(new TextDecoder().decode(body)) as NamedCaptions[];
    if (film.from === 'demo' || (this.data && this.dataOf === film.id && this.data.size === film.size)) this.open(film.from === 'demo' ? null : this.data);
    else this.line.say({ kind: 'want', film: film.number });
    this.onChange();
  }

  private keep(piece: Uint8Array<ArrayBuffer>): void {
    const film = this.film!;
    this.loose.push(piece);
    this.looseBytes += piece.length;
    this.arrived += piece.length;
    const isWhole = this.arrived >= film.size;
    if (this.looseBytes >= FOLD_BYTES || isWhole) {
      this.folded.push(new Blob(this.loose));
      this.loose = [];
      this.looseBytes = 0;
    }
    const share = Math.floor((this.arrived / film.size) * 100) / 100;
    if (share !== this.share) {
      this.share = share;
      this.tell(false, performance.now());
      this.onChange();
    }
    if (!isWhole) return;
    this.data = new Blob(this.folded, { type: film.type });
    this.dataOf = film.id;
    this.folded = [];
    this.open(this.data);
  }

  private open(data: Blob | null): void {
    this.share = 1;
    this.onFilm({ ...this.film!, data, captions: this.captions });
  }

  private inOrder(work: () => void | Promise<void>): void {
    this.unpacking = this.unpacking.then(work).catch(() => undefined);
  }
}
