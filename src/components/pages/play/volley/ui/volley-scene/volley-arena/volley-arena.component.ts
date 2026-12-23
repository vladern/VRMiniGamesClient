import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  type OnDestroy,
  viewChild,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity, AframeScene } from '../../../../../../shared/aframe/aframe.types';
import { NightCity } from '../../../../../../shared/scenery/night-city';
import { COURT } from '../../scene/court.constants';
import { TABLE_CENTER_Z } from '../../scene/pong-vr-model.constants';

/** The rooftop: court, stands with their crowd, city, lights and the neon sign. */
@Component({
  selector: 'a-entity[vrmgVolleyArena]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-arena.component.html',
})
export class VolleyArenaComponent implements OnDestroy {
  protected readonly tableCenterZ = TABLE_CENTER_Z;
  protected readonly reducedMotion = prefersReducedMotion();
  private readonly crowd = viewChild.required<ElementRef<AframeEntity>>('crowd');

  private readonly city = new NightCity(COURT);
  private lastMs: number | null = null;

  ngOnDestroy(): void {
    this.city.dispose();
  }

  update(scene: AframeScene, nowMs: number): void {
    this.city.update(scene, Math.max(0, nowMs - (this.lastMs ?? nowMs)) / 1000);
    this.lastMs = nowMs;
  }

  cheer(amount: number): void {
    const arena = this.crowd().nativeElement.components?.['vrmg-volley-arena'] as
      | { cheer?: (amount: number) => void }
      | undefined;
    arena?.cheer?.(amount);
  }
}
