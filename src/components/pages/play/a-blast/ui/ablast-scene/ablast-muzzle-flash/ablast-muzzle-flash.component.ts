import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { weaponSpec } from '../../../domain/ablast-weapons';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { BARREL_PITCH_RAD } from '../../scene/ablast-guns.constants';
import { VISOR_ORDER } from '../../scene/ablast-visor.constants';
import type { BlasterPose } from '../../scene/ablast-weapon-anim.types';

/** Flash at the tip of the barrel, in the color of the weapon. */
@Component({
  selector: 'a-entity[vrmgAblastMuzzleFlash]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-muzzle-flash.component.html',
})
export class AblastMuzzleFlashComponent {
  readonly weapon = input.required<AblastWeaponId>();
  /** Color of the default gun, which depends on the hand. */
  readonly pulseColor = input.required<string>();

  protected readonly color = computed(() =>
    this.weapon() === 'pulse' ? this.pulseColor() : weaponSpec(this.weapon()).color
  );
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);

  apply({ flashVisible, flashScale, flashSpinRad }: BlasterPose): void {
    const flash = this.element.nativeElement.object3D;
    if (!flash) return;
    flash.visible = flashVisible;
    // Like the gun it comes from, the flash goes in front of the visor.
    if (flashVisible) flash.traverse((node) => (node.renderOrder = VISOR_ORDER + 1));
    flash.scale.set(flashScale, flashScale, flashScale);
    flash.rotation.set(BARREL_PITCH_RAD, 0, flashSpinRad);
  }
}
