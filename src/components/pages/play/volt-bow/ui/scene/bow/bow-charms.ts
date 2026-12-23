import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { hangFrom, swing } from './charm-swing';
import type { Swing } from './charm-swing.types';

/** From the knot to the weight of the feathers. */
const LONG_M = 0.09;

/** Feathers and beads that hang from the bow, whichever way it is held. */
export class BowCharms {
  private charms: { node: ThreeObject; weight: Swing | null }[] = [];
  private readonly knot: ThreeObject;
  private readonly way: ThreeObject;
  private readonly toBow: ThreeObject;
  private readonly down: ThreeObject;

  constructor(T: Three) {
    this.knot = new T.Vector3();
    this.way = new T.Vector3();
    this.toBow = new T.Matrix4();
    this.down = new T.Vector3(0, -1, 0);
  }

  /** Takes every node of the model named `charm_...`. */
  load(model: ThreeObject): void {
    model.traverse((node: ThreeObject) => {
      if (node.name.startsWith('charm_')) this.charms.push({ node, weight: null });
    });
  }

  /** The bow is not in a hand: they start again from rest. */
  rest(): void {
    for (const charm of this.charms) charm.weight = null;
  }

  /** Needs the world matrices of the bow up to date. */
  draw(dt: number): void {
    for (const charm of this.charms) {
      const { x, y, z } = this.knot.setFromMatrixPosition(charm.node.matrixWorld);
      charm.weight ??= hangFrom({ x, y, z }, LONG_M);
      const way = swing(charm.weight, { x, y, z }, LONG_M, dt);
      this.toBow.copy(charm.node.parent.matrixWorld).invert();
      this.way.set(way.x, way.y, way.z).transformDirection(this.toBow);
      charm.node.quaternion.setFromUnitVectors(this.down, this.way);
    }
  }
}
