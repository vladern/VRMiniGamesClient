import { beforeEach, describe, expect, it } from 'vitest';
import { directionKey } from './direction-keys';
import { ScreenSteering } from './screen-steering';

describe('ScreenSteering', () => {
  let steering: ScreenSteering;
  beforeEach(() => {
    steering = new ScreenSteering({ start: { x: 0.5, y: 0 }, keySpeed: 1.5, edge: 0.92 });
    steering.place(0, 0);
  });

  it('goes to the mouse and is pushed by a finger, inside the screen', () => {
    steering.place(0.5, -0.5);
    expect(steering.spot).toEqual({ x: 0.5, y: -0.5 });
    steering.drag(0.1, 0);
    expect(steering.spot.x).toBeGreaterThan(0.6);
    steering.drag(5, 5);
    expect(steering.spot).toEqual({ x: 0.92, y: 0.92 });
  });

  it('flies as fast on a diagonal as straight', () => {
    steering.hold('d', 'right', true);
    steering.step(0.1);
    const straight = steering.spot.x;
    steering.place(0, 0);
    steering.hold('w', 'up', true);
    steering.step(0.1);
    expect(Math.hypot(steering.spot.x, steering.spot.y)).toBeCloseTo(straight);
  });

  it('keeps flying while one of two keys for the same way is down', () => {
    steering.hold('d', 'right', true);
    steering.hold('ArrowRight', 'right', true);
    steering.hold('d', 'right', false);
    steering.step(0.1);
    expect(steering.spot.x).toBeGreaterThan(0);
    steering.release();
    const { x } = steering.spot;
    steering.step(0.1);
    expect(steering.spot.x).toBe(x);
  });

  it('knows WASD and the arrows', () => {
    expect([directionKey('W'), directionKey('ArrowLeft'), directionKey('p')]).toEqual(['up', 'left', null]);
  });
});
