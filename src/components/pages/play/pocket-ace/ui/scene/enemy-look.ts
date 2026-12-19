import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { HIT_FLASH_S, TELEGRAPH_S } from '../../domain/pocket-ace.constants';
import { isBoss } from '../../domain/engine/is-boss';
import { add, cross, scale } from '../../domain/engine/vec';
import type { EnemyKind, PocketAceEnemy, Vec3 } from '../../domain/pocket-ace.types';

/** The fan is flat: tilted like this, the player sees its top and not just its edge. */
const FAN_TILT_RAD = 0.7;

/** Kinds whose fire clock never reaches a volley. */
const NEVER_FIRES: readonly EnemyKind[] = ['spark', 'sower', 'pod', 'plate'];

/** True in the moment before a volley, when it must warn the player. */
export function isAboutToFire({ kind, fireS, burstS, laser }: PocketAceEnemy): boolean {
  return fireS < TELEGRAPH_S && !laser && !(burstS > 0) && !NEVER_FIRES.includes(kind);
}

/** Turns an enemy: sparks and sowers look where they fly, the rest face the ship, and the Bloom rolls. */
export function aimEnemy(mesh: ThreeObject, enemy: PocketAceEnemy, ship: Vec3, nowS: number): void {
  const { kind, pos, vel, committed, laser } = enemy;
  mesh.position.set(pos.x, pos.y, pos.z);
  mesh.up?.set(0, 1, 0);
  if (kind === 'spark') {
    mesh.lookAt(pos.x + vel.x, pos.y + vel.y, pos.z + vel.z);
    // Once it stops steering it spins like a drill: the sign that one sharp dodge beats it.
    if (committed) mesh.rotateZ(nowS * 16);
    return;
  }
  if (kind === 'sower') {
    mesh.lookAt(pos.x + vel.x, pos.y + vel.y * 0.3, pos.z + vel.z);
    return;
  }
  if (laser && kind !== 'reactor') {
    // Its long side follows the lasers.
    const along = add(scale(laser.u, Math.cos(laser.angle)), scale(laser.v, Math.sin(laser.angle)));
    const { x, y, z } = cross(laser.u, laser.v);
    mesh.up.set(x, y, z);
    mesh.lookAt(pos.x + along.x, pos.y + along.y, pos.z + along.z);
    mesh.rotateY(-Math.PI / 2);
    return;
  }
  mesh.lookAt(ship.x, ship.y, ship.z);
  if (kind === 'fan') mesh.rotateX(FAN_TILT_RAD);
  if (kind === 'bloom') mesh.rotateZ(nowS * 0.9);
  // Its narrow side points at the core.
  if (kind === 'plate') mesh.rotateZ(enemy.orbit - Math.PI / 2);
}

/** Glows just before it fires, and flashes when hit. The flash fades between shots, so steady fire makes it flicker. */
export function lightEnemy(mesh: ThreeObject, enemy: PocketAceEnemy): void {
  const { kind, fireS, flashS } = enemy;
  const material = mesh.material ?? mesh.userData['material'];
  const isModel = mesh.userData['isModel'] === true;
  // A mine blinks through its last second.
  const isBlinking = kind === 'mine' && fireS < 1 && Math.floor(fireS * 12) % 2 === 0;
  const isWarning = isBlinking || (kind !== 'mine' && isAboutToFire(enemy));
  const flash = (flashS / HIT_FLASH_S) ** 2;
  const calm = isWarning ? 2.4 : isModel ? 1 : 0.6;
  material.emissiveIntensity = calm + flash * 2;
  // The armor of the models is dark and has no light of its own, so a hit brightens its paint too. Less on the big boss.
  if (isModel) material.color.setScalar(1 + flash * (isBoss(kind) ? 1.5 : 5));
}
