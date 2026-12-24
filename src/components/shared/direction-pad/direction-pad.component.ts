import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  type OnDestroy,
  input,
  output,
  signal,
} from '@angular/core';
import { createInitialDirectionState } from './direction-state';
import { DpadStateTracker } from './dpad-tracker';
import type { DirectionState, GameboyDirection, GameboyDpadEvent } from './dpad-tracker.types';
import { HoldRepeat } from './hold-repeat';
import { padDirections } from './pad-directions';

/** A cross of four arms for the thumb. The thumb can slide from one arm to another without lifting. */
@Component({
  selector: 'vrmg-direction-pad',
  templateUrl: './direction-pad.component.html',
  styleUrl: './direction-pad.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    'aria-label': 'Directional pad',
    '(pointerdown)': 'onPadDown($event)',
    '(pointermove)': 'onPadMove($event)',
    '(pointerup)': 'onPadUp($event)',
    '(pointercancel)': 'onPadUp($event)',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class DirectionPadComponent implements OnDestroy {
  /** Off for games that only move up and down. */
  readonly horizontalEnabled = input(true);
  /** On for games that move in any direction: the corners of the pad then press two arms at once. */
  readonly diagonals = input(false);
  /** On for games that move in steps: holding left, right or down repeats the tap. */
  readonly repeatsTaps = input(false);
  readonly dpadChange = output<GameboyDpadEvent>();
  readonly dpadTap = output<GameboyDirection>();

  private readonly dpad = new DpadStateTracker();
  private readonly repeat = new HoldRepeat();
  /** The finger on the pad. The other hand has its own, and lifting it must not let go of the pad. */
  private padPointer: number | null = null;
  protected readonly activeDirs = signal<DirectionState>(createInitialDirectionState());

  ngOnDestroy(): void {
    this.repeat.stop();
  }

  /** The page gets no "up" events once it loses the focus. */
  @HostListener('window:blur')
  onBlur(): void {
    this.releaseAll();
  }

  onPadDown(event: PointerEvent): void {
    if (event.button !== 0 || this.padPointer !== null) return;
    if (event.cancelable) event.preventDefault();
    this.padPointer = event.pointerId;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.steer(event);
  }

  onPadMove(event: PointerEvent): void {
    if (event.pointerId === this.padPointer) this.steer(event);
  }

  onPadUp(event: PointerEvent): void {
    if (event.pointerId === this.padPointer) this.releaseAll();
  }

  triggerTap(direction: GameboyDirection, event?: Event): void {
    if (event?.cancelable) {
      event.preventDefault();
    }
    this.dpadTap.emit(direction);
  }

  private releaseAll(): void {
    this.padPointer = null;
    this.holdDirections([]);
  }

  private steer({ clientX, clientY, currentTarget }: PointerEvent): void {
    const { left, top, width, height } = (currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((clientX - left) / width) * 2 - 1;
    const y = ((clientY - top) / height) * 2 - 1;
    this.holdDirections(padDirections(x, y, this.diagonals()));
  }

  private holdDirections(directions: readonly GameboyDirection[]): void {
    const changes = this.dpad.hold(directions);
    if (changes.length === 0) return;
    this.activeDirs.set(this.dpad.snapshot());
    this.repeat.stop();
    for (const change of changes) {
      this.dpadChange.emit(change);
      if (change.active) this.tap(change.direction);
    }
  }

  private tap(direction: GameboyDirection): void {
    this.dpadTap.emit(direction);
    if (this.repeatsTaps() && direction !== 'up') this.repeat.start(() => this.dpadTap.emit(direction));
  }
}
