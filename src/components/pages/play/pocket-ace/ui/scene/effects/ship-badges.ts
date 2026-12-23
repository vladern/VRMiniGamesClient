import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { OVERDRIVE_CHARGES, START_SHIELDS } from '../../../domain/pocket-ace.constants';
import type { PocketAceState, Vec3 } from '../../../domain/pocket-ace.types';
import { PALETTE } from '../pocket-ace-palette.constants';
import { TextPlate } from '../../../../../../shared/aframe/text-plate';
import { glowMaterial } from './glow-material';
import { hiddenThreat } from './hidden-threat';
import { Instances } from './instances';

const RING_R = 0.13;
const GAP_RAD = 0.16;

/** What the player must know without looking away from the ship: charges, shields, multiplier and hidden danger. */
export class ShipBadges {
  readonly group: ThreeObject;
  private readonly arcs: Instances;
  private readonly diamonds: Instances;
  private readonly arrow: ThreeObject;
  private readonly multiplier: TextPlate;
  private readonly aim: ThreeObject;

  constructor(T: Three) {
    this.group = new T.Group();
    const arc = (Math.PI * 2) / OVERDRIVE_CHARGES - GAP_RAD;
    this.arcs = new Instances(T, new T.RingGeometry(RING_R, RING_R + 0.006, 14, 1, 0, arc), glowMaterial(T), OVERDRIVE_CHARGES);
    this.diamonds = new Instances(T, new T.CircleGeometry(0.011, 4), glowMaterial(T), START_SHIELDS);
    this.arrow = new T.Mesh(new T.ConeGeometry(0.018, 0.05, 4), glowMaterial(T, { color: PALETTE.core }));
    this.multiplier = new TextPlate(T, 0.1, 0.05, 128, 64);
    this.aim = new T.Vector3();
    this.group.add(this.arcs.mesh, this.diamonds.mesh, this.arrow, this.multiplier.mesh);
  }

  draw(state: PocketAceState, gaze: Vec3, nowS: number): void {
    this.group.visible = state.status === 'playing';
    if (!this.group.visible) return;
    const isArcade = state.mode === 'arcade';
    this.drawCharges(state, isArcade, nowS);
    this.drawShields(state, isArcade);
    this.multiplier.mesh.visible = isArcade;
    if (isArcade) {
      this.multiplier.write([`x${state.multiplier}`], state.multiplier > 1 ? PALETTE.charge : PALETTE.shield);
      this.face(this.multiplier.mesh, state, 0, RING_R + 0.035);
    }
    this.drawArrow(state, gaze, nowS);
  }

  dispose(): void {
    this.multiplier.dispose();
  }

  private drawCharges(state: PocketAceState, isArcade: boolean, nowS: number): void {
    this.arcs.begin();
    const isReady = state.charges >= OVERDRIVE_CHARGES;
    for (let i = 0; !isArcade && i < OVERDRIVE_CHARGES; i++) {
      this.face(this.arcs.dummy, state, 0, 0);
      this.arcs.dummy.rotateZ((i * Math.PI * 2) / OVERDRIVE_CHARGES + GAP_RAD / 2);
      const isFull = i < state.charges;
      this.arcs.push(isFull ? PALETTE.charge : PALETTE.shield, isReady ? 0.8 + Math.sin(nowS * 10) * 0.2 : isFull ? 0.8 : 0.12);
    }
    this.arcs.end();
  }

  private drawShields(state: PocketAceState, isArcade: boolean): void {
    this.diamonds.begin();
    for (let i = 0; !isArcade && i < START_SHIELDS; i++) {
      this.face(this.diamonds.dummy, state, (i - (START_SHIELDS - 1) / 2) * 0.032, RING_R + 0.028);
      this.diamonds.push(PALETTE.shipGlow, i < state.shields ? 1 : 0.12);
    }
    this.diamonds.end();
  }

  /** Points from the ship to a bullet that comes from out of sight. */
  private drawArrow(state: PocketAceState, gaze: Vec3, nowS: number): void {
    const threat = hiddenThreat(state, gaze);
    this.arrow.visible = threat !== null && Math.floor(nowS * 10) % 3 !== 0;
    if (!threat) return;
    const { pos } = state.ship;
    this.aim.set(threat.x - pos.x, threat.y - pos.y, threat.z - pos.z).normalize();
    this.arrow.quaternion.setFromUnitVectors(this.arrow.up, this.aim);
    this.arrow.position.set(pos.x, pos.y, pos.z).addScaledVector(this.aim, RING_R + 0.05);
  }

  /** Puts an object around the ship, flat to the eyes of the player. */
  private face(object: ThreeObject, { ship, head }: PocketAceState, right: number, up: number): void {
    object.position.set(ship.pos.x, ship.pos.y, ship.pos.z);
    object.lookAt(head.x, head.y, head.z);
    object.scale.setScalar(1);
    object.translateX(right);
    object.translateY(up);
  }
}
