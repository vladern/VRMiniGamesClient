import { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import { getThree } from '../../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { GUNS, HAND_MODEL } from '../ablast-guns.constants';
import { wearOwnBones } from './bones';
import { GunRig } from './gun-rig';
import { HandRig } from './hand-rig';

/** The models of the guns and the hand, loaded once for both hands and the flat screen. */
export class GunStock {
  private readonly library = new ModelLibrary();

  /** What the player sees first starts to download with the page. */
  constructor() {
    this.library.preload([HAND_MODEL, GUNS[0].model]);
  }

  /** The other guns, one after another. */
  preload(): void {
    void this.library.preloadInTurn(GUNS.map(({ model }) => model));
  }

  /** Null until the model is ready. */
  gun(weapon: AblastWeaponId): GunRig | null {
    const model = this.copy(GUNS.find((gun) => gun.weapon === weapon)?.model ?? GUNS[0].model);
    return model && new GunRig(getThree(), model, weapon);
  }

  /** Null until the model is ready. */
  hand(side: 'left' | 'right'): HandRig | null {
    const model = this.copy(HAND_MODEL);
    if (!model) return null;
    model.scale.x = side === 'left' ? -1 : 1;
    return new HandRig(getThree(), model);
  }

  dispose(): void {
    this.library.dispose();
  }

  private copy(url: string): ThreeObject | null {
    const model = this.library.copy(url);
    if (model) wearOwnBones(getThree(), model);
    return model;
  }
}
