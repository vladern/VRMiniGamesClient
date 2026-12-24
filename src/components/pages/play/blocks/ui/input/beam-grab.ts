import type { BeamHand, BoardAim, GrabStep, Holder } from './beam-grab.types';

/** Cells away from its column that the hand must go to change it, so the piece never shakes between two. */
const HOLD_CELLS = 0.65;
/** A flick: the beam goes down this many rows in this time. */
const SLAM_ROWS = 4.5;
const SLAM_MS = 180;
/** Once the beam goes down this fast, the column stays: the flick must not move the piece sideways. */
const FREEZE_ROWS = 1.5;
const IDLE: GrabStep = { event: 'none', column: null };

/**
 * The falling piece held by the beam of a controller, or by a finger or the mouse. The hand carries it from column to column and a flick
 * down slams it. It moves with the hand from where it was taken, so there is no need to aim right at it.
 */
export class BeamGrab {
  private holder: Holder | null = null;
  private piece: unknown = null;
  private offset = 0;
  private lastAim: BoardAim = { x: 0, y: 0 };
  private trail: { now: number; y: number; column: number }[] = [];
  private readonly wasPressed: Record<Holder, boolean> = { left: false, right: false, pointer: false };

  get holding(): Holder | null {
    return this.holder;
  }

  letGo(): void {
    this.holder = null;
    this.trail = [];
  }

  /** The piece moved by other means, such as a turn: the hand keeps it where it is now. */
  regrip(column: number): void {
    this.offset = column - this.lastAim.x;
    this.trail = [];
  }

  /** `piece` tells one piece from the next; null when there is none in play. `column` is where it is now. */
  poll(now: number, hands: readonly BeamHand[], piece: unknown, column: number): GrabStep {
    if (piece === null || piece !== this.piece) this.letGo();
    this.piece = piece;
    let event: GrabStep['event'] = 'none';
    for (const { hand, isPressed, isOnButton, aim } of hands) {
      const isNew = isPressed && !this.wasPressed[hand];
      this.wasPressed[hand] = isPressed;
      if (!isPressed && this.holder === hand) this.letGo();
      if (!isNew || isOnButton || !aim || piece === null) continue;
      this.holder = hand;
      this.lastAim = aim;
      this.regrip(column);
      event = 'grab';
    }
    const aim = hands.find(({ hand }) => hand === this.holder)?.aim;
    if (!this.holder) return IDLE;
    if (!aim) return { event, column };
    return this.follow(now, aim, column, event);
  }

  private follow(now: number, aim: BoardAim, column: number, event: GrabStep['event']): GrabStep {
    this.lastAim = aim;
    this.trail = [...this.trail.filter((past) => now - past.now <= SLAM_MS), { now, y: aim.y, column }];
    const top = this.trail.reduce((a, b) => (b.y <= a.y ? b : a));
    const fallen = aim.y - top.y;
    if (fallen > SLAM_ROWS) {
      this.letGo();
      return { event: 'slam', column: top.column };
    }
    if (fallen > FREEZE_ROWS) return { event, column: top.column };
    const wanted = aim.x + this.offset;
    return { event, column: Math.abs(wanted - column) > HOLD_CELLS ? Math.round(wanted) : column };
  }
}
