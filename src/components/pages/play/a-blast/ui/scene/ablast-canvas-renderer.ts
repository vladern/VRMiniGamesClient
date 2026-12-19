import type { AblastState } from '../../domain/ablast.engine';
import { weaponSpec } from '../../domain/ablast-weapons';
import { ABLAST_NEON, enemyLook } from './ablast-visuals';

export interface CanvasStar { x: number; y: number; r: number; a: number }

function lcg(s: number): number {
  return ((s * 1664525) + 1013904223) >>> 0;
}

export function createStarfield(count: number, width: number, height: number, seed = 7): CanvasStar[] {
  if (count <= 0) return [];
  const stars: CanvasStar[] = [];
  let s = seed >>> 0;
  const rnd = (): number => {
    s = lcg(s);
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd() * width, y: rnd() * height * 0.55, r: 0.4 + rnd() * 1.2, a: 0.25 + rnd() * 0.75 });
  }
  return stars;
}

export interface ProjectedPoint { sx: number; sy: number; scale: number }

export function projectPoint(x: number, y: number, z: number, playerX: number, playerZ: number, width: number, height: number): ProjectedPoint {
  const dz = Math.max(0.8, playerZ - z + 0.5);
  const scale = 360 / dz;
  return { sx: width / 2 + (x - playerX) * scale, sy: height * 0.56 - (y - 1.55) * scale, scale };
}

export interface ReticleState { x: number; y: number; locked: boolean }

export function drawAblastFrame(ctx: CanvasRenderingContext2D, state: AblastState, stars: readonly CanvasStar[], reticle: ReticleState): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // a. Background
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, state.hurtFlash > 0 ? '#3a0a1c' : '#0b0820');
  grad.addColorStop(0.55, '#05070f');
  grad.addColorStop(1, '#020308');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // b. Stars
  for (const star of stars) {
    ctx.globalAlpha = star.a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // c. Planet horizon glow
  ctx.strokeStyle = ABLAST_NEON.cyan;
  ctx.lineWidth = 3;
  ctx.shadowColor = ABLAST_NEON.cyan;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.56 + w * 1.1, w * 1.25, w * 1.1, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // d. Deck
  ctx.beginPath();
  ctx.moveTo(w * 0.42, h * 0.58);
  ctx.lineTo(w * 0.58, h * 0.58);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = '#0d1220';
  ctx.fill();

  // Perspective lines
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)';
  ctx.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * w * 0.013, h * 0.58);
    ctx.lineTo(w / 2 + i * w * 0.16, h);
    ctx.stroke();
  }

  // Horizontal rungs
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.18)';
  for (const k of [0.62, 0.68, 0.77, 0.9]) {
    ctx.beginPath();
    ctx.moveTo(0, h * k);
    ctx.lineTo(w, h * k);
    ctx.stroke();
  }

  // e. Enemies
  for (const enemy of state.enemies) {
    const p = projectPoint(enemy.x, enemy.y, enemy.z, state.playerX, state.playerZ, w, h);
    const r = Math.max(8, enemy.radius * p.scale * 0.9);
    const look = enemyLook(enemy.type);

    // Body
    const bodyGrad = ctx.createRadialGradient(p.sx - r * 0.35, p.sy - r * 0.35, r * 0.1, p.sx, p.sy, r);
    bodyGrad.addColorStop(0, '#4a5568');
    bodyGrad.addColorStop(1, '#151a24');
    ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : bodyGrad;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();

    // Rim
    const rimColor = enemy.isCharging ? ABLAST_NEON.danger : look.accent;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = rimColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Horns
    ctx.fillStyle = ABLAST_NEON.orange;
    const lx = p.sx - r * 0.55;
    const ly = p.sy - r * 0.6;
    const ltx = p.sx - r * 0.25;
    const lty = p.sy - r * 0.8;
    const lr = p.sx - r * 0.65;
    const lry = p.sy - r * 1.25;

    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(ltx, lty);
    ctx.lineTo(lr, lry);
    ctx.closePath();
    ctx.fill();

    const rx = p.sx + r * 0.55;
    const ry = p.sy - r * 0.6;
    const rt = p.sx + r * 0.25;
    const rty = p.sy - r * 0.8;
    const rr = p.sx + r * 0.65;
    const rry = p.sy - r * 1.25;

    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rt, rty);
    ctx.lineTo(rr, rry);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = ABLAST_NEON.amber;
    ctx.shadowColor = ABLAST_NEON.amber;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(p.sx - r * 0.32, p.sy - r * 0.1, r * 0.18, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.sx + r * 0.32, p.sy - r * 0.1, r * 0.18, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // e2. Weapon cores: diamond + ring with the weapon colour
  for (const pk of state.pickups ?? []) {
    const p = projectPoint(pk.x, pk.y, pk.z, state.playerX, state.playerZ, w, h);
    const r = Math.max(7, pk.radius * p.scale * 0.7);
    const color = weaponSpec(pk.weapon).color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy - r * 0.7);
    ctx.lineTo(p.sx + r * 0.5, p.sy);
    ctx.lineTo(p.sx, p.sy + r * 0.7);
    ctx.lineTo(p.sx - r * 0.5, p.sy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(weaponSpec(pk.weapon).label, p.sx, p.sy - r * 1.5);
  }

  // f. Bullets
  for (const b of state.bullets) {
    const p = projectPoint(b.x, b.y, b.z, state.playerX, state.playerZ, w, h);
    const radius = Math.max(3, b.radius * p.scale * 0.6);

    if (b.fromPlayer) {
      const boltColor = b.color === '#24caff' ? ABLAST_NEON.laser : b.color;
      ctx.strokeStyle = boltColor;
      ctx.lineWidth = Math.min(radius, 5);
      ctx.lineCap = 'round';
      ctx.shadowColor = boltColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy);
      ctx.lineTo(p.sx - b.vx * 0.02 * p.scale, p.sy + b.vy * 0.02 * p.scale);
      ctx.stroke();
    } else {
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;

  // g. Explosions
  for (const x of state.explosions) {
    const t = x.maxAge > 0 ? Math.min(1, x.age / x.maxAge) : 1;
    const p = projectPoint(x.x, x.y, x.z, state.playerX, state.playerZ, w, h);
    const radius = (0.3 + t * x.scale) * p.scale * 0.5;

    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = x.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ABLAST_NEON.cyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, radius * 1.45, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // h. Reticle LAST
  ctx.strokeStyle = reticle.locked ? ABLAST_NEON.danger : ABLAST_NEON.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(reticle.x, reticle.y, 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(reticle.x - 22, reticle.y);
  ctx.lineTo(reticle.x - 16, reticle.y);
  ctx.moveTo(reticle.x + 16, reticle.y);
  ctx.lineTo(reticle.x + 22, reticle.y);
  ctx.moveTo(reticle.x, reticle.y - 22);
  ctx.lineTo(reticle.x, reticle.y - 16);
  ctx.moveTo(reticle.x, reticle.y + 16);
  ctx.lineTo(reticle.x, reticle.y + 22);
  ctx.stroke();
}
