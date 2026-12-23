import { describe, expect, it } from 'vitest';
import { MIN_PULL } from '../../domain/volt-bow.constants';
import { YARD_Y } from '../../domain/yard.constants';
import { FlatBow } from './flat-bow';
import { pathDots } from './path-dots';

const EYE = { x: 0, y: 1.6, z: 0 };
const REST = { x: 0.2, y: 1.4, z: -0.7 };
const AHEAD = { x: 0, y: 0, z: -1 };

describe('FlatBow', () => {
  it('draws while the button is held and shoots on release', () => {
    const bow = new FlatBow();
    expect(bow.release(bow.update(EYE, AHEAD, REST, 0.1))).toBeNull();
    bow.press();
    expect(bow.update(EYE, AHEAD, REST, 0.03).pull).toBeLessThan(MIN_PULL);
    const hold = bow.update(EYE, AHEAD, REST, 1);
    expect(hold.pull).toBe(1);
    expect(bow.release(hold)).toMatchObject({ pull: 1, isCharged: false });
    expect(bow.update(EYE, AHEAD, REST, 0.1).pull).toBe(0);
  });

  it('aims at what is under the pointer, not beside it', () => {
    const { forward } = new FlatBow().update(EYE, AHEAD, REST, 0.1);
    expect(REST.x + (forward.x / -forward.z) * 17.3).toBeCloseTo(0, 1);
  });
});

describe('pathDots', () => {
  it('goes further with a longer draw and ends at the ground', () => {
    const bow = new FlatBow();
    bow.press();
    const weak = pathDots(bow.update(EYE, AHEAD, REST, 0.2), YARD_Y, 1, 60);
    const full = pathDots(bow.update(EYE, AHEAD, REST, 1), YARD_Y, 1, 60);
    expect(full.length).toBeGreaterThan(weak.length);
    expect(weak[weak.length - 1].y).toBeLessThan(YARD_Y + 1);
  });
});
