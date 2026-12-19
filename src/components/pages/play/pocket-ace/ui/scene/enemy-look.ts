import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { HIT_FLASH_S, TELEGRAPH_S } from '../../domain/pocket-ace.constants';
import type { PocketAceEnemy, Vec3 } from '../../domain/pocket-ace.types';

/** The fan is flat: tilted like this, the player sees its top and not just its edge. */
const FAN_TILT_RAD = 0.7;

/** Turns an enemy: sparks look where they fly, the rest face the ship, and the Bloom rolls. */
export function aimEnemy(mesh: ThreeObject, { kind, pos, vel, committed }: PocketAceEnemy, ship: Vec3, nowS: number): void {
  mesh.position.set(pos.x, pos.y, pos.z);
  if (kind === 'spark') {
    mesh.lookAt(pos.x + vel.x, pos.y + vel.y, pos.z + vel.z);
    // Once it stops steering it spins like a drill: the sign that one sharp dodge beats it.
    if (committed) mesh.rotateZ(nowS * 16);
    return;
  }
  mesh.lookAt(ship.x, ship.y, ship.z);
  if (kind === 'fan') mesh.rotateX(FAN_TILT_RAD);
  if (kind === 'bloom') mesh.rotateZ(nowS * 0.9);
}

/** Glows just before it fires, and flashes when hit. The flash fades between shots, so steady fire makes it flicker. */
export function lightEnemy(mesh: ThreeObject, { kind, fireS, flashS }: PocketAceEnemy): void {
  const material = mesh.material ?? mesh.userData['material'];
  const isModel = mesh.userData['isModel'] === true;
  const isWarning = kind !== 'spark' && fireS < TELEGRAPH_S;
  const flash = (flashS / HIT_FLASH_S) ** 2;
  const calm = isWarning ? 2.4 : isModel ? 1 : 0.6;
  material.emissiveIntensity = calm + flash * 2;
  // The armor of the models is dark and has no light of its own, so a hit brightens its paint too. Less on the big boss.
  if (isModel) material.color.setScalar(1 + flash * (kind === 'hive' ? 1.5 : 5));
}
