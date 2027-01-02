import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { muzzleShiftAttr } from '../../scene/ablast-guns';
import type { BlasterPose } from '../../scene/ablast-weapon-anim.types';
import type { GunStock } from '../../scene/guns/gun-stock';
import { AblastGunModelComponent } from '../ablast-gun-model/ablast-gun-model.component';
import { AblastMuzzleFlashComponent } from '../ablast-muzzle-flash/ablast-muzzle-flash.component';

const DEG = Math.PI / 180;
/** Lower right corner of the flat screen. */
const HOME = { x: 0.26, y: -0.24, z: -0.46 };
/** Nearer to the middle, behind the disc. */
const SHIELD_HOME = { x: 0.09, y: -0.17, z: -0.56 };
const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

/** The gun in front of the camera on a flat screen. */
@Component({
  selector: 'a-entity[vrmgAblastDesktopGun]',
  imports: [AblastGunModelComponent, AblastMuzzleFlashComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-desktop-gun.component.html',
})
export class AblastDesktopGunComponent {
  readonly weapon = input.required<AblastWeaponId>();

  protected readonly muzzleShift = computed(() => muzzleShiftAttr(this.weapon()));
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly model = viewChild.required(AblastGunModelComponent);
  private readonly flash = viewChild.required(AblastMuzzleFlashComponent);

  glue(secondsLeft: number, nowS: number): void {
    this.model().glue(secondsLeft, nowS);
  }

  apply(pose: BlasterPose, stock: GunStock): void {
    const gun = this.element.nativeElement.object3D;
    const { shield } = pose.gun;
    gun?.position.set(
      mix(HOME.x, SHIELD_HOME.x, shield) + pose.offsetX,
      mix(HOME.y, SHIELD_HOME.y, shield) + pose.offsetY,
      mix(HOME.z, SHIELD_HOME.z, shield) + pose.offsetZ
    );
    gun?.rotation.set(pose.pitchDeg * DEG, 0, pose.rollDeg * DEG);
    this.model().apply(pose.gun, stock);
    this.flash().apply(pose);
  }
}
