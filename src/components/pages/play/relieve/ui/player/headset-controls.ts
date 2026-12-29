import type { Object3D } from 'three';
import { ControlPanel } from '../scene/panel/control-panel';
import type { PanelAction, PanelState } from '../scene/panel/panel.types';
import { PointerBeam } from '../scene/panel/pointer-beam';
import { THREE } from '../scene/three';

/** Without anybody pointing at it, the panel leaves the film alone. */
const HIDE_AFTER_MS = 5000;
const STICK_ON = 0.7;
const STICK_OFF = 0.3;
/** Buttons of a controller: A or X. */
const PLAY_BUTTON = 4;

/** The panel and the ways to use it: the trigger of a controller or a pinch of a hand. */
export class HeadsetControls {
  readonly panel = new ControlPanel();
  isVisible = false;
  private readonly beams = [new PointerBeam(), new PointerBeam()];
  private readonly ray = new THREE.Ray();
  private readonly spot = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private seenAt = 0;
  private holder: XRInputSource | null = null;
  private point: { x: number; y: number } | null = null;
  private readonly pressed = new Set<XRInputSource>();
  /** Pressed and let go between two frames. */
  private readonly tapped = new Set<XRInputSource>();
  private hasStick = false;
  private hasButton = false;

  constructor(
    scene: Object3D,
    private readonly session: XRSession,
    private readonly act: (action: PanelAction) => void,
    /** Whether a hand is doing something else. */
    private readonly isBusy: (source: XRInputSource) => boolean,
  ) {
    scene.add(this.panel.group, ...this.beams.map(({ group }) => group));
    session.addEventListener('selectstart', ({ inputSource }) => this.pressed.add(inputSource));
    session.addEventListener('selectend', ({ inputSource }) => {
      if (this.pressed.has(inputSource)) this.tapped.add(inputSource);
      else if (inputSource === this.holder) this.letGo();
    });
  }

  show(now: number): void {
    this.isVisible = true;
    this.seenAt = now;
  }

  /** `stays` keeps the panel in sight although nobody uses it. */
  update(now: number, frame: XRFrame, space: XRReferenceSpace, state: PanelState, stays: boolean): void {
    this.readButtons();
    let isTouched = false;
    let hovered: { x: number; y: number } | null = null;
    for (const beam of this.beams) beam.group.visible = false;
    for (const [index, source] of [...this.session.inputSources].slice(0, this.beams.length).entries()) {
      const pose = frame.getPose(source.targetRaySpace, space);
      if (!pose) continue;
      if (source !== this.holder && this.isBusy(source)) {
        this.pressed.delete(source);
        this.tapped.delete(source);
        continue;
      }
      this.matrix.fromArray(pose.transform.matrix);
      this.ray.origin.setFromMatrixPosition(this.matrix);
      this.ray.direction.set(0, 0, -1).transformDirection(this.matrix);
      const point = this.isVisible ? this.panel.touch(this.ray, this.spot) : null;
      if (point) {
        isTouched = true;
        hovered ??= point;
        this.beams[index].aim(this.ray.origin, this.spot);
      }
      if (source === this.holder) {
        this.point = point;
        if (point) this.send(this.panel.drag(point));
      } else if (this.pressed.has(source)) {
        this.pressed.delete(source);
        this.press(source, point, now);
        if (this.tapped.delete(source) && source === this.holder) this.letGo();
      }
    }
    if (isTouched || stays) this.seenAt = now;
    if (now - this.seenAt > HIDE_AFTER_MS) this.isVisible = false;
    this.panel.group.visible = this.isVisible;
    this.panel.hover(hovered);
    if (this.isVisible) this.panel.show(state);
  }

  dispose(): void {
    this.panel.dispose();
    for (const beam of this.beams) beam.dispose();
  }

  /** The first press brings the panel, one on it uses it, and one anywhere else takes it away. */
  private press(source: XRInputSource, point: { x: number; y: number } | null, now: number): void {
    if (!this.isVisible) {
      this.show(now);
    } else if (point) {
      this.holder = source;
      this.point = point;
      this.send(this.panel.press(point));
    } else {
      this.isVisible = false;
    }
  }

  private letGo(): void {
    this.holder = null;
    this.send(this.panel.release(this.point));
  }

  private send(action: PanelAction | null): void {
    if (action) this.act(action);
  }

  /** Shortcuts of the controllers: the stick jumps back and forward, and A or X stops and goes on. */
  private readButtons(): void {
    let push = 0;
    let isPressed = false;
    for (const { gamepad } of this.session.inputSources) {
      if (!gamepad) continue;
      const sideways = gamepad.axes[2] ?? 0;
      if (Math.abs(sideways) > Math.abs(push)) push = sideways;
      isPressed ||= gamepad.buttons[PLAY_BUTTON]?.pressed ?? false;
    }
    if (!this.hasStick && Math.abs(push) > STICK_ON) this.act({ id: push > 0 ? 'forward' : 'back' });
    this.hasStick = Math.abs(push) > (this.hasStick ? STICK_OFF : STICK_ON);
    if (isPressed && !this.hasButton) this.act({ id: 'play' });
    this.hasButton = isPressed;
  }
}
