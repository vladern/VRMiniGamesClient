import type { AframeScene } from '../../../../../shared/aframe/aframe.types';
import { XrButtonTracker } from '../../../../../shared/aframe/xr-button-tracker';
import { isImmersive } from '../../../../../shared/aframe/xr-presenting';
import { readXrThumbstick } from '../../../../../../shared/utils/vr-controller.helper';
import type { TetrisActions } from './tetris-actions.types';

const MOVE_REPEAT_MS = 140;
const SOFT_DROP_REPEAT_MS = 85;

/** Headset controllers: stick moves, drops and rotates; trigger or A/X rotate; grip or B/Y hard drop; stick press pauses. */
export class TetrisXrControls {
  private readonly buttons = new XrButtonTracker();
  private lastMoveAt = 0;
  private lastSoftDropAt = 0;
  private rotateHeld = false;

  constructor(private readonly actions: TetrisActions) {}

  reset(): void {
    this.buttons.clear();
    this.rotateHeld = false;
  }

  /** `pointing`: a laser is on a button, so the trigger belongs to it. */
  poll(now: number, scene: AframeScene | undefined, pointing: boolean, gameOver: boolean): void {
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
      this.pressButtons(this.buttons.read(source), pointing, gameOver);
    }
    this.moveWithStick(now, stickX, stickY);
  }

  private pressButtons(pressed: (button: number) => boolean, pointing: boolean, gameOver: boolean): void {
    if (pressed(3)) {
      if (gameOver) this.actions.restart();
      else this.actions.togglePause();
    } else if (pressed(4) || (pressed(0) && !pointing)) {
      if (gameOver) this.actions.restart();
      else this.actions.rotate();
    } else if (pressed(5) || pressed(1)) {
      this.actions.hardDrop();
    }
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
