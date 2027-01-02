import type { SeatPlace } from '../room/seat.types';
import { apart, minus, plus, times } from './points';
import { BUCKET, CUP, HOMES, STRAW_TIP } from './snack-sizes';
import type { Crumb, HandNow, Point, Snack, SnackEvent, SnackHold, SnackName } from './snacks.types';

/** How near a hand has to be. Nobody sees their own hands well in the dark. */
const REACH = 0.075;
/** The same for the mouth. */
const HAND_TO_MOUTH = 0.13;
const BUCKET_TO_MOUTH = 0.14;
const STRAW_TO_MOUTH = 0.1;
/** Part of the bucket in a handful, and part of the cup in a sip. */
const HANDFUL = 1 / 24;
const SIP = 1 / 14;
const BITE_EVERY = 0.9;
const SIP_EVERY = 0.85;
/** Seconds back on the armrest until somebody fills it. */
const FILL_AFTER = 4;
/** Share of the way back home that is left after a second. */
const HOMING = 0.0006;
const GRAVITY = -9.8;
const CRUMBS_IN_HAND = 4;
const CRUMB_LIFE = 1.6;

/** The popcorn and the drink of a seat: who holds them, what is left, and what gets eaten. */
export class SnackTray {
  readonly popcorn: Snack = { point: { x: 0, y: 0, z: 0 }, left: 1, heldBy: null };
  readonly drink: Snack = { point: { x: 0, y: 0, z: 0 }, left: 1, heldBy: null };
  /** Hands with popcorn in their fingers, and where they are. */
  readonly handfuls = new Map<string, Point>();
  crumbs: Crumb[] = [];
  private homes: Record<SnackName, Point> = { popcorn: this.popcorn.point, drink: this.drink.point };
  /** From the hand that holds each one to its base. */
  private readonly grips: Record<SnackName, Point> = { popcorn: this.popcorn.point, drink: this.drink.point };
  private readonly emptyFor: Record<SnackName, number> = { popcorn: 0, drink: 0 };
  private readonly last = new Map<string, Point>();
  private readonly speeds = new Map<string, Point>();
  private biteIn = 0;
  private sipIn = 0;

  /** Everything goes along to the new seat. */
  setSeat({ x, y, z, turn }: SeatPlace): void {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const place = (spot: Point): Point => ({ x: x + spot.x * cos + spot.z * sin, y: y + spot.y, z: z + spot.z * cos - spot.x * sin });
    this.homes = { popcorn: place(HOMES.popcorn), drink: place(HOMES.drink) };
    for (const name of ['popcorn', 'drink'] as const) Object.assign(this[name], { point: this.homes[name], heldBy: null });
    this.handfuls.clear();
    this.crumbs = [];
    this.last.clear();
  }

  /** What a hand there could take, or null. */
  within(point: Point): 'handful' | SnackName | null {
    const { popcorn, drink } = this;
    const top = plus(popcorn.point, { x: 0, y: BUCKET.height, z: 0 });
    if (point.y > top.y - 0.03 && apart(point, top) < BUCKET.top + REACH * 0.6) return 'handful';
    if (this.isBeside(point, popcorn.point, BUCKET.top, BUCKET.height)) return 'popcorn';
    if (this.isBeside(point, drink.point, CUP.top, STRAW_TIP.y)) return 'drink';
    return null;
  }

  isBusy(hand: string): boolean {
    return this.heldBy(hand) !== null;
  }

  heldBy(hand: string): SnackHold | null {
    if (this.handfuls.has(hand)) return 'handful';
    return this.drink.heldBy === hand ? 'drink' : this.popcorn.heldBy === hand ? 'popcorn' : null;
  }

  update(hands: readonly HandNow[], mouth: Point, seconds: number): SnackEvent[] {
    const events: SnackEvent[] = [];
    this.forgetLost(hands, events);
    for (const hand of hands) {
      this.measure(hand, seconds);
      if (hand.press) this.press(hand, events);
      else if (!hand.isClosed) this.letGo(hand.id, events);
      this.carry(hand);
      if (this.handfuls.has(hand.id) && apart(hand.point, mouth) < HAND_TO_MOUTH) {
        this.handfuls.delete(hand.id);
        events.push({ kind: 'crunch', hand: hand.id });
      }
    }
    this.eatFromBucket(mouth, seconds, events);
    this.sip(mouth, seconds, events);
    this.keepHouse(seconds, events);
    return events;
  }

  private isBeside(point: Point, base: Point, radius: number, height: number): boolean {
    return Math.hypot(point.x - base.x, point.z - base.z) < radius + REACH && point.y > base.y - 0.04 && point.y < base.y + height + 0.03;
  }

