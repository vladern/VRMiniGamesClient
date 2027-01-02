import { isBossType } from '../ablast-bosses';
import { fanDirections } from '../ablast-weapons';
import type { AblastEnemy, AblastEvent, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import type { AimFrame, EnemyShot } from './enemy-fire.types';

/** Unit vector to the head, its horizontal right axis and the distance. */
export function aimFrame(world: AblastWorld, enemy: AblastEnemy): AimFrame {
  const head = world.headPoint();
  const d = { x: head.x - enemy.x, y: head.y - enemy.y, z: head.z - enemy.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const f = { x: d.x / len, y: d.y / len, z: d.z / len };
  const rl = Math.hypot(f.x, f.z) || 1;
  return { f, r: { x: -f.z / rl, y: 0, z: f.x / rl }, len };
}

/** `n` shots aimed at the head spread over `fanDeg`; returns how many were fired. */
export function fireAimedFan(world: AblastWorld, enemy: AblastEnemy, n: number, fanDeg: number, speed: number): number {
  const head = world.headPoint();
  const dirs = fanDirections({ x: head.x - enemy.x, y: head.y - enemy.y, z: head.z - enemy.z }, n, fanDeg);
  for (const d of dirs) pushEnemyBullet(world, enemy, d, speed * world.wave.shotSpeed);
  return dirs.length;
}

/**
 * A row of shots at head height that all arrive together. One gap sits about 1.3 m to the side
 * of the head (towards the arena centre when the player is near the edge), so standing still hurts.
 */
export function fireWall(world: AblastWorld, boss: AblastEnemy, n: number): void {
  const head = world.headPoint();
  const { f, r, len } = aimFrame(world, boss);
  const lateral = head.x * r.x + head.z * r.z;
  const side = Math.abs(lateral) > 1.2 ? -Math.sign(lateral) : (boss.attackIndex ?? 0) % 2 === 0 ? 1 : -1;
  const speed = 4.8 * world.wave.shotSpeed;
  const flight = len / speed;
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * 0.65;
    if (Math.abs(off - side * 1.3) < 0.7) continue;
    const dir = { x: f.x * speed + (r.x * off) / flight, y: f.y * speed, z: f.z * speed + (r.z * off) / flight };
    pushEnemyBullet(world, boss, dir, 1, { ttl: flight + 0.6, pattern: true });
  }
}

/** Slow ring: travels toward the player while expanding to ~1.8 m radius, so holding still is safe. */
export function fireRing(world: AblastWorld, enemy: AblastEnemy, n: number): void {
  const { f, r, len } = aimFrame(world, enemy);
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const speed = 4.2;
  const flight = len / speed;
  const radial = 1.8 / flight;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a) * radial;
    const s = Math.sin(a) * radial;
    pushEnemyBullet(world, enemy, { x: f.x * speed + r.x * c + u.x * s, y: f.y * speed + r.y * c + u.y * s, z: f.z * speed + r.z * c + u.z * s }, 1, { ttl: 4.5, pattern: true });
  }
}

export function pushEnemyBullet(world: AblastWorld, enemy: AblastEnemy, dir: Vec3, speed: number, shot: EnemyShot = {}): void {
  world.state.bullets.push({
    id: world.newId(),
    fromPlayer: false,
    x: enemy.x,
    y: enemy.y,
    z: enemy.z,
    vx: dir.x * speed,
    vy: dir.y * speed,
    vz: dir.z * speed,
    radius: 0.2,
    color: shot.color ?? '#7b61ff',
    ttl: shot.ttl ?? 3.2,
    pattern: shot.pattern,
    web: shot.web,
    solid: isBossType(enemy.type),
  });
}

/** The single aimed shot of a regular enemy. */
export function fireAimedShot(world: AblastWorld, enemy: AblastEnemy, events: AblastEvent[]): void {
  const { f } = aimFrame(world, enemy);
  const speed = world.wave.shotSpeed * (enemy.type === 'scout' ? 5 : enemy.type === 'striker' ? 6.2 : 7);
  pushEnemyBullet(world, enemy, f, speed, { color: '#ff4d6d' });
  enemy.shootTimer = enemy.shootInterval / world.wave.fireRate;
  enemy.isCharging = false;
  events.push({ type: 'enemy-shoot', enemyType: enemy.type });
}
