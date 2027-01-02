import type { GameboyDpadEvent } from '../../../../../shared/direction-pad/dpad-tracker.types';
import type { DeflectorHand, Trigger } from './ablast-controls.types';

const MOVE_KEYS: Record<string, { x: number; z: number }> = {
  a: { x: -1, z: 0 },
  arrowleft: { x: -1, z: 0 },
  d: { x: 1, z: 0 },
  arrowright: { x: 1, z: 0 },
  w: { x: 0, z: -1 },
  arrowup: { x: 0, z: -1 },
  s: { x: 0, z: 1 },
  arrowdown: { x: 0, z: 1 },
};
/** Keys that do the same as another one, so holding both doesn't move twice as fast. */
const ALIASES = [
  ['a', 'arrowleft'],
  ['d', 'arrowright'],
  ['w', 'arrowup'],
  ['s', 'arrowdown'],
];

/** What the player holds down: keys, on-screen pad, pointer and headset triggers. */
export class AblastControls {
  private readonly keys = new Set<string>();
  private readonly pad = { up: false, down: false, left: false, right: false };
  private readonly triggers = new Set<Trigger>();
  private readonly grips = new Set<'left' | 'right'>();
  private isDeflectButtonHeld = false;

  pressKey(key: string): void {
    this.keys.add(key.toLowerCase());
  }

  releaseKey(key: string): void {
    this.keys.delete(key.toLowerCase());
  }

  setPad({ direction, active }: GameboyDpadEvent): void {
    this.pad[direction] = active;
  }

  setTrigger(trigger: Trigger, held: boolean): void {
    if (held) this.triggers.add(trigger);
    else this.triggers.delete(trigger);
  }

  setGrip(side: 'left' | 'right', held: boolean): void {
    if (held) this.grips.add(side);
    else this.grips.delete(side);
  }

  setDeflectButton(held: boolean): void {
    this.isDeflectButtonHeld = held;
  }

  /** There is a single deflector: the first grip held keeps it. */
  deflectorHand(): DeflectorHand | null {
    const [side] = this.grips;
    if (side) return side;
    return this.isDeflectButtonHeld || this.keys.has('e') || this.keys.has('shift') ? 'desktop' : null;
  }

  isHeld(trigger: Trigger): boolean {
    return this.triggers.has(trigger);
  }

  isFireKeyHeld(): boolean {
    return this.keys.has(' ') || this.keys.has('f');
  }

  /** Direction to move: x to the right, z towards the back. */
  movement(): { x: number; z: number } {
    let x = Number(this.pad.right) - Number(this.pad.left);
    let z = Number(this.pad.down) - Number(this.pad.up);
    for (const keys of ALIASES) {
      const held = keys.find((key) => this.keys.has(key));
      if (!held) continue;
      x += MOVE_KEYS[held].x;
      z += MOVE_KEYS[held].z;
    }
    return { x, z };
  }

  /** Releases everything; the page gets no "up" events once it loses the focus. */
  clear(): void {
    this.keys.clear();
    this.triggers.clear();
    this.grips.clear();
    this.isDeflectButtonHeld = false;
    this.pad.up = this.pad.down = this.pad.left = this.pad.right = false;
  }
}
