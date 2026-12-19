import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  effect,
  input,
  viewChildren,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import type { AblastSector } from '../../scene/ablast-sectors.types';
import { paintNeonTrim } from '../../scene/neon-trim';

/** Orbital deck with its railing, arches and lights, painted with the colors of the sector. */
@Component({
  selector: 'a-entity[vrmgAblastPlatform]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-platform.component.html',
})
export class AblastPlatformComponent {
  readonly sector = input.required<AblastSector>();

  private readonly trims = viewChildren<ElementRef<AframeEntity>>('trim');

  constructor() {
    effect(() => {
      for (const trim of this.trims()) this.paint(trim.nativeElement, this.sector().accent);
    });
  }

  protected onModelLoaded(event: Event): void {
    this.paint(event.currentTarget as AframeEntity, this.sector().accent);
  }

  private paint(part: AframeEntity, color: string): void {
    paintNeonTrim(part.getObject3D?.('mesh'), color);
  }
}
