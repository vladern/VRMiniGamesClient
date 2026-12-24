import { Directive, output } from '@angular/core';
import { BoardPointer } from './board-pointer';

const RIGHT_BUTTON = 2;

/** Drags, taps and right clicks on the board. The buttons that A-Frame puts over it keep their clicks. */
@Directive({
  selector: '[vrmgBoardPointer]',
  host: {
    '(pointerdown)': 'press($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'release($event)',
    '(pointercancel)': 'pointer.cancel()',
    '(window:blur)': 'pointer.cancel()',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class BoardPointerDirective {
  readonly turnPiece = output<1 | -1>();
  readonly pointer = new BoardPointer();

  protected press(event: PointerEvent): void {
    const canvas = event.target as HTMLElement;
    if (canvas.tagName !== 'CANVAS') return;
    if (event.button === RIGHT_BUTTON) {
      this.turnPiece.emit(-1);
      return;
    }
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    this.pointer.press(event.pointerId, event.clientX, event.clientY, event.timeStamp);
  }

  protected move({ pointerId, clientX, clientY }: PointerEvent): void {
    this.pointer.move(pointerId, clientX, clientY);
  }

  protected release({ pointerId, timeStamp }: PointerEvent): void {
    if (this.pointer.release(pointerId, timeStamp)) this.turnPiece.emit(1);
  }
}
