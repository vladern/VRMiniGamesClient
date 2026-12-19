import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { TELEGRAPH_S } from '../../domain/pocket-ace.constants';
import { isBoss } from '../../domain/engine/is-boss';
import type { PocketAceEnemy } from '../../domain/pocket-ace.types';
import {
  ENTER_S,
  PETAL_AIM_RAD,
  PETAL_KICK_RAD,
  PETAL_SHUT_RAD,
  RECOIL_S,
  RECOIL_SLIDE,
  RING_RAGE_SPEED,
  RING_SPEED,
  RING_WARNING_SPEED,
} from './animation.constants';
import { isAboutToFire } from './enemy-look';
import { clamp, follow, popIn, settle } from './easing';
import { buildRig, posePart } from './model-rig';
import type { ModelRig } from './model-rig.types';

/** Moves the parts of one enemy: how it arrives, gets ready to fire and recoils. The game rules don't depend on it. */
export class EnemyAnimator {
  readonly rig: ModelRig;
  private lastFireS = Infinity;
  private sinceShotS = Infinity;
  private ringRad = 0;
  private ringSpeed = RING_SPEED;

  constructor(private readonly mesh: ThreeObject) {
    this.rig = buildRig(mesh);
  }

  update(enemy: PocketAceEnemy, dt: number): void {
    // The countdown only goes up when a volley has just left.
    this.sinceShotS = enemy.fireS > this.lastFireS ? 0 : this.sinceShotS + dt;
    this.lastFireS = enemy.fireS;
    const warning = isAboutToFire(enemy) ? clamp(1 - enemy.fireS / TELEGRAPH_S, 0, 1) : 0;
    const recoil = settle(this.sinceShotS / RECOIL_S);

    const swell = isBoss(enemy.kind) ? 0.04 : 0.08;
    const grown = Math.max(0.01, popIn(enemy.ageS / ENTER_S));
    this.mesh.scale.setScalar(grown * (1 - warning * swell + recoil * swell));

    this.movePetals(enemy.ageS, warning, recoil);
    this.moveGuns(recoil);
    this.spinRing(enemy, warning, dt);
  }

  private movePetals(ageS: number, warning: number, recoil: number): void {
    const arriving = PETAL_SHUT_RAD * (1 - clamp((ageS - ENTER_S) / 0.8, 0, 1));
    const breathing = Math.sin(ageS * 2.2) * 0.06;
    const turn = Math.max(arriving, warning * PETAL_AIM_RAD) + breathing + recoil * PETAL_KICK_RAD;
    for (const petal of this.rig.petal) posePart(petal, turn);
  }

  private moveGuns(recoil: number): void {
    for (const gun of this.rig.gun) posePart(gun, 0, -recoil * RECOIL_SLIDE);
  }

  private spinRing({ hp, maxHp }: PocketAceEnemy, warning: number, dt: number): void {
    const calm = hp < maxHp / 2 ? RING_RAGE_SPEED : RING_SPEED;
    this.ringSpeed += ((warning > 0 ? RING_WARNING_SPEED : calm) - this.ringSpeed) * follow(6, dt);
    this.ringRad += this.ringSpeed * dt;
    for (const ring of this.rig.ring) posePart(ring, this.ringRad);
  }
}
