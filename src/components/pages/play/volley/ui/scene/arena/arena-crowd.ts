import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { ARENA_BODY_COLORS, ARENA_STICK_COLORS } from '../volley-arena-layout.constants';
import type { Seat } from './arena.types';
import { fanShape } from './fan-shape';
import { MatrixComposer } from './matrix-composer';

const CALM = 0.25;
const MAX_EXCITEMENT = 1.2;
const CALM_DOWN_PER_SECOND = 0.35;
/** Where a raised hand holds the light stick, in the space of a spectator. */
const HAND = { x: 0.305, y: 1.12, z: 0.05 };

/** Instanced spectators that hop, sway and wave their light sticks, harder after a point. */
export class ArenaCrowd {
  readonly group: ThreeObject;
  /** Those with a stick have their arms up. */
  private readonly waving: { seats: Seat[]; mesh: ThreeObject };
  private readonly watching: { seats: Seat[]; mesh: ThreeObject };
  private readonly sticks: ThreeObject;
  private readonly matrices: MatrixComposer;
  private excitement = CALM;
  /** Extra time the crowd has lived for being excited: their moves speed up without jumps. */
  private rushS = 0;
  private lastS = 0;

  constructor(three: Three, seats: Seat[], owned: Disposables) {
    this.matrices = new MatrixComposer(three);
    const material = owned.track(new three.MeshLambertMaterial({ vertexColors: true }));
    const color = new three.Color();
    const crowd = (some: Seat[], areArmsUp: boolean): { seats: Seat[]; mesh: ThreeObject } => {
      const mesh = new three.InstancedMesh(owned.track(fanShape(three, areArmsUp)), material, Math.max(1, some.length));
      some.forEach((seat, i) => mesh.setColorAt(i, color.set(ARENA_BODY_COLORS[seat.body])));
      return { seats: some, mesh };
    };
    this.waving = crowd(seats.filter((seat) => seat.stick >= 0), true);
    this.watching = crowd(seats.filter((seat) => seat.stick < 0), false);

    const stickShape = owned.track(new three.BoxGeometry(0.035, 0.34, 0.035));
    stickShape.translate(0, 0.17, 0);
    this.sticks = new three.InstancedMesh(stickShape, owned.track(new three.MeshBasicMaterial()), Math.max(1, this.waving.seats.length));
    this.waving.seats.forEach((seat, i) => this.sticks.setColorAt(i, color.set(ARENA_STICK_COLORS[seat.stick])));

    this.group = new three.Group();
    for (const mesh of [this.waving.mesh, this.watching.mesh, this.sticks]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(three.DynamicDrawUsage);
      this.group.add(mesh);
    }
  }

  cheer(amount: number): void {
    this.excitement = Math.min(MAX_EXCITEMENT, this.excitement + amount);
  }

  calmDown(deltaMs: number): void {
    this.excitement = Math.max(CALM, this.excitement - (deltaMs / 1000) * CALM_DOWN_PER_SECOND);
  }

  update(timeMs: number, reducedMotion: boolean): void {
    const seconds = timeMs / 1000;
    const energy = reducedMotion ? 0 : this.excitement;
    this.rushS += energy * Math.min(0.1, Math.max(0, seconds - this.lastS));
    this.lastS = seconds;
    // A wave goes around the stands while the crowd is excited.
    const hop = (seat: Seat): number =>
      Math.max(0, Math.sin(seconds * 3 + this.rushS * 4 + seat.phase)) * 0.14 * energy +
      Math.max(0, Math.sin(seconds * 2.6 - seat.rotY * 2)) ** 6 * 0.3 * Math.max(0, energy - CALM);

    for (const { seats, mesh } of [this.waving, this.watching]) {
      seats.forEach((seat, i) => {
        const sway = Math.sin(seconds * 1.6 + seat.phase) * 0.05 * (0.4 + energy);
        mesh.setMatrixAt(i, this.matrices.compose(seat.x, seat.y + hop(seat), seat.z, seat.rotY, [1, seat.scale, 1], sway));
      });
    }
    this.waving.seats.forEach((seat, i) => {
      const wave = Math.sin(seconds * 2.2 + this.rushS * 3 + seat.phase) * (0.35 + energy * 0.5);
      const c = Math.cos(seat.rotY), s = Math.sin(seat.rotY);
      const x = seat.x + c * HAND.x + s * HAND.z;
      const z = seat.z - s * HAND.x + c * HAND.z;
      this.sticks.setMatrixAt(i, this.matrices.compose(x, seat.y + hop(seat) + HAND.y * seat.scale, z, seat.rotY, [1, 1, 1], wave));
    });
    for (const mesh of [this.waving.mesh, this.watching.mesh, this.sticks]) mesh.instanceMatrix.needsUpdate = true;
  }
}
