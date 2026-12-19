import { FIREWORK_COLORS } from '../ablast.constants';
import type { AblastWorld } from './ablast-world';

/** Explosions around the last boss during the finale, then all over the sky on the victory screen. */
export function updateFireworks(world: AblastWorld, dt: number, every: number, spread: number): void {
  world.fireworkTimer -= dt;
  if (world.fireworkTimer > 0) return;
  world.fireworkTimer = every;
  const k = world.peekId();
  const u = (Math.sin(k * 12.9898) + Math.sin(k * 4.1)) / 2;
  const v = Math.sin(k * 78.233);
  const at = { x: world.finaleAt.x * 0.5 + u * spread, y: 3 + v * Math.min(2, spread * 0.6), z: world.finaleAt.z - Math.abs(u) * 2 };
  world.explode(at, FIREWORK_COLORS[k % FIREWORK_COLORS.length], 0.8, 1.9);
}
