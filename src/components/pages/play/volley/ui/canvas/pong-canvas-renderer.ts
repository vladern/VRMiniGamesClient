import { BALL_SIZE, PADDLE_WIDTH, PONG_WIDTH } from '../../domain/pong.constants';
import type { PongState } from '../../domain/pong.types';
import { drawBall, drawCourt, drawPaddle, fillCircle } from './pong-canvas-shapes';

const CYAN = '#00f5d4';
const PINK = '#ff2e97';
const AMBER = '#ffb703';
const TRAIL_LENGTH = 10;
const PADDLE_MARGIN = 24;

/** Draws the classic 2D court and remembers the trail of the ball. */
export class PongCanvasRenderer {
  private trail: { x: number; y: number }[] = [];

  clearTrail(): void {
    this.trail = [];
  }

  draw(canvas: HTMLCanvasElement | undefined, state: PongState): void {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    if (!state.paused && !state.winner) {
      this.trail = [{ x: state.ballX, y: state.ballY }, ...this.trail].slice(0, TRAIL_LENGTH);
    }
    const tint = state.shotTag === 'curve' ? CYAN : state.shotTag === 'smash' ? PINK : AMBER;
    drawCourt(ctx);
    this.drawTrail(ctx, tint);
    drawPaddle(ctx, PADDLE_MARGIN, state.p1Y, CYAN);
    drawPaddle(ctx, PONG_WIDTH - PADDLE_MARGIN - PADDLE_WIDTH, state.p2Y, PINK);
    drawBall(ctx, state, tint);
  }

  private drawTrail(ctx: CanvasRenderingContext2D, tint: string): void {
    ctx.save();
    ctx.fillStyle = tint;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const ratio = 1 - i / this.trail.length;
      ctx.globalAlpha = ratio * 0.42;
      fillCircle(ctx, this.trail[i].x, this.trail[i].y, (BALL_SIZE / 2) * ratio);
    }
    ctx.restore();
  }
}
