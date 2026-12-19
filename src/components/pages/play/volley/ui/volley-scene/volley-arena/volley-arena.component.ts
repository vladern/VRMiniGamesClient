import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  viewChild,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { TABLE_CENTER_Z } from '../../scene/pong-vr-model.constants';
import { LIGHT_BEAMS, NEON_PILLARS } from '../../scene/volley-scene.constants';

/** The rooftop: stands with their crowd, skyline, lights, pillars and the neon sign. */
@Component({
  selector: 'a-entity[vrmgVolleyArena]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-arena.component.html',
})
export class VolleyArenaComponent {
  protected readonly tableCenterZ = TABLE_CENTER_Z;
  protected readonly pillars = NEON_PILLARS;
  protected readonly beams = LIGHT_BEAMS;
  protected readonly reducedMotion = prefersReducedMotion();
  private readonly crowd = viewChild.required<ElementRef<AframeEntity>>('crowd');

  cheer(amount: number): void {
    const arena = this.crowd().nativeElement.components?.['vrmg-volley-arena'] as
      | { cheer?: (amount: number) => void }
      | undefined;
    arena?.cheer?.(amount);
  }
}
