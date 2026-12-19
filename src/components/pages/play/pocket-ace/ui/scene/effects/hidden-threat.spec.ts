import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from '../../../domain/pocket-ace.engine';
import type { Vec3 } from '../../../domain/pocket-ace.types';
import { hiddenThreat } from './hidden-threat';

const AHEAD = { x: 0, y: 0, z: -1 };

function withBullet(pos: Vec3, vel: Vec3) {
  const state = new PocketAceEngine().getState();
  state.head = { x: 0, y: 1.6, z: 0 };
  state.ship.pos = { x: 0, y: 1.4, z: -0.4 };
  state.bullets.push({ id: 1, pos, vel, radius: 0.03, ageS: 1, grazed: false });
  return state;
}

describe('hiddenThreat', () => {
  it('warns about a bullet that comes from the side', () => {
    const side = { x: 0.8, y: 1.4, z: -0.1 };
    expect(hiddenThreat(withBullet(side, { x: -1, y: 0, z: 0 }), AHEAD)).toEqual(side);
  });

  it('says nothing about bullets in sight, far away or leaving', () => {
    expect(hiddenThreat(withBullet({ x: 0, y: 1.5, z: -1.2 }, { x: 0, y: 0, z: 1 }), AHEAD)).toBeNull();
    expect(hiddenThreat(withBullet({ x: 2, y: 1.4, z: 0 }, { x: -1, y: 0, z: 0 }), AHEAD)).toBeNull();
    expect(hiddenThreat(withBullet({ x: 0.8, y: 1.4, z: -0.1 }, { x: 1, y: 0, z: 0 }), AHEAD)).toBeNull();
  });
});
