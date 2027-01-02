import { weaponSpec } from '../../domain/ablast-weapons';
import { enemyLook } from './ablast-visuals';
import type { AblastState, Vec3 } from '../../domain/ablast.types';
import { toView } from '../input/flat-view';
import { COURT_EYE, COURT_FOCAL, COURT_HORIZON } from './ablast-canvas.constants';
import { DEFLECTOR_GRIP } from './ablast-deflector.constants';
import { drawNet, drawThreads } from './canvas-webs';
import { courtEye } from './court-view';
import type { CanvasStar, ProjectedPoint, ReticleState } from './ablast-canvas-renderer.types';
import { ABLAST_NEON } from './ablast-visuals.constants';

/** The disc on a flat screen, as big as what it covers. */
const DISC_PX = (COURT_FOCAL * DEFLECTOR_GRIP.desktop.radius) / (DEFLECTOR_GRIP.desktop.ahead + COURT_EYE.behind);

export function projectPoint(point: Vec3, eye: Vec3, turn: number, width: number, height: number): ProjectedPoint {
  const { right, up, ahead } = toView(point, eye, turn);
  const scale = COURT_FOCAL / Math.max(0.8, ahead);
  return { sx: width / 2 + right * scale, sy: height * COURT_HORIZON - up * scale, scale };
}

export function drawAblastFrame(ctx: CanvasRenderingContext2D, state: AblastState, stars: readonly CanvasStar[], reticle: ReticleState, turn = 0): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const eye = courtEye(state);
  const project = (point: Vec3): ProjectedPoint => projectPoint(point, eye, turn, w, h);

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
  drawThreads(ctx, state.enemies, project);
  for (const enemy of state.enemies) {
    const p = project(enemy);
    if (enemy.type === 'web') {
      drawNet(ctx, p, enemy.radius);
      continue;
    }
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

    if (enemy.invulnerable) {
      ctx.strokeStyle = '#b79cff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
    }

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
    const p = project(pk);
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
    const p = project(b);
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
      const across = toView({ x: b.vx, y: 0, z: b.vz }, { x: 0, y: 0, z: 0 }, turn).right;
      ctx.lineTo(p.sx - across * 0.02 * p.scale, p.sy + b.vy * 0.02 * p.scale);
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
    const p = project(x);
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

  // h. Deflector: a disc over the aim point whose rim empties with every block
  if (state.deflectorUp) {
    ctx.strokeStyle = state.deflectFlash > 0 ? '#ffffff' : '#7dfcff';
    ctx.fillStyle = '#7dfcff';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(reticle.x, reticle.y, DISC_PX, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(reticle.x, reticle.y, DISC_PX, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.deflectorEnergy);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // i. Reticle LAST
  ctx.strokeStyle = state.webbed?.desktop > 0 ? '#8a94a6' : reticle.locked ? ABLAST_NEON.danger : ABLAST_NEON.cyan;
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
