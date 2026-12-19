import { Directive, output } from '@angular/core';
import type { ScreenPoint } from './aim.types';

const EDGE = 5;

/** Turns the pointer over a game view into an aim point and a trigger. */
@Directive({
  selector: '[vrmgPointerAim]',
  host: {
    '(pointermove)': 'move($event)',
    '(pointerdown)': 'press($event)',
    '(pointerup)': 'ceaseFire.emit()',
    '(pointerleave)': 'ceaseFire.emit()',
  },
})
export class PointerAimDirective {
  readonly aimAt = output<ScreenPoint>();
  readonly fire = output<void>();
  readonly ceaseFire = output<void>();

  protected move(event: PointerEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.aimAt.emit({
      x: insideEdges(((event.clientX - rect.left) / rect.width) * 100),
      y: insideEdges(((event.clientY - rect.top) / rect.height) * 100),
    });
  }

  protected press(event: PointerEvent): void {
    this.move(event);
    this.fire.emit();
  }
}

function insideEdges(percent: number): number {
  return Math.max(EDGE, Math.min(100 - EDGE, percent));
}
