import type { Object3D, Texture } from 'three';
import type { Company } from '../../../application/together/company';
import type { Pose, Presence } from '../../../domain/company/company.types';
import type { Seat } from '../../../domain/room/seat.types';
import { Crew } from '../../scene/company/crew';
import { handOf } from './hand-of';
import { poseOf } from './pose-of';

/** The viewer and the others in the cinema: tells how this one moves, and draws the rest. */
export class HeadsetCompany {
  private readonly crew: Crew;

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

  update(frame: XRFrame, space: XRReferenceSpace, sources: Iterable<XRInputSource>, seconds: number, hasMirror: boolean, isBusy: (source: XRInputSource) => boolean): void {
    const viewer = frame.getViewerPose(space);
    if (!viewer) return;
    const { me, others, id } = this.company;
    const head = poseOf(viewer.transform);
    const hands: [Pose | null, Pose | null] = [null, null];
    const grips: [number, number] = [0, 0];
    /** The viewer sees their own when there is something to do with them: during the film they would be in the way. */
    const own: [Pose | null, Pose | null] = [null, null];
    for (const source of sources) {
      const { handedness } = source;
      const found = handedness !== 'none' && handOf(source, handedness, frame, space);
      if (!found) continue;
      const side = handedness === 'left' ? 0 : 1;
      hands[side] = found.pose;
      grips[side] = found.grip;
      if (hasMirror || isBusy(source)) own[side] = found.pose;
    }
    Object.assign(me, { head, hands, grips } satisfies Partial<Presence>);
    this.crew.reach(me, id, own, seconds);
    this.crew.show(others, head, seconds);
    this.crew.reflect(me, id, hasMirror, this.company.loudness, seconds);
  }

  /** The others keep seeing the viewer in their seat, still. */
  dispose(): void {
    Object.assign(this.company.me, { head: null, hands: [null, null], grips: [0, 0] });
    this.parent.remove(this.crew.group);
    this.crew.dispose();
  }
}
