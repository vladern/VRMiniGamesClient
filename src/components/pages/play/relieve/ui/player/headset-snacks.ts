import type { Object3D, Texture } from 'three';
import type { SeatPlace } from '../../domain/room/seat.types';
import { apart } from '../../domain/snacks/points';
import { SnackTray } from '../../domain/snacks/snack-tray';
import type { HandNow, Point, SnackEvent } from '../../domain/snacks/snacks.types';
import { SnackScene } from '../scene/snacks/snack-scene';
import { ViewerHands } from '../scene/snacks/viewer-hands';
import type { SnackSound } from './snack-sound';

/** From the eyes to the mouth: down and forward. */
const MOUTH = { down: 0.075, forward: 0.05 };
/** Hands farther than this from the snacks aren't drawn. */
const SHOWN_WITHIN = 0.42;
/** How strong the controller shakes, and for how long. */
const SHAKES: Partial<Record<SnackEvent['kind'], [number, number]>> = { take: [0.25, 25], grab: [0.35, 35], crunch: [0.4, 70], sip: [0.15, 90], slurp: [0.3, 90] };

/** Popcorn and a drink at the seat, to be taken with the hands or with the controllers. */
export class HeadsetSnacks {
  private readonly tray = new SnackTray();
  private readonly scene: SnackScene;
  private readonly hands: ViewerHands;
  private readonly presses = new Map<XRInputSource, 'pick' | 'grab'>();
  private readonly closed = new Map<XRInputSource, Set<'pick' | 'grab'>>();
  /** Where each hand was seen last. */
  private readonly points = new Map<XRInputSource, Point>();
  isOn = true;

  constructor(
    private readonly parent: Object3D,
    session: XRSession,
    screenLight: Texture,
    private readonly sound: SnackSound | null,
  ) {
    this.scene = new SnackScene(screenLight);
    this.hands = new ViewerHands(screenLight);
    parent.add(this.scene.group, this.hands.group);
    for (const [event, press] of [['select', 'pick'], ['squeeze', 'grab']] as const) {
      session.addEventListener(`${event}start`, ({ inputSource }) => {
        this.presses.set(inputSource, press);
        this.closedBy(inputSource).add(press);
      });
      session.addEventListener(`${event}end`, ({ inputSource }) => this.closedBy(inputSource).delete(press));
    }
  }

  setSeat(place: SeatPlace): void {
    this.tray.setSeat(place);
  }

  setLight(lamps: number, fade: number): void {
    this.scene.setLight(lamps, fade);
    this.hands.setLight(lamps, fade);
  }

  /** Whether this hand is busy with the snacks, and the panel shouldn't mind what it does. */
  has(source: XRInputSource): boolean {
    const point = this.points.get(source);
    return this.isOn && point !== undefined && (this.tray.isBusy(this.name(source)) || this.tray.within(point) !== null);
  }

  update(frame: XRFrame, space: XRReferenceSpace, sources: Iterable<XRInputSource>, seconds: number): void {
    this.scene.group.visible = this.isOn;
    this.hands.group.visible = this.isOn;
    this.hands.clear();
    const viewer = frame.getViewerPose(space);
    if (!this.isOn || !viewer) {
      this.presses.clear();
      return;
    }
    const now: HandNow[] = [];
    this.points.clear();
    const { tray } = this;
    const near = { popcorn: false, drink: false };
    for (const source of sources) {
      const point = this.pointOf(source, frame, space);
      if (!point) continue;
      this.points.set(source, point);
      now.push({ id: this.name(source), point, press: this.presses.get(source) ?? null, isClosed: this.closedBy(source).size > 0 });
      const within = tray.isBusy(this.name(source)) ? null : tray.within(point);
      if (within) near[within === 'drink' ? 'drink' : 'popcorn'] = true;
      if (!tray.isBusy(this.name(source)) && Math.min(apart(point, tray.popcorn.point), apart(point, tray.drink.point)) > SHOWN_WITHIN) continue;
      if (!source.hand || !this.hands.addHand(frame, source.hand, space)) this.hands.addMark(point as DOMPointReadOnly);
    }
    this.presses.clear();
    const { position, matrix: m } = viewer.transform;
    const mouth = {
      x: position.x - m[4] * MOUTH.down - m[8] * MOUTH.forward,
      y: position.y - m[5] * MOUTH.down - m[9] * MOUTH.forward,
      z: position.z - m[6] * MOUTH.down - m[10] * MOUTH.forward,
    };
    for (const event of tray.update(now, mouth, seconds)) this.tell(event);
    this.scene.show(tray, near);
  }

  dispose(): void {
    this.parent.remove(this.scene.group, this.hands.group);
    this.scene.dispose();
    this.hands.dispose();
  }

  private tell({ kind, hand }: SnackEvent): void {
    this.sound?.play(kind);
    const shake = SHAKES[kind];
    if (!shake || !hand) return;
    for (const source of this.points.keys()) if (this.name(source) === hand) void source.gamepad?.hapticActuators?.[0]?.pulse(...shake);
  }

  /** The tips of the fingers, or the middle of the controller. */
  private pointOf({ hand, gripSpace, targetRaySpace }: XRInputSource, frame: XRFrame, space: XRReferenceSpace): Point | null {
    const tip = hand?.get('index-finger-tip');
    const pose = (tip && frame.getJointPose?.(tip, space)) ?? frame.getPose(gripSpace ?? targetRaySpace, space);
    return pose ? { x: pose.transform.position.x, y: pose.transform.position.y, z: pose.transform.position.z } : null;
  }

  private closedBy(source: XRInputSource): Set<'pick' | 'grab'> {
    const known = this.closed.get(source);
    if (known) return known;
    const none = new Set<'pick' | 'grab'>();
    this.closed.set(source, none);
    return none;
  }

  private name({ handedness, hand }: XRInputSource): string {
    return `${handedness}${hand ? ' hand' : ''}`;
  }
}
