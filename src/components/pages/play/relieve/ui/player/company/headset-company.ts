import type { Object3D, Texture } from 'three';
import type { Company } from '../../../application/together/company';
import type { Fingers, Pose, Presence } from '../../../domain/company/company.types';
import { gripOf } from '../../../domain/company/fingers';
import type { Seat } from '../../../domain/room/seat.types';
import type { SnackHold } from '../../../domain/snacks/snacks.types';
import { Crew } from '../../scene/company/crew';
import { ControllerTouches } from './controller-touch';
import { handOf } from './hand-of';
import { poseOf } from './pose-of';

/** The viewer and the others in the cinema: tells how this one moves, and draws the rest. */
export class HeadsetCompany {
  private readonly crew: Crew;
  private readonly touches = new ControllerTouches();

  constructor(
    private readonly parent: Object3D,
    screenLight: Texture,
    public company: Company,
  ) {
    this.crew = new Crew(screenLight);
    parent.add(this.crew.group);
  }

  get seat(): Seat {
    return this.company.me.seat;
  }

  setLight(lamps: number, fade: number): void {
    this.crew.setLight(lamps, fade);
  }

  /** `heldBy` tells what of the tray is in a hand. */
  update(frame: XRFrame, space: XRReferenceSpace, sources: Iterable<XRInputSource>, seconds: number, hasMirror: boolean, heldBy: (source: XRInputSource) => SnackHold | null): void {
    const viewer = frame.getViewerPose(space);
    if (!viewer) return;
    const { me, others, id } = this.company;
    const head = poseOf(viewer.transform);
    const hands: [Pose | null, Pose | null] = [null, null];
    const grips: [number, number] = [0, 0];
    const fingers: [Fingers | null, Fingers | null] = [null, null];
    for (const source of sources) {
      const { handedness } = source;
      const found = handedness !== 'none' && handOf(source, handedness, heldBy(source), this.touches, frame, space);
      if (!found) continue;
      const side = handedness === 'left' ? 0 : 1;
      hands[side] = found.pose;
      // While the headset doesn't see them well, they stay as they were.
      fingers[side] = found.fingers ?? me.fingers?.[side] ?? null;
      grips[side] = fingers[side] ? gripOf(fingers[side]) : 0;
    }
    Object.assign(me, { head, hands, grips, fingers } satisfies Partial<Presence>);
    this.crew.reach(me, id, seconds);
    this.crew.show(others, head, seconds);
    this.crew.reflect(me, id, hasMirror, this.company.loudness, seconds);
  }

  /** The others keep seeing the viewer in their seat, still. */
  dispose(): void {
    Object.assign(this.company.me, { head: null, hands: [null, null], grips: [0, 0], fingers: [null, null] });
    this.parent.remove(this.crew.group);
    this.crew.dispose();
  }
}
