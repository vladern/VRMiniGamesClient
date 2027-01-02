import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  type OnDestroy,
  input,
  viewChild,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { getThree } from '../../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { GunCocoon } from '../../scene/effects/gun-cocoon';
import { freeBones } from '../../scene/guns/bones';
import type { GunPose } from '../../scene/guns/gun-pose.types';
import type { GunRig } from '../../scene/guns/gun-rig';
import type { GunStock } from '../../scene/guns/gun-stock';
import type { HandRig } from '../../scene/guns/hand-rig';

/** The equipped gun and the hand that holds it. The guns already used stay here, so changing is instant. */
@Component({
  selector: 'a-entity[vrmgAblastGunModel]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-gun-model.component.html',
})
export class AblastGunModelComponent implements OnDestroy {
  readonly weapon = input.required<AblastWeaponId>();
  readonly side = input<'left' | 'right'>('right');

  private readonly grip = viewChild.required<ElementRef<AframeEntity>>('grip');
  private readonly guns = new Map<AblastWeaponId, GunRig>();
  private hand: HandRig | null = null;
  private cocoon: GunCocoon | null = null;

  apply(pose: GunPose, stock: GunStock): void {
    const grip: ThreeObject = this.grip().nativeElement.object3D;
    if (!grip) return;
    this.hand ??= this.hang(grip, stock.hand(this.side()));
    const weapon = this.weapon();
    let gun = this.guns.get(weapon) ?? null;
    if (!gun) {
      gun = this.hang(grip, stock.gun(weapon));
      if (gun) this.guns.set(weapon, gun);
    }
    for (const [id, { model }] of this.guns) model.visible = id === weapon;
    this.hand?.apply(pose);
    gun?.apply(pose);
  }

  /** Shows the web that holds this gun, if any. */
  glue(secondsLeft: number, nowS: number): void {
    const grip: ThreeObject = this.grip().nativeElement.object3D;
    const three = getThree();
    if (!this.cocoon) {
      if (secondsLeft <= 0 || !grip || !three) return;
      this.cocoon = new GunCocoon(three);
      grip.add(this.cocoon.group);
    }
    this.cocoon.update(secondsLeft, nowS);
  }

  /** Copies share geometry and textures; the bones and the material are their own. */
  ngOnDestroy(): void {
    this.cocoon?.dispose();
    for (const rig of [this.hand, ...this.guns.values()]) {
      if (!rig) continue;
      freeBones(rig.model);
      for (const material of rig.model.userData['materials']) material.dispose();
    }
  }

  private hang<T extends { model: ThreeObject }>(grip: ThreeObject, rig: T | null): T | null {
    if (rig) grip.add(rig.model);
    return rig;
  }
}
