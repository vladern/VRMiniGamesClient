import { paintStrip } from '../../../../../shared/vr-menu/paint-strip';
import type { VisorModel } from './ablast-visor.types';
import { DEFLECTOR, FONT, GOLD, INK, VISOR_H, VISOR_W, WARN } from './ablast-visor.constants';

export function drawVisor(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  ctx.clearRect(0, 0, VISOR_W, VISOR_H);
  ctx.save();
  ctx.globalAlpha = Math.min(1, m.boot * 1.6);
  const low = isShieldLow(m);
  drawFrame(ctx, low ? WARN : m.accent, m.boot);
  sideArc(ctx, -1, m.maxShield, m.shield, low ? WARN : m.accent);
  drawWeapon(ctx, m);
  drawDeflector(ctx, m.deflector);
  drawTop(ctx, m);
  drawMessage(ctx, m, low);
  ctx.restore();
}

export function isShieldLow(m: Pick<VisorModel, 'playing' | 'shield' | 'maxShield'>): boolean {
  return m.playing && m.shield <= Math.ceil(m.maxShield * 0.25);
}

function text(
  ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string,
  align: CanvasTextAlign = 'left', bold = false
): void {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  // Dark outline instead of a panel: readable over lava and explosions without covering the view.
  ctx.lineWidth = Math.max(4, size * 0.16);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(3, 6, 14, 0.8)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function line(ctx: CanvasRenderingContext2D, pts: [number, number][], color: string, width: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

/** Thin helmet contour that closes in from the edges while the visor boots. */
function drawFrame(ctx: CanvasRenderingContext2D, color: string, boot: number): void {
  const out = (1 - boot) * 120;
  for (const s of [-1, 1]) {
    const x = (d: number): number => VISOR_W / 2 + s * (VISOR_W / 2 - d + out);
    line(ctx, [[x(330), 30], [x(150), 30], [x(60), 120], [x(60), 200]], color, 3, 0.55);
    line(ctx, [[x(60), 610], [x(60), 680], [x(150), 770], [x(360), 770]], color, 3, 0.55);
    line(ctx, [[x(300), 46], [x(160), 46]], color, 8, 0.8);
  }
}

/** Segmented arc hugging one side (-1 left, 1 right); the first `lit` segments from the bottom are on. */
function sideArc(ctx: CanvasRenderingContext2D, dir: -1 | 1, segments: number, lit: number, color: string): void {
  const r = 700;
  const cx = VISOR_W / 2 - dir * 130;
  const cy = VISOR_H / 2;
  const span = 0.56;
  const step = span / segments;
  for (let k = 0; k < segments; k++) {
    const on = k < lit;
    const a0 = span / 2 - k * step - step * 0.1;
    const a1 = a0 - step * 0.8;
    ctx.save();
    ctx.globalAlpha *= on ? 0.95 : 0.22;
    ctx.strokeStyle = on ? color : INK;
    ctx.lineWidth = on ? 20 : 8;
    ctx.beginPath();
    if (dir === 1) ctx.arc(cx, cy, r, a1, a0);
    else ctx.arc(cx, cy, r, Math.PI - a0, Math.PI - a1);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWeapon(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  const segments = 12;
  sideArc(ctx, 1, segments, Math.ceil(m.weapon.frac * segments), m.weapon.color);
  const y = m.weapon.top ? 104 : 668;
  text(ctx, m.weapon.secs > 0 ? `${m.weapon.secs}s` : 'READY', VISOR_W - 130, y, 28, m.weapon.color, 'right');
  text(ctx, m.weapon.label, VISOR_W - 130, y + 56, 48, INK, 'right', true);
}

/** One pip per shot the deflector can still stop. */
function drawDeflector(ctx: CanvasRenderingContext2D, { charges, max, up }: VisorModel['deflector']): void {
  const color = charges <= 2 ? WARN : up ? DEFLECTOR : INK;
  text(ctx, 'DEFLECTOR', 190, 640, 24, color);
  for (let k = 0; k < max; k++) {
    ctx.save();
    ctx.globalAlpha *= k < charges ? 0.95 : 0.22;
    ctx.fillStyle = color;
    ctx.fillRect(190 + k * 20, 652, 14, 16);
    ctx.restore();
  }
}

/** The strip that every game shows, and under it the boss or the enemies that are left. */
function drawTop(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  const cx = VISOR_W / 2;
  const strip = { left: `${m.sector} ${m.wave}/${m.maxWaves}`, score: String(m.score), right: `SHIELD ${m.shield}`, fill: m.shield / m.maxShield };
  paintStrip(ctx, strip, m.accent, cx - 390, 14, 780, 62);
  if (m.combo > 1) text(ctx, `COMBO x${m.combo}`, cx, 752, 34, GOLD, 'center', true);
  if (!m.boss) {
    if (m.left > 0) text(ctx, `${m.left} HOSTILES`, cx, 112, 28, INK, 'center');
    return;
  }
  const w = 620;
  const x = cx - w / 2;
  const color = m.boss.shielded ? '#b79cff' : GOLD;
  text(ctx, `${m.boss.name}: ${m.boss.tip}`, cx, 114, 32, color, 'center', true);
  ctx.fillStyle = 'rgba(3, 6, 14, 0.7)';
  ctx.fillRect(x - 4, 124, w + 8, 26);
  ctx.fillStyle = color;
  ctx.fillRect(x, 128, w * Math.max(0, Math.min(1, m.boss.pct)), 18);
  // Phase marks: where the fight gets worse.
  ctx.fillStyle = INK;
  for (const at of m.boss.marks) ctx.fillRect(x + w * at - 2, 122, 4, 30);
}

function drawMessage(ctx: CanvasRenderingContext2D, m: VisorModel, low: boolean): void {
  const cx = VISOR_W / 2;
  if (m.message) {
    const { title, sub, color } = m.message;
    text(ctx, title, cx, 236, fitSize(title, 92, 1500), color, 'center', true);
    if (sub) text(ctx, sub, cx, 286, 36, INK, 'center');
  } else if (m.hint) {
    text(ctx, m.hint, cx, 200, 38, GOLD, 'center', true);
  } else if (low) {
    text(ctx, 'SHIELD CRITICAL', cx, 200, 38, WARN, 'center', true);
  }
}

/** Monospace glyphs are about 0.55 em wide, so `budget / length` keeps long titles on screen. */
function fitSize(s: string, max: number, budget: number): number {
  return Math.min(max, Math.floor(budget / Math.max(1, s.length)));
}
