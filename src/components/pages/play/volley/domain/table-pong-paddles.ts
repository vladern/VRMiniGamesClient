import { PADDLE_VEL_SMOOTHING } from './table-pong.constants';
import type { TablePongSide, TablePongState } from './table-pong.types';

/** Measured paddle speed, smoothed so hand tremor does not read as a swing. */
export function smoothPaddleVelocity(s: TablePongState, side: TablePongSide, vx: number, vz: number, dt: number): void {
  const k = 1 - Math.exp(-PADDLE_VEL_SMOOTHING * dt);
  if (side === 'P1') {
    s.p1Vx += (vx - s.p1Vx) * k;
    s.p1Vz += (vz - s.p1Vz) * k;
  } else {
    s.p2Vx += (vx - s.p2Vx) * k;
    s.p2Vz += (vz - s.p2Vz) * k;
  }
}
