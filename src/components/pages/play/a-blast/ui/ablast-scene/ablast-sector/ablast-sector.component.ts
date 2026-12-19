import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  input,
  viewChildren,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { PROP_SPOTS } from '../../scene/ablast-sectors.constants';
import type { AblastSector } from '../../scene/ablast-sectors.types';

/** Sky and distant props of one sector. */
@Component({
  selector: 'a-entity[vrmgAblastSector]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-sector.component.html',
})
export class AblastSectorComponent {
  readonly sector = input.required<AblastSector>();

  protected readonly spots = PROP_SPOTS;
  private readonly props = viewChildren<ElementRef<AframeEntity>>('prop');

  /** Turns the props slowly, each from its own angle. */
  spin(nowS: number): void {
    this.props().forEach((prop, i) => {
      const direction = i % 2 ? 1 : -1;
      prop.nativeElement.object3D?.rotation.set(nowS * 0.03 * direction, i * 1.7 + nowS * 0.05, i * 0.6);
    });
  }
}
