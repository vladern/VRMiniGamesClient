import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import { MODELS } from '../models.constants';
import { Backdrop } from './backdrop';
import { CanalMist } from './canal-mist';
import type { LitCoat } from './lit-coat';

/** What doesn't take part in the game: the ruins of the yard, their plants, the mist in the pit and what is beyond. */
export class YardStage {
  readonly group: ThreeObject;
  private readonly isStill = prefersReducedMotion();
  private readonly backdrop: Backdrop;
  private readonly mist: CanalMist;
  private yard: ThreeObject = null;
  private plants: ThreeObject = null;

  constructor(
    T: Three,
    private readonly library: ModelLibrary,
    private readonly coat: LitCoat
  ) {
    this.backdrop = new Backdrop(T);
    this.mist = new CanalMist(T);
    this.group = new T.Group();
    this.group.add(this.backdrop.group, this.mist.mesh);
  }

  draw(nowS: number): void {
    this.yard ??= this.build(MODELS.yard, (model) => this.coat.wear(model));
    this.plants ??= this.build(MODELS.yardPlants, (model) => this.coat.wearLeaves(model));
    if (this.isStill) return;
    this.mist.draw(nowS);
    this.coat.blow(nowS);
  }

  burn(fire: number): void {
    this.coat.burn(fire);
  }

  /** From 0, the sunset, to 1, night. */
  darken(night: number): void {
    this.backdrop.darken(night);
    this.mist.mesh.visible = night < 0.5;
    this.coat.darken(night);
  }

  dispose(): void {
    this.backdrop.dispose();
    this.mist.dispose();
  }

  private build(url: string, dress: (model: ThreeObject) => void): ThreeObject {
    const model = this.library.copy(url);
    if (!model) return null;
    dress(model);
    this.group.add(model);
    return model;
  }
}
