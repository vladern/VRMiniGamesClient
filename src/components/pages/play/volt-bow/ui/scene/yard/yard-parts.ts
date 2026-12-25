import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { blockY, isBridgeOpen } from '../../../domain/engine/traps';
import { GATE_MAX } from '../../../domain/volt-bow.constants';
import type { TrapId, VoltBowState } from '../../../domain/volt-bow.types';
import { BLOCK } from '../../../domain/yard.constants';
import { MODELS } from '../models.constants';
import { GateCrystals } from './gate-crystals';
import { GateMouth } from './gate-mouth';
import type { LitCoat } from './lit-coat';
import { BURSTS } from './siege-fire.constants';

/** The leaves of the bridge hang down when it is open. */
const HANGING = 1.35;
const LEAF_SPEED = 7;
const LEAF_UP_SPEED = 1.6;
/** Top of the rope, and its length in the model. */
const ROPE = { top: 2.1, long: 1.5 };
const BLOCK_HIGH = 1.5;
const SHAKE_S = 0.35;
/** A used target goes dark. */
const SPENT = '#4a4a55';

/** What moves in the yard: the bridge, the block of the crane, the targets, and the doors with their crystals. */
export class YardParts {
  readonly group: ThreeObject;
  private parts: Record<string, ThreeObject> | null = null;
  private readonly crystals: GateCrystals;
  private readonly mouth: GateMouth;
  private leaf = 0;
  private shakeS = SHAKE_S;
  private health = 1;

  constructor(
    T: Three,
    private readonly library: ModelLibrary,
    private readonly coat: LitCoat
  ) {
    this.crystals = new GateCrystals(T);
    this.mouth = new GateMouth(T);
    this.group = new T.Group();
    this.group.add(this.crystals.mesh, this.mouth.mesh);
  }

  /** The doors take a blow. */
  shake(): void {
    this.shakeS = 0;
  }

  draw({ traps, gate, status, fallenS }: VoltBowState, dt: number, nowS: number): void {
    this.health += (gate / GATE_MAX - this.health) * Math.min(1, dt * 6);
    this.crystals.draw(this.health, nowS);
    this.parts ??= this.build();
    if (!this.parts) return;
    const { deck_a, deck_b, block, rope, door_l, door_r } = this.parts;
    const isBridgeDown = isBridgeOpen(traps);
    this.leaf += ((isBridgeDown ? HANGING : 0) - this.leaf) * Math.min(1, dt * (isBridgeDown ? LEAF_SPEED : LEAF_UP_SPEED));
    deck_a.rotation.x = this.leaf;
    deck_b.rotation.x = -this.leaf;
    block.position.y = blockY(traps);
    const isFree = traps.block !== null && block.position.y < BLOCK.hangsY - 0.05;
    rope.scale.y = Math.max(0.05, (ROPE.top - block.position.y - BLOCK_HIGH) / ROPE.long);
    block.rotation.y = isFree ? 0 : Math.sin(nowS * 0.5) * 0.05;
    this.shakeS += dt;
    const jolt = Math.max(0, 1 - this.shakeS / SHAKE_S) * 0.05 * Math.sin(this.shakeS * 70);
    // Worn doors give way little by little.
    const sag = (1 - this.health) * 0.16;
    door_l.rotation.y = jolt - sag;
    door_r.rotation.y = -jolt + sag;
    const isOpen = fallenS > BURSTS[0].atS;
    door_l.visible = door_r.visible = !isOpen;
    this.mouth.draw(isOpen, nowS);
    for (const id of ['bridge', 'block'] as const) this.lightTarget(id, traps[id] === null, status === 'wave', nowS);
  }

  dispose(): void {
    this.crystals.dispose();
    this.mouth.dispose();
  }

  private build(): Record<string, ThreeObject> | null {
    const model = this.library.copy(MODELS.yardParts);
    if (!model) return null;
    this.coat.wear(model);
    const parts: Record<string, ThreeObject> = {};
    model.traverse((node: ThreeObject) => {
      if (node.isMesh) parts[node.name] = node;
    });
    for (const id of ['bridge', 'block'] as const) parts[`target_${id}`].material = parts[`target_${id}`].material.clone();
    this.group.add(model);
    return parts;
  }

  private lightTarget(id: TrapId, isReady: boolean, isWave: boolean, nowS: number): void {
    const { material } = this.parts![`target_${id}`];
    if (!isReady) material.color.set(SPENT);
    else material.color.setScalar(isWave ? 1.25 + 0.3 * Math.sin(nowS * 4) : 1);
  }
}
