import { describe, expect, it } from 'vitest';
import { seatPlace } from '../room/seat-place';
import { ROOM_PLAN } from '../room/room-plan';
import { minus, plus } from './points';
import { BUCKET, STRAW_TIP } from './snack-sizes';
import { SnackTray } from './snack-tray';
import type { HandNow, Point, SnackEvent } from './snacks.types';

const STEP = 1 / 72;
const seat = seatPlace({ row: 2, column: 1 });
const mouth: Point = { x: seat.x, y: seat.y + ROOM_PLAN.eyeHeight - 0.08, z: seat.z - 0.08 };

function sitDown() {
  const tray = new SnackTray();
  tray.setSeat(seat);
  const heard: SnackEvent['kind'][] = [];
  const hand = (point: Point, press: HandNow['press'] = null, isClosed = true): void => {
    heard.push(...tray.update([{ id: 'right', point, press, isClosed }], mouth, STEP).map(({ kind }) => kind));
  };
  /** Closed around something, until it is where it has to be. */
  const move = (from: Point, to: Point, seconds = 0.5): void => {
    for (let t = 0; t <= seconds; t += STEP) hand(plus(from, { x: ((to.x - from.x) * t) / seconds, y: ((to.y - from.y) * t) / seconds, z: ((to.z - from.z) * t) / seconds }));
    hand(to);
  };
  const wait = (seconds: number): void => {
    for (let t = 0; t < seconds; t += STEP) heard.push(...tray.update([], mouth, STEP).map(({ kind }) => kind));
  };
  return { tray, heard, hand, move, wait };
}

const top = (tray: SnackTray): Point => plus(tray.popcorn.point, { x: 0, y: BUCKET.height + 0.01, z: 0 });

describe('SnackTray', () => {
  it('has one snack on each side of the seat, within reach', () => {
    const { tray } = sitDown();
    for (const { point } of [tray.popcorn, tray.drink]) expect(Math.hypot(point.x - seat.x, point.z - seat.z)).toBeCloseTo(0.5, 1);
    expect(tray.within({ ...mouth, z: mouth.z - 0.4 })).toBeNull();
  });

  it('takes a handful to the mouth, and there is a little less', () => {
    const { tray, heard, hand, move } = sitDown();
    const from = top(tray);
    hand(from, 'pick');
    expect(tray.isBusy('right')).toBe(true);
    move(from, mouth);
    expect(heard).toEqual(['take', 'crunch']);
    expect(tray.popcorn.left).toBeCloseTo(23 / 24);
    expect(tray.popcorn.heldBy).toBeNull();
    expect(tray.isBusy('right')).toBe(false);
  });

  it('drops the popcorn that is let go on the way', () => {
    const { tray, heard, hand, wait } = sitDown();
    hand(top(tray), 'pick');
    hand(top(tray), null, false);
    expect(tray.crumbs).toHaveLength(4);
    const { y } = tray.crumbs[0].point;
    wait(0.4);
    expect(tray.crumbs[0].point.y).toBeLessThan(y - 0.3);
    wait(2);
    expect(tray.crumbs).toHaveLength(0);
    expect(heard).toEqual(['take']);
  });

  it('eats out of the bucket until it is empty, and then somebody fills it', () => {
    const { tray, heard, hand, move, wait } = sitDown();
    const side = plus(tray.popcorn.point, { x: 0.1, y: 0.05, z: 0 });
    const home = tray.popcorn.point;
    hand(side, 'pick');
    const near = plus(minus(side, home), { ...mouth, y: mouth.y - BUCKET.height - 0.04 });
    move(side, near);
    for (let t = 0; t < 24; t += STEP) hand(near);
    expect(tray.popcorn.left).toBe(0);
    expect(heard.filter((kind) => kind === 'crunch')).toHaveLength(24);
    hand(near, null, false);
    wait(1.5);
    expect(tray.popcorn.point.x).toBeCloseTo(home.x, 2);
    wait(3);
    expect(tray.popcorn.left).toBe(1);
    expect(heard.at(-1)).toBe('fill');
  });

  it('drinks through the straw, which sounds different when there is nothing left', () => {
    const { tray, heard, hand, move } = sitDown();
    const from = plus(tray.drink.point, { x: 0.05, y: 0.08, z: 0 });
    hand(from, 'grab');
    const to = plus(from, minus(mouth, plus(tray.drink.point, STRAW_TIP)));
    move(from, to);
    for (let t = 0; t < 14; t += STEP) hand(to);
    expect(heard.filter((kind) => kind === 'sip')).toHaveLength(14);
    expect(heard).toContain('slurp');
    expect(tray.drink.left).toBe(0);
  });

  it('lets go of everything when the hand is lost or the seat changes', () => {
    const { tray, hand, wait } = sitDown();
    hand(plus(tray.drink.point, { x: 0.05, y: 0.08, z: 0 }), 'pick');
    expect(tray.drink.heldBy).toBe('right');
    wait(0.1);
    expect(tray.drink.heldBy).toBeNull();
    const other = seatPlace({ row: 5, column: 9 });
    tray.setSeat(other);
    expect(Math.hypot(tray.drink.point.x - other.x, tray.drink.point.z - other.z)).toBeLessThan(0.55);
  });
});
