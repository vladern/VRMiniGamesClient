import type { AframeScene } from '../../../../../shared/aframe/aframe.types';
import { XrButtonTracker } from '../../../../../shared/aframe/xr-button-tracker';
import { isImmersive } from '../../../../../shared/aframe/xr-presenting';
import { readXrThumbstick } from '../../../../../../shared/utils/vr-controller.helper';
import type { TetrisActions } from './tetris-actions.types';

const MOVE_REPEAT_MS = 140;
const SOFT_DROP_REPEAT_MS = 85;

/**
 * Buttons and sticks of the headset controllers: the stick moves, drops and rotates, A/X rotate, B/Y hard drop and
 * pressing the stick pauses. The triggers belong to the beam, except to start again. The grip does nothing: it
 * closes by accident.
 */
export class TetrisXrControls {
  private readonly buttons = new XrButtonTracker();
  private lastMoveAt = 0;
  private lastSoftDropAt = 0;
  private rotateHeld = false;
  private turnHeld = false;

  constructor(private readonly actions: TetrisActions) {}

  reset(): void {
    this.buttons.clear();
    this.rotateHeld = false;
    this.turnHeld = false;
  }

  /** `isHolding`: the beam carries the piece, so the stick only turns it, to the side it is pushed. */
  poll(now: number, scene: AframeScene | undefined, isHolding: boolean, gameOver: boolean): void {
    if (!scene || !isImmersive(scene)) {
      this.reset();
      return;
    }
    const session = scene.renderer?.xr?.getSession?.();
    if (!session?.inputSources) return;

    let stickX = 0;
    let stickY = 0;
    for (const source of session.inputSources) {
      if (!source.gamepad) continue;
      const stick = readXrThumbstick(source.gamepad.axes);
      if (Math.abs(stick.x) > Math.abs(stickX)) stickX = stick.x;
      if (Math.abs(stick.y) > Math.abs(stickY)) stickY = stick.y;
      this.pressButtons(this.buttons.read(source), gameOver);
    }
    if (isHolding) this.turnWithStick(stickX);
    else this.moveWithStick(now, stickX, stickY);
  }

  private pressButtons(pressed: (button: number) => boolean, gameOver: boolean): void {
    if (pressed(3)) {
      if (gameOver) this.actions.restart();
      else this.actions.togglePause();
    } else if (gameOver && (pressed(0) || pressed(4))) {
      this.actions.restart();
    } else if (pressed(4)) {
      this.actions.rotate();
    } else if (pressed(5)) {
      this.actions.hardDrop();
    }
  }

  private turnWithStick(x: number): void {
    const isPushed = Math.abs(x) > 0.55;
    if (isPushed && !this.turnHeld) {
      if (x > 0) this.actions.rotate();
      else this.actions.rotateBack();
    }
    this.turnHeld = isPushed;
  }

  private moveWithStick(now: number, x: number, y: number): void {
    if (Math.abs(x) > 0.35 && now - this.lastMoveAt >= MOVE_REPEAT_MS) {
      this.lastMoveAt = now;
      if (x < 0) this.actions.moveLeft();
      else this.actions.moveRight();
    }
    if (y > 0.42 && now - this.lastSoftDropAt >= SOFT_DROP_REPEAT_MS) {
      this.lastSoftDropAt = now;
      this.actions.softDrop();
    }
    const up = y < -0.55;
    if (up && !this.rotateHeld) this.actions.rotate();
    this.rotateHeld = up;
  }
}
