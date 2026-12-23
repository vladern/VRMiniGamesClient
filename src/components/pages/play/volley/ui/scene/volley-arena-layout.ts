import type { ArenaLayout, ArenaOptions, ArenaSeat, ArenaTier } from './volley-arena-layout.types';
import { ARENA_BODY_COLORS, ARENA_STICK_COLORS } from './volley-arena-layout.constants';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildArenaLayout(options: ArenaOptions = {}): ArenaLayout {
  const center = options.center ?? { x: 0, z: 0 };
  const rnd = mulberry32(options.seed ?? 7);
  const tierCount = options.tierCount ?? 4;
  const firstRadius = options.firstRadius ?? 7.2;
  const tierDepth = options.tierDepth ?? 0.9;
  const tierRise = options.tierRise ?? 0.34;
  const spacing = options.seatSpacing ?? 0.5;
  const arc = ((options.arcDeg ?? 290) * Math.PI) / 180;
  const stickShare = options.stickShare ?? 0.45;

  const tiers: ArenaTier[] = [];
  const seats: ArenaSeat[] = [];
  for (let t = 0; t < tierCount; t++) {
    const radius = firstRadius + t * tierDepth;
    const height = 0.35 + t * tierRise;
    tiers.push({ radius, height, depth: tierDepth });
    const seatRadius = radius + tierDepth * 0.5;
    const count = Math.floor((seatRadius * arc) / spacing);
    for (let i = 0; i < count; i++) {
      // Angle 0 points to -z (in front of the player); the arc is symmetric around it.
      const a = -arc / 2 + ((i + 0.5) / count) * arc + (rnd() - 0.5) * (spacing / seatRadius) * 0.5;
      if (rnd() < 0.08) continue; // a few empty seats
      const x = center.x + Math.sin(a) * seatRadius;
      const z = center.z - Math.cos(a) * seatRadius;
      seats.push({
        x,
        y: height,
        z,
        rotY: Math.atan2(center.x - x, center.z - z),
        body: Math.floor(rnd() * ARENA_BODY_COLORS.length),
        stick: rnd() < stickShare ? Math.floor(rnd() * ARENA_STICK_COLORS.length) : -1,
        phase: rnd() * Math.PI * 2,
        scale: 0.9 + rnd() * 0.22,
      });
    }
  }

  return { center, tiers, seats, arc };
}
