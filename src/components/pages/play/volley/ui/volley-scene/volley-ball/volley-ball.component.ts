import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { BALL_R, PADDLE_DEPTH, TABLE_HALF_L } from '../../../domain/table-pong.constants';
import type { TablePongState } from '../../../domain/table-pong.types';
import { resolvePongBallPalette } from '../../scene/pong-vr-model.helper';
import { BALL_TRAIL, SHOCKWAVE_MS } from '../../scene/volley-scene.constants';

/** The ball with its trail, the mark of where it will land and the wave of each hit. */
@Component({
  selector: 'a-entity[vrmgVolleyBall]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-ball.component.html',
})
export class VolleyBallComponent {
  readonly shotTag = input.required<'curve' | 'smash' | null>();

  protected readonly palette = computed(() => resolvePongBallPalette(this.shotTag()));
  protected readonly haloSize = BALL_R * 2 * 1.35;
  protected readonly trail = BALL_TRAIL;
  protected readonly waveColor = signal('#00f5d4');
  private readonly reducedMotion = prefersReducedMotion();
  private readonly ball = viewChild.required<ElementRef<AframeEntity>>('ball');
  private readonly reticle = viewChild.required<ElementRef<AframeEntity>>('reticle');
  private readonly wave = viewChild.required<ElementRef<AframeEntity>>('wave');
  private readonly trailBoxes = viewChildren<ElementRef<AframeEntity>>('trailBox');
  private waveStart = Number.NEGATIVE_INFINITY;

  showShockwave(x: number, z: number, color: string, now: number): void {
    this.waveColor.set(color);
    this.waveStart = now;
    this.wave().nativeElement.object3D?.position.set(x, 0.004, z);
  }

  sync(state: TablePongState, now: number): void {
    const ball = this.ball().nativeElement.object3D;
    if (ball) {
      ball.position.set(state.ballX, BALL_R, state.ballZ);
      const blinking = state.serveDelay > 0 && !this.reducedMotion;
      ball.visible = !(blinking && Math.floor(now / 150) % 2 === 0);
    }
    this.syncReticle(state);
    this.syncTrail(state);
    this.syncWave(now);
  }

  private syncReticle(state: TablePongState): void {
    const reticle = this.reticle().nativeElement.object3D;
    if (!reticle) return;
    reticle.visible = state.approachingPlayer && state.ballZ > -TABLE_HALF_L * 0.5 && !state.winner;
    if (reticle.visible) reticle.position.set(state.predictedX, 0.004, state.p1Z - PADDLE_DEPTH);
  }

  private syncTrail(state: TablePongState): void {
    this.trailBoxes().forEach((box, i) => {
      const object = box.nativeElement.object3D;
      if (!object) return;
      const point = state.trail[i];
      object.visible = Boolean(point) && state.serveDelay === 0;
      if (point) object.position.set(point.x, BALL_R, point.z);
    });
  }

  private syncWave(now: number): void {
    const wave = this.wave().nativeElement.object3D;
    if (!wave) return;
    const progress = Math.max(0, (now - this.waveStart) / SHOCKWAVE_MS);
    wave.visible = progress < 1;
    if (!wave.visible) return;
    const scale = this.reducedMotion ? 1 : 0.35 + progress * 2.1;
    wave.scale.set(scale, 1, scale);
  }
}
