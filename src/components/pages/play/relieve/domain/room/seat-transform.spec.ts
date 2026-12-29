import { describe, expect, it } from 'vitest';
import { seatTransform } from './seat-transform';

/** A point of the cinema, seen from the real room. */
const place = ({ x, y, z, turn }: ReturnType<typeof seatTransform>, [px, py, pz]: number[]): number[] => [
  x + px * Math.cos(turn) + pz * Math.sin(turn),
  y + py,
  z + pz * Math.cos(turn) - px * Math.sin(turn),
];

describe('seatTransform', () => {
  it('leaves everything in place when the head is where the eyes have to be', () => {
    const stance = { x: 1, y: 1.2, z: -2, turn: 0.4 };
    const { x, y, z, turn } = seatTransform(stance, stance);
    for (const value of [x, y, z, turn]) expect(value).toBeCloseTo(0);
  });

  it('puts the head at the seat, looking the same way', () => {
    const head = { x: 0.3, y: 1.6, z: -0.5, turn: 1.1 };
    const eyes = { x: 2, y: 2.4, z: 10, turn: 0.1 };
    const origin = seatTransform(head, eyes);
    const [x, y, z] = place(origin, [eyes.x, eyes.y, eyes.z]);
    expect(x).toBeCloseTo(head.x);
    expect(y).toBeCloseTo(head.y);
    expect(z).toBeCloseTo(head.z);
    // One metre in front of the seat has to be one metre in front of the head.
    const ahead = place(origin, [eyes.x - Math.sin(eyes.turn), eyes.y, eyes.z - Math.cos(eyes.turn)]);
    expect(ahead[0]).toBeCloseTo(head.x - Math.sin(head.turn));
    expect(ahead[2]).toBeCloseTo(head.z - Math.cos(head.turn));
  });
});
