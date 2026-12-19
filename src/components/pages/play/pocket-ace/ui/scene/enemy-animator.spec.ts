import { describe, expect, it, vi } from 'vitest';
import type { PocketAceEnemy } from '../../domain/pocket-ace.types';
import { PETAL_AIM_RAD, RECOIL_SLIDE } from './animation.constants';
import { EnemyAnimator } from './enemy-animator';

const part = (name: string) => ({
  name,
  position: { clone: vi.fn(), copy: vi.fn() },
  quaternion: { clone: vi.fn(), copy: vi.fn() },
  rotateY: vi.fn(),
  translateY: vi.fn(),
});

const animate = (name: string) => {
  const node = part(name);
  const setScalar = vi.fn();
  const mesh = { scale: { setScalar }, traverse: (visit: (n: unknown) => void) => [node, part('model')].forEach(visit) };
  return { node, setScalar, animator: new EnemyAnimator(mesh) };
};

const enemy = (over: Partial<PocketAceEnemy>): PocketAceEnemy =>
  ({ kind: 'bloom', ageS: 10, fireS: 1, hp: 10, maxHp: 10, ...over }) as PocketAceEnemy;

describe('EnemyAnimator', () => {
  it('finds only the moving parts', () => {
    const { rig } = animate('petal_3').animator;
    expect(rig.petal).toHaveLength(1);
    expect(Object.values(rig).flat()).toHaveLength(1);
  });

  it('grows from nothing to full size when it appears', () => {
    const { animator, setScalar } = animate('petal_0');
    animator.update(enemy({ ageS: 0 }), 0.01);
    expect(setScalar).toHaveBeenLastCalledWith(0.01);
    animator.update(enemy({ ageS: 5 }), 0.01);
    expect(setScalar).toHaveBeenLastCalledWith(1);
  });

  it('closes the petals to aim', () => {
    const { animator, node } = animate('petal_0');
    animator.update(enemy({ fireS: 0 }), 0.01);
    expect(node.rotateY.mock.lastCall?.[0]).toBeGreaterThan(PETAL_AIM_RAD - 0.1);
  });

  it('kicks the guns back right after a volley, not before', () => {
    const { animator, node } = animate('gun_2');
    animator.update(enemy({ kind: 'fan', fireS: 0.01 }), 0.01);
    expect(node.translateY).not.toHaveBeenCalled();
    animator.update(enemy({ kind: 'fan', fireS: 2.2 }), 0.01);
    expect(node.translateY).toHaveBeenLastCalledWith(-RECOIL_SLIDE);
  });

  it('spins the ring faster when it is about to fire', () => {
    const { animator, node } = animate('ring');
    const step = (fireS: number) => {
      const before = node.rotateY.mock.lastCall?.[0] ?? 0;
      animator.update(enemy({ kind: 'hive', fireS }), 0.1);
      return node.rotateY.mock.lastCall?.[0] - before;
    };
    const calm = step(1);
    expect(step(0.1)).toBeGreaterThan(calm);
  });
});
