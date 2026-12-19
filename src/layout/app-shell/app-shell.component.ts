import { ViewportScroller } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { BestScoreFinder } from '../../shared/application/scores/best-score-finder';
import { ArcadeState } from '../../shared/application/arcade-state';
import { SOUND_PLAYER } from '../../shared/di/sound-player.token';
import { isNamedPlayer } from '../../shared/domain/player/player';
import { formatScore } from '../../shared/domain/score/score';
import { ProfileDialogComponent } from '../../components/shared/profile-dialog/profile-dialog.component';
import { IconComponent } from '../../components/shared/icon/icon.component';

/** Keeps anchored sections clear of the sticky top bar. */
const TOPBAR_OFFSET = 92;

@Component({
  selector: 'vrmg-app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, IconComponent, ProfileDialogComponent],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { '(document:pointerdown)': 'onDocumentPointerDown($event)' },
})
export class AppShellComponent {
  readonly sound = inject(SOUND_PLAYER);
  private readonly state = inject(ArcadeState);
  private readonly bestScoreFinder = inject(BestScoreFinder);
  private readonly router = inject(Router);
  private readonly soundMenu = viewChild.required<ElementRef<HTMLElement>>('soundMenu');
  private readonly soundButton = viewChild.required<ElementRef<HTMLElement>>('soundButton');
  private bestScoreSeq = 0;

  protected readonly links = [
    { fragment: 'games', label: 'Games' },
    { fragment: 'friends', label: 'Play with friends' },
    { fragment: 'rankings', label: 'Rankings' },
  ];
  /** Hub section named by the URL, or null away from the hub. */
  protected readonly section = signal<string | null>(null);
  private readonly onHub = computed(() => this.section() !== null);
  protected readonly soundOpen = signal(false);
  protected readonly soundOn = computed(() => this.sound.musicEnabled() || this.sound.sfxEnabled());
  protected readonly profileOpen = signal(false);
  protected readonly bestScore = signal<number | null>(null);
  protected readonly player = computed(() => {
    const user = this.state.currentUser();
    const name = (user?.username ?? this.state.playerName()).trim();
    if (!user && !isNamedPlayer(name)) return { name: 'Guest', sub: 'Pick a name', initial: '' };
    const best = this.bestScore();
    const sub = !user ? 'Guest' : best === null ? 'Signed in' : `Best ${formatScore(best)}`;
    return { name, sub, initial: name.charAt(0).toUpperCase() };
  });

  constructor() {
    inject(ViewportScroller).setOffset([0, TOPBAR_OFFSET]);
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const url = this.router.parseUrl(event.urlAfterRedirects);
      this.section.set(url.root.hasChildren() ? null : (url.fragment ?? 'games'));
    });
    effect(() => {
      const user = this.state.currentUser();
      // Re-read on every return to the hub, so a score set in a game shows up.
      if (!user || this.onHub()) void this.loadBestScore(user?.username ?? null);
    });
  }

  toggleSoundMenu(event: MouseEvent): void {
    this.soundOpen.update((open) => !open);
    this.releasePointerFocus(event);
  }

  closeSound(): void {
    if (!this.soundOpen()) return;
    this.soundOpen.set(false);
    this.soundButton().nativeElement.focus();
  }

  onSoundFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && !this.soundMenu().nativeElement.contains(next)) this.soundOpen.set(false);
  }

  onDocumentPointerDown(event: Event): void {
    if (this.soundOpen() && !this.soundMenu().nativeElement.contains(event.target as Node)) this.soundOpen.set(false);
  }

  onToggleMusic(event: MouseEvent): void {
    this.sound.toggleMusic();
    this.releasePointerFocus(event);
  }

  onToggleSfx(event: MouseEvent): void {
    this.sound.toggleSfx();
    this.releasePointerFocus(event);
  }

  openProfile(event: MouseEvent): void {
    this.releasePointerFocus(event);
    this.profileOpen.set(true);
  }

  /** Space and Enter drive the games, so a clicked button must not keep focus. Keyboard users keep theirs. */
  private releasePointerFocus(event: MouseEvent): void {
    if (event.detail > 0) (event.currentTarget as HTMLElement | null)?.blur();
  }

  private async loadBestScore(username: string | null): Promise<void> {
    const seq = ++this.bestScoreSeq;
    if (!username) {
      this.bestScore.set(null);
      return;
    }
    const best = await this.bestScoreFinder.run(username);
    if (seq === this.bestScoreSeq) this.bestScore.set(best);
  }
}
