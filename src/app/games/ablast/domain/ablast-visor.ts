/** Helmet visor: a pure 2D drawing of everything the player needs to know, shown on a curved screen around the head. */
export const VISOR_W = 1280;
export const VISOR_H = 800;

export interface VisorModel {
  /** 0..1 power-up animation. */
  boot: number;
  accent: string;
  playing: boolean;
  shield: number;
  maxShield: number;
  score: number;
  combo: number;
  sector: string;
  wave: number;
  maxWaves: number;
  left: number;
  /** `top`: name it in the upper corner, because the gun on a flat screen always covers the lower one. */
  weapon: { label: string; color: string; frac: number; secs: number; top: boolean };
  boss: { name: string; pct: number; marks: number[]; shielded: boolean } | null;
  message: { title: string; sub: string; color: string } | null;
  hint: string | null;
  /** Full panel for menu, game over and victory. */
  panel: { title: string; color: string; rank: string | null; rows: [string, string][]; prompt: string } | null;
}

const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';
const WARN = '#ff4d6d';
const INK = '#e9feff';
const GOLD = '#ffb703';

export function drawVisor(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  ctx.clearRect(0, 0, VISOR_W, VISOR_H);
  ctx.save();
  ctx.globalAlpha = Math.min(1, m.boot * 1.6);
  if (m.panel) {
    drawPanel(ctx, m.panel, m.accent);
  } else {
    const low = isShieldLow(m);
    drawFrame(ctx, low ? WARN : m.accent, m.boot);
    drawShield(ctx, m, low);
    drawWeapon(ctx, m);
    drawTop(ctx, m);
    drawScore(ctx, m);
    drawMessage(ctx, m, low);
  }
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

function drawShield(ctx: CanvasRenderingContext2D, m: VisorModel, low: boolean): void {
  const color = low ? WARN : m.accent;
  sideArc(ctx, -1, m.maxShield, m.shield, color);
  text(ctx, 'SHIELD', 130, 668, 28, color);
  text(ctx, String(m.shield), 130, 730, 64, INK, 'left', true);
}

function drawWeapon(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  const segments = 12;
  sideArc(ctx, 1, segments, Math.ceil(m.weapon.frac * segments), m.weapon.color);
  const y = m.weapon.top ? 104 : 668;
  text(ctx, m.weapon.secs > 0 ? `${m.weapon.secs}s` : 'READY', VISOR_W - 130, y, 28, m.weapon.color, 'right');
  text(ctx, m.weapon.label, VISOR_W - 130, y + 56, 48, INK, 'right', true);
}

function drawTop(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  const cx = VISOR_W / 2;
  if (!m.boss) {
    text(ctx, `${m.sector}  ${m.wave}/${m.maxWaves}`, cx, 62, 32, m.accent, 'center');
    if (m.left > 0) text(ctx, `${m.left} HOSTILES`, cx, 100, 30, INK, 'center');
    return;
  }
  const w = 620;
  const x = cx - w / 2;
  const color = m.boss.shielded ? '#b79cff' : WARN;
  text(ctx, m.boss.shielded ? `${m.boss.name}: BREAK THE NODES` : m.boss.name, cx, 62, 34, color, 'center', true);
  ctx.fillStyle = 'rgba(3, 6, 14, 0.7)';
  ctx.fillRect(x - 4, 76, w + 8, 30);
  ctx.fillStyle = color;
  ctx.fillRect(x, 80, w * Math.max(0, Math.min(1, m.boss.pct)), 22);
  // Phase marks: where the fight gets worse.
  ctx.fillStyle = INK;
  for (const at of m.boss.marks) ctx.fillRect(x + w * at - 2, 74, 4, 34);
}

function drawScore(ctx: CanvasRenderingContext2D, m: VisorModel): void {
  const cx = VISOR_W / 2;
  text(ctx, String(m.score).padStart(6, '0'), cx, 752, 46, INK, 'center', true);
  if (m.combo > 1) text(ctx, `COMBO x${m.combo}`, cx, 700, 30, GOLD, 'center');
}

function drawMessage(ctx: CanvasRenderingContext2D, m: VisorModel, low: boolean): void {
  const cx = VISOR_W / 2;
  if (m.message) {
    const { title, sub, color } = m.message;
    text(ctx, title, cx, 236, fitSize(title, 92, 1500), color, 'center', true);
    if (sub) text(ctx, sub, cx, 286, 36, INK, 'center');
  } else if (m.hint) {
    text(ctx, m.hint, cx, 160, 38, GOLD, 'center', true);
  } else if (low) {
    text(ctx, 'SHIELD CRITICAL', cx, 160, 38, WARN, 'center', true);
  }
}

/** Monospace glyphs are about 0.55 em wide, so `budget / length` keeps long titles on screen. */
function fitSize(s: string, max: number, budget: number): number {
  return Math.min(max, Math.floor(budget / Math.max(1, s.length)));
}

function drawPanel(ctx: CanvasRenderingContext2D, p: NonNullable<VisorModel['panel']>, accent: string): void {
  const cx = VISOR_W / 2;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
  ctx.fillRect(190, 120, VISOR_W - 380, 560);
  for (const y of [120, 680]) line(ctx, [[190, y], [VISOR_W - 190, y]], p.color, 6);
  text(ctx, p.title, cx, 220, fitSize(p.title, 84, 1350), p.color, 'center', true);
  const right = p.rank ? 800 : VISOR_W - 290;
  p.rows.forEach(([label, value], i) => {
    const y = 310 + i * 56;
    text(ctx, label, 290, y, 36, accent);
    text(ctx, value, right, y, 42, INK, 'right', true);
  });
  if (p.rank) {
    text(ctx, 'RANK', 935, 310, 36, accent, 'center');
    text(ctx, p.rank, 935, 500, 200, GOLD, 'center', true);
  }
  if (p.prompt) text(ctx, p.prompt, cx, 640, 38, GOLD, 'center', true);
}
