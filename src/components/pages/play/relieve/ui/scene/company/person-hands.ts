import type { PersonName, Pose, Presence } from '../../../domain/company/company.types';
import { easePose } from '../../../domain/company/ease-pose';
import { FingerSprings } from '../../../domain/company/finger-springs';
import { fingersOfGrip } from '../../../domain/company/fingers';
import { THREE } from '../three';
import { HandRig } from './hand-rig';
import type { ShownHand } from './person-hands.types';
import { PERSON_LOOKS } from './person-looks';
import type { PersonModels } from './person-models';
import type { PersonPaint } from './person-paint';
import { placeAt } from './place-at';

/** The panel is drawn over the whole room, and the hands of the viewer over the panel and its beams. */
const OVER_PANEL = 13;

/** The two hands of somebody. */
export class PersonHands {
  readonly group = new THREE.Group();
  /** Left and right, once they are loaded. */
  private hands: ShownHand[] = [];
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
      ({ hand, picture, palm, backs }) => {
        if (this.isGone) return;
        this.hands = [1, -1].map((side) => {
          const material = paint.skinned(picture, shining);
          const mesh = new THREE.SkinnedMesh(hand, material);
          // Each hand has bones of its own. The skin is shared.
          const ownPalm = palm.clone();
          const bones = backs.map(({ name }) => (name === ownPalm.name ? ownPalm : ownPalm.getObjectByName(name)) as typeof palm);
          mesh.add(ownPalm);
          mesh.bind(new THREE.Skeleton(bones, backs.map(({ back }) => back)), new THREE.Matrix4());
          // Fingers leave the sphere of the hand at rest, and these are always near somebody.
          mesh.frustumCulled = false;
          mesh.scale.x = side;
          mesh.visible = false;
          if (isOwn) {
            material.transparent = true;
            mesh.renderOrder = OVER_PANEL;
          }
          this.group.add(mesh);
          return { mesh, material, rig: new HandRig(ownPalm), springs: new FingerSprings() };
        });
      },
      (error: unknown) => console.warn(`Volt Cinema: could not load ${handUrl}`, error),
    );
  }

  show({ hands, grips, fingers }: Pick<Presence, 'hands' | 'grips' | 'fingers'>, seconds: number): void {
    this.hands.forEach(({ mesh, rig, springs }, side) => {
      const seen = hands[side];
      const last = this.poses[side];
      const pose = seen && last && !this.isOwn ? easePose(last, seen, seconds) : seen;
      this.poses[side] = pose;
      mesh.visible = pose !== null;
      if (!pose) return;
      placeAt(mesh, pose);
      rig.pose(springs.follow(fingers?.[side] ?? fingersOfGrip(grips[side]), seconds));
    });
  }

  dispose(): void {
    this.isGone = true;
    // The model stays: others may have the same hands.
    for (const { mesh, material } of this.hands) {
      material.dispose();
      mesh.skeleton.dispose();
    }
  }
}
