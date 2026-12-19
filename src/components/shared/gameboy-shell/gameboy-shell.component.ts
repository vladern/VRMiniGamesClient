import { Component, EventEmitter, HostListener, Input, OnDestroy, Output, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  DpadStateTracker,
  createInitialDirectionState,
  type DirectionState,
  type GameboyDirection,
  type GameboyDpadEvent,
} from './dpad-tracker';

export type { GameboyDirection, GameboyDpadEvent };

export type GameboyViewMode = 'vr' | '2d';

/** True when the viewport uses the handheld (GameBoy) layout. */
export function prefersHandheldLayout(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 680px)').matches
  );
}

/**
 * Wraps the game viewport and projects a tactile Cyberpunk GameBoy handheld
 * console around it on mobile viewports (<= 680px), while staying invisible
 * on desktop/tablet screens.
 */
@Component({
  selector: 'vrmg-gameboy-shell',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './gameboy-shell.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './gameboy-shell.component.scss',
})
export class GameboyShellComponent implements OnDestroy {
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

  @Output() viewChange = new EventEmitter<GameboyViewMode>();
  @Output() dpadChange = new EventEmitter<GameboyDpadEvent>();
  @Output() dpadTap = new EventEmitter<GameboyDirection>();
  @Output() pressA = new EventEmitter<void>();
  @Output() pressB = new EventEmitter<void>();
  @Output() pressSelect = new EventEmitter<void>();
  @Output() pressStart = new EventEmitter<void>();

  private readonly dpad = new DpadStateTracker();
  readonly activeDirs = signal<DirectionState>(createInitialDirectionState());

  ngOnDestroy(): void {
    this.releaseAll();
  }

  @HostListener('window:pointerup')
  @HostListener('window:pointercancel')
  onGlobalPointerRelease(): void {
    this.releaseAll();
  }

  onDirDown(direction: GameboyDirection, event?: Event): void {
    if (event?.cancelable) {
      event.preventDefault();
    }
    this.dpadTap.emit(direction);
    const res = this.dpad.press(direction);
    if (res.changed) {
      this.activeDirs.set(res.state);
      this.dpadChange.emit({ direction, active: true });
    }
  }

  onDirUp(direction: GameboyDirection): void {
    const res = this.dpad.release(direction);
    if (res.changed) {
      this.activeDirs.set(res.state);
      this.dpadChange.emit({ direction, active: false });
    }
  }

  triggerTap(direction: GameboyDirection, event?: Event): void {
    if (event?.cancelable) {
      event.preventDefault();
    }
    this.dpadTap.emit(direction);
  }

  releaseAll(): void {
    const released = this.dpad.releaseAll();
    if (released.length === 0) return;
    for (const dir of released) {
      this.dpadChange.emit({ direction: dir, active: false });
    }
    this.activeDirs.set(this.dpad.snapshot());
  }

  selectView(mode: GameboyViewMode, event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (mode !== this.viewMode) {
      this.viewChange.emit(mode);
    }
  }

  emitAction(btn: 'a' | 'b' | 'select' | 'start', event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (btn === 'a') this.pressA.emit();
    else if (btn === 'b') this.pressB.emit();
    else if (btn === 'select') this.pressSelect.emit();
    else this.pressStart.emit();
  }
}
