import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, Scroll } from '@angular/router';
import { DirectionPadComponent } from '../direction-pad/direction-pad.component';
import type { GameboyDirection, GameboyDpadEvent } from '../direction-pad/dpad-tracker.types';
import type { GameboyViewMode } from './gameboy-shell.types';
import { HANDHELD_WIDE_QUERY } from './handheld.constants';

/**
 * Wraps the game viewport and projects a tactile Cyberpunk GameBoy handheld
 * console around it on phones, upright or on their side, while staying invisible
 * on desktop/tablet screens.
 */
@Component({
  selector: 'vrmg-gameboy-shell',
  standalone: true,
  imports: [DirectionPadComponent, RouterLink],
  templateUrl: './gameboy-shell.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './gameboy-shell.component.scss',
})
export class GameboyShellComponent {
  @Input() gameTitle = 'ARCADE';
  @Input() accent: 'cyan' | 'pink' = 'cyan';
  @Input() modeTag = 'VR 3D';
  @Input() subTag = '';
  @Input() aLabel = 'DROP';
  @Input() bLabel = 'ROT';
  @Input() selectLabel = 'VR / 2D';
  @Input() startLabel = 'PAUSE';
  @Input() paused = false;
  @Input() horizontalEnabled = true;
  @Input() viewMode: GameboyViewMode = 'vr';
  /** Off for games with a single view. */
  @Input() showViewSwitch = true;
  /** On for games that move in any direction: the corners of the pad then press two arms at once. */
  @Input() diagonals = false;
  /** On for games that move in steps: holding left, right or down repeats the tap. */
  @Input() repeatsTaps = false;

  @Output() viewChange = new EventEmitter<GameboyViewMode>();
  @Output() dpadChange = new EventEmitter<GameboyDpadEvent>();
  @Output() dpadTap = new EventEmitter<GameboyDirection>();
  @Output() pressA = new EventEmitter<void>();
  @Output() pressB = new EventEmitter<void>();
  /** The same buttons, for games that need to know how long they are held. */
  @Output() holdA = new EventEmitter<boolean>();
  @Output() holdB = new EventEmitter<boolean>();
  @Output() pressSelect = new EventEmitter<void>();
  @Output() pressStart = new EventEmitter<void>();

  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private isWide = false;

  constructor() {
    // The router goes back to the top of the page after opening it, so the console waits for that.
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof Scroll) setTimeout(() => this.fitWideScreen());
      });
  }

  /** On a phone turned on its side the console takes the whole height, so the page goes down to it. */
  @HostListener('window:resize')
  fitWideScreen(): void {
    const isWide = window.matchMedia(HANDHELD_WIDE_QUERY).matches;
    if (isWide && !this.isWide) this.scrollToConsole();
    this.isWide = isWide;
  }

  onButtonDown(button: 'a' | 'b', event: PointerEvent): void {
    if (event.button !== 0) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pressButton(button);
  }

  onButtonUp(button: 'a' | 'b'): void {
    (button === 'a' ? this.holdA : this.holdB).emit(false);
  }

  /** Fingers and mice have already pressed on the way down; this is for the keyboard and screen readers. */
  onButtonKey(button: 'a' | 'b', event: MouseEvent): void {
    (event.currentTarget as HTMLElement).blur();
    if (event.detail !== 0) return;
    this.pressButton(button);
    this.onButtonUp(button);
  }

  selectView(mode: GameboyViewMode, event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (mode !== this.viewMode) {
      this.viewChange.emit(mode);
      // The switch is above the console, out of the screen of a phone on its side.
      if (this.isWide) this.scrollToConsole();
    }
  }

  emitAction(btn: 'select' | 'start', event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (btn === 'select') this.pressSelect.emit();
    else this.pressStart.emit();
  }

  private scrollToConsole(): void {
    this.frame().nativeElement.scrollIntoView({ block: 'start' });
  }

  private pressButton(button: 'a' | 'b'): void {
    (button === 'a' ? this.pressA : this.pressB).emit();
    (button === 'a' ? this.holdA : this.holdB).emit(true);
  }
}
