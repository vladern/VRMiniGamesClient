import { alignment, drawBow, nockAtRest, turnTo } from '../../domain/engine/bow-draw';
import { FULL_DRAW_M, NEXT_ARROW_S, NOCK_M, STRING_REST_M, TURN_S } from '../../domain/engine/bow-draw.constants';
import { ARROW_LENGTH_M } from '../../domain/engine/arrow-body.constants';
import { add, along, distance, scale } from '../../domain/engine/vec';
import { BOWL } from '../../domain/volt-bow.constants';
import type { Shot, Vec3 } from '../../domain/volt-bow.types';
import type { BowHold, HandPose, HandPoses, HeldArrow, Side } from './bow-hold.types';
import { BOWL_REACH_M, FINGERS_M, REST_OVER_GRIP_M } from './hand-axes.constants';

/**
 * The bow in two hands, as in Longbow: one holds it and the other has the arrow, that lines up by itself near the string.
 * The trigger nocks it, pulling back draws and letting go shoots; the next arrow comes to the hand on its own.
 * The side button of the free hand passes the bow to it, for left-handed players.
 */
export class BowHands {
  private bowSide: Side = 'left';
  private isCharged = false;
  /** Trigger held since the last shot: the arrow is nocked as soon as the hand gets to the string. */
  private isReaching = false;
  /** Seconds with the string in the hand, and where the bow pointed when it was taken. */
  private drawing: { heldS: number; startDir: Vec3 } | null = null;
  /** After letting go, the bow turns back to where its hand points. */
  private settling: { ageS: number; from: Vec3 } | null = null;
  private nextArrowS = 0;
  private hold: BowHold | null = null;

  get bowHand(): Side {
    return this.bowSide;
  }

  get freeHand(): Side {
    return this.bowSide === 'left' ? 'right' : 'left';
  }

  /** Pose of the bow in this frame; null until both controllers are on. */
  update(hands: HandPoses, eye: Vec3, dt: number): BowHold | null {
    const bow = hands[this.bowSide];
    const free = hands[this.freeHand];
    this.nextArrowS = Math.max(0, this.nextArrowS - dt);
    if (!bow || !free) {
      this.drawing = null;
      return (this.hold = null);
    }
    const rest = add(bow.pos, scale(bow.up, REST_OVER_GRIP_M));
    const hand = add(free.pos, scale(free.forward, FINGERS_M));
    const idle = this.settle(bow.forward, dt);
    const toString = distance(hand, nockAtRest(rest, idle));
    const isInReach = toString < NOCK_M;
    if (this.isReaching && isInReach) {
      this.isReaching = false;
      this.drawing = { heldS: 0, startDir: idle };
    }
    const about = { rest, up: bow.up, isCharged: this.isCharged, isInReach, isMirrored: this.bowSide === 'right' };
    if (this.drawing) {
      this.drawing.heldS += dt;
      const { dir, pull } = drawBow({ rest, hand, eye, ...this.drawing });
      const nock = add(rest, scale(dir, -STRING_REST_M - pull * FULL_DRAW_M));
      return (this.hold = { ...about, forward: dir, pull, isDrawing: true, arrow: { nock, dir } });
    }
    const arrow = this.nextArrowS > 0 ? null : this.carry({ ...free, pos: hand }, rest, idle, alignment(toString));
    return (this.hold = { ...about, forward: idle, pull: 0, isDrawing: false, arrow });
  }

  press(side: Side): void {
    if (side === this.freeHand && !this.drawing) this.isReaching = true;
  }

  /** Letting the string go shoots. */
  release(side: Side): Shot | null {
    if (side !== this.freeHand) return null;
    this.isReaching = false;
    const { hold } = this;
    if (!this.drawing || !hold) return null;
    this.drawing = null;
    this.settling = { ageS: 0, from: hold.forward };
    return { pos: hold.rest, dir: hold.forward, pull: hold.pull, isCharged: this.isCharged };
  }

  /** The arrow has gone: the next one is a plain one, and takes a moment to come. */
  spend(): void {
    this.isCharged = false;
    this.nextArrowS = NEXT_ARROW_S;
  }

  swap(side: Side): void {
    if (side !== this.freeHand || this.drawing) return;
    this.bowSide = side;
    this.settling = null;
  }

  /** True when a plain arrow touches the plasma. */
  isInBowl(): boolean {
    const arrow = this.hold?.arrow;
    if (!arrow || this.isCharged) return false;
    const touches = (at: Vec3): boolean => distance(at, BOWL) < BOWL_REACH_M;
    return touches(add(arrow.nock, scale(arrow.dir, ARROW_LENGTH_M))) || (!this.drawing && touches(arrow.nock));
  }

  light(): void {
    this.isCharged = true;
  }

  private settle(forward: Vec3, dt: number): Vec3 {
    if (!this.settling) return forward;
    this.settling.ageS += dt;
    const t = this.settling.ageS / TURN_S;
    if (t < 1) return turnTo(this.settling.from, forward, t);
    this.settling = null;
    return forward;
  }

  /** The arrow in the free hand; close to the string it goes to its place on the bow. */
  private carry({ pos, forward }: HandPose, rest: Vec3, bowForward: Vec3, aligned: number): HeldArrow {
    return { nock: along(pos, nockAtRest(rest, bowForward), aligned), dir: turnTo(forward, bowForward, aligned) };
  }
}
