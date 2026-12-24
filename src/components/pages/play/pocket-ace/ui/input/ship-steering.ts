import type { GameboyDirection } from '../../../../../shared/direction-pad/dpad-tracker.types';
import type { Steer } from './ship-steering.types';

/** Half screens per second with the keys or the pad. */
const KEY_SPEED = 1.5;
/** The ship goes a bit further than the finger, so a thumb reaches every corner without covering the middle. */
const DRAG_GAIN = 1.4;
/** Keeps the wings on the screen. */
const EDGE = 0.92;
const START: Steer = { x: 0.15, y: -0.3 };

/** Where the ship is on a flat screen, from -1 to 1 on each axis. The mouse places it; fingers, keys and the pad push it. */
export class ShipSteering {
  private at: Steer = { ...START };
  private readonly held = new Map<string, GameboyDirection>();

  get spot(): Steer {
    return this.at;
  }

  place(x: number, y: number): void {
    this.at = { x: clamp(x), y: clamp(y) };
  }

  drag(dx: number, dy: number): void {
    this.place(this.at.x + dx * DRAG_GAIN, this.at.y + dy * DRAG_GAIN);
  }

  /** `source` tells apart two keys for the same direction. */
  hold(source: string, direction: GameboyDirection, isHeld: boolean): void {
    if (isHeld) this.held.set(source, direction);
    else this.held.delete(source);
  }

  release(): void {
    this.held.clear();
  }

  step(dt: number): void {
    const directions = new Set(this.held.values());
    if (directions.size === 0) return;
    const x = Number(directions.has('right')) - Number(directions.has('left'));
    const y = Number(directions.has('up')) - Number(directions.has('down'));
    const reach = (KEY_SPEED * dt) / Math.max(1, Math.hypot(x, y));
    this.place(this.at.x + x * reach, this.at.y + y * reach);
  }
}

const clamp = (value: number): number => Math.max(-EDGE, Math.min(EDGE, value));
