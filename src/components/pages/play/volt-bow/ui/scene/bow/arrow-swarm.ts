import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { ARROW_LENGTH_M, ARROW_SPIN } from '../../../domain/engine/arrow-body.constants';
import { fan } from '../../../domain/engine/launch';
import { add, length, scale, unit } from '../../../domain/engine/vec';
import type { Vec3, VoltBowState } from '../../../domain/volt-bow.types';
import type { BowHold, HeldArrow } from '../../input/bow-hold.types';
import { MODELS } from '../models.constants';
import { CYAN, PINK, PLASMA } from '../palette.constants';

const MAX_ARROWS = 160;
/** A glint behind the arrow, only to follow it with the eye. */
const TRAIL_S = 0.06;
const TRAIL_PIECES = 4;

/** From this far on, an arrow is drawn thicker: thinner than a pixel, it would vanish before it hits anything. */
const THIN_FROM_M = 5;
const THIN_AT_REST_M = 12;
const girth = (pos: Vec3, fromM = THIN_FROM_M): number => Math.max(1, length(pos) / fromM);

/** Every arrow: on the string, in the hand, in the air and stuck; and the light they leave behind. */
export class ArrowSwarm {
  readonly group: ThreeObject;
  private arrows: InstancePool | null = null;
  private readonly glows: InstancePool;
  private readonly orbs: InstancePool;
  private readonly way: ThreeObject;
  private readonly ahead: ThreeObject;

  constructor(
    private readonly T: Three,
    private readonly library: ModelLibrary
  ) {
    const glow = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false };
    this.group = new T.Group();
    this.glows = new InstancePool(T, new T.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), new T.MeshBasicMaterial(glow), MAX_ARROWS * 6);
    this.orbs = new InstancePool(T, new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ ...glow, opacity: 0.55 }), 80);
    this.group.add(this.glows.mesh, this.orbs.mesh);
    this.way = new T.Vector3();
    this.ahead = new T.Vector3(0, 0, -1);
  }

  /** `holds` are the bows with their next arrow; `isVolley` when it is one of three. */
  draw({ arrows, stuck, loose, raiders }: VoltBowState, holds: readonly { hold: BowHold | null; isVolley: boolean }[], dots: readonly Vec3[], nowS: number): void {
    this.arrows ??= this.load();
    for (const pool of [this.arrows, this.glows, this.orbs]) pool?.begin();
    // First the ones in the hands: they are never the ones that don't fit.
    for (const { hold, isVolley } of holds) if (hold?.arrow) this.held(hold.arrow, hold, isVolley, nowS);
    for (const { pos, dir, vel, isCharged, ageS } of arrows) {
      const nock = add(pos, scale(dir, -ARROW_LENGTH_M));
      this.arrow(nock, dir, isCharged, nowS, ageS * ARROW_SPIN, girth(nock));
      // Against the ruins the arrow is only a line: the light of its nock is what the eye follows.
      if (girth(nock) > 1) this.orb(nock, 0.012 * girth(nock), isCharged ? PLASMA : CYAN, 1.2);
      this.trail(nock, vel, Math.min(ageS, TRAIL_S * Math.sqrt(girth(nock))), isCharged ? PLASMA : CYAN);
    }
    for (const { pos, dir, raider } of stuck) {
      const carrier = raider === null ? null : raiders.find(({ id }) => id === raider);
      if (raider !== null && !carrier) continue;
      const tip = carrier ? add(pos, carrier.pos) : pos;
      this.arrow(add(tip, scale(dir, -ARROW_LENGTH_M)), dir, false, nowS);
    }
    for (const { pos, dir } of loose) this.arrow(add(pos, scale(dir, -ARROW_LENGTH_M / 2)), dir, false, nowS);
    dots.forEach((dot, i) => this.orb(dot, 0.022 + i * 0.0035, CYAN, 0.8 * (1 - i / dots.length)));
    for (const pool of [this.arrows, this.glows, this.orbs]) pool?.end();
  }

  dispose(): void {
    for (const pool of [this.arrows, this.glows, this.orbs]) pool?.dispose();
  }

  private load(): InstancePool | null {
    const model = this.library.copy(MODELS.arrow);
    if (!model) return null;
    let mesh: ThreeObject = null;
    model.traverse((node: ThreeObject) => (mesh = node.isMesh ? node : mesh));
    const pool = new InstancePool(this.T, mesh.geometry, mesh.material, MAX_ARROWS);
    this.group.add(pool.mesh);
    return pool;
  }

  /** The next arrow: on the string or in the free hand. */
  private held({ nock, dir }: HeldArrow, { up, isCharged }: BowHold, isVolley: boolean, nowS: number): void {
    // Three arrows are seen before they fly, so that the hand can turn their fan.
    for (const way of isVolley ? fan(dir, up) : [dir]) {
      this.arrow(nock, way, isCharged, nowS);
      if (isVolley) this.orb(add(nock, scale(way, ARROW_LENGTH_M - 0.05)), 0.024, PINK, 0.8);
    }
  }

  private arrow(nock: Vec3, dir: Vec3, isCharged: boolean, nowS: number, spin = 0, thick = girth(nock, THIN_AT_REST_M)): void {
    if (this.arrows) {
      this.point(this.arrows.next, nock, dir);
      this.arrows.next.rotateZ(spin);
      this.arrows.next.scale.set(thick, thick, 1);
      this.arrows.push(isCharged ? '#ffb48a' : '#ffffff', isCharged ? 1.6 : 1);
    }
    if (!isCharged) return;
    const tip = add(nock, scale(dir, ARROW_LENGTH_M - 0.04));
    const beat = 1 + 0.18 * Math.sin(nowS * 31);
    this.orb(tip, 0.045 * beat, '#ffe0a8', 1.2);
    this.orb(tip, 0.085 * beat, PLASMA, 0.8);
  }

  private trail(pos: Vec3, vel: Vec3, longS: number, color: string): void {
    const step = -longS / TRAIL_PIECES;
    const piece = Math.abs(step) * length(vel);
    if (piece < 0.02) return;
    for (let i = 0; i < TRAIL_PIECES; i++) {
      const left = 1 - i / TRAIL_PIECES;
      const { next } = this.glows;
      this.point(next, add(pos, scale(vel, step * (i + 0.5))), unit(vel));
      next.scale.set(0.007 * left * girth(pos), 0.007 * left * girth(pos), piece);
      this.glows.push(color, 0.4 * left);
    }
  }

  private orb({ x, y, z }: Vec3, r: number, color: string, power: number): void {
    this.orbs.next.position.set(x, y, z);
    this.orbs.next.scale.setScalar(r);
    this.orbs.push(color, power);
  }

  private point(next: ThreeObject, { x, y, z }: Vec3, dir: Vec3): void {
    next.position.set(x, y, z);
    next.quaternion.setFromUnitVectors(this.ahead, this.way.set(dir.x, dir.y, dir.z));
  }
}
