import type { Neighbour, Presence, Voice } from '../../domain/company/company.types';
import { freeSeat } from '../../domain/company/free-seat';
import { packPresence } from '../../domain/company/pack-presence';
import { BEST_SEAT } from '../../domain/room/seat-place';
import type { Seat } from '../../domain/room/seat.types';
import type { NamedPerson } from '../../domain/together/together.types';

/** In a headset people move, and on a page there is little to tell. */
const MOVING_MS = 50;
const STILL_MS = 1000;

/** Who sits in the cinema, and how each one looks. */
export class Company {
  readonly me: Presence = { seat: BEST_SEAT, head: null, hands: [null, null], grips: [0, 0], person: null, hat: 'none', hasMic: false };
  readonly others = new Map<number, Neighbour>();
  /** Which of the people in the room this is. */
  id = 0;
  /** What this one says, and how loud, from 0 to 1. */
  voice: Voice | null = null;
  loudness = 0;
  private told = '';
  private toldAt = -Infinity;

  constructor(private readonly send: (here: Presence) => void) {}

  /** Everybody in the room, and which of them is this one. */
  introduce(id: number, people: readonly NamedPerson[], voiceOf: (id: number) => Voice | null): void {
    this.id = id;
    for (const known of [...this.others.keys()]) if (!people.some((person) => person.id === known)) this.others.delete(known);
    for (const person of people) {
      if (person.id === id) continue;
      const known = this.others.get(person.id);
      const voice = voiceOf(person.id);
      if (known) Object.assign(known, { name: person.name, voice });
      else this.others.set(person.id, { name: person.name, voice, loudness: 0, here: { seat: this.seatFor(person.id), head: null, hands: [null, null], grips: [0, 0], person: null, hat: 'none', hasMic: false } });
    }
    // Whoever has just come in wants to know at once.
    this.toldAt = -Infinity;
  }

  hear(id: number, here: Presence): void {
    const other = this.others.get(id);
    if (!other) return;
    other.here = here;
    // Two on the same seat: who came first stays.
    if (id < this.id && isSame(here.seat, this.me.seat)) this.me.seat = freeSeat(this.me.seat, this.taken);
  }

  get taken(): Seat[] {
    return [...this.others.values()].map(({ here }) => here.seat);
  }

  /** Called often: the others only hear about it as often as it is worth it. */
  tell(now: number): void {
    const { me } = this;
    const key = JSON.stringify([me.seat, me.person, me.hat, me.hasMic, me.head === null]);
    if (key === this.told && now - this.toldAt < (me.head ? MOVING_MS : STILL_MS)) return;
    this.told = key;
    this.toldAt = now;
    this.send(packPresence(me));
  }

  /** Until they say where they are. */
  private seatFor(id: number): Seat {
    return freeSeat({ ...BEST_SEAT, column: BEST_SEAT.column + id }, [this.me.seat, ...this.taken]);
  }
}

const isSame = (a: Seat, b: Seat): boolean => a.row === b.row && a.column === b.column;
