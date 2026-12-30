import type { Mesh } from 'three';
import type { PersonName, Pose, Presence } from '../../../domain/company/company.types';
import { easePose } from '../../../domain/company/ease-pose';
import { THREE } from '../three';
import { PERSON_LOOKS } from './person-looks';
import type { MovingPaint } from './person-looks.types';
import type { PersonModels } from './person-models';
import type { PersonPaint } from './person-paint';
import { placeAt } from './place-at';

/** Share of the way that fingers do in a second. */
const FINGERS = 18;
/** The models close halfway, and a fist goes farther. */
const FIST = 1.6;
/** The panel is drawn over the whole room, and the hands of the viewer over the panel and its beams. */
const OVER_PANEL = 13;

/** The two hands of somebody. */
export class PersonHands {
  readonly group = new THREE.Group();
  /** Left and right, once they are loaded. */
  private hands: (MovingPaint & { mesh: Mesh })[] = [];
  private readonly poses: (Pose | null)[] = [null, null];
  private isGone = false;

  constructor(
    readonly person: PersonName,
    paint: PersonPaint,
    models: PersonModels,
    /** Those of the viewer have to be right where they feel them. */
    private readonly isOwn = false,
  ) {
    const { handUrl, shining } = PERSON_LOOKS[person];
    models.hand(handUrl).then(
      ({ hand, picture }) => {
        if (this.isGone) return;
        this.hands = [1, -1].map((side) => {
          const { material, moves } = paint.moving(picture, shining);
          const mesh = new THREE.Mesh(hand, material);
          mesh.scale.x = side;
          mesh.visible = false;
          if (isOwn) {
            material.transparent = true;
            mesh.renderOrder = OVER_PANEL;
          }
          this.group.add(mesh);
          return { mesh, material, moves };
        });
      },
      (error: unknown) => console.warn(`Volt Cinema: could not load ${handUrl}`, error),
    );
  }

  show(poses: Presence['hands'], grips: Presence['grips'], seconds: number): void {
    this.hands.forEach(({ mesh, moves }, side) => {
      const seen = poses[side];
      const last = this.poses[side];
      const pose = seen && last && !this.isOwn ? easePose(last, seen, seconds) : seen;
      this.poses[side] = pose;
      mesh.visible = pose !== null;
      if (pose) placeAt(mesh, pose);
      moves.value += (grips[side] * FIST - moves.value) * Math.min(1, seconds * FINGERS);
    });
  }

  dispose(): void {
    this.isGone = true;
    // The model stays: others may have the same hands.
    for (const { material } of this.hands) material.dispose();
  }
}
