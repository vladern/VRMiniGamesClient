import type { XrInputSource } from './aframe.types';

/** Tells new button presses from held buttons, per controller. */
export class XrButtonTracker {
  private readonly previous = new Map<string, boolean[]>();

  clear(): void {
    this.previous.clear();
  }

  /** Reads a controller once per frame; the returned function tells if a button went down in this frame. */
  read(source: XrInputSource): (button: number) => boolean {
    const hand = source.handedness || 'xr';
    const before = this.previous.get(hand) ?? [];
    const now = (source.gamepad?.buttons ?? []).map((b) => Boolean(b.pressed));
    this.previous.set(hand, now);
    return (button) => Boolean(now[button] && !before[button]);
  }
}
