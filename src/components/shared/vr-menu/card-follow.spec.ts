import { describe, expect, it } from 'vitest';
import { CardFollow } from './card-follow';

const HEAD = { x: 0.4, y: 1.6, z: -0.2 };
const CARD = { x: 0.4, y: 1.48, z: -1.45 };
const FRAME_MS = 10;

/** Where the head points after turning this much from the card. */
function turned(degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  return { x: Math.sin(angle), y: 0, z: -Math.cos(angle) };
}

describe('the card that follows the player', () => {
  it('stays still while the card is in view', () => {
    const follow = new CardFollow();
    for (let time = 0; time <= 5000; time += FRAME_MS) expect(follow.step(time, HEAD, turned(50), CARD)).toBe(false);
  });

  it.each([70, 180, -90])('comes back 600 ms after a turn of %i degrees', (degrees) => {
    const follow = new CardFollow();
    expect(follow.step(0, HEAD, turned(degrees), CARD)).toBe(false);
    expect(follow.step(599, HEAD, turned(degrees), CARD)).toBe(false);
    expect(follow.step(600, HEAD, turned(degrees), CARD)).toBe(true);
  });

  it('does not move for a glance to the side', () => {
    const follow = new CardFollow();
    expect(follow.step(0, HEAD, turned(90), CARD)).toBe(false);
    expect(follow.step(400, HEAD, turned(0), CARD)).toBe(false);
    expect(follow.step(700, HEAD, turned(90), CARD)).toBe(false);
  });

  it('does not move while the player looks at the floor', () => {
    const follow = new CardFollow();
    for (let time = 0; time <= 5000; time += FRAME_MS) expect(follow.step(time, HEAD, { x: 0, y: -1, z: 0.05 }, CARD)).toBe(false);
  });
});
