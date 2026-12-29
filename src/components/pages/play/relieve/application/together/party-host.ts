import type { PartyLine } from '../../domain/ports/film-rooms.port';
import { VOICE_SLOTS, voiceSlot } from '../../domain/company/voice-slot';
import type { Voice } from '../../domain/company/company.types';
import type { DepthNote, HostPace, Pace, Parcel, Person, Talk, Wish } from '../../domain/together/together.types';
import { Company } from './company';
import { GuestFeed } from './guest-feed';
import type { FilmFile, HostFilm } from './party.types';

const NOTHING: Uint8Array<ArrayBuffer> = new Uint8Array(0);
const TELL_EVERY_MS = 1000;
/** Guests say something every two seconds. After this long, the headset is off or the connection lost, and nobody waits for them. */
const SILENT_MS = 7000;
/** Seconds of difference with what the others expect that count as a jump. */
const JUMP = 0.15;
const STOPPED: HostPace = { wantsPlay: false, runs: false, position: 0, preparation: null, hasDepth: false, isDone: false };

/** The side of who opened the room: gives the others the film and its depth, and sets the pace. */
export class PartyHost {
  readonly role = 'host';
  readonly company = new Company((here) => this.sayNow({ kind: 'here', who: 0, here }));
  private readonly guests = new Set<GuestFeed>();
  /** Everything about the film that somebody who arrives now has to get. */
  private news: Parcel[] = [{ header: { kind: 'film', film: null }, body: NOTHING }];
  private maps = 0;
  private film = 0;
  private file: FilmFile | null = null;
  private wishes: Wish[] = [];
  private told: Pace = { ...STOPPED, film: 0, maps: 0 };
  private toldAt = -Infinity;
  private voice: Voice | null = null;

  constructor(
    private readonly name: string,
    private readonly onChange: () => void,
  ) {}

  get people(): readonly Person[] {
    return [...this.guests].filter(({ name }) => name);
  }

  get size(): number {
    return this.guests.size;
  }

  add(line: PartyLine): void {
    const taken = new Set([...this.guests].map(({ id }) => id));
    let id = 1;
    while (taken.has(id)) id++;
    const guest = new GuestFeed(line, id);
    this.guests.add(guest);
    this.connectVoices(guest);
    line.onTalk = (talk) => this.hear(guest, talk);
    line.onClose = () => {
      guest.stop();
      this.guests.delete(guest);
      for (const other of this.guests) other.line.setVoice(voiceSlot(guest.id, other.id), null);
      this.introduce();
    };
    guest.feed(this.news);
    line.say({ kind: 'pace', pace: this.told });
  }

  /** Puts a film on for everybody, or takes it away. */
  show(film: HostFilm | null): void {
    this.film++;
    this.maps = 0;
    this.wishes = [];
    this.file = film?.data ? { film: this.film, data: film.data } : null;
    const body = film ? new TextEncoder().encode(JSON.stringify(film.captions)) : NOTHING;
    const about = film && { number: this.film, id: film.id, title: film.title, layout: film.layout, from: film.from, mapRoom: film.mapRoom, size: film.data?.size ?? 0, type: film.data?.type ?? '' };
    this.news = [{ header: { kind: 'film', film: about }, body }];
    for (const guest of this.guests) {
      Object.assign(guest, { isReady: false, isSkipped: false, share: 0 });
      guest.sendFile(null);
      guest.feed(this.news);
    }
    this.tell(STOPPED, performance.now());
    this.onChange();
  }

  /** `squeezed` is the map and the small copy of its frame. */
  addDepth(note: DepthNote, squeezed: Uint8Array<ArrayBuffer>): void {
    this.news.push({ header: { kind: 'depth', film: this.film, note }, body: squeezed });
    this.maps++;
    for (const guest of this.guests) void guest.wake();
  }

  /** The maps made until now are of no use any more. */
  forgetDepth(): void {
    if (this.maps === 0) return;
    this.maps = 0;
    this.news = [this.news[0], { header: { kind: 'forget', film: this.film }, body: NOTHING }];
    // Everybody has the film, or is about to.
    for (const guest of this.guests) guest.feed(this.news);
  }

  /** Whether the film can go on without leaving anybody behind. */
  get isEveryoneReady(): boolean {
    return this.late.length === 0;
  }

