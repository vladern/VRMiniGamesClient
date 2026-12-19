import { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three } from '../../../../../../shared/aframe/three.types';
import { buildArenaLayout } from '../volley-arena-layout';
import { ArenaCrowd } from './arena-crowd';
import { buildSkyline } from './arena-skyline';
import { buildStands } from './arena-stands';
import { buildStars } from './arena-stars';

interface ArenaContext {
  el: { setObject3D: (name: string, object: unknown) => void; removeObject3D: (name: string) => void };
  data: { centerX: number; centerZ: number; reducedMotion: boolean };
  owned: Disposables;
  crowd: ArenaCrowd;
  skipFrame: boolean;
}

/** `vrmg-volley-arena`: stands with an animated crowd, city skyline and stars. */
export function volleyArenaDefinition(three: Three): Record<string, unknown> {
  return {
    schema: {
      centerX: { type: 'number', default: 0 },
      centerZ: { type: 'number', default: 0 },
      reducedMotion: { type: 'boolean', default: false },
    },

    init(this: ArenaContext) {
      const layout = buildArenaLayout({ center: { x: this.data.centerX, z: this.data.centerZ } });
      this.owned = new Disposables();
      this.crowd = new ArenaCrowd(three, layout.seats, this.owned);
      this.crowd.update(0, this.data.reducedMotion);
      this.skipFrame = false;
      const group = new three.Group();
      group.add(buildStands(three, layout, this.owned));
      group.add(this.crowd.group);
      group.add(buildSkyline(three, layout.buildings, this.owned));
      group.add(buildStars(three, this.owned));
      this.el.setObject3D('arena', group);
    },

    /** Called on points: the crowd jumps and waves harder for a moment. */
    cheer(this: ArenaContext, amount = 1) {
      this.crowd.cheer(amount);
    },

    tick(this: ArenaContext, time: number, delta: number) {
      if (this.data.reducedMotion) return;
      this.crowd.calmDown(delta);
      // Every other frame is plenty for a crowd far away.
      this.skipFrame = !this.skipFrame;
      if (!this.skipFrame) this.crowd.update(time, false);
    },

    remove(this: ArenaContext) {
      this.el.removeObject3D('arena');
      this.owned.dispose();
    },
  };
}
