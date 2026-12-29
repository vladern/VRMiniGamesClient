import { Injectable, NgZone, type OnDestroy, computed, inject, signal } from '@angular/core';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { PartyGuest } from '../../application/together/party-guest';
import { PartyHost } from '../../application/together/party-host';
import type { GuestFilm } from '../../application/together/party.types';
import type { RoomDoor } from '../../domain/ports/film-rooms.port';
import type { NamedCaptions, Person } from '../../domain/together/together.types';
import type { FilmSource } from '../player/film/film.types';
import type { Companion } from '../player/film/together.types';
import { FILM_ROOMS } from '../tokens';

/** The host sends the whole film to each one, so its connection sets the limit. */
const MOST_GUESTS = 3;

/** The room in which several people watch the same film. */
@Injectable()
export class WatchParty implements OnDestroy {
  /** So that the others don't wait for a page that isn't there. */
  private readonly onPageHide = (): void => this.leave();
  private readonly rooms = inject(FILM_ROOMS);
  private readonly arcade = inject(ArcadeState);
  private readonly zone = inject(NgZone);
  /** This side of the room, or null outside of one. */
  readonly companion = signal<Companion | null>(null);
  readonly role = computed(() => this.companion()?.role ?? null);
  readonly code = signal('');
  readonly people = signal<readonly Person[]>([]);
  /** Of everybody, for a guest. */
  readonly names = signal<readonly string[]>([]);
  /** How much of the film has arrived, for a guest. */
  readonly share = signal(0);
  /** The film the host shares, for a guest. */
  readonly film = signal<GuestFilm | null>(null);
  /** Why the film of the host can't be shared. */
  readonly notice = signal('');
  readonly isBusy = signal(false);
  readonly problem = signal('');
  private door: RoomDoor | null = null;
  /** Goes up when leaving, to tell what was asked before. */
  private stay = 0;

  constructor() {
    window.addEventListener('pagehide', this.onPageHide);
  }

  ngOnDestroy(): void {
    window.removeEventListener('pagehide', this.onPageHide);
    this.leave();
  }

  /** Opens a room for others to come in. */
  async open(): Promise<void> {
    await this.enter(async (isStill) => {
      const host = new PartyHost(this.arcade.playerHandle(), () => isStill() && this.people.set(host.people.map(({ name, isReady, share }) => ({ name, isReady, share }))));
      const door = await this.rooms.open({
        onCode: (code) => isStill() && this.code.set(code.replace(/^ROOM-/, '')),
        onArrival: (line) => (isStill() ? host.add(line) : line.close()),
        hasRoom: (coming) => host.size + coming < MOST_GUESTS,
      });
      if (!isStill()) {
        door.close();
        return;
      }
      this.door = door;
      this.companion.set(host);
    });
  }

  /** Comes into the room of somebody else. */
  async join(code: string): Promise<void> {
    await this.enter(async (isStill) => {
      const line = await this.rooms.join(code);
      if (!isStill()) {
        line.close();
        return;
      }
      const guest = new PartyGuest(line, this.arcade.playerHandle(), () => {
        if (!isStill()) return;
        this.names.set(guest.names);
        this.share.set(guest.share);
      }, (film) => isStill() && this.film.set(film));
      line.onClose = () => {
        if (!isStill()) return;
        this.leave();
        this.problem.set('The room was closed, or the connection was lost.');
      };
      this.code.set(code.trim().toUpperCase().replace(/^ROOM-/, ''));
      this.companion.set(guest);
    });
  }

  /** The host puts a film on for everybody, or takes it away. */
  show(source: FilmSource | null, captions: readonly NamedCaptions[] = [], mapRoom = 0): void {
    const host = this.companion();
    if (host?.role !== 'host') return;
    const shared = source?.kind === 'video' ? source.shared : undefined;
    this.notice.set(source && !shared ? "The others can't see this one: only videos from this device can be shared for now." : '');
    if (!source || !shared) {
      host.show(null);
      return;
    }
    const { id, title, layout } = source;
    host.show({ id, title, layout, mapRoom, from: shared === 'demo' ? 'demo' : 'file', data: shared === 'demo' ? null : shared, captions: captions.map(({ name, captions: lines }) => ({ name, captions: lines })) });
  }

  leave(): void {
    this.stay++;
    const companion = this.companion();
    this.door?.close();
    this.door = null;
    this.companion.set(null);
    companion?.close();
    this.film.set(null);
    this.people.set([]);
    this.names.set([]);
    this.share.set(0);
    this.code.set('');
    this.notice.set('');
  }

  private async enter(work: (isStill: () => boolean) => Promise<void>): Promise<void> {
    if (this.isBusy()) return;
    this.leave();
    const { stay } = this;
    this.problem.set('');
    this.isBusy.set(true);
    try {
      await this.zone.runOutsideAngular(() => work(() => stay === this.stay));
    } catch (error) {
      this.problem.set(error instanceof Error ? error.message : String(error));
    } finally {
      this.isBusy.set(false);
    }
  }
}
