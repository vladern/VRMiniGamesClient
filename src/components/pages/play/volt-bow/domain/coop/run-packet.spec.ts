import { describe, expect, it } from 'vitest';
import { VoltBowEngine } from '../volt-bow.engine';
import { newRaider } from '../engine/raider-march';
import type { VoltBowState } from '../volt-bow.types';
import { runPacket, readRun } from './run-packet';
import { eventTuple, poseTuple, shotTuple, toEvent, toPose, toShot } from './tuples';

const V = { x: 1.25, y: -2.5, z: -9.125 };
/** What the network does to a packet. */
const sent = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function busyRun(machines: number): VoltBowState {
  const state = new VoltBowEngine().getState();
  const raiders = Array.from({ length: machines }, (_, i) => ({ ...newRaider(i + 1, i % 5 ? 'grunt' : 'brute', 'ramp', 0.5, 1.123456), at: i * 1.7654321, hurtS: 0.123456, spent: i % 2 ? [] : [0, 2] }) as const);
  const about = { pos: V, vel: V, dir: V, turn: V };
  return {
    ...state, status: 'wave', wave: 9, score: 12345, raiders: raiders.map((raider) => ({ ...raider })),
    arrows: Array.from({ length: 6 }, (_, i) => ({ ...about, id: 100 + i, isCharged: i === 0, from: V, ageS: 0.25, shot: i, archer: i % 2 })),
    stuck: [{ id: 7, pos: V, dir: V, leftS: 19.5, raider: null }, { id: 8, pos: V, dir: V, leftS: 19.9, raider: 3 }, { id: 9, pos: V, dir: V, leftS: 3, raider: null }],
    loose: [{ ...about, id: 10, leftS: 11.5 }],
    lanterns: [{ id: 11, pos: V, heading: -1, ageS: 2 }],
  };
}

describe('the run in a packet', () => {
  it('arrives as it was', () => {
    const state = busyRun(3);
    const run = readRun(sent(runPacket(state)))!;
    expect(run).toMatchObject({ status: 'wave', wave: 9, score: 12345, whole: [0, 1, 2], traps: { bridge: null, block: null } });
    expect(run.raiders[2]).toMatchObject({ id: 3, kind: 'grunt', route: 'ramp', at: 3.531, spent: [0, 2], hp: 1 });
    expect(run.arrows[0]).toMatchObject({ id: 100, archer: 0, isCharged: true, pos: V, vel: V });
    // Only the new ones: the guest already knows the rest.
    expect(run.stuck.map(({ id, raider }) => [id, raider])).toEqual([[7, null], [8, 3]]);
    expect(run.loose[0]).toMatchObject({ id: 10, turn: V });
    expect(run.lanterns[0]).toMatchObject({ heading: -1, pos: V });
  });

  it('is small even with a full yard', () => {
    expect(JSON.stringify(runPacket(busyRun(16))).length).toBeLessThan(2600);
  });

  it('is not anything else', () => {
    expect(readRun(undefined)).toBeNull();
    expect(readRun({ snap3d: {} })).toBeNull();
  });
});

describe('events, shots and poses', () => {
  it('arrive as they were', () => {
    const down = { type: 'raider-down', at: V, dir: V, raider: { id: 4, kind: 'guard' }, isEyeHit: true, points: 400 } as const;
    expect(toEvent(sent(eventTuple(down)))).toEqual(down);
    expect(toEvent(sent(eventTuple({ type: 'wave' })))).toEqual({ type: 'wave', isEyeHit: false });
    expect(toEvent(sent(eventTuple({ type: 'shot', at: V, dir: V, pull: 0.5, archer: 1 })))).toMatchObject({ pull: 0.5, archer: 1 });
    const shot = { pos: V, dir: V, pull: 0.75, isCharged: true };
    expect(toShot(sent(shotTuple(shot)))).toEqual(shot);
    const bow = { rest: V, forward: V, up: V, pull: 0.5, isCharged: false, isMirrored: true, hand: V, arrow: V };
    for (const pose of [{ eye: V, ahead: V, bow }, { eye: V, ahead: V, bow: { ...bow, arrow: null } }, { eye: V, ahead: V, bow: null }]) expect(toPose(sent(poseTuple(pose)))).toEqual(pose);
  });
});
