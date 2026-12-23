import { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import { getThree } from '../../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { AblastEnemy } from '../../../domain/ablast.types';
import { LOOKS } from '../ablast-visuals.constants';
import { enemyLook } from '../ablast-visuals';
import { BODIES } from './bodies.constants';
import { EnemyRig } from './enemy-rig';
import { flameMesh } from './thruster-flame';

const toUrl = (asset: string): string => asset.replace(/^url\((.*)\)$/, '$1');

/** The enemy models, loaded before the first wave, and the moving copies made from them. */
export class EnemyStock {
  private readonly library = new ModelLibrary();
  private flame: ThreeObject = null;

  /** The first enemy starts to download with the page. */
  constructor() {
    this.library.preload([toUrl(LOOKS.scout.model)]);
  }

  /** The others, one after another in the order they appear. */
  preload(): void {
    void this.library.preloadInTurn([...new Set(Object.values(LOOKS).map(({ model }) => toUrl(model)))]);
  }

  /** Null until the model is ready. */
  build({ type, id }: AblastEnemy): EnemyRig | null {
    const three = getThree();
    const { model, scale } = enemyLook(type);
    const copy = this.library.copy(toUrl(model));
    if (!three || !copy) return null;
    copy.scale.setScalar(scale);
    this.flame ??= flameMesh(three);
    return new EnemyRig(copy, BODIES[type] ?? BODIES.scout, this.flame, id * 1.7);
  }

  dispose(): void {
    this.flame?.geometry.dispose();
    this.flame?.material.dispose();
    this.library.dispose();
  }
}
