import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { throwPath } from '../../../../../../shared/effects/throw-path';
import type { Thrown } from '../../../../../../shared/effects/blast.types';
import type { Wreck } from './wreck-yard.types';

const WRECK_S = 1.15;
const GRAVITY = 5;
/** Older wrecks go first, so a big fight never keeps too many parts. */
const MAX_WRECKS = 6;

/** Destroyed enemies: each part breaks off and tumbles away. */
export class WreckYard {
  readonly group: ThreeObject;
  private wrecks: Wreck[] = [];
  private nowS = 0;

  constructor(private readonly T: Three) {
    this.group = new T.Group();
  }

  /** Takes the model of an enemy that has just been destroyed. `free` runs when its parts are gone. */
  add(model: ThreeObject, free: () => void): void {
    const { T } = this;
    model.updateWorldMatrix(true, true);
    const center = model.getWorldPosition(new T.Vector3());
    const parts: ThreeObject[] = [];
    model.traverse((node: ThreeObject) => {
      if (node.isMesh && node.name) parts.push(node);
    });
    const pieces = parts.map((part, i) => {
      const at = part.getWorldPosition(new T.Vector3());
      const turn = part.getWorldQuaternion(new T.Quaternion());
      const scale = part.getWorldScale(new T.Vector3());
      const mesh = new T.Mesh(part.geometry, part.material);
      mesh.position.copy(at);
      mesh.quaternion.copy(turn);
      mesh.scale.copy(scale);
      const away = at.clone().sub(center);
      if (away.length() < 0.01) away.set(Math.sin(i * 2.4), 0.6, Math.cos(i * 2.4)).multiplyScalar(0.3);
      away.normalize().multiplyScalar(2.6 + (i % 3) * 0.9);
      const thrown: Thrown = {
        bornS: this.nowS,
        lifeS: WRECK_S,
        from: [at.x, at.y, at.z],
        speed: [away.x, away.y + 1.2, away.z],
        size: 1,
        spin: 3 + (i % 4) * 2,
      };
      this.group.add(mesh);
      return { mesh, thrown, rest: turn, size: scale };
    });
    this.wrecks.push({ pieces, bornS: this.nowS, free });
    if (this.wrecks.length > MAX_WRECKS) this.remove(this.wrecks[0]);
  }

  update(dt: number): void {
    this.nowS += dt;
    for (const wreck of [...this.wrecks]) {
      const ageS = this.nowS - wreck.bornS;
      if (ageS >= WRECK_S) this.remove(wreck);
      else this.tumble(wreck, ageS);
    }
  }

  dispose(): void {
    for (const wreck of [...this.wrecks]) this.remove(wreck);
  }

  private tumble({ pieces }: Wreck, ageS: number): void {
    const left = 1 - ageS / WRECK_S;
    for (const { mesh, thrown, rest, size } of pieces) {
      mesh.position.set(...throwPath(thrown, ageS, GRAVITY));
      mesh.quaternion.copy(rest);
      mesh.rotateX(ageS * thrown.spin);
      mesh.rotateZ(ageS * thrown.spin * 0.6);
      mesh.scale.copy(size).multiplyScalar(Math.min(1, left * 2.5));
      // The lights flicker and die.
      mesh.material.emissiveIntensity = left * (Math.sin(ageS * 60) > 0 ? 1.6 : 0.3);
    }
  }

  private remove(wreck: Wreck): void {
    for (const { mesh } of wreck.pieces) this.group.remove(mesh);
    wreck.free();
    this.wrecks = this.wrecks.filter((other) => other !== wreck);
  }
}
