import { describe, expect, it } from 'vitest';
import { robotHandFor, solveRobotArm } from './volley-robot-arm';
import { LOWER_LEN, ROBOT_HAND, ROBOT_SHOULDER, UPPER_LEN } from './volley-robot-arm.constants';

describe('solveRobotArm', () => {
  it('keeps the rest pose when the target is the rest hand', () => {
    const pose = solveRobotArm(ROBOT_HAND);
    const hand = robotHandFor(pose);
    expect(hand.y).toBeCloseTo(ROBOT_HAND.y, 4);
    expect(hand.z).toBeCloseTo(ROBOT_HAND.z, 4);
    expect(pose.clamped).toBe(false);
  });

  it('reaches reachable targets in front of the robot', () => {
    for (const target of [
      { y: 0.12, z: 0.2 },
      { y: 0.05, z: 0.25 },
      { y: 0.2, z: 0.15 },
    ]) {
      const pose = solveRobotArm(target);
      const hand = robotHandFor(pose);
      expect(pose.clamped).toBe(false);
      expect(hand.y).toBeCloseTo(target.y, 4);
      expect(hand.z).toBeCloseTo(target.z, 4);
    }
  });

  it('swings the arm forward (negative x rotation) to reach further', () => {
    const near = solveRobotArm({ y: 0.1, z: 0.15 });
    const far = solveRobotArm({ y: 0.1, z: 0.26 });
    expect(far.shoulder).toBeLessThan(near.shoulder);
  });

  it('stretches towards an out-of-reach target without breaking', () => {
    const pose = solveRobotArm({ y: ROBOT_SHOULDER.y, z: ROBOT_SHOULDER.z + 2 });
    expect(pose.clamped).toBe(true);
    const hand = robotHandFor(pose);
    const reach = Math.hypot(hand.y - ROBOT_SHOULDER.y, hand.z - ROBOT_SHOULDER.z);
    expect(reach).toBeCloseTo(UPPER_LEN + LOWER_LEN, 2);
    expect(hand.z).toBeGreaterThan(ROBOT_SHOULDER.z);
  });
});
