import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { blockY, isBridgeOpen } from '../../../domain/engine/traps';
import { GATE_MAX } from '../../../domain/volt-bow.constants';
import type { TrapId, VoltBowState } from '../../../domain/volt-bow.types';
import { BLOCK, GATE, YARD_Y } from '../../../domain/yard.constants';
import { MODELS } from '../models.constants';
import { CYAN, RED } from '../palette.constants';
import type { LitCoat } from './lit-coat';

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
/** Lines of light around the doors. The one on top is also the life of the gate. */
const LINE = { thick: 0.07, x: 8.16, wide: 3.7, y: -0.72 };

/** What moves in the yard: the bridge, the block of the crane, the targets, and the doors with their light. */
export class YardParts {
  readonly group: ThreeObject;
  private parts: Record<string, ThreeObject> | null = null;
  private readonly life: ThreeObject;
  private readonly rest: ThreeObject;
  private readonly sides: ThreeObject[];
  private readonly lineLook: ThreeObject;
  private readonly full: ThreeObject;
  private readonly empty: ThreeObject;
  private leaf = 0;
  private shakeS = SHAKE_S;
  private health = 1;

  constructor(
    T: Three,
    private readonly library: ModelLibrary,
    private readonly coat: LitCoat
  ) {
    this.full = new T.Color(CYAN);
    this.empty = new T.Color(RED);
    this.lineLook = new T.MeshBasicMaterial({ color: CYAN });
    const line = (wide: number, high: number, look: ThreeObject): ThreeObject => new T.Mesh(new T.BoxGeometry(LINE.thick, high, wide), look);
    this.life = line(LINE.wide, LINE.thick * 1.6, this.lineLook);
    this.rest = line(LINE.wide, LINE.thick * 1.6, new T.MeshBasicMaterial({ color: '#17181f' }));
    this.sides = [-1, 1].map((side) => {
      const mesh = line(LINE.thick, LINE.y - YARD_Y - 0.2, this.lineLook);
      mesh.position.set(LINE.x, (LINE.y + YARD_Y) / 2, GATE.z + (side * (LINE.wide + 0.3)) / 2);
      return mesh;
    });
    this.rest.position.set(LINE.x + 0.01, LINE.y, GATE.z);
    this.group = new T.Group();
    this.group.add(this.life, this.rest, ...this.sides);
  }

  /** The doors take a blow. */
  shake(): void {
    this.shakeS = 0;
  }

  draw({ traps, gate, status }: VoltBowState, dt: number, nowS: number): void {
    this.lightGate(gate, dt);
    this.parts ??= this.build();
    if (!this.parts) return;
    const { deck_a, deck_b, block, rope, door_l, door_r } = this.parts;
    const isOpen = isBridgeOpen(traps);
    this.leaf += ((isOpen ? HANGING : 0) - this.leaf) * Math.min(1, dt * (isOpen ? LEAF_SPEED : LEAF_UP_SPEED));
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
    for (const id of ['bridge', 'block'] as const) this.lightTarget(id, traps[id] === null, status === 'wave', nowS);
  }

  dispose(): void {
    for (const mesh of [this.life, this.rest, ...this.sides]) mesh.geometry.dispose();
    this.lineLook.dispose();
    this.rest.material.dispose();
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

  private lightGate(gate: number, dt: number): void {
    this.health += (gate / GATE_MAX - this.health) * Math.min(1, dt * 6);
    this.life.scale.z = Math.max(0.001, this.health);
    this.life.position.set(LINE.x - 0.01, LINE.y, GATE.z);
    this.lineLook.color.copy(this.empty).lerp(this.full, Math.min(1, this.health * 1.4));
  }
}
