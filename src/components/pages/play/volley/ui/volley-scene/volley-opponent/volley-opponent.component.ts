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
import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import { TABLE_HALF_L, TABLE_HALF_W } from '../../../domain/table-pong.constants';
import type { TablePongState } from '../../../domain/table-pong.types';
import type { RobotRig } from '../../scene/robot-rig';
import type { RobotMood } from '../../scene/robot-mood';
import { createRobotMood, createRobotRig, robotBodyPosition } from '../../scene/robot-pose';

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
  private mood: RobotMood | null = null;

  /** The arm goes with the paddle and the eyes with the ball. */
  follow({ p2X, p2Z, ballX, ballZ }: TablePongState, now: number): void {
    const body = robotBodyPosition(p2X, p2Z, this.reducedMotion ? 0 : now);
    this.element.nativeElement.object3D?.position.set(body.x, body.y, body.z);
    this.rig?.reach(body, p2Z);
    if (this.reducedMotion) return;
    const aside = Math.max(-1, Math.min(1, (ballX - p2X) / TABLE_HALF_W));
    this.mood?.update(now, { aside, near: Math.max(0, -ballZ / TABLE_HALF_L) });
  }

  feel(feeling: 'joy' | 'grief'): void {
    this.mood?.feel(feeling);
  }

  protected onModelLoaded(event: Event): void {
    const { model } = (event as CustomEvent<{ model?: ThreeObject }>).detail ?? {};
    this.rig = createRobotRig(model);
    this.mood = createRobotMood(model);
  }
}
