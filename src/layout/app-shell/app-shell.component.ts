import { Location, ViewportScroller } from '@angular/common';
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
import { BrandLogoComponent } from '../../components/shared/brand-logo/brand-logo.component';
import { IconComponent } from '../../components/shared/icon/icon.component';
import { SiteFooterComponent } from '../site-footer/site-footer.component';
import { TabBarComponent } from '../tab-bar/tab-bar.component';
import { sitePlaceOf } from './site-place';
import { SITE_SECTIONS } from './site-sections.constants';

/** Keeps anchored sections clear of the sticky top bar. */
const TOPBAR_OFFSET = 92;

@Component({
  selector: 'vrmg-app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, BrandLogoComponent, IconComponent, ProfileDialogComponent, SiteFooterComponent, TabBarComponent],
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

  protected readonly sections = SITE_SECTIONS;
  // Read from the address and not from the first navigation, so a prerendered page hydrates as it was written.
  protected readonly place = signal(sitePlaceOf(inject(Location).path()));
  /** A game needs the whole screen, so it goes without footer and tab bar. */
  protected readonly inGame = computed(() => this.place() === 'play');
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
      if (event instanceof NavigationEnd) this.place.set(sitePlaceOf(event.urlAfterRedirects));
    });
    effect(() => {
      const user = this.state.currentUser();
      // Re-read on every return from a game, so a score set in a game shows up.
      if (!user || !this.inGame()) void this.loadBestScore(user?.username ?? null);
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
