import { DEFAULT_GAMES } from '../../../shared/domain/game/game-catalog';
import type { AframeEntity, AframeScene, XrFrame, XrInputSource } from '../aframe/aframe.types';
import type { FrameGate } from '../aframe/frame-gate.types';
import { getThree } from '../aframe/three-global';
import type { ThreeObject } from '../aframe/three.types';
import { isXrPresenting } from '../aframe/xr-presenting';
import { handRays } from './hand-rays';
import { isDown } from './is-down';
import { LongPress } from './long-press';
import { PortalHint } from './portal-hint';
import { PortalRing } from './portal-ring';
import type { PortalSpot } from './portals.types';
import type { PortalGateOptions } from './portal-gate.types';
import { PressShield } from './press-shield';
import { ringLayout } from './ring-layout';

const HOLD_MS = 800;
/** The game still gets these frames, to draw its pause and to tell the others in the room. */
const LAST_FRAMES_MS = 200;
const TRIGGER = 0;
const STICK = 3;

/**
 * Opens the ring of portals over a game when the left stick is held down, and holds the game still until the player
 * chooses. It lives as long as the page of the game.
 */
export class PortalGate implements FrameGate {
  private readonly press = new LongPress(HOLD_MS);
  private readonly shield = new PressShield();
  private readonly held = new Set<XrInputSource>();
  private ring: PortalRing | null = null;
  private hint: PortalHint | null = null;
  private hasHinted = false;
  private spots: PortalSpot[] = [];
  private wasPaused = false;
  private openedAt = 0;
  private lastAt = 0;
  private chosen: PortalSpot | null = null;
  private load = 0;
  /** The trigger that chose is still down: the game would take it for its own. */
  private isLettingGo = false;
  private isGone = false;

  constructor(private readonly options: PortalGateOptions) {}

  holds(time: number, scene: AframeScene | undefined, frame?: XrFrame): boolean {
    if (this.isGone) return true;
    if (!scene || !isXrPresenting(scene)) {
      if (this.ring || this.isLettingGo) this.close();
      this.dropHint();
      return false;
    }
    const sources = [...(scene.renderer?.xr?.getSession?.()?.inputSources ?? [])];
    if (this.isLettingGo) {
      if (sources.some((source) => isDown(source, TRIGGER))) return true;
      this.isLettingGo = false;
      this.shield.lower();
    }
    this.listen(time, scene, sources);
    this.teach(time, scene);
    if (!this.ring) return false;
    this.step(time, scene, frame, sources);
    return time - this.openedAt > LAST_FRAMES_MS;
  }

  dispose(): void {
    this.isGone = true;
    this.shield.lower();
    this.dropHint();
    this.ring?.dispose();
    this.ring = null;
  }

  /** Once for each game, when the player puts the headset on. */
  private teach(time: number, scene: AframeScene): void {
    const three = getThree();
    if (this.hint) {
      if (this.ring || !this.hint.step(Math.min(0.05, Math.max(0, (time - this.lastAt) / 1000)))) this.dropHint();
    } else if (!this.hasHinted && three && scene.camera && !this.ring) {
      this.hasHinted = true;
      const eye = scene.camera.getWorldPosition(new three.Vector3());
      this.hint = new PortalHint(three, (scene as AframeEntity).object3D, eye, scene.camera.getWorldDirection(new three.Vector3()));
    }
    if (!this.ring) this.lastAt = time;
  }

  private dropHint(): void {
    this.hint?.dispose();
    this.hint = null;
  }

  private listen(time: number, scene: AframeScene, sources: readonly XrInputSource[]): void {
    const isHeld = sources.some((source) => source.handedness === 'left' && isDown(source, STICK));
    // The same button pauses some games as soon as it goes down.
    if (isHeld && !this.press.isDown && !this.ring) this.wasPaused = this.options.host.isPaused();
    if (!this.press.step(time, isHeld) || this.chosen) return;
    if (this.ring) this.keepPlaying();
    else this.open(time, scene, sources);
  }

  private open(time: number, scene: AframeScene, sources: readonly XrInputSource[]): void {
    const three = getThree();
    const world: ThreeObject = (scene as AframeEntity).object3D;
    if (!three || !world || !scene.camera) return;
    this.spots = ringLayout(DEFAULT_GAMES, this.options.host.gameId);
    this.ring = new PortalRing(three, this.spots, this.options.note());
    const look = scene.camera.getWorldDirection(new three.Vector3());
    this.ring.place(scene.camera.getWorldPosition(new three.Vector3()), Math.atan2(-look.x, -look.z));
    world.add(this.ring.group);
    this.openedAt = this.lastAt = time;
    // A trigger that was already down doesn't choose.
    this.held.clear();
    for (const source of sources) if (isDown(source, TRIGGER)) this.held.add(source);
    this.shield.raise();
    this.options.host.setPaused(true);
    for (const { gamepad } of sources) void gamepad?.hapticActuators?.[0]?.pulse?.(0.5, 60);
  }

  private step(time: number, scene: AframeScene, frame: XrFrame | undefined, sources: readonly XrInputSource[]): void {
    const dt = Math.min(0.05, Math.max(0, (time - this.lastAt) / 1000));
    this.lastAt = time;
    const hands = handRays(getThree(), scene, frame, sources);
    const isThrough = this.ring?.update(dt, time / 1000, hands.map(({ ray }) => ray), this.load);
    if (isThrough && this.chosen) return this.options.travel(this.chosen.gameId, scene);
    hands.forEach(({ source }, hand) => {
      const isPressed = isDown(source, TRIGGER);
      const isNew = isPressed && !this.held.has(source);
      if (isPressed) this.held.add(source);
      else this.held.delete(source);
      if (isNew && !this.chosen) this.choose(this.ring?.target(hand) ?? -1);
    });
  }

  private choose(index: number): void {
    if (index === this.spots.length) return this.keepPlaying();
    const spot = this.spots[index];
    if (!spot) return;
    this.chosen = spot;
    this.load = 0.3;
    this.ring?.choose(index);
    void this.options.prepare(spot.gameId).then(() => (this.load = 1));
  }

  private keepPlaying(): void {
    this.close();
    this.isLettingGo = true;
    this.shield.raise();
    this.options.host.setPaused(this.wasPaused);
  }

  private close(): void {
    this.ring?.dispose();
    this.ring = null;
    this.chosen = null;
    this.load = 0;
    this.isLettingGo = false;
    this.shield.lower();
  }
}
