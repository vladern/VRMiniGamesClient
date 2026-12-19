import type { AblastBullet, Vec3 } from '../../domain/ablast.engine';

/** "Spider sense": which enemy shots will pass close to the player's head, and how soon. */
export interface Threat {
  id: number;
  /** Seconds until the shot is closest to the head. */
  ttc: number;
  /** Distance (m) between the shot and the head at that moment. */
  miss: number;
  /** 0..1, higher when the shot is closer in time and on a tighter line. */
  urgency: number;
}

export interface ThreatOptions {
  horizonS?: number;
  missRadius?: number;
  max?: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function findThreats(bullets: readonly AblastBullet[], head: Vec3, opts: ThreatOptions = {}): Threat[] {
  const horizon = opts.horizonS ?? 1.8;
  const missRadius = opts.missRadius ?? 1.1;
  const max = opts.max ?? 4;
  const out: Threat[] = [];
  for (const b of bullets) {
    if (b.fromPlayer) continue;
    const rx = b.x - head.x;
    const ry = b.y - head.y;
    const rz = b.z - head.z;
    const vv = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
    if (vv <= 1e-9) continue;
    const ttc = -(rx * b.vx + ry * b.vy + rz * b.vz) / vv;
    if (ttc <= 0 || ttc > horizon) continue;
    const miss = Math.hypot(rx + b.vx * ttc, ry + b.vy * ttc, rz + b.vz * ttc);
    if (miss > missRadius) continue;
    const urgency = clamp01(1 - ttc / horizon) * (1 - 0.5 * (miss / missRadius));
    out.push({ id: b.id, ttc, miss, urgency });
  }
  out.sort((a, b) => a.ttc - b.ttc);
  return out.slice(0, Math.max(0, max));
}

export interface EdgeCue {
  /** True when the point is comfortably inside the view, so no edge arrow is needed. */
  inView: boolean;
  /** Direction on the screen plane (radians, 0 = right, PI/2 = up). */
  angle: number;
  /** -1 (left) .. 1 (right), for stereo panning and picking which controller rumbles. */
  side: number;
}

/**
 * Map a point expressed in camera space (camera looks down -Z, +X right, +Y up)
 * to an edge-of-view cue. tanHalfX / tanHalfY describe the "comfortable" view cone.
 */
export function edgeCue(local: Vec3, tanHalfX: number, tanHalfY: number): EdgeCue {
  const len = Math.hypot(local.x, local.y, local.z);
  const side = len > 1e-6 ? Math.max(-1, Math.min(1, local.x / len)) : 0;
  const ahead = local.z < 0;
  const inView =
    ahead && Math.abs(local.x / -local.z) <= tanHalfX && Math.abs(local.y / -local.z) <= tanHalfY;
  // Straight behind (no lateral offset) points down, towards the player's back.
  const angle = Math.hypot(local.x, local.y) < 1e-6 ? -Math.PI / 2 : Math.atan2(local.y, local.x);
  return { inView, angle, side };
}

/** Opacity of the damage-direction arc: full right after the hit, gone after `durationS`. */
export function hitCueOpacity(sinceHitS: number, durationS = 0.9): number {
  if (sinceHitS < 0 || sinceHitS >= durationS) return 0;
  const t = sinceHitS / durationS;
  return Math.round((1 - t * t) * 1000) / 1000;
}
