import { Directive, output } from '@angular/core';
import { ScreenSteering } from '../../../../../shared/steering/screen-steering';

/** Keeps the wings on the screen. */
const EDGE = 0.92;

/** The mouse carries the ship and its click fires the special attack. A finger drags the ship; a second one fires. */
@Directive({
  selector: '[vrmgShipPointer]',
  host: {
    '(pointerdown)': 'press($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'release($event)',
    '(pointercancel)': 'release($event)',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class ShipPointerDirective {
  readonly special = output<void>();
  readonly steering = new ScreenSteering({ start: { x: 0.15, y: -0.3 }, keySpeed: 1.5, edge: EDGE });
  private finger: { id: number; x: number; y: number } | null = null;

  protected press(event: PointerEvent): void {
    const canvas = event.target as HTMLElement;
    if (canvas.tagName !== 'CANVAS' || event.button !== 0) return;
    if (event.pointerType === 'touch' && !this.finger) {
      canvas.setPointerCapture(event.pointerId);
      this.finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
    } else {
      this.special.emit();
    }
  }

  protected move(event: PointerEvent): void {
    const { pointerId, pointerType, clientX: x, clientY: y } = event;
    // The canvas and not the element: on the full screen they don't have the same size.
    const canvas = (event.currentTarget as HTMLElement).querySelector('canvas');
    if (!canvas) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (pointerType !== 'touch') {
      this.steering.place(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
    } else if (pointerId === this.finger?.id) {
      this.steering.drag(((x - this.finger.x) / width) * 2, ((this.finger.y - y) / height) * 2);
      this.finger = { id: pointerId, x, y };
    }
  }

  protected release({ pointerId }: PointerEvent): void {
    if (pointerId === this.finger?.id) this.finger = null;
  }
}
