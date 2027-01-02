import { Injectable, computed, inject, signal } from '@angular/core';
import type { GuestFilm } from '../../application/together/party.types';
import type { HatName, PersonName } from '../../domain/company/company.types';
import type { PictureSettings } from '../../domain/film/picture-settings.types';
import type { FrameLayout } from '../../domain/film/frame-layout.types';
import type { LibraryItem } from '../../domain/library/library.types';
import type { PlayableFilm } from '../../domain/ports/media-server.port';
import { decodeText } from '../../domain/captions/decode-text';
import { parseCaptions } from '../../domain/captions/parse-captions';
import type { WatchedEntry } from '../../domain/ports/watched-films.port';
import type { QualityChoice } from '../../domain/quality/quality.types';
import { deviceFilmId } from '../../domain/watched/device-film-id';
import { resumePoint } from '../../domain/watched/resume-point';
import { KEPT_DEPTH, PREFERENCES, WATCHED_FILMS } from '../tokens';
import type { FilmSource } from '../player/film/film.types';
import { DEFAULT_PREFERENCES } from './default-preferences';
import type { FilmFile } from './film-file.types';
import { libraryFilm } from './library-film';
import { openFilmFile } from './open-film-file';
import { roomFilm } from './room-film';
import type { CaptionTrack } from './relieve-session.types';

/** What fits on the button of the headset. */
const NAME_LENGTH = 16;
const CAPTIONS = /\.(srt|vtt)$/i;

/** What the screens of the cinema share: the film that is open and how the viewer likes to see it. */
@Injectable()
export class RelieveSession {
  private readonly preferences = inject(PREFERENCES);
  private readonly watchedFilms = inject(WATCHED_FILMS);
  private readonly keptDepth = inject(KEPT_DEPTH);
  private readonly saved = this.preferences.load();

  readonly source = signal<FilmSource | null>(null);
  readonly tracks = signal<CaptionTrack[]>([]);
  /** Position in `tracks`, or -1 for none. */
  readonly track = signal(-1);
  readonly picture = signal<PictureSettings>({ ...DEFAULT_PREFERENCES.picture, ...this.saved.picture });
  readonly quality = signal<QualityChoice>(this.saved.quality ?? DEFAULT_PREFERENCES.quality);
  readonly bestScore = signal(this.saved.bestScore ?? DEFAULT_PREFERENCES.bestScore);
  readonly person = signal<PersonName | null>(this.saved.person ?? DEFAULT_PREFERENCES.person);
  readonly hat = signal<HatName>(this.saved.hat ?? DEFAULT_PREFERENCES.hat);
  readonly watched = signal<WatchedEntry[]>([]);
  readonly isOpening = signal(false);
  /** What went wrong, in words the viewer can act on. */
  readonly problem = signal('');
  /** Something to know about the film that doesn't stop it. */
  readonly notice = signal('');
  /** The film that is on turned out to be 3D already. */
  readonly foundLayout = signal<FrameLayout | null>(null);
  readonly layout = computed(() => this.foundLayout() ?? this.source()?.layout ?? 'mono');
  readonly captions = computed(() => this.tracks()[this.track()]?.captions ?? []);
  /** For the panel of the headset: empty if there is nothing to choose. */
  readonly captionsName = computed(() => (this.tracks().length === 0 ? '' : (this.tracks()[this.track()]?.name.slice(0, NAME_LENGTH).trimEnd() ?? 'Subtitles off')));
  /** The ones to put on again after taking them off. */
  private lastTrack = 0;
  private handle: FileSystemFileHandle | null = null;
  private closeFile: () => void = () => undefined;

  async refreshWatched(): Promise<void> {
    this.watched.set(await this.watchedFilms.list());
  }

