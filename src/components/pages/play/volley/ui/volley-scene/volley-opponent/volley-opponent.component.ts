import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import type { RobotRig } from '../../scene/robot-rig';
import { createRobotRig, robotBodyPosition } from '../../scene/robot-pose';

/** The robot behind the far end, with its name and what it says. Its arm follows the paddle. */
@Component({
  selector: 'a-entity[vrmgVolleyOpponent]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-opponent.component.html',
})
export class VolleyOpponentComponent {
  readonly name = input.required<string>();
  readonly speech = input<string | null>(null);

  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly reducedMotion = prefersReducedMotion();
  private rig: RobotRig | null = null;

  follow(paddleX: number, paddleZ: number, now: number): void {
    const body = robotBodyPosition(paddleX, paddleZ, this.reducedMotion ? 0 : now);
    this.element.nativeElement.object3D?.position.set(body.x, body.y, body.z);
    this.rig?.reach(body, paddleZ);
  }

  protected onModelLoaded(event: Event): void {
    this.rig = createRobotRig((event as CustomEvent<{ model?: unknown }>).detail?.model);
  }
}
