import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  type OnDestroy,
  computed,
  inject,
  input,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { getThree } from '../../../../../../shared/aframe/three-global';
import { weaponSpec } from '../../../domain/ablast-weapons';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { BARREL_PITCH_RAD } from '../../scene/ablast-guns.constants';
import type { BlasterPose } from '../../scene/ablast-weapon-anim.types';
import { MuzzleFlash } from '../../scene/flash/muzzle-flash';

/** Flash at the tip of the barrel, in the color of the weapon. */
@Component({
  selector: 'a-entity[vrmgAblastMuzzleFlash]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-muzzle-flash.component.html',
})
export class AblastMuzzleFlashComponent implements OnDestroy {
  readonly weapon = input.required<AblastWeaponId>();
  /** Color of the default gun, which depends on the hand. */
  readonly pulseColor = input.required<string>();

  private readonly color = computed(() =>
    this.weapon() === 'pulse' ? this.pulseColor() : weaponSpec(this.weapon()).color
  );
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly isCalm = prefersReducedMotion();
  private flash: MuzzleFlash | null = null;

  apply({ flashAge, shots }: BlasterPose): void {
    this.flash ??= this.light();
    if (!this.flash) return;
    if (flashAge < 1) this.flash.draw(this.weapon(), this.color(), shots, flashAge);
    else this.flash.hide();
  }

  ngOnDestroy(): void {
    this.flash?.dispose();
  }

  private light(): MuzzleFlash | null {
    const three = getThree();
    const barrel = this.element.nativeElement.object3D;
    if (!three || !barrel) return null;
    barrel.rotation.set(BARREL_PITCH_RAD, 0, 0);
    const flash = new MuzzleFlash(three, this.isCalm);
    (barrel as unknown as { add(child: unknown): void }).add(flash.mesh);
    return flash;
  }
}
