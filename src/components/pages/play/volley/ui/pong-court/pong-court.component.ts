import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatchSession } from '../../../../../../shared/application/match/match-session';
import { PADDLE_HEIGHT, PONG_HEIGHT, PONG_WIDTH } from '../../domain/pong.constants';
import type { PongMode, PongState } from '../../domain/pong.types';
import { PongCanvasRenderer } from '../canvas/pong-canvas-renderer';

/** The classic 2D court. */
@Component({
  selector: 'vrmg-pong-court',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pong-court.component.html',
  styleUrl: './pong-court.component.scss',
})
export class PongCourtComponent {
  readonly mode = input.required<PongMode>();
  /** Top of the paddle under the pointer. */
  readonly paddleMove = output<number>();

  protected readonly mp = inject(MatchSession);
  protected readonly width = PONG_WIDTH;
  protected readonly height = PONG_HEIGHT;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly renderer = new PongCanvasRenderer();

  draw(state: PongState): void {
    this.renderer.draw(this.canvas().nativeElement, state);
  }

  clearTrail(): void {
    this.renderer.clearTrail();
  }

  protected onPointerMove(event: PointerEvent): void {
    const rect = this.canvas().nativeElement.getBoundingClientRect();
    if (rect.height <= 0) return;
    const y = ((event.clientY - rect.top) / rect.height) * PONG_HEIGHT - PADDLE_HEIGHT / 2;
    this.paddleMove.emit(Math.max(0, Math.min(PONG_HEIGHT - PADDLE_HEIGHT, y)));
  }
}
