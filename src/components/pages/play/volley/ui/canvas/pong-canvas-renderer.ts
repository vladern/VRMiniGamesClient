import { BALL_SIZE, PADDLE_HEIGHT, PADDLE_WIDTH, PONG_HEIGHT, PONG_WIDTH } from '../../domain/pong.constants';
import type { PongState } from '../../domain/pong.types';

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

function drawCourt(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#071422';
  ctx.fillRect(0, 0, PONG_WIDTH / 2, PONG_HEIGHT);
  ctx.fillStyle = '#16071d';
  ctx.fillRect(PONG_WIDTH / 2, 0, PONG_WIDTH / 2, PONG_HEIGHT);

  ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, PONG_WIDTH - 4, PONG_HEIGHT - 4);

  ctx.save();
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = 'rgba(155, 93, 229, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PONG_WIDTH / 2, 0);
  ctx.lineTo(PONG_WIDTH / 2, PONG_HEIGHT);
  ctx.stroke();
  ctx.restore();
}

function drawPaddle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillRect(x, y, PADDLE_WIDTH, PADDLE_HEIGHT);
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, state: PongState, tint: string): void {
  const servePulse = state.serveDelay > 0 ? 3 + Math.sin(performance.now() * 0.02) * 2 : 1;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = tint;
  ctx.shadowBlur = 18;
  fillCircle(ctx, state.ballX, state.ballY, BALL_SIZE / 2 + servePulse);
  ctx.restore();
}

function fillCircle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
