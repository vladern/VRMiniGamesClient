import type { GameboyDirection } from '../direction-pad/dpad-tracker.types';
import type { ScreenSpot, SteeringOptions } from './screen-steering.types';

/** A dragged thing goes a bit further than the finger, so a thumb reaches every corner without covering the middle. */
const DRAG_GAIN = 1.4;

/**
 * A point of a flat screen, from -1 to 1 on each axis, that the player moves: a ship, a crosshair. The mouse
 * places it; fingers, keys and the pad push it.
 */
export class ScreenSteering {
  private at: ScreenSpot;
  private readonly held = new Map<string, GameboyDirection>();

  constructor(private readonly options: SteeringOptions) {
    this.at = { ...options.start };
  }

  get spot(): ScreenSpot {
    return this.at;
  }

  place(x: number, y: number): void {
    const { edge } = this.options;
    this.at = { x: clamp(x, edge), y: clamp(y, edge) };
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
    const reach = (this.options.keySpeed * dt) / Math.max(1, Math.hypot(x, y));
    this.place(this.at.x + x * reach, this.at.y + y * reach);
  }
}

const clamp = (value: number, edge: number): number => Math.max(-edge, Math.min(edge, value));
