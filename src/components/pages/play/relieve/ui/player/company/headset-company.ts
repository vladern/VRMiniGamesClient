import type { Object3D, Texture } from 'three';
import type { Company } from '../../../application/together/company';
import type { Pose } from '../../../domain/company/company.types';
import { ROOM_PLAN } from '../../../domain/room/room-plan';
import { seatPlace } from '../../../domain/room/seat-place';
import type { Seat } from '../../../domain/room/seat.types';
import { Crew } from '../../scene/company/crew';

/** Where the mirror hangs, from the eyes, and how it turns to show both sides. */
const MIRROR = { ahead: 0.8, up: -0.02, sway: 0.7, speed: 0.9 };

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

  update(frame: XRFrame, space: XRReferenceSpace, sources: Iterable<XRInputSource>, now: number, seconds: number, hasMirror: boolean): void {
    const viewer = frame.getViewerPose(space);
    if (!viewer) return;
    const { me, others, id } = this.company;
    const head = poseOf(viewer.transform);
    const hands: [Pose | null, Pose | null] = [null, null];
    for (const { handedness, hand, gripSpace } of sources) {
      const wrist = hand?.get('wrist');
      const pose = wrist ? frame.getJointPose?.(wrist, space) : gripSpace && frame.getPose(gripSpace, space);
      if (pose && handedness !== 'none') hands[handedness === 'left' ? 0 : 1] = poseOf(pose.transform);
    }
    Object.assign(me, { head, hands });
    this.crew.show(others, head, seconds);
    this.crew.reflect(me, id, hasMirror ? this.mirror(now) : null, seconds);
  }

  /** The others keep seeing the viewer in their seat, still. */
  dispose(): void {
    Object.assign(this.company.me, { head: null, hands: [null, null] });
    this.parent.remove(this.crew.group);
    this.crew.dispose();
  }

  private mirror(now: number): Pose {
    const { x, y, z, turn } = seatPlace(this.seat);
    const facing = turn + Math.PI + Math.sin((now / 1000) * MIRROR.speed) * MIRROR.sway;
    return {
      at: { x: x - Math.sin(turn) * MIRROR.ahead, y: y + ROOM_PLAN.eyeHeight + MIRROR.up, z: z - Math.cos(turn) * MIRROR.ahead },
      turn: [0, Math.sin(facing / 2), 0, Math.cos(facing / 2)],
    };
  }
}

const poseOf = ({ position: { x, y, z }, orientation }: XRRigidTransform): Pose => ({ at: { x, y, z }, turn: [orientation.x, orientation.y, orientation.z, orientation.w] });
