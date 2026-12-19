import { BALL_SIZE, PADDLE_HEIGHT, PADDLE_WIDTH, PONG_HEIGHT, PONG_WIDTH } from '../../domain/pong.constants';
import type { PongState } from '../../domain/pong.types';

export function drawCourt(ctx: CanvasRenderingContext2D): void {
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

export function drawPaddle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillRect(x, y, PADDLE_WIDTH, PADDLE_HEIGHT);
  ctx.restore();
}

export function drawBall(ctx: CanvasRenderingContext2D, state: PongState, tint: string): void {
  const servePulse = state.serveDelay > 0 ? 3 + Math.sin(performance.now() * 0.02) * 2 : 1;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = tint;
  ctx.shadowBlur = 18;
  fillCircle(ctx, state.ballX, state.ballY, BALL_SIZE / 2 + servePulse);
  ctx.restore();
}

export function fillCircle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