  /** Doesn't wait for those who aren't ready. They join in when they are. */
  goOn(): void {
    for (const guest of this.guests) guest.isSkipped = !guest.isReady;
  }

  /** What the others pressed since the last time. */
  takeWishes(): Wish[] {
    const { wishes } = this;
    if (wishes.length > 0) this.wishes = [];
    return wishes;
  }

  /** Called on every frame: the others only hear about it when something changes, and once in a while. */
  tell(pace: HostPace, now: number): void {
    const { told, film, maps } = this;
    const since = now - this.toldAt;
    const expected = told.position + (told.runs ? since / 1000 : 0);
    const isSame =
      told.film === film && told.wantsPlay === pace.wantsPlay && told.runs === pace.runs && told.hasDepth === pace.hasDepth && told.isDone === pace.isDone &&
      (told.preparation === null) === (pace.preparation === null) && Math.abs(expected - pace.position) < JUMP;
    if (isSame && since < TELL_EVERY_MS) return;
    this.toldAt = now;
    this.told = { ...pace, film, maps };
    this.say({ kind: 'pace', pace: this.told });
  }

  /** Who the film waits for. */
  get words(): string {
    const { late } = this;
    if (late.length === 0) return '';
    return `Waiting for ${late.map(({ name, share }) => `${name || 'somebody'}${share < 1 ? ` (${Math.floor(share * 100)} %)` : ''}`).join(' and ')}…`;
  }

  /** What the others hear from here, or null. */
  setVoice(voice: Voice | null): void {
    this.voice = voice;
    for (const { line } of this.guests) line.setVoice(0, voice);
  }

  close(): void {
    for (const { line } of [...this.guests]) line.close();
  }

  private get late(): GuestFeed[] {
    const now = performance.now();
    return [...this.guests].filter(({ isReady, isSkipped, heardAt }) => !isReady && !isSkipped && now - heardAt < SILENT_MS);
  }

  private hear(guest: GuestFeed, talk: Talk): void {
    guest.heardAt = performance.now();
    switch (talk.kind) {
      case 'hello':
        guest.name = this.freeName(talk.name.slice(0, 32) || 'Guest');
        this.introduce();
        break;
      case 'ping':
        guest.line.say({ kind: 'pong', at: talk.at });
        break;
      case 'want':
        if (talk.film === this.film) guest.sendFile(this.file);
        break;
      case 'ready':
        if (talk.film !== this.film) return;
        guest.isReady = talk.isReady;
        guest.share = talk.share;
        if (talk.isReady) guest.isSkipped = false;
        this.onChange();
        break;
      case 'here':
        this.company.hear(guest.id, talk.here);
        for (const other of this.guests) if (other !== guest) other.line.sayNow({ kind: 'here', who: guest.id, here: talk.here });
        break;
      case 'wish':
        this.wishes.push(talk.wish);
        break;
    }
  }

  /** Those without an account are all called the same. */
  private freeName(name: string): string {
    const taken = [this.name, ...this.people.map((person) => person.name)];
    let free = name;
    for (let i = 2; taken.includes(free); i++) free = `${name} ${i}`;
    return free;
  }

  private introduce(): void {
    const known = [...this.guests].filter(({ name }) => name);
    const people = [{ id: 0, name: this.name }, ...known.map(({ id, name }) => ({ id, name }))];
    for (const { id, line } of this.guests) line.say({ kind: 'people', you: id, people });
    this.company.introduce(0, people, (id) => known.find((guest) => guest.id === id)?.line.voices[0] ?? null);
    this.onChange();
  }

  /** Guests only have a connection with the host, so everybody hears each other through here. */
  private connectVoices(guest: GuestFeed): void {
    guest.line.setVoice(0, this.voice);
    for (const other of this.guests) {
      if (other === guest || other.id > VOICE_SLOTS || guest.id > VOICE_SLOTS) continue;
      other.line.setVoice(voiceSlot(guest.id, other.id), guest.line.voices[0] ?? null);
      guest.line.setVoice(voiceSlot(other.id, guest.id), other.line.voices[0] ?? null);
    }
  }

  private sayNow(talk: Talk): void {
    for (const { line } of this.guests) line.sayNow(talk);
  }

  private say(talk: Talk): void {
    for (const { line } of this.guests) line.say(talk);
  }
}
