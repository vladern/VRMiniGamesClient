import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MAX_DEFLECTOR_CHARGES, deflectorCharges } from '../../../domain/ablast-deflector';

const FULL = '#7dfcff';
const LOW = '#ff4d6d';
const LOW_CHARGES = 2;

/** Energy disc that stops shots. Its rim empties with every block. */
@Component({
  selector: 'a-entity[vrmgAblastDeflector]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-deflector.component.html',
})
export class AblastDeflectorComponent {
  readonly energy = input.required<number>();
  readonly flashing = input.required<boolean>();
  readonly radius = input.required<number>();

  private readonly charges = computed(() => deflectorCharges(this.energy()));
  protected readonly color = computed(() => (this.charges() <= LOW_CHARGES ? LOW : FULL));
  protected readonly rimDeg = computed(() => Math.max(1, (360 * this.charges()) / MAX_DEFLECTOR_CHARGES));
  protected readonly fill = computed(() => this.material(this.flashing() ? 0.5 : 0.14));
  protected readonly grid = computed(() => this.material(0.4));
  protected readonly rim = computed(() => this.material(0.95));

  private material(opacity: number): string {
    return `shader: flat; side: double; color: ${this.color()}; transparent: true; opacity: ${opacity}; depthWrite: false; blending: additive`;
  }
}
