import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { PADDLE_DEPTH, PADDLE_LEN } from '../../../domain/table-pong.constants';

/** A paddle on the table. It lights up when it hits the ball. */
@Component({
  selector: 'a-entity[vrmgVolleyPaddle]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-paddle.component.html',
})
export class VolleyPaddleComponent {
  readonly color = input.required<'cyan' | 'pink'>();
  readonly flash = input.required<boolean>();

  protected readonly glow = computed(() => (this.color() === 'cyan' ? '#00f5d4' : '#ff2e97'));
  protected readonly width = PADDLE_LEN + 0.01;
  protected readonly depth = PADDLE_DEPTH + 0.01;
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);

  moveTo(x: number, z: number): void {
    this.element.nativeElement.object3D?.position.set(x, 0, z);
  }
}
