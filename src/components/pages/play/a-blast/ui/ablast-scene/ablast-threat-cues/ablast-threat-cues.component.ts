import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import type { ThreatCue } from '../../scene/ablast-threat.types';

const ARROW_DISTANCE = 0.2;
/** Half the length of the hit arc, which starts at +X. */
const HALF_ARC_RAD = (35 * Math.PI) / 180;

/** Arrows around the view for shots coming from outside it, and a red arc towards the last hit. */
@Component({
  selector: 'a-entity[vrmgAblastThreatCues]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-threat-cues.component.html',
})
export class AblastThreatCuesComponent {
  protected readonly slots = [0, 1, 2, 3];
  protected readonly hitOpacity = signal(0);
  private readonly arrows = viewChildren<ElementRef<AframeEntity>>('arrow');
  private readonly hitArc = viewChild.required<ElementRef<AframeEntity>>('hitArc');
  private readonly reducedMotion = prefersReducedMotion();

  showArrows(cues: ThreatCue[], nowS: number): void {
    const outside = cues.filter((cue) => !cue.inView);
    this.arrows().forEach((element, i) => {
      const arrow = element.nativeElement.object3D;
      if (!arrow) return;
      const cue = outside.at(i);
      arrow.visible = Boolean(cue);
      if (!cue) return;
      const beat = this.reducedMotion ? 1 : 1 + 0.25 * Math.sin(nowS * (10 + 14 * cue.urgency));
      const scale = (0.8 + 0.7 * cue.urgency) * beat;
      arrow.position.set(Math.cos(cue.angle) * ARROW_DISTANCE, Math.sin(cue.angle) * ARROW_DISTANCE, -0.5);
      arrow.rotation.set(0, 0, cue.angle - Math.PI / 2);
      arrow.scale.set(scale, scale, scale);
    });
  }

  /** `angle` is the direction of the hit on the screen plane. */
  showHit(angle: number, opacity: number): void {
    this.hitOpacity.set(opacity);
    const arc = this.hitArc().nativeElement.object3D;
    if (!arc) return;
    arc.visible = opacity > 0;
    if (arc.visible) arc.rotation.set(0, 0, angle - HALF_ARC_RAD);
  }
}
