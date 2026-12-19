import type { AframeScene, XrFrame, XrInputSource } from '../../../../../shared/aframe/aframe.types';
import { XrButtonTracker } from '../../../../../shared/aframe/xr-button-tracker';
import { handToTable, slideHandIntoZone, tableTopFromHand } from '../scene/pong-vr-model.helper';
import type { HandPosition, VolleyHandActions } from './volley-xr-hands.types';

/** Headset input: the paddle follows the grip of the active hand, projected onto the table. */
export class VolleyXrHands {
  private readonly buttons = new XrButtonTracker();
  /** The hand that moves the paddle: the last one to pull its trigger. */
  private activeHand: 'left' | 'right' = 'right';
  private source: XrInputSource | null = null;
  /** Shift between the real hand z and the paddle z, see slideHandIntoZone. Restarts when the hand changes. */
  private zOffset = 0;
  private zOffsetOwner: string | null = null;
  /** Height of the paddle hand in meters, or null when it isn't tracked. */
  handY: number | null = null;

  constructor(private readonly actions: VolleyHandActions) {}

  /** Call when the headset session starts or ends. */
  reset(): void {
    this.buttons.clear();
    this.source = null;
  }

  /** Reads the controllers; returns where the hand puts the paddle on the table, if it is tracked. */
  poll(scene: AframeScene | undefined, frame?: XrFrame): { x: number; z: number } | null {
    const xr = scene?.renderer?.xr;
    // Only a real session has controllers: on the desktop fullscreen the mouse drives the paddle.
    if (!xr?.isPresenting) {
      this.reset();
      this.handY = null;
      this.zOffsetOwner = null;
      return null;
    }
    const hand = this.readHands(xr.getSession?.()?.inputSources ?? [], xr.getReferenceSpace?.(), frame);
    this.handY = hand?.y ?? null;
    return hand ? this.toPaddle(hand) : null;
  }

  /** Vibrates the paddle hand. */
  pulse(intensity: number, durationMs: number): void {
    try {
      void this.source?.gamepad?.hapticActuators?.[0]?.pulse?.(intensity, durationMs);
    } catch {
      // Haptics are optional.
    }
  }

  private readHands(sources: Iterable<XrInputSource>, space: unknown, frame?: XrFrame): HandPosition | null {
    let active: HandPosition | null = null;
    let other: { position: HandPosition; source: XrInputSource } | null = null;
    for (const source of sources) {
      const pressed = this.buttons.read(source);
      this.pressButtons(source, pressed);
      const pose = source.gripSpace && space ? frame?.getPose?.(source.gripSpace, space) : null;
      const position = pose?.transform.position;
      if (!position) continue;
      if (source.handedness === this.activeHand) {
        active = position;
        this.source = source;
        if (pressed(1)) this.actions.setTableTop(tableTopFromHand(position.y));
      } else {
        other ??= { position, source };
      }
    }
    if (active) return active;
    if (other) this.source = other.source;
    return other?.position ?? null;
  }

  private pressButtons(source: XrInputSource, pressed: (button: number) => boolean): void {
    if ((source.handedness === 'left' || source.handedness === 'right') && pressed(0)) {
      this.activeHand = source.handedness;
      this.actions.trigger();
    }
    if (pressed(4)) this.actions.pause();
    else if (pressed(5)) this.actions.restart();
  }

  private toPaddle(hand: HandPosition): { x: number; z: number } {
    const { x, z } = handToTable(hand);
    const owner = this.source?.handedness ?? null;
    if (owner !== this.zOffsetOwner) {
      this.zOffsetOwner = owner;
      this.zOffset = 0;
    }
    const slid = slideHandIntoZone(z, this.zOffset);
    this.zOffset = slid.offset;
    return { x, z: slid.z };
  }
}
