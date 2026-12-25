import { FULL_DRAW_M, NEXT_ARROW_S, STRING_REST_M } from '../../domain/engine/bow-draw.constants';
import { scale, sub, unit } from '../../domain/engine/vec';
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
  private nextArrowS = 0;

  /** `rest` is where the bow floats; the pointer's ray starts at the eye. */
  update(eye: Vec3, ray: Vec3, rest: Vec3, dt: number): BowHold {
    this.nextArrowS = Math.max(0, this.nextArrowS - dt);
    if (this.isDrawing) this.drawnS += dt;
    const target = { x: eye.x + ray.x * AIM_AT_M, y: eye.y + ray.y * AIM_AT_M, z: eye.z + ray.z * AIM_AT_M };
    const share = Math.min(1, this.drawnS / DRAW_S);
    const forward = unit(sub(target, rest));
    const pull = this.isDrawing ? 1 - (1 - share) ** 2 : 0;
    const hasArrow = this.isDrawing || this.nextArrowS <= 0;
    return {
      rest,
      forward,
      up: UP,
      pull,
      isDrawing: this.isDrawing,
      isCharged: this.isCharged,
      arrow: hasArrow ? { nock: sub(rest, scale(forward, STRING_REST_M + pull * FULL_DRAW_M)), dir: forward } : null,
      isInReach: false,
      isMirrored: false,
    };
  }

  press(): void {
    this.isDrawing = true;
    this.drawnS = 0;
  }

  release({ rest, forward, up, pull }: BowHold): Shot | null {
    if (!this.isDrawing) return null;
    this.cancel();
    return { pos: rest, dir: forward, up, pull, isCharged: this.isCharged };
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
    this.nextArrowS = NEXT_ARROW_S;
  }
}
