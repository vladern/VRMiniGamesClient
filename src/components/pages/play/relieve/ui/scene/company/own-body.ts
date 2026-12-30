import type { BufferGeometry } from 'three';
import type { PersonName, Presence } from '../../../domain/company/company.types';
import { sitUnder } from '../../../domain/company/sit-under';
import { THREE } from '../three';
import { neckStump } from './neck-stump';
import { PERSON_LOOKS } from './person-looks';
import type { PersonModels } from './person-models';
import type { PersonPaint } from './person-paint';
import { placeAt } from './place-at';

/** From the eyes of a real person to where their neck bends. */
const NECK = { x: 0, y: -0.1, z: 0.08 };
/** And to their collar, when they look ahead. As the necks of the models are short, it would be in their face. */
const COLLAR = { y: -0.29, z: 0.07 };
/** Lies back in the seat, or from above there would be nothing but the collar. */
const RECLINED = 0.6;

/** The body that the viewer sees when they look down. Their head stays out: they are inside of it. */
export class OwnBody {
  readonly group = new THREE.Group();
  private stump: BufferGeometry | null = null;
  private shoulders: number | null = null;
  private isGone = false;

  constructor(
    readonly person: PersonName,
    paint: PersonPaint,
    models: PersonModels,
  ) {
    const { url, shining, neck, collar = COLLAR } = PERSON_LOOKS[person];
    models.get(url).then(
      ({ head, body, picture }) => {
        if (this.isGone) return;
        this.stump = neckStump(head, new THREE.Vector3(neck.x, neck.y, neck.z));
        const material = paint.with(picture, shining);
        const parts = [body, this.stump].map((shape) => new THREE.Mesh(shape, material));
        for (const part of parts) part.position.set(-neck.x, -neck.y, -neck.z);
        const seated = new THREE.Group().add(...parts);
        seated.position.set(0, collar.y, collar.z);
        seated.rotation.x = RECLINED;
        this.group.add(seated);
      },
      (error: unknown) => console.warn(`Volt Cinema: could not load ${url}`, error),
    );
  }

  show({ head, seat }: Presence, seconds: number): void {
    this.group.visible = head !== null;
    if (!head) return;
    const { body, shoulders } = sitUnder(head, seat, NECK, this.shoulders, seconds);
    this.shoulders = shoulders;
    placeAt(this.group, body);
  }

  /** The model stays: others may have the same body. */
  dispose(): void {
    this.isGone = true;
    this.stump?.dispose();
  }
}
