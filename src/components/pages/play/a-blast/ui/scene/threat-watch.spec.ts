import { describe, expect, it } from 'vitest';
import type { AblastBullet } from '../../domain/ablast.types';
import { ThreatWatch } from './threat-watch';

describe('ThreatWatch', () => {
  const head = { x: 0, y: 1.6, z: 0 };
  const shot = { id: 7, x: 0, y: 1.6, z: 5, vx: 0, vy: 0, vz: -6, radius: 0.1, fromPlayer: false } as AblastBullet;
  const toView = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y - 1.6, z: p.z });

  it('warns once about a shot from behind', () => {
    const watch = new ThreatWatch();
    const cues = watch.cues([shot], head, toView);
    expect(cues).toMatchObject([{ id: 7, inView: false }]);
    expect(watch.newWarnings(cues, [shot])).toHaveLength(1);
    expect(watch.newWarnings(cues, [shot])).toHaveLength(0);
  });

  it('forgets the shots that are gone', () => {
    const watch = new ThreatWatch();
    const cues = watch.cues([shot], head, toView);
    watch.newWarnings(cues, [shot]);
    watch.newWarnings([], []);
    expect(watch.newWarnings(cues, [shot])).toHaveLength(1);
  });
});
