import type { PointerSpot } from './board-pointer.types';

/** A press this short that stays in place is a tap. */
const TAP_MS = 260;
const TAP_PX = 12;

/** The finger or the mouse on a flat screen: it holds the piece like the beam of a controller, and a tap turns it. */
export class BoardPointer {
  private id: number | null = null;
  private start = { x: 0, y: 0, now: 0 };
  private spot: PointerSpot | null = null;
  private isTap = false;

  /** Where the pointer that holds the piece is; null with nothing pressed. */
  get held(): PointerSpot | null {
    return this.id === null ? null : this.spot;
  }

  press(id: number, x: number, y: number, now: number): void {
    if (this.id !== null) return;
    this.id = id;
    this.start = { x, y, now };
    this.spot = { x, y };
    this.isTap = true;
  }

  move(id: number, x: number, y: number): void {
    if (id !== this.id) return;
    this.spot = { x, y };
    if (Math.hypot(x - this.start.x, y - this.start.y) > TAP_PX) this.isTap = false;
  }

  /** True when the press was a tap. */
  release(id: number, now: number): boolean {
    if (id !== this.id) return false;
    this.id = null;
    return this.isTap && now - this.start.now <= TAP_MS;
  }

  cancel(): void {
    this.id = null;
  }
}
