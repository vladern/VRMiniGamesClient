import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { ARENA_BODY_COLORS, ARENA_STICK_COLORS } from '../volley-arena-layout.constants';
import type { ArenaLayout } from '../volley-arena-layout.types';
import { MatrixComposer } from './matrix-composer';

const CALM = 0.25;
const MAX_EXCITEMENT = 1.2;
const CALM_DOWN_PER_SECOND = 0.35;
const BODY_HEIGHT = 0.62;

type Seat = ArenaLayout['seats'][number];

/** Instanced bodies, heads and light sticks that hop and wave, harder after a point. */
export class ArenaCrowd {
  readonly group: ThreeObject;
  private readonly bodies: ThreeObject;
  private readonly heads: ThreeObject;
  private readonly sticks: ThreeObject;
  private readonly stickSeats: Seat[];
  private readonly matrices: MatrixComposer;
  private excitement = CALM;

  constructor(
    three: Three,
    private readonly seats: Seat[],
    owned: Disposables
  ) {
    const bodyShape = owned.track(new three.CylinderGeometry(0.15, 0.2, BODY_HEIGHT, 7));
    bodyShape.translate(0, BODY_HEIGHT / 2, 0);
    const headShape = owned.track(new three.SphereGeometry(0.115, 8, 6));
    const stickShape = owned.track(new three.BoxGeometry(0.03, 0.3, 0.03));
    stickShape.translate(0, 0.15, 0);

    this.stickSeats = seats.filter((seat) => seat.stick >= 0);
    this.matrices = new MatrixComposer(three);
    const bodyMaterial = owned.track(new three.MeshLambertMaterial({ color: 0xffffff }));
    const headMaterial = owned.track(new three.MeshLambertMaterial({ color: 0x1a1a24 }));
    const stickMaterial = owned.track(new three.MeshBasicMaterial({ color: 0xffffff }));
    this.bodies = new three.InstancedMesh(bodyShape, bodyMaterial, seats.length);
    this.heads = new three.InstancedMesh(headShape, headMaterial, seats.length);
    this.sticks = new three.InstancedMesh(stickShape, stickMaterial, Math.max(1, this.stickSeats.length));

    const color = new three.Color();
    seats.forEach((seat, i) => this.bodies.setColorAt(i, color.set(ARENA_BODY_COLORS[seat.body])));
    this.stickSeats.forEach((seat, i) => this.sticks.setColorAt(i, color.set(ARENA_STICK_COLORS[seat.stick])));

    this.group = new three.Group();
    for (const mesh of [this.bodies, this.heads, this.sticks]) {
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
    const hop = (seat: Seat): number => Math.max(0, Math.sin(seconds * (3 + energy * 4) + seat.phase)) * 0.12 * energy;

    this.seats.forEach((seat, i) => {
      const y = seat.y + hop(seat);
      this.bodies.setMatrixAt(i, this.matrices.compose(seat.x, y, seat.z, seat.rotY, [1, seat.scale, 1]));
      const headY = y + BODY_HEIGHT * seat.scale + 0.1;
      this.heads.setMatrixAt(i, this.matrices.compose(seat.x, headY, seat.z, seat.rotY, [1, 1, 1]));
    });
    this.stickSeats.forEach((seat, i) => {
      const wave = Math.sin(seconds * (2.2 + energy * 3) + seat.phase) * (0.35 + energy * 0.5);
      // Held up in the right hand, in front of the shoulder.
      const x = seat.x + Math.cos(seat.rotY) * 0.2;
      const z = seat.z - Math.sin(seat.rotY) * 0.2;
      const y = seat.y + hop(seat) + BODY_HEIGHT * seat.scale + 0.05;
      this.sticks.setMatrixAt(i, this.matrices.compose(x, y, z, seat.rotY, [1, 1, 1], wave));
    });
    for (const mesh of [this.bodies, this.heads, this.sticks]) mesh.instanceMatrix.needsUpdate = true;
  }
}
