import type { Mesh, RawShaderMaterial } from 'three';
import type { HatName, Pose, Presence } from '../../../domain/company/company.types';
import { easePose } from '../../../domain/company/ease-pose';
import { restingHead } from '../../../domain/company/resting-head';
import { seatPlace } from '../../../domain/room/seat-place';
import { THREE } from '../three';
import { HAT_SHAPES } from './hat-shapes';
import { NameTag } from './name-tag';
import { personColour } from './person-colours';
import { bodyShape, handShape, headShape, mouthShape } from './person-shapes';

/** Where hats sit, from the eyes, and how far back they lean. */
const FOREHEAD = { y: 0.068, z: 0.083, lean: 0.1 };
const MOUTH = { y: -0.072, z: -0.012 };
/** Height of the mouth when they are quiet, and what is added when they shout. */
const OPENING = { least: 0.16, more: 1.5 };
/** Turns of the propeller in a second, and how many more when they talk. */
const SPIN = { idle: 0.4, talking: 6 };
const TAG_HEIGHT = 0.4;

/** One person of the room, as the others see them. */
export class Avatar {
  readonly group = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly hat = new THREE.Group();
  private readonly body: Mesh;
  private readonly mouth: Mesh;
  private readonly hands: Mesh[];
  private readonly tag = new NameTag();
  private worn: HatName = 'none';
  private spinning: Mesh | null = null;
  private headPose: Pose | null = null;
  private readonly handPoses: (Pose | null)[] = [null, null];
  private opening = 0;

  constructor(
    readonly id: number,
    private readonly material: RawShaderMaterial,
  ) {
    const colour = personColour(id);
    this.body = new THREE.Mesh(bodyShape(colour), material);
    this.mouth = new THREE.Mesh(mouthShape(), material);
    this.mouth.position.set(0, MOUTH.y, MOUTH.z);
    this.hands = [-1, 1].map((side) => new THREE.Mesh(handShape(colour, side), material));
    this.hat.position.set(0, FOREHEAD.y, FOREHEAD.z);
    this.hat.rotation.x = FOREHEAD.lean;
    this.head.add(new THREE.Mesh(headShape(colour), material), this.mouth, this.hat);
    this.group.add(this.head, this.body, ...this.hands, this.tag.sprite);
  }

  /** `name` is how much of their name is seen, from 0 to 1. */
  show(here: Presence, name: { text: string; opacity: number }, loudness: number, seconds: number): void {
    const goal = here.head ?? restingHead(here.seat);
    const head = (this.headPose = this.headPose ? easePose(this.headPose, goal, seconds) : goal);
    place(this.head, head);
    // Shoulders stay with the seat, however the head turns.
    this.body.position.copy(head.at as never);
    this.body.rotation.y = seatPlace(here.seat).turn;
    this.hands.forEach((hand, side) => {
      const seen = here.hands[side];
      const last = this.handPoses[side];
      this.handPoses[side] = seen && (last ? easePose(last, seen, seconds) : seen);
      hand.visible = seen !== null;
      if (this.handPoses[side]) place(hand, this.handPoses[side]);
    });
    this.opening += (loudness - this.opening) * Math.min(1, seconds * 25);
    this.mouth.scale.y = OPENING.least + OPENING.more * this.opening;
    this.wear(here.hat);
    if (this.spinning) this.spinning.rotation.y += seconds * Math.PI * 2 * (SPIN.idle + SPIN.talking * this.opening);
    this.tag.write(name.text);
    this.tag.setOpacity(name.opacity);
    this.tag.sprite.position.set(head.at.x, head.at.y + TAG_HEIGHT, head.at.z);
  }

  dispose(): void {
    this.group.traverse((thing) => (thing as Mesh).isMesh && (thing as Mesh).geometry.dispose());
    this.tag.dispose();
  }

  private wear(name: HatName): void {
    if (name === this.worn) return;
    this.worn = name;
    for (const part of this.hat.children as Mesh[]) part.geometry.dispose();
    this.hat.clear();
    this.spinning = null;
    // Others may have a newer version, with hats this one doesn't know.
    const shape = name === 'none' ? undefined : HAT_SHAPES[name]?.();
    if (!shape) return;
    this.hat.add(new THREE.Mesh(shape.still, this.material));
    if (!shape.spinning) return;
    this.spinning = new THREE.Mesh(shape.spinning, this.material);
    this.hat.add(this.spinning);
  }
}

const place = (thing: { position: { copy(at: never): unknown }; quaternion: { set(...turn: Pose['turn']): unknown } }, { at, turn }: Pose): void => {
  thing.position.copy(at as never);
  thing.quaternion.set(...turn);
};
