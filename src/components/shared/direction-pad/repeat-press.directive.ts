import { Directive, type OnDestroy, output } from '@angular/core';
import { HoldRepeat } from './hold-repeat';

/** A button that acts as soon as it is pressed, and again and again while it is held. */
@Directive({
  selector: 'button[vrmgRepeatPress]',
  host: {
    '(pointerdown)': 'press($event)',
    '(pointerup)': 'hold.stop()',
    '(pointercancel)': 'hold.stop()',
    '(pointerleave)': 'hold.stop()',
    '(click)': 'onKey($event)',
  },
})
export class RepeatPressDirective implements OnDestroy {
  readonly pressed = output<void>();
  protected readonly hold = new HoldRepeat();

  ngOnDestroy(): void {
    this.hold.stop();
  }

  protected press({ button }: PointerEvent): void {
    if (button !== 0) return;
    this.pressed.emit();
    this.hold.start(() => this.pressed.emit());
  }

  /** Pointers have already pressed on the way down; this is for the keyboard and screen readers. */
  protected onKey(event: MouseEvent): void {
    (event.currentTarget as HTMLElement).blur();
    if (event.detail === 0) this.pressed.emit();
  }
}
