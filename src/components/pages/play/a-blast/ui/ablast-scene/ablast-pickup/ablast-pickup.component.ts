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
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { weaponSpec } from '../../../domain/ablast-weapons';
import type { AblastPickup } from '../../../domain/ablast.types';

/** Weapon core: a spinning hologram crate, shot to equip it. */
@Component({
  selector: 'a-entity[vrmgAblastPickup]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-pickup.component.html',
  host: { '[attr.position]': "pickup().x + ' ' + pickup().y + ' ' + pickup().z" },
})
export class AblastPickupComponent {
  readonly pickup = input.required<AblastPickup>();

  protected readonly weapon = computed(() => weaponSpec(this.pickup().weapon));
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly crate = viewChild.required<ElementRef<AframeEntity>>('crate');
  private readonly reducedMotion = prefersReducedMotion();

  sync({ id, x, y, z }: AblastPickup, nowS: number): void {
    const bob = this.reducedMotion ? 0 : Math.sin(nowS * 2.4 + id) * 0.08;
    this.element.nativeElement.object3D?.position.set(x, y + bob, z);
    if (!this.reducedMotion) this.crate().nativeElement.object3D?.rotation.set(nowS * 0.7, nowS * 1.6, 0);
  }
}