  /** Opens the first film or photo among the files, with the subtitles that come along. */
  async openFiles(files: readonly FilmFile[]): Promise<boolean> {
    const film = files.find(({ file }) => !CAPTIONS.test(file.name));
    const captions = files.filter(({ file }) => CAPTIONS.test(file.name));
    if (!film) {
      this.problem.set(captions.length ? 'Open the video first, and then its subtitles.' : '');
      return false;
    }
    this.problem.set('');
    this.isOpening.set(true);
    try {
      const known = (await this.watchedFilms.list()).find((entry) => entry.film.id === deviceFilmId(film.file))?.film;
      const { source, silentAudio, close } = await openFilmFile(film.file, known ? resumePoint(known.position, known.duration) : 0);
      this.show(source, close);
      this.handle = film.handle;
      if (silentAudio) this.notice.set(`The sound of this file is ${silentAudio}, which browsers can't play. Jellyfin can convert it while you watch.`);
      for (const { file } of captions) await this.addCaptions(file);
      return true;
    } catch (error) {
      this.problem.set(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      this.isOpening.set(false);
    }
  }

  /** Puts on a film of the server, with its subtitles. */
  async openLibraryFilm(item: LibraryItem, film: PlayableFilm): Promise<void> {
    this.show(libraryFilm(item, film));
    const source = this.source();
    const texts = await Promise.allSettled(film.captions.map(async ({ name, url }) => ({ name, captions: parseCaptions(await (await fetch(url)).text()) })));
    if (this.source()?.id !== source?.id) return;
    const names = texts.map((text) => (text.status === 'fulfilled' && text.value.captions.length > 0 ? text.value : null));
    const tracks = names.filter((text) => text !== null);
    this.tracks.set(tracks);
    const chosen = names[film.chosen];
    this.track.set(chosen ? tracks.indexOf(chosen) : -1);
  }

  /** Puts on the film of a room, with its subtitles. */
  openRoomFilm(film: GuestFilm): void {
    const { source, close } = roomFilm(film);
    this.show(source, close);
    this.tracks.set(film.captions);
    this.track.set(film.captions.length > 0 ? 0 : -1);
  }

  /** Puts a film on, in place of the one there was. */
  show(source: FilmSource, close: () => void = () => undefined): void {
    this.close();
    this.closeFile = close;
    this.source.set(source);
  }

  async addCaptions(file: File): Promise<void> {
    const captions = parseCaptions(decodeText(await file.arrayBuffer()));
    if (captions.length === 0) {
      this.notice.set(`There are no subtitles in “${file.name}”. They have to be SRT or VTT.`);
      return;
    }
    this.tracks.update((tracks) => [...tracks, { name: file.name, captions }]);
    this.track.set(this.tracks().length - 1);
  }

  /** From one to the next, and none after the last. */
  nextTrack(): void {
    this.track.update((track) => (track + 1 < this.tracks().length ? track + 1 : -1));
  }

  /** Without them, or with the last ones again. */
  toggleCaptions(): void {
    const track = this.track();
    if (track >= 0) this.lastTrack = track;
    this.track.set(track >= 0 ? -1 : Math.min(this.lastTrack, this.tracks().length - 1));
  }

  setPicture(change: Partial<PictureSettings>): void {
    this.picture.update((picture) => ({ ...picture, ...change }));
    this.keepPreferences();
  }

  setQuality(quality: QualityChoice): void {
    this.quality.set(quality);
    this.keepPreferences();
  }

  setPerson(person: PersonName): void {
    this.person.set(person);
    this.keepPreferences();
  }

  setHat(hat: HatName): void {
    this.hat.set(hat);
    this.keepPreferences();
  }

  keepScore(points: number): void {
    this.bestScore.set(points);
    this.keepPreferences();
  }

  /** The viewer knows better whether the file is 3D already. `position` is where the film goes on. */
  setLayout(layout: FrameLayout, position: number): void {
    this.foundLayout.set(null);
    this.source.update((source) => source && (source.kind === 'video' ? { ...source, layout, bars: undefined, isUnseen: false, start: position } : { ...source, layout }));
  }

  /** The pictures of the film told what the server didn't know. */
  findLayout(layout: FrameLayout): void {
    this.foundLayout.set(layout);
    this.notice.set('This film is already in 3D, so you see its own.');
  }

  /** Remembers where the film was left, or forgets it when it was over. */
  async remember(position: number, duration: number, picture: Promise<Blob | null>, isPaused: boolean): Promise<void> {
    const source = this.source();
    const { handle } = this;
    if (source?.kind === 'video') source.report?.('progress', position, isPaused);
    if (source?.kind !== 'video' || !source.id.startsWith('device:')) return;
    if (!resumePoint(position, duration)) {
      if (position > 0) await this.watchedFilms.remove(source.id);
      return;
    }
    const film = { id: source.id, title: source.title, position, duration, at: Date.now() };
    // In the headset there is no picture to take, so the last one stays.
    const known = this.watched().find((entry) => entry.film.id === film.id);
    const entry = { film, picture: (await picture) ?? known?.picture ?? null, handle };
    await this.watchedFilms.save(entry);
    this.watched.update((entries) => [entry, ...entries.filter((other) => other.film.id !== film.id)]);
  }

  async forget(id: string): Promise<void> {
    await Promise.all([this.watchedFilms.remove(id), this.keptDepth.forget(id)]);
    await this.refreshWatched();
  }

  close(): void {
    this.source.set(null);
    this.foundLayout.set(null);
    this.tracks.set([]);
    this.track.set(-1);
    this.lastTrack = 0;
    this.notice.set('');
    this.handle = null;
    this.closeFile();
    this.closeFile = () => undefined;
  }

  private keepPreferences(): void {
    this.preferences.save({ picture: this.picture(), quality: this.quality(), bestScore: this.bestScore(), person: this.person(), hat: this.hat() });
  }
}
