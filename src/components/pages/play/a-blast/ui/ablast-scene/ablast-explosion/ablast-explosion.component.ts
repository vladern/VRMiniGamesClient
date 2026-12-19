import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AblastExplosion } from '../../../domain/ablast.types';
import { explosionSparks } from '../../scene/ablast-motion';
import { explosionRings } from '../../scene/ablast-visuals';

const SPARKS = 10;

/** Hot core ring, a faster cyan shock ring and sparks, all drawn from the age of the explosion. */
@Component({
  selector: 'a-entity[vrmgAblastExplosion]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-explosion.component.html',
  host: { '[attr.position]': "explosion().x + ' ' + explosion().y + ' ' + explosion().z" },
})
export class AblastExplosionComponent {
  readonly explosion = input.required<AblastExplosion>();

  protected readonly rings = computed(() => {
    const { age, maxAge, scale } = this.explosion();
    return explosionRings(age, maxAge, scale);
  });
  protected readonly sparks = computed(() => {
    const { age, maxAge, scale, id } = this.explosion();
    return explosionSparks(age, maxAge, scale, id, this.reducedMotion ? 0 : SPARKS);
  });
  private readonly reducedMotion = prefersReducedMotion();
}
