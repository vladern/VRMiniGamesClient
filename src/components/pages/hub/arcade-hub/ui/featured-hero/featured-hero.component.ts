import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, effect, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { CAROUSEL_INTERVAL_MS, nextSlideId, shouldAutoAdvance } from './hub-carousel';
import { findMeta } from '../../domain/hub-rules';
import { DeviceTagsComponent } from '../device-tags/device-tags.component';
import { GameSignComponent } from '../game-sign/game-sign.component';
import type { GameInfo } from '../../../../../../shared/domain/game/game.types';

/** Every slide shares one grid cell, so the hero keeps its height while the games change. */
@Component({
  selector: 'vrmg-featured-hero',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, DeviceTagsComponent, GameSignComponent],
  templateUrl: './featured-hero.component.html',
  styleUrl: './featured-hero.component.scss',
  host: { '(document:visibilitychange)': 'tabHidden.set(isTabHidden())' },
})
export class FeaturedHeroComponent {
  readonly games = input.required<GameInfo[]>();
  readonly activeId = input.required<string>();
  readonly suspended = input(false);

  readonly play = output<string>();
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
    // The prerendered page shows the first slide; a timer there would keep the build waiting.
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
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
    return globalThis.document?.visibilityState === 'hidden';
  }
}
