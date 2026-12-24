import type { AframeEntity, XrGamepad } from '../../../../../shared/aframe/aframe.types';
import { controllerGamepad } from '../../../../../shared/aframe/controller-gamepad';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import type { BeamHand, BoardAim, Hand, Holder } from '../input/beam-grab.types';
import { boardAim } from './board-aim';
import { LightBeam } from './light-beam';
import { WELL_Y, WELL_Z } from './tetris-scene.constants';

const HANDS: readonly Hand[] = ['left', 'right'];
const COLOR: Record<Hand, string> = { left: '#00f5d4', right: '#ff2e97' };

/** The two controllers: where they point, their trigger, their vibration and the beam that holds the piece. */
export class LaserHands {
  private beams: Record<Hand, LightBeam> | null = null;

  constructor(private readonly lasers: () => Record<Hand, AframeEntity | undefined>) {}

  read(): BeamHand[] {
    return HANDS.map((hand) => ({
      hand,
      isPressed: Boolean(this.gamepad(hand)?.buttons?.[0]?.pressed),
      isOnButton: Boolean(this.raycaster(hand)?.intersections?.length),
      aim: this.aim(hand),
    }));
  }

  pulse(hand: Holder, intensity: number, durationMs: number): void {
    if (hand === 'pointer') return;
    try {
      void this.gamepad(hand)?.hapticActuators?.[0]?.pulse?.(intensity, durationMs);
    } catch {
      // Haptics are optional; some runtimes reject pulses while the page is not focused.
    }
  }

  /** Joins the hand that holds the piece with its middle, in meters from the middle of the board. */
  draw(world: ThreeObject, holder: Holder | null, piece: { x: number; y: number } | null): void {
    const three = getThree();
    if (!three) return;
    if (!this.beams) {
      if (!holder) return;
      this.beams = { left: new LightBeam(three, COLOR.left), right: new LightBeam(three, COLOR.right) };
      world.add(this.beams.left.group, this.beams.right.group);
    }
    for (const hand of HANDS) {
      const origin = this.ray(hand)?.origin;
      const isOn = hand === holder && piece !== null && Boolean(origin);
      this.beams[hand].group.visible = isOn;
      // The pointer of the controller would be a second line next to the beam.
      const pointer = this.lasers()[hand]?.getObject3D?.('line');
      if (pointer) pointer.visible = !isOn;
      if (isOn && piece) this.beams[hand].draw(origin, new three.Vector3(piece.x, WELL_Y + piece.y, WELL_Z + 0.12), 1);
    }
  }

  private aim(hand: Hand): BoardAim | null {
    const ray = this.ray(hand);
    return ray ? boardAim(ray.origin, ray.direction) : null;
  }

  private ray(hand: Hand): ThreeObject | undefined {
    return this.raycaster(hand)?.raycaster?.ray;
  }

  private raycaster(hand: Hand): { intersections?: unknown[]; raycaster?: { ray: ThreeObject } } | undefined {
    return this.lasers()[hand]?.components?.['raycaster'] as ReturnType<LaserHands['raycaster']>;
  }

  private gamepad(hand: Hand): XrGamepad | undefined {
    const laser = this.lasers()[hand];
    // A-Frame keeps the connected controller in this component, not in meta-touch-controls.
    return laser && controllerGamepad(laser, 'tracked-controls');
  }
}
