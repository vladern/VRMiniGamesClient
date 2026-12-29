import { describe, expect, it } from 'vitest';
import type { Pose } from './company.types';
import { easePose } from './ease-pose';
import { freeSeat } from './free-seat';
import { restingHead } from './resting-head';
import { voiceSlot } from './voice-slot';

describe('freeSeat', () => {
  it('is the one that was asked for, or the one beside', () => {
    const wanted = { row: 3, column: 5 };
    expect(freeSeat(wanted, [])).toEqual(wanted);
    expect(freeSeat(wanted, [wanted])).toEqual({ row: 3, column: 4 });
    expect(freeSeat(wanted, [wanted, { row: 3, column: 4 }])).toEqual({ row: 3, column: 6 });
  });
});

describe('voiceSlot', () => {
  it('gives each listener the others in different places', () => {
    for (const listener of [0, 1, 2, 3]) {
      const slots = [0, 1, 2, 3].filter((id) => id !== listener).map((id) => voiceSlot(id, listener));
      expect(slots).toEqual([0, 1, 2]);
    }
  });
});

describe('easePose', () => {
  const pose = (x: number, turn: Pose['turn'] = [0, 0, 0, 1]): Pose => ({ at: { x, y: 0, z: 0 }, turn });

  it('gets there in a moment, without going past', () => {
    let now = pose(0);
    let last = 0;
    for (let i = 0; i < 30; i++) {
      now = easePose(now, pose(0.3), 1 / 72);
      expect(now.at.x).toBeGreaterThanOrEqual(last);
      last = now.at.x;
    }
    expect(last).toBeCloseTo(0.3, 2);
  });

  it('turns the short way', () => {
    const { turn } = easePose(pose(0, [0, 0, 0, 1]), pose(0, [0, 0, 0, -1]), 0.05);
    expect(turn[3]).toBeCloseTo(1);
  });

  it('changes seats at once', () => {
    expect(easePose(restingHead({ row: 0, column: 0 }), restingHead({ row: 3, column: 5 }), 0.01)).toEqual(restingHead({ row: 3, column: 5 }));
  });
});
