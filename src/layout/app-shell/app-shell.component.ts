import { ViewportScroller } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { GraphqlGateway } from '../../legacy/graphql.gateway';
import { SoundService } from '../../shared/infrastructure/audio/web-audio-sound-player';
import { HUB_CATALOG } from '../../components/pages/hub/arcade-hub/domain/hub-catalog';
import { bestScoreFor, formatScore, isNamedPlayer } from '../../components/pages/hub/arcade-hub/domain/hub-rules';
import { ProfileDialogComponent } from '../../components/shared/profile-dialog/profile-dialog.component';
import { IconComponent } from '../../components/shared/icon/icon.component';

/** Keeps anchored sections clear of the sticky top bar. */
const TOPBAR_OFFSET = 92;
const LEADERBOARD_LOOKUP = 50;

@Component({
  selector: 'vrmg-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, IconComponent, ProfileDialogComponent],
  template: `
    <header class="vm-root topbar" (keydown)="$event.stopPropagation()">
      <div class="topbar-inner">
        <a routerLink="/" class="brand"><span class="dot"></span>VR MiniGames</a>
        <nav aria-label="Main">
          @for (link of links; track link.fragment) {
            <a
              routerLink="/"
              [fragment]="link.fragment"
              [class.on]="section() === link.fragment"
              [attr.aria-current]="section() === link.fragment ? 'true' : null"
            >{{ link.label }}</a>
          }
        </nav>
        <div class="tools">
          <div #soundMenu class="sound" (keydown.escape)="closeSound()" (focusout)="onSoundFocusOut($event)">
            <button
              #soundButton
              type="button"
              class="vm-btn vm-btn--secondary vm-btn--icon"
              [attr.aria-label]="soundOn() ? 'Sound on' : 'Sound off'"
              [attr.aria-expanded]="soundOpen()"
              (click)="toggleSoundMenu($event)"
            ><vrmg-icon [name]="soundOn() ? 'sound' : 'sound-off'" /></button>
            @if (soundOpen()) {
              <div class="sound-menu" role="group" aria-label="Sound settings">
                <button type="button" role="switch" [attr.aria-checked]="sound.musicEnabled()" (click)="onToggleMusic($event)">
                  Music <span class="switch" aria-hidden="true"></span>
                </button>
                <button type="button" role="switch" [attr.aria-checked]="sound.sfxEnabled()" (click)="onToggleSfx($event)">
                  Sound effects <span class="switch" aria-hidden="true"></span>
                </button>
              </div>
            }
          </div>
          <button
            type="button"
            class="vm-player"
            aria-haspopup="dialog"
            [attr.aria-label]="player().name + ' ' + player().sub + ', your player'"
            (click)="openProfile($event)"
          >
            <span class="vm-avatar" [class.vm-avatar--empty]="!player().initial">{{ player().initial || '?' }}</span>
            <span class="player-text">{{ player().name }}<span class="vm-player__sub">{{ player().sub }}</span></span>
          </button>
        </div>
      </div>
    </header>
    <main>
      <router-outlet></router-outlet>
    </main>
    @if (profileOpen()) {
      <vrmg-profile-dialog [bestScore]="bestScore()" (closed)="profileOpen.set(false)" />
    }
  `,
  styles: [`
    .topbar { position: sticky; top: 0; z-index: 20; background: rgba(9, 10, 16, .85); backdrop-filter: blur(12px); border-bottom: 1px solid var(--border-subtle); }
    .topbar-inner { max-width: 1200px; margin: 0 auto; padding: 12px 24px; display: flex; align-items: center; gap: 32px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; font: 700 20px/1 var(--font-display); letter-spacing: .5px; white-space: nowrap; }
    .dot { width: 12px; height: 12px; border-radius: 4px; background: var(--neon-cyan); box-shadow: 0 0 14px var(--neon-cyan); }
    nav { display: flex; gap: 24px; flex: 1; }
    nav a { padding: 12px 4px; color: var(--text-muted); font-weight: 600; font-size: 15px; line-height: 20px; white-space: nowrap; }
    nav a:hover, nav a.on { color: var(--text-primary); }
    nav a.on { box-shadow: inset 0 -2px 0 var(--neon-cyan); }
    .brand:focus-visible, nav a:focus-visible, .sound-menu button:focus-visible { outline: 2px solid var(--neon-cyan); outline-offset: 3px; border-radius: 4px; }
    .tools { display: flex; gap: 12px; align-items: center; margin-left: auto; }
    .player-text { text-align: left; max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sound { position: relative; }
    .sound-menu { position: absolute; right: 0; top: calc(100% + 8px); width: 220px; padding: 8px; display: flex; flex-direction: column; background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); box-shadow: var(--shadow-card); }
    .sound-menu button { display: flex; align-items: center; justify-content: space-between; min-height: 44px; padding: 0 12px; border: 0; border-radius: var(--radius-sm); background: none; color: var(--text-primary); font: 600 14px/1 var(--font-sans); }
    .sound-menu button:hover { background: rgba(255, 255, 255, .05); }
    .switch { position: relative; width: 36px; height: 20px; border-radius: var(--radius-pill); background: var(--border-strong); }
    .switch::after { content: ''; position: absolute; left: 3px; top: 3px; width: 14px; height: 14px; border-radius: 50%; background: var(--text-primary); }
    [aria-checked='true'] .switch { background: var(--neon-cyan); }
    [aria-checked='true'] .switch::after { left: 19px; background: var(--ink-on-accent); }
    @media (max-width: 860px) { .topbar-inner { gap: 16px; } nav { gap: 12px; } .player-text { display: none; } .vm-player { padding: 0 6px; } }
    @media (max-width: 680px) { .topbar-inner { padding: 6px 16px; } nav { display: none; } .tools { gap: 8px; } }
  `],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { '(document:pointerdown)': 'onDocumentPointerDown($event)' },
})
export class AppComponent {
  readonly sound = inject(SoundService);
  private readonly gateway = inject(GraphqlGateway);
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
    const user = this.gateway.currentUser();
    const name = (user?.username ?? this.gateway.playerName()).trim();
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
      const user = this.gateway.currentUser();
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
    const boards = await Promise.all(HUB_CATALOG.map((game) => this.gateway.getLeaderboard(game.id, LEADERBOARD_LOOKUP)));
    if (seq === this.bestScoreSeq) this.bestScore.set(bestScoreFor(boards.flat(), username));
  }
}
