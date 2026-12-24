import { describe, expect, it } from 'vitest';
import { drawAblastFrame, projectPoint } from './ablast-canvas-renderer';
import { courtEye } from './court-view';
import { AblastEngine } from '../../domain/ablast.engine';
import type { AblastState } from '../../domain/ablast.types';
import { ABLAST_NEON } from './ablast-visuals.constants';
import { createStarfield } from './ablast-starfield';

interface FakeCtx {
  canvas: { width: number; height: number };
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineCap: string;
  globalAlpha: number;
  shadowBlur: number;
  shadowColor: string;
  calls: string[];
  fillStyles: unknown[];
  strokeStyles: unknown[];
}

function makeCtx(): { ctx: CanvasRenderingContext2D; raw: FakeCtx } {
  const raw: FakeCtx = {
    canvas: { width: 760, height: 460 },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: '',
    calls: [],
    fillStyles: [],
    strokeStyles: [],
  };
  const record = (name: string) => () => {
    raw.calls.push(name);
    if (name === 'fill' || name === 'fillRect') raw.fillStyles.push(raw.fillStyle);
    if (name === 'stroke') raw.strokeStyles.push(raw.strokeStyle);
  };
  const gradient = (name: string) => () => {
    raw.calls.push(name);
    return { addColorStop: () => undefined };
  };
  const api = Object.assign(raw, {
    beginPath: record('beginPath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    closePath: record('closePath'),
    arc: record('arc'),
    ellipse: record('ellipse'),
    fill: record('fill'),
    stroke: record('stroke'),
    fillRect: record('fillRect'),
    createLinearGradient: gradient('createLinearGradient'),
    createRadialGradient: gradient('createRadialGradient'),
  });
  return { ctx: api as unknown as CanvasRenderingContext2D, raw };
}

function playingState(): AblastState {
  const engine = new AblastEngine();
  engine.startGame();
  return engine.getState();
}

describe('ablast-canvas-renderer', () => {
  it('createStarfield is deterministic, seeded and bounded', () => {
    const a = createStarfield(40, 760, 460, 7);
    expect(a).toEqual(createStarfield(40, 760, 460, 7));
    expect(a).not.toEqual(createStarfield(40, 760, 460, 8));
    expect(a).toHaveLength(40);
    for (const s of a) {
      expect(s.x >= 0 && s.x < 760).toBe(true);
      expect(s.y >= 0 && s.y < 460 * 0.55).toBe(true);
      expect(s.r >= 0.4 && s.r < 1.6).toBe(true);
      expect(s.a >= 0.25 && s.a < 1).toBe(true);
    }
    expect(createStarfield(0, 760, 460)).toEqual([]);
  });

  it('projectPoint centres eye-level targets and shrinks with distance', () => {
    const p = projectPoint({ x: 1, y: 1.55, z: -5 }, courtEye({ playerX: 1, playerZ: 0 }), 0, 760, 460);
    expect(p.sx).toBe(380);
    expect(p.sy).toBeCloseTo(460 * 0.56);
    expect(projectPoint({ x: 0, y: 1.55, z: -10 }, courtEye({ playerX: 0, playerZ: 0 }), 0, 760, 460).scale).toBeLessThan(p.scale);
    expect(projectPoint({ x: 0, y: 1.55, z: 10 }, courtEye({ playerX: 0, playerZ: 0 }), 0, 760, 460).scale).toBe(450);
  });

  it('draws a playing frame with one drone gradient per enemy and restores alpha/shadow', () => {
    const state = playingState();
    expect(state.enemies.length).toBeGreaterThan(0);
    const { ctx, raw } = makeCtx();
    drawAblastFrame(ctx, state, createStarfield(20, 760, 460), { x: 100, y: 100, locked: false });
    expect(raw.calls).toContain('fillRect');
    expect(raw.calls.filter((c) => c === 'createRadialGradient')).toHaveLength(state.enemies.length);
    expect(raw.globalAlpha).toBe(1);
    expect(raw.shadowBlur).toBe(0);
  });

  it('colours the reticle by lock state', () => {
    const state = playingState();
    const locked = makeCtx();
    drawAblastFrame(locked.ctx, state, [], { x: 10, y: 10, locked: true });
    expect(locked.raw.strokeStyles.at(-1)).toBe(ABLAST_NEON.danger);
    const free = makeCtx();
    drawAblastFrame(free.ctx, state, [], { x: 10, y: 10, locked: false });
    expect(free.raw.strokeStyles.at(-1)).toBe(ABLAST_NEON.cyan);
  });

  it('flashes hit drones white', () => {
    const state = playingState();
    state.enemies[0].hitFlash = 0.2;
    const { ctx, raw } = makeCtx();
    drawAblastFrame(ctx, state, [], { x: 10, y: 10, locked: false });
    expect(raw.fillStyles).toContain('#ffffff');
  });

  it('handles an empty field', () => {
    const state = { ...playingState(), enemies: [], bullets: [], explosions: [] };
    const { ctx } = makeCtx();
    expect(() => drawAblastFrame(ctx, state, [], { x: 10, y: 10, locked: false })).not.toThrow();
  });
});
