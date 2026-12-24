import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BOWLS } from '../../../domain/coop/stands.constants';
import { MODELS } from '../models.constants';
import { BowlFlame } from './bowl-flame';

/** The brazier of the second player. It is only there when there is one; the first one is part of the wall. */
export class SecondBowl {
  readonly group: ThreeObject;
  private readonly flame: BowlFlame;
  private model: ThreeObject = null;

  constructor(
    T: Three,
    private readonly library: ModelLibrary
  ) {
    this.group = new T.Group();
    this.flame = new BowlFlame(T, BOWLS[1]);
    this.group.add(this.flame.mesh);
  }

  draw(isThere: boolean, bowlS: number, dt: number): void {
    this.group.visible = isThere;
    if (!isThere) return;
    this.flame.draw(bowlS, dt);
    if (this.model) return;
    this.model = this.library.copy(MODELS.brazier);
    if (!this.model) return;
    const { x, y, z } = BOWLS[1];
    this.model.position.set(x, y - 0.04, z);
    this.group.add(this.model);
  }

  dispose(): void {
    this.flame.dispose();
  }
}
