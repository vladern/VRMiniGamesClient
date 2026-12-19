import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import type { GameInfo } from '../../../../../shared/domain/game/game';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { CAROUSEL_INTERVAL_MS, nextSlideId, shouldAutoAdvance } from './hub-carousel';
import { findMeta } from '../domain/hub-rules';
import { DeviceTagsComponent } from './game-card.component';

/** Every slide shares one grid cell, so the hero keeps its height while the games change. */
@Component({
  selector: 'vrmg-featured-hero',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, DeviceTagsComponent],
  template: `
    <section
      class="hero"
      aria-label="Featured game"
      (pointerenter)="hovered.set(true)"
      (pointerleave)="hovered.set(false)"
      (focusin)="onFocusIn($event)"
      (focusout)="focused.set(false)"
    >
      @for (slide of slides(); track slide.game.id) {
        <div class="slide" [class.active]="slide.game.id === activeId()" [style.--accent]="slide.meta.accent">
          <img class="art" [src]="slide.game.coverImage" [alt]="slide.game.coverAlt ?? slide.game.title" width="1280" height="720" />
          <div class="scrim" aria-hidden="true"></div>
          <div class="copy">
            <span class="vm-label eyebrow">{{ slide.meta.eyebrow }}</span>
            <h1>{{ slide.game.title }}</h1>
            <p>{{ slide.meta.heroBlurb }}</p>
            <div class="tags">
              <vrmg-device-tags [devices]="slide.meta.devices" />
              <span class="vm-tag"><vrmg-icon name="users" /> {{ slide.game.players }}</span>
            </div>
            <div class="actions">
              <button type="button" class="vm-btn vm-btn--primary vm-btn--lg" [style.--accent]="slide.meta.accent" (click)="play.emit(slide.game.id)">
                <vrmg-icon name="play" /> Play now
              </button>
              @if (slide.meta.supportsRooms) {
                <button type="button" class="vm-btn vm-btn--secondary vm-btn--lg" [disabled]="busy()" (click)="challenge.emit(slide.game.id)">
                  <vrmg-icon name="users" /> {{ busy() ? 'Creating room…' : 'Challenge a friend' }}
                </button>
              }
            </div>
          </div>
        </div>
      }
      <div class="controls" role="group" aria-label="Featured games">
        <button
          type="button"
          class="vm-btn vm-btn--secondary vm-btn--icon toggle"
          [attr.aria-label]="playing() ? 'Pause slideshow' : 'Play slideshow'"
          (click)="playing.set(!playing())"
        ><vrmg-icon [name]="playing() ? 'pause' : 'play'" /></button>
        @for (slide of slides(); track slide.game.id) {
          <button
            type="button"
            class="thumb"
            [style.--accent]="slide.meta.accent"
            [attr.aria-label]="'Show ' + slide.game.title"
            [attr.aria-pressed]="slide.game.id === activeId()"
            (click)="onPick(slide.game.id)"
          >
            <img [src]="slide.game.coverImage" alt="" />
          </button>
        }
      </div>
    </section>
  `,
  styles: [`
    .hero { position: relative; display: grid; min-height: 500px; overflow: hidden; border-radius: var(--radius-lg); border: 1px solid var(--border-subtle); background: var(--bg-surface); }
    .slide { grid-area: 1 / 1; position: relative; display: flex; align-items: flex-end; min-width: 0; opacity: 0; visibility: hidden; transition: opacity .4s ease, visibility 0s linear .4s; }
    .slide.active { opacity: 1; visibility: visible; transition: opacity .4s ease, visibility 0s; }
    .art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .scrim { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(9, 10, 16, .96) 0%, rgba(9, 10, 16, .88) 42%, rgba(9, 10, 16, 0) 78%), linear-gradient(0deg, rgba(9, 10, 16, .8) 0%, rgba(9, 10, 16, 0) 40%); }
    .copy { position: relative; display: flex; flex-direction: column; gap: 16px; max-width: 560px; padding: 48px; }
    .eyebrow { color: var(--accent); }
    h1 { margin: 0; font: 700 64px/1 var(--font-display); letter-spacing: -.5px; }
    p { margin: 0; font-size: 18px; line-height: 28px; color: #d2d6e4; }
    .tags { display: flex; gap: 8px; flex-wrap: wrap; }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 8px; }
    .controls { position: absolute; right: 24px; bottom: 24px; display: flex; align-items: center; gap: 8px; }
    .toggle { background: rgba(7, 10, 20, .78); }
    .thumb { width: 96px; height: 54px; padding: 0; overflow: hidden; border-radius: var(--radius-sm); border: 2px solid rgba(255, 255, 255, .18); background: var(--bg-sunken); opacity: .7; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .thumb:hover { opacity: 1; }
    .thumb[aria-pressed='true'] { border-color: var(--accent); opacity: 1; }
    .thumb:focus-visible { outline: 2px solid var(--neon-cyan); outline-offset: 3px; opacity: 1; }
    @media (max-width: 1000px) {
      .copy { padding-bottom: 110px; }
      .controls { left: 48px; right: auto; bottom: 32px; }
    }
    @media (max-width: 680px) {
      .hero { min-height: 0; }
      .slide { flex-direction: column; align-items: stretch; }
      .art { position: static; height: auto; aspect-ratio: 16 / 9; }
      .scrim, .thumb, .tags { display: none; }
      .copy { padding: 16px; gap: 12px; max-width: none; }
      .controls { left: auto; right: 12px; top: 12px; bottom: auto; }
      h1 { font-size: 34px; line-height: 38px; }
      p { font-size: 15px; line-height: 22px; }
      .actions { flex-direction: column; margin-top: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .slide, .slide.active { transition: none; }
    }
  `],
  host: { '(document:visibilitychange)': 'tabHidden.set(isTabHidden())' },
})
export class FeaturedHeroComponent {
  readonly games = input.required<GameInfo[]>();
  readonly activeId = input.required<string>();
  readonly busy = input(false);
  readonly suspended = input(false);

