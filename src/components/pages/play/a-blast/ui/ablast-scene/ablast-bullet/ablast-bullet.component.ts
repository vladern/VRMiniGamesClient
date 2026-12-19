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
import type { AblastBullet } from '../../../domain/ablast.types';
import { boltGlow, boltSize, flightRotation } from '../../scene/ablast-bolts';

/** A laser bolt of the player or a plasma ball of an enemy. Its long side is +Z, along the flight. */
@Component({
  selector: 'a-entity[vrmgAblastBullet]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-bullet.component.html',
  host: {
    '[attr.position]': "bullet().x + ' ' + bullet().y + ' ' + bullet().z",
    '[attr.rotation]': 'rotation()',
  },
})
export class AblastBulletComponent {
  readonly bullet = input.required<AblastBullet>();

  protected readonly rotation = computed(() => flightRotation(this.bullet()));
  protected readonly glow = computed(() => boltGlow(this.bullet().color));
  protected readonly size = computed(() => boltSize(Boolean(this.bullet().pierce)));
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);

  sync({ x, y, z, vx, vy, vz }: AblastBullet): void {
    const bolt = this.element.nativeElement.object3D;
    bolt?.position.set(x, y, z);
    bolt?.lookAt(x + vx, y + vy, z + vz);
  }
}
