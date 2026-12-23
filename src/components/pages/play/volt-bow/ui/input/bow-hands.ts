import { canGrabString, drawBow } from '../../domain/engine/bow-draw';
import { add, distance, scale } from '../../domain/engine/vec';
import { BOWL } from '../../domain/volt-bow.constants';
import type { Shot, Vec3 } from '../../domain/volt-bow.types';
import type { BowHold, HandPose, HandPoses, Side } from './bow-hold.types';
import { ARROW_LENGTH_M, BOWL_REACH_M, REST_OVER_GRIP_M } from './hand-axes.constants';

/**
 * The bow in two hands: one holds it, and the trigger of the other takes the string, draws and lets go.
 * The side button of the free hand passes the bow to it, for left-handed players.
 */
export class BowHands {
  private bowSide: Side = 'left';
  private isDrawing = false;
  private isCharged = false;
  /** Trigger held since the last shot: the string is taken as soon as the hand gets to it. */
  private isReaching = false;
  private hold: BowHold | null = null;

  get bowHand(): Side {
    return this.bowSide;
  }

  get freeHand(): Side {
    return this.bowSide === 'left' ? 'right' : 'left';
  }

  /** Pose of the bow in this frame; null until both controllers are on. */
  update(hands: HandPoses): BowHold | null {
    const bow = hands[this.bowSide];
    const free = hands[this.freeHand];
    if (!bow || !free) {
      this.isDrawing = false;
      return (this.hold = null);
    }
    const rest = add(bow.pos, scale(bow.up, REST_OVER_GRIP_M));
    const isInReach = canGrabString(rest, bow.forward, free.pos);
    if (this.isReaching && isInReach) {
      this.isReaching = false;
      this.isDrawing = true;
    }
    const draw = this.isDrawing ? drawBow(rest, free.pos) : null;
    this.hold = {
      rest,
      forward: draw?.dir ?? bow.forward,
      up: bow.up,
      pull: draw?.pull ?? 0,
      isDrawing: this.isDrawing,
      isCharged: this.isCharged,
      arrowHand: this.isDrawing ? null : free,
      isInReach,
    };
    return this.hold;
  }

  press(side: Side): void {
    if (side === this.freeHand && !this.isDrawing) this.isReaching = true;
  }

  /** Letting the string go shoots. */
  release(side: Side): Shot | null {
    if (side !== this.freeHand) return null;
    this.isReaching = false;
    const { hold } = this;
    if (!this.isDrawing || !hold) return null;
    this.isDrawing = false;
    return { pos: hold.rest, dir: hold.forward, pull: hold.pull, isCharged: this.isCharged };
  }

  /** The arrow has gone: the next one is a plain one. */
  spend(): void {
    this.isCharged = false;
  }

  swap(side: Side): void {
    if (side === this.freeHand && !this.isDrawing) this.bowSide = side;
  }

  /** True when a plain arrow touches the plasma. */
  isInBowl(): boolean {
    if (!this.hold || this.isCharged) return false;
    const { arrowHand, rest, forward } = this.hold;
    const touches = (at: Vec3): boolean => distance(at, BOWL) < BOWL_REACH_M;
    if (!arrowHand) return touches(add(rest, scale(forward, 0.2)));
    return touches(arrowHand.pos) || touches(tipOf(arrowHand));
  }

  light(): void {
    this.isCharged = true;
  }
}

const tipOf = ({ pos, forward }: HandPose): Vec3 => add(pos, scale(forward, ARROW_LENGTH_M));
