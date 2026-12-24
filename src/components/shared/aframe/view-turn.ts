/** How fast the view follows the pointer, per second. */
const FOLLOW = 7;

/**
 * On a flat screen the player can't look around, so the view turns with the pointer: at the edge of the screen it
 * shows the edge of the arena. A narrow screen, like a phone, turns more than a wide one.
 */
export class ViewTurn {
  private angle = 0;

  /** `reach`: how far to each side the game happens, in radians from straight ahead. */
  constructor(private readonly reach: number) {}

  /** Radians to the right. */
  get right(): number {
    return this.angle;
  }

  /** `x` is the pointer, from -1 to 1. `halfWidth` is what the view shows to each side of its middle, 1 m away. */
  follow(x: number, halfWidth: number, dt: number): void {
    this.angle += (this.angleFor(x, halfWidth) - this.angle) * (1 - Math.exp(-dt * FOLLOW));
  }

  /** Where the view ends up if the pointer stays at `x`. */
  angleFor(x: number, halfWidth: number): number {
    return x * Math.max(0, this.reach - Math.atan(halfWidth));
  }

  reset(): void {
    this.angle = 0;
  }
}
