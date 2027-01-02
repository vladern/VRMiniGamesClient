import type { AblastEnemy, Vec3 } from '../../domain/ablast.types';
import type { ProjectedPoint } from './ablast-canvas-renderer.types';
import { threadsOf } from './effects/threads-of';

const COLORS = { silk: 'rgba(207, 233, 245, 0.55)', laser: '#ff1f4f', medicine: '#3dff7a' } as const;
const SPOKES = 10;
const TURNS = [0.35, 0.65, 0.95];

/** The threads of the spiders in the 2D view. */
export function drawThreads(ctx: CanvasRenderingContext2D, enemies: readonly AblastEnemy[], project: (point: Vec3) => ProjectedPoint): void {
  for (const { kind, from, to } of threadsOf(enemies)) {
    const [a, b] = [project(from), project(to)];
    ctx.strokeStyle = COLORS[kind];
    ctx.lineWidth = kind === 'silk' ? 1 : 3;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
}

/** The net of the Hive Mother in the 2D view. */
export function drawNet(ctx: CanvasRenderingContext2D, { sx, sy, scale }: ProjectedPoint, radius: number): void {
  const corner = (i: number, far: number): [number, number] => {
    const angle = (i / SPOKES) * Math.PI * 2;
    return [sx + Math.cos(angle) * radius * scale * far, sy + Math.sin(angle) * radius * scale * far];
  };
  ctx.strokeStyle = '#eaf8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < SPOKES; i++) {
    ctx.moveTo(sx, sy);
    ctx.lineTo(...corner(i, 1));
    for (const far of TURNS) {
      ctx.moveTo(...corner(i, far));
      ctx.lineTo(...corner(i + 1, far));
    }
  }
  ctx.stroke();
}
