import { ChangeDetectionStrategy, Component, DOCUMENT, type OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { provideRelieve } from '../composition-root';
import { HomeScreenComponent } from '../home-screen/home-screen.component';
import { JellyfinScreenComponent } from '../jellyfin-screen/jellyfin-screen.component';
import { PlayerScreenComponent } from '../player-screen/player-screen.component';
import { RoomBarComponent } from '../room-bar/room-bar.component';
import { filesDropped } from '../session/files-dropped';
import { makeInstallable } from '../session/installable';
import { RelieveSession } from '../session/relieve-session';
import { WatchParty } from '../session/watch-party';
import type { Screen } from '../session/relieve-session.types';
import { DEPTH_ESTIMATORS } from '../tokens';

/** Volt Cinema: one screen at a time. The address tells which, so the back button works as anywhere else. */
@Component({
  selector: 'vrmg-relieve-page',
  imports: [HomeScreenComponent, JellyfinScreenComponent, PlayerScreenComponent, RoomBarComponent],
  templateUrl: './relieve-page.component.html',
  styleUrl: './relieve-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideRelieve()],
  host: { '(dragover)': 'onDragOver($event)', '(dragleave)': 'onDragLeave($event)', '(drop)': 'onDrop($event)' },
})
export class RelievePageComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(RelieveSession);
  private readonly estimators = inject(DEPTH_ESTIMATORS);
  protected readonly party = inject(WatchParty);
  private readonly asked = toSignal(this.route.queryParamMap.pipe(map((params) => params.get('view') as Screen | null)));

  protected readonly isDragging = signal(false);
  /** After reloading the page there is no film to go back to. */
  protected readonly screen = computed<Screen>(() => (this.asked() === 'player' && !this.session.source() ? 'home' : (this.asked() ?? 'home')));

  private readonly removeManifest = makeInstallable(inject(DOCUMENT));
  /** The film of the room is on, for a guest. */
  private hasRoomFilm = false;

  constructor() {
    // While the viewer picks a film, the AI starts.
    void this.estimators.warm();
    // A guest watches what the host puts on, and leaves with it.
    effect(() => {
      const film = this.party.film();
      untracked(() => {
        if (!film && !this.hasRoomFilm) return;
        this.hasRoomFilm = film !== null;
        if (film) this.session.openRoomFilm(film);
        else this.session.close();
        this.go(film ? 'player' : 'home');
      });
    });
    // Going back is leaving, or the others would wait for nobody.
    let last: Screen = 'home';
    effect(() => {
      const screen = this.screen();
      if (last === 'player' && screen !== 'player' && untracked(this.party.film)) untracked(() => this.party.leave());
      // For the next film.
      if (last === 'player' && screen !== 'player') void this.estimators.warm();
      last = screen;
    });
  }

  ngOnDestroy(): void {
    this.removeManifest();
    this.session.close();
    this.estimators.cool();
  }

  /** Back to where the film came from. */
  protected leaveFilm(): void {
    this.go(this.session.source()?.id.startsWith('jellyfin:') ? 'jellyfin' : 'home');
  }

  protected go(screen: Screen): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { view: screen === 'home' ? null : screen } });
  }

  protected onDragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.isDragging.set(true);
  }

  protected onDragLeave({ relatedTarget }: DragEvent): void {
    if (!relatedTarget) this.isDragging.set(false);
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.isDragging.set(false);
    if (event.dataTransfer && (await this.session.openFiles(await filesDropped(event.dataTransfer)))) this.go('player');
  }
}
