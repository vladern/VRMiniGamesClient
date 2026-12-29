import { ChangeDetectionStrategy, Component, ElementRef, type OnDestroy, type OnInit, computed, inject, output, viewChild } from '@angular/core';
import type { WatchedEntry } from '../../domain/ports/watched-films.port';
import { timeLeft } from '../../domain/watched/time-left';
import { PerformancePanelComponent } from '../performance-panel/performance-panel.component';
import type { FilePickers, FilmFile, PermissionHandle } from '../session/film-file.types';
import { isLightDevice } from '../session/is-light-device';
import { RelieveSession } from '../session/relieve-session';
import { DemoSceneComponent } from './demo-scene.component';
import type { WatchedCard } from './watched-card.types';

/** First screen: open a file with one tap, or go on with a film left halfway. */
@Component({
  selector: 'vrmg-relieve-home',
  imports: [DemoSceneComponent, PerformancePanelComponent],
  templateUrl: './home-screen.component.html',
  styleUrl: './home-screen.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeScreenComponent implements OnInit, OnDestroy {
  protected readonly session = inject(RelieveSession);
  readonly opened = output<void>();
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');
  private urls: string[] = [];

  protected readonly cards = computed<WatchedCard[]>(() => {
    this.forgetPictures();
    return this.session.watched().map((entry) => this.card(entry));
  });

  ngOnInit(): void {
    this.session.close();
    void this.session.refreshWatched();
  }

  ngOnDestroy(): void {
    this.forgetPictures();
  }

  protected async pick(): Promise<void> {
    const { showOpenFilePicker } = window as FilePickers;
    // On a computer this one lets the film be opened again another day. Headsets and phones are better served by their own picker.
    if (!showOpenFilePicker || isLightDevice() || navigator.webdriver) {
      this.picker().nativeElement.click();
      return;
    }
    const handles = await showOpenFilePicker({ multiple: true }).catch(() => []);
    await this.open(await Promise.all(handles.map(async (handle) => ({ handle, file: await handle.getFile() }))));
  }

  protected async onFiles({ target }: Event): Promise<void> {
    const input = target as HTMLInputElement;
    const files = Array.from(input.files ?? [], (file) => ({ file, handle: null }));
    // Otherwise picking the same file again would change nothing.
    input.value = '';
    await this.open(files);
  }

  protected async resume({ id, title }: WatchedCard): Promise<void> {
    const handle = this.session.watched().find(({ film }) => film.id === id)?.handle as (FileSystemFileHandle & PermissionHandle) | null | undefined;
    if (handle && (await handle.requestPermission?.({ mode: 'read' })) !== 'denied') {
      const file = await handle.getFile().catch(() => null);
      if (file) return this.open([{ file, handle }]);
    }
    this.session.problem.set(`Pick “${title}” again and it goes on where you left it.`);
    this.picker().nativeElement.click();
  }

  private async open(files: FilmFile[]): Promise<void> {
    if (files.length && (await this.session.openFiles(files))) this.opened.emit();
  }

  private card({ film, picture }: WatchedEntry): WatchedCard {
    const url = picture ? URL.createObjectURL(picture) : '';
    if (url) this.urls.push(url);
    return {
      id: film.id,
      title: film.title,
      picture: url,
      share: film.position / film.duration,
      detail: `${film.origin === 'jellyfin' ? 'Jellyfin' : 'On this device'} · ${timeLeft(film.position, film.duration)}`,
    };
  }

  private forgetPictures(): void {
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls = [];
  }
}
