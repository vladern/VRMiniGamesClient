import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { PocketAceEnemy, PocketAceEvent, Vec3 } from '../../../domain/pocket-ace.types';
import { PALETTE } from '../pocket-ace-palette.constants';
import { glowMaterial } from './glow-material';
import { Instances } from './instances';
import { near } from './near';

const FLASH_S = 0.15;

/** A bubble around every enemy that shots can't hurt now; it lights up when one bounces off. */
export class ShieldBubbles {
  private readonly bubbles: Instances;
  private flash: { at: Vec3; leftS: number } | null = null;

  constructor(T: Three) {
    this.bubbles = new Instances(T, new T.IcosahedronGeometry(1, 1), glowMaterial(T, { wireframe: true }), 12);
  }

  get mesh(): ThreeObject {
    return this.bubbles.mesh;
  }

  react(events: readonly PocketAceEvent[]): void {
    const hit = events.find(({ type }) => type === 'shield-hit');
    if (hit?.at) this.flash = { at: hit.at, leftS: FLASH_S };
  }

  draw(enemies: readonly PocketAceEnemy[], nowS: number, dt: number): void {
    const { dummy } = this.bubbles;
    if (this.flash) this.flash.leftS -= dt;
    this.bubbles.begin();
    for (const { pos, radius, isShielded } of enemies) {
      if (!isShielded) continue;
      const isHit = this.flash !== null && this.flash.leftS > 0 && near(this.flash.at, pos, radius * 2.2);
      dummy.position.set(pos.x, pos.y, pos.z);
      dummy.rotation.set(nowS * 0.3, nowS * 0.5, 0);
      dummy.scale.setScalar(radius * 1.4);
      this.bubbles.push(PALETTE.shield, isHit ? 0.4 : 0.05 + Math.sin(nowS * 3) * 0.015);
    }
    this.bubbles.end();
  }
}
