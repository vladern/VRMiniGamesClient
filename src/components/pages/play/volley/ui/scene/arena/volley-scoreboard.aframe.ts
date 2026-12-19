import { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three } from '../../../../../../shared/aframe/three.types';
import { ScoreboardMesh } from './scoreboard-mesh';

interface ScoreboardContext {
  el: { setObject3D: (name: string, object: unknown) => void; removeObject3D: (name: string) => void };
  data: { left: number; right: number };
  owned: Disposables;
  board: ScoreboardMesh;
}

/** `vrmg-volley-scoreboard`: giant blocky seven-segment scoreboard. */
export function volleyScoreboardDefinition(three: Three): Record<string, unknown> {
  return {
    schema: {
      left: { type: 'int', default: 0 },
      right: { type: 'int', default: 0 },
    },

    init(this: ScoreboardContext) {
      this.owned = new Disposables();
      this.board = new ScoreboardMesh(three, this.owned);
      this.el.setObject3D('scoreboard', this.board.group);
    },

    update(this: ScoreboardContext) {
      this.board.show(this.data.left, this.data.right);
    },

    remove(this: ScoreboardContext) {
      this.el.removeObject3D('scoreboard');
      this.owned.dispose();
    },
  };
}
