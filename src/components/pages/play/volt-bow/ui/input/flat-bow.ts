import { sub, unit } from '../../domain/engine/vec';
import type { Shot, Vec3 } from '../../domain/volt-bow.types';
import type { BowHold } from './bow-hold.types';

const DRAW_S = 0.75;
/** What is under the pointer is taken to be this far. */
const AIM_AT_M = 18;
/** The bow leans like in the hand of an archer. */
const UP = { x: 0.26, y: 0.966, z: 0 };

/** The bow on a flat screen: hold to draw, move to aim, let go to shoot. */
export class FlatBow {
  private isDrawing = false;
  private drawnS = 0;
  private isCharged = false;

  /** `rest` is where the bow floats; the pointer's ray starts at the eye. */
  update(eye: Vec3, ray: Vec3, rest: Vec3, dt: number): BowHold {
    if (this.isDrawing) this.drawnS += dt;
    const target = { x: eye.x + ray.x * AIM_AT_M, y: eye.y + ray.y * AIM_AT_M, z: eye.z + ray.z * AIM_AT_M };
    const share = Math.min(1, this.drawnS / DRAW_S);
    return {
      rest,
      forward: unit(sub(target, rest)),
      up: UP,
      pull: this.isDrawing ? 1 - (1 - share) ** 2 : 0,
      isDrawing: this.isDrawing,
      isCharged: this.isCharged,
      arrowHand: null,
      isInReach: false,
    };
  }

  press(): void {
    this.isDrawing = true;
    this.drawnS = 0;
  }

  release({ rest, forward, pull }: BowHold): Shot | null {
    if (!this.isDrawing) return null;
    this.cancel();
    return { pos: rest, dir: forward, pull, isCharged: this.isCharged };
  }

  cancel(): void {
    this.isDrawing = false;
    this.drawnS = 0;
  }

  light(): void {
    this.isCharged = true;
  }

  get isLit(): boolean {
    return this.isCharged;
  }

  spend(): void {
    this.isCharged = false;
  }
}
