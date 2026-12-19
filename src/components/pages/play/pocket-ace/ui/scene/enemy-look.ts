import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { TELEGRAPH_S } from '../../domain/pocket-ace.constants';
import type { PocketAceEnemy, Vec3 } from '../../domain/pocket-ace.types';

/** The fan is flat: tilted like this, the player sees its top and not just its edge. */
const FAN_TILT_RAD = 0.7;

/** Turns an enemy: sparks look where they fly, the rest face the ship, and the round ones roll. */
export function aimEnemy(mesh: ThreeObject, { kind, pos, vel }: PocketAceEnemy, ship: Vec3, nowS: number): void {
  mesh.position.set(pos.x, pos.y, pos.z);
  if (kind === 'spark') {
    mesh.lookAt(pos.x + vel.x, pos.y + vel.y, pos.z + vel.z);
    return;
  }
  mesh.lookAt(ship.x, ship.y, ship.z);
  if (kind === 'fan') mesh.rotateX(FAN_TILT_RAD);
  if (kind === 'bloom') mesh.rotateZ(nowS * 0.9);
  if (kind === 'hive') mesh.rotateZ(nowS * 0.35);
}

/** Glows just before it fires, and flashes when hit. */
export function lightEnemy(mesh: ThreeObject, { kind, fireS, flashS }: PocketAceEnemy): void {
  const material = mesh.material ?? mesh.userData['material'];
  const isModel = mesh.userData['isModel'] === true;
  const isWarning = kind !== 'spark' && fireS < TELEGRAPH_S;
  const isHit = flashS > 0;
  const calm = isModel ? 1 : 0.6;
  material.emissiveIntensity = isHit ? 4 : isWarning ? 2.4 : calm;
  // The armor of the models is dark and has no light of its own, so a hit brightens its paint too.
  if (isModel) material.color.setScalar(isHit ? 8 : 1);
}
