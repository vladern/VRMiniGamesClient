import { Directive, output } from '@angular/core';
import type { ScreenPoint } from './aim.types';
import { insideEdges } from './inside-edges';

/** Turns the pointer over a game view into an aim point and a trigger. */
@Directive({
  selector: '[vrmgPointerAim]',
  host: {
    '(pointermove)': 'move($event)',
    '(pointerdown)': 'press($event)',
    '(pointerup)': 'release($event)',
    '(pointercancel)': 'release($event)',
    '(pointerleave)': 'release($event)',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class PointerAimDirective {
  readonly aimAt = output<ScreenPoint>();
  readonly fire = output<void>();
  readonly ceaseFire = output<void>();

  /** The finger or button that fires; a second finger on the screen doesn't take the aim away from it. */
  private firing: number | null = null;

  protected move(event: PointerEvent): void {
    if (this.firing !== null && event.pointerId !== this.firing) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.aimAt.emit({
      x: insideEdges(((event.clientX - rect.left) / rect.width) * 100),
      y: insideEdges(((event.clientY - rect.top) / rect.height) * 100),
    });
  }

  protected press(event: PointerEvent): void {
    if (this.firing !== null) return;
    this.move(event);
    this.firing = event.pointerId;
    this.fire.emit();
  }

  protected release({ pointerId }: PointerEvent): void {
    if (pointerId !== this.firing) return;
    this.firing = null;
    this.ceaseFire.emit();
  }
}