  readonly play = output<string>();
  readonly challenge = output<string>();
  /** The player chose a game. */
  readonly pick = output<string>();
  /** The slideshow moved on by itself. */
  readonly advance = output<string>();

  protected readonly slides = computed(() =>
    this.games().flatMap((game) => {
      const meta = findMeta(game.id);
      return meta ? [{ game, meta }] : [];
    })
  );
  protected readonly playing = signal(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  protected readonly tabHidden = signal(this.isTabHidden());
  private readonly picks = signal(0);
  private readonly slideIds = computed(() => this.slides().map((slide) => slide.game.id), {
    equal: (a, b) => a.join() === b.join(),
  });
  private readonly running = computed(() =>
    shouldAutoAdvance({
      playing: this.playing(),
      hovered: this.hovered(),
      focused: this.focused(),
      tabHidden: this.tabHidden(),
      suspended: this.suspended(),
      slideCount: this.slideIds().length,
    })
  );

  constructor() {
    // Each change of slide, pick or pause starts a fresh countdown; the cleanup also runs on destroy.
    effect((onCleanup) => {
      this.picks();
      if (!this.running()) return;
      const next = nextSlideId(this.slideIds(), this.activeId());
      const timer = setTimeout(() => this.advance.emit(next), CAROUSEL_INTERVAL_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected onPick(gameId: string): void {
    this.picks.update((n) => n + 1);
    this.pick.emit(gameId);
  }

  /** Only keyboard focus holds the slideshow; a mouse click also leaves focus behind, but the player has moved on. */
  protected onFocusIn(event: FocusEvent): void {
    this.focused.set((event.target as HTMLElement).matches(':focus-visible'));
  }

  protected isTabHidden(): boolean {
    return document.visibilityState === 'hidden';
  }
}
