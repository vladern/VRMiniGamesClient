import { Directive, output } from '@angular/core';
import { ScreenSteering } from '../../../../../shared/steering/screen-steering';

const RIGHT_BUTTON = 2;
/** From the finger to the point it aims at, in pixels: a finger covers what is under it. */
const FINGER_LIFT_PX = 44;

/**
 * The bow with the mouse or a finger: hold to draw, move to aim, let go to shoot. The right button, or a second
 * finger, lights the arrow.
 */
@Directive({
  selector: '[vrmgBowPointer]',
  host: {
    '(pointermove)': 'move($event)',
    '(pointerdown)': 'press($event)',
    '(mousedown)': 'onRightButton($event)',
    '(pointerup)': 'release($event)',
    '(pointercancel)': 'lose($event)',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class BowPointerDirective {
  readonly draw = output<void>();
  readonly loose = output<void>();
  /** The pointer left without shooting. */
  readonly cancel = output<void>();
  readonly charge = output<void>();
  readonly steering = new ScreenSteering({ start: { x: 0, y: 0 }, keySpeed: 0.9, edge: 1 });
  /** The finger or button that holds the string. */
  private drawing: number | null = null;

  protected move(event: PointerEvent): void {
    if (this.drawing !== null && event.pointerId !== this.drawing) return;
    // The canvas and not the element: on the full screen they don't have the same size.
    const canvas = (event.currentTarget as HTMLElement).querySelector('canvas');
    if (!canvas) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const y = event.clientY - (event.pointerType === 'touch' ? FINGER_LIFT_PX : 0);
    this.steering.place(((event.clientX - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
  }

  protected press(event: PointerEvent): void {
    const canvas = event.target as HTMLElement;
    if (canvas.tagName !== 'CANVAS') return;
    if (this.drawing !== null && event.pointerType === 'touch') {
      this.charge.emit();
      return;
    }
    if (event.button !== 0) return;
    this.move(event);
    canvas.setPointerCapture(event.pointerId);
    this.drawing = event.pointerId;
    this.draw.emit();
  }

  /** With another button down, the browser gives no pointer event for this one. */
  protected onRightButton({ button }: MouseEvent): void {
    if (button === RIGHT_BUTTON) this.charge.emit();
  }

  protected release({ pointerId }: PointerEvent): void {
    if (pointerId !== this.drawing) return;
    this.drawing = null;
    this.loose.emit();
  }

  protected lose({ pointerId }: PointerEvent): void {
    if (pointerId !== this.drawing) return;
    this.drawing = null;
    this.cancel.emit();
  }
}
