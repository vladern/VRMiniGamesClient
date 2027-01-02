import { describe, expect, it } from 'vitest';
import type { AblastEnemy } from '../../../domain/ablast.types';
import { threadsOf } from './threads-of';

const enemy = (id: number, type: AblastEnemy['type'], more: Partial<AblastEnemy> = {}): AblastEnemy =>
  ({ id, type, x: id, y: 2, z: -6, ...more }) as AblastEnemy;
const RUN = { x: 0, y: 0, z: 1 };

describe('threadsOf', () => {
  it('hangs the spiders that wait, and cuts the silk when they leap', () => {
    expect(threadsOf([enemy(1, 'hopper'), enemy(2, 'spitter'), enemy(3, 'scout'), enemy(4, 'bomb')]).map(({ kind }) => kind)).toEqual(['silk', 'silk']);
    expect(threadsOf([enemy(1, 'hopper', { dive: RUN })])).toEqual([]);
  });

  it('ties a pair of weavers once, with a laser on their way', () => {
    const pair = [enemy(1, 'weaver', { linkTo: 2, dive: RUN }), enemy(2, 'weaver', { linkTo: 1, dive: RUN })];
    expect(threadsOf(pair)).toEqual([{ kind: 'laser', from: { x: 1, y: 2, z: -6 }, to: { x: 2, y: 2, z: -6 } }]);
    expect(threadsOf(pair.slice(1))).toEqual([]);
  });

  it('ties a nurse to her mother', () => {
    expect(threadsOf([enemy(1, 'hive'), enemy(2, 'nurse', { orbitOf: 1 })]).map(({ kind }) => kind)).toEqual(['medicine']);
  });
});