  private press({ id, point, press }: HandNow, events: SnackEvent[]): void {
    if (this.isBusy(id)) return;
    const within = this.within(point);
    if (!within) return;
    if (within === 'handful' && press === 'pick') {
      if (this.popcorn.left <= 0) return;
      this.popcorn.left = Math.max(0, this.popcorn.left - HANDFUL);
      this.handfuls.set(id, point);
      events.push({ kind: 'take', hand: id });
      return;
    }
    const name = within === 'drink' ? 'drink' : 'popcorn';
    this[name].heldBy = id;
    this.grips[name] = minus(this[name].point, point);
    events.push({ kind: 'grab', hand: id });
  }

  private letGo(id: string, events: SnackEvent[]): void {
    for (const name of ['popcorn', 'drink'] as const) {
      if (this[name].heldBy !== id) continue;
      this[name].heldBy = null;
      events.push({ kind: 'put', hand: id });
    }
    const handful = this.handfuls.get(id);
    if (!handful) return;
    this.handfuls.delete(id);
    const speed = this.speeds.get(id) ?? { x: 0, y: 0, z: 0 };
    for (let i = 0; i < CRUMBS_IN_HAND; i++) {
      const [sin, cos] = [Math.sin(i * 1.6), Math.cos(i * 1.6)];
      this.crumbs.push({ point: plus(handful, { x: sin * 0.012, y: 0, z: cos * 0.012 }), speed: plus(speed, { x: sin * 0.12, y: 0.1 * i, z: cos * 0.12 }), age: 0 });
    }
  }

  private carry({ id, point }: HandNow): void {
    for (const name of ['popcorn', 'drink'] as const) if (this[name].heldBy === id) this[name].point = plus(point, this.grips[name]);
    if (this.handfuls.has(id)) this.handfuls.set(id, point);
  }

  private measure({ id, point }: HandNow, seconds: number): void {
    const last = this.last.get(id);
    if (last && seconds > 0) {
      const now = times(minus(point, last), 1 / seconds);
      // One reading alone is too nervous.
      this.speeds.set(id, plus(times(this.speeds.get(id) ?? now, 0.6), times(now, 0.4)));
    }
    this.last.set(id, point);
  }

  /** A hand the headset doesn't see any more can't hold anything. */
  private forgetLost(hands: readonly HandNow[], events: SnackEvent[]): void {
    for (const id of [...this.last.keys()]) {
      if (hands.some((hand) => hand.id === id)) continue;
      this.last.delete(id);
      this.letGo(id, events);
      this.speeds.delete(id);
    }
  }

  private eatFromBucket(mouth: Point, seconds: number, events: SnackEvent[]): void {
    const { popcorn } = this;
    this.biteIn = Math.max(0, this.biteIn - seconds);
    const top = plus(popcorn.point, { x: 0, y: BUCKET.height, z: 0 });
    if (!popcorn.heldBy || popcorn.left <= 0 || this.biteIn > 0 || apart(top, mouth) > BUCKET_TO_MOUTH) return;
    popcorn.left = Math.max(0, popcorn.left - HANDFUL);
    this.biteIn = BITE_EVERY;
    events.push({ kind: 'crunch', hand: popcorn.heldBy });
  }

  private sip(mouth: Point, seconds: number, events: SnackEvent[]): void {
    const { drink } = this;
    this.sipIn = Math.max(0, this.sipIn - seconds);
    if (!drink.heldBy || this.sipIn > 0 || apart(plus(drink.point, STRAW_TIP), mouth) > STRAW_TO_MOUTH) return;
    this.sipIn = SIP_EVERY;
    events.push({ kind: drink.left > 0 ? 'sip' : 'slurp', hand: drink.heldBy });
    drink.left = Math.max(0, drink.left - SIP);
    if (drink.left < SIP / 2) drink.left = 0;
  }

  /** What nobody holds goes back to the armrest, and there it gets filled. */
  private keepHouse(seconds: number, events: SnackEvent[]): void {
    for (const name of ['popcorn', 'drink'] as const) {
      const snack = this[name];
      if (snack.left < HANDFUL / 2) snack.left = 0;
      if (snack.heldBy) {
        this.emptyFor[name] = 0;
        continue;
      }
      const home = this.homes[name];
      snack.point = apart(snack.point, home) < 0.001 ? home : plus(home, times(minus(snack.point, home), HOMING ** seconds));
      this.emptyFor[name] = snack.left === 0 ? this.emptyFor[name] + seconds : 0;
      if (this.emptyFor[name] < FILL_AFTER) continue;
      snack.left = 1;
      events.push({ kind: 'fill', hand: null });
    }
    for (const crumb of this.crumbs) {
      crumb.age += seconds;
      crumb.speed = plus(crumb.speed, { x: 0, y: GRAVITY * seconds, z: 0 });
      crumb.point = plus(crumb.point, times(crumb.speed, seconds));
    }
    if (this.crumbs.length > 0) this.crumbs = this.crumbs.filter(({ age }) => age < CRUMB_LIFE);
  }
}
