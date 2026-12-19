import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { add, distance, normalize, scale, sub } from '../../domain/engine/vec';
import type { PocketAceShot, PocketAceState, Vec3 } from '../../domain/pocket-ace.types';
import { buildSwarm } from './pocket-ace-meshes';
import { PALETTE } from './pocket-ace-palette.constants';
import { meetDistance, twinPosition } from './shot-aim';
import type { TwinLaunch } from './twin-shots.types';

const MAX_LINES = 160;

/** Draws each shot as two lines, one from each gun, that meet on the target. The game rules still see a single shot. */
export class TwinShots {
  readonly mesh: ThreeObject;
  private readonly launches = new Map<number, TwinLaunch>();
  private readonly dummy: ThreeObject;
  private readonly forward: ThreeObject;
  private readonly heading: ThreeObject;

  constructor(T: Three) {
    this.mesh = buildSwarm(T, new T.BoxGeometry(0.006, 0.006, 0.2), PALETTE.shot, MAX_LINES);
    this.dummy = new T.Object3D();
    this.forward = new T.Vector3(0, 0, 1);
    this.heading = new T.Vector3();
  }

  /** `guns` gives the tip of each gun now; it is only asked when a new shot leaves. */
  draw({ shots, enemies, status }: PocketAceState, guns: () => Vec3[]): void {
    const alive = new Set(shots.map(({ id }) => id));
    for (const id of this.launches.keys()) if (!alive.has(id)) this.launches.delete(id);

    let count = 0;
    for (const shot of status === 'playing' ? shots : []) {
      const launch = this.launches.get(shot.id) ?? this.launch(shot, enemies, guns());
      const t = distance(shot.pos, launch.start) / launch.meetM;
      for (const gun of launch.guns) {
        if (count >= MAX_LINES) break;
        const along = t < 1 ? sub(launch.meet, gun) : shot.vel;
        this.place(count, twinPosition(gun, launch.meet, shot.pos, t), along);
        count += 1;
      }
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private launch(shot: PocketAceShot, enemies: PocketAceState['enemies'], guns: Vec3[]): TwinLaunch {
    const meetM = meetDistance(shot, enemies);
    const launch = { guns, start: { ...shot.pos }, meet: add(shot.pos, scale(normalize(shot.vel), meetM)), meetM };
    this.launches.set(shot.id, launch);
    return launch;
  }

  private place(index: number, pos: Vec3, along: Vec3): void {
    this.heading.set(along.x, along.y, along.z).normalize();
    this.dummy.position.set(pos.x, pos.y, pos.z);
    this.dummy.quaternion.setFromUnitVectors(this.forward, this.heading);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(index, this.dummy.matrix);
  }
}
