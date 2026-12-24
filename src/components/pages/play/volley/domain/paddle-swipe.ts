/** How fast the speed follows the paddle, per second: high enough for a flick, low enough to forget a jump. */
const SMOOTHING = 18;

/** Vertical speed of a paddle of the flat court, whatever moves it: keys, a pointer or the network. */
export class PaddleSwipe {
  private lastY = 0;
  private speed = 0;

  reset(y: number): void {
    this.lastY = y;
    this.speed = 0;
  }

  /** Call it once per step. Returns pixels per second. */
  track(y: number, dt: number): number {
    if (dt > 0) this.speed += ((y - this.lastY) / dt - this.speed) * (1 - Math.exp(-SMOOTHING * dt));
    this.lastY = y;
    return this.speed;
  }
}
