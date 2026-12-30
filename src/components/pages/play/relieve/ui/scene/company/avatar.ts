import type { Mesh } from 'three';
import type { HatName, PersonName, Pose, Presence } from '../../../domain/company/company.types';
import { easePose } from '../../../domain/company/ease-pose';
import { restingHead } from '../../../domain/company/resting-head';
import { sitUnder } from '../../../domain/company/sit-under';
import { THREE } from '../three';
import { HAT_SHAPES } from './hat-shapes';
import { NameTag } from './name-tag';
import { PERSON_LOOKS } from './person-looks';
import type { HatFit, MovingPaint, PersonLook } from './person-looks.types';
import { PersonHands } from './person-hands';
import type { PersonModels } from './person-models';
import type { PersonPaint } from './person-paint';
import { placeAt } from './place-at';

/** Hats lean back a little. */
const LEAN = 0.1;
/** Louder than this is talking. Softer, only the noise of the room, and the mouth stays shut. */
const QUIET = 0.05;
/** A mouth opens faster than it closes. */
const JAW = { opens: 28, closes: 14 };
/** Metres that the head goes up when they shout. */
const NOD = 0.012;
/** Turns of the propeller in a second, and how many more when they talk. */
const SPIN = { idle: 0.4, talking: 6 };
const TAG_HEIGHT = 0.4;

/** One person of the room, as the others see them. */
export class Avatar {
  readonly group = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly hat = new THREE.Group();
  /** Stays on the seat, and helps the neck. */
  private readonly torso = new THREE.Group();
  private readonly hands: PersonHands;
  private face: MovingPaint | null = null;
  private readonly tag = new NameTag();
  private readonly look: PersonLook;
  private worn: HatName = 'none';
  private spinning: Mesh | null = null;
  private headPose: Pose | null = null;
  private shoulders: number | null = null;
  private opening = 0;
  private isGone = false;

  constructor(
    readonly id: number,
    readonly person: PersonName,
    private readonly paint: PersonPaint,
    models: PersonModels,
  ) {
    this.look = PERSON_LOOKS[person];
    const { url, shining } = this.look;
    this.hands = new PersonHands(person, paint, models);
    this.hat.rotation.x = LEAN;
    this.head.add(this.hat);
    this.group.add(this.head, this.torso, this.hands.group, this.tag.sprite);
    // Nobody is seen until all of them is there: a hat in the air would be worse.
    this.group.visible = false;
    models.get(url).then(
      ({ head, body, picture }) => {
        if (this.isGone) return;
        this.face = paint.moving(picture, shining);
        this.head.add(new THREE.Mesh(head, this.face.material));
        this.torso.add(new THREE.Mesh(body, paint.with(picture, shining)));
        this.group.visible = true;
      },
      (error: unknown) => console.warn(`Volt Cinema: could not load ${url}`, error),
    );
  }

  /** `name` is how much of their name is seen, from 0 to 1. */
  show(here: Presence, name: { text: string; opacity: number }, loudness: number, seconds: number): void {
    const goal = here.head ?? restingHead(here.seat);
    const head = (this.headPose = this.headPose ? easePose(this.headPose, goal, seconds) : goal);
    const sitting = sitUnder(head, here.seat, this.look.neck, this.shoulders, seconds);
    this.shoulders = sitting.shoulders;
    placeAt(this.head, sitting.head);
    placeAt(this.torso, sitting.body);
    this.torso.scale.y = sitting.stretch;
    this.torso.position.y -= this.look.drop;
    this.hands.show(here.hands, here.grips, seconds);
    const goalOpening = loudness < QUIET ? 0 : Math.sqrt(loudness);
    this.opening += (goalOpening - this.opening) * Math.min(1, seconds * (goalOpening > this.opening ? JAW.opens : JAW.closes));
    if (this.face) this.face.moves.value = this.opening;
    this.head.position.y += NOD * this.opening - this.look.drop;
    this.wear(here.hat);
    if (this.spinning) this.spinning.rotation.y += seconds * Math.PI * 2 * (SPIN.idle + SPIN.talking * this.opening);
    this.tag.write(name.text);
    this.tag.setOpacity(name.opacity);
    this.tag.sprite.position.set(head.at.x, head.at.y + TAG_HEIGHT, head.at.z);
  }

  dispose(): void {
    this.isGone = true;
    // The model stays: others may be the same one.
    for (const { geometry } of this.hat.children as Mesh[]) geometry.dispose();
    this.hands.dispose();
    this.face?.material.dispose();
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
    const { y, z, size } = this.fit(name);
    this.hat.position.set(0, y, z);
    this.hat.scale.setScalar(size);
    this.hat.add(new THREE.Mesh(shape.still, this.paint.plain));
    if (!shape.spinning) return;
    this.spinning = new THREE.Mesh(shape.spinning, this.paint.plain);
    this.hat.add(this.spinning);
  }

  private fit(name: HatName): HatFit {
    const { top, ears, whole } = this.look.hats;
    return name === 'headphones' ? ears : name === 'space' ? whole : top;
  }
}
