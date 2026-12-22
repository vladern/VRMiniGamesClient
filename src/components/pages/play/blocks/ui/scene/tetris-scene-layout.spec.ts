import { describe, expect, it } from 'vitest';
import { sceneLayout } from './tetris-scene-layout';
import type { ScreenKind } from './tetris-scene-layout.types';
import { WELL_HEIGHT, WELL_WIDTH } from './tetris-scene.constants';

const CAMERA_HEIGHT = 1.6;
const BOARD_Y = 2.55;
/** From the camera to the front edge of the board. */
const DISTANCE = 4.67;

describe('sceneLayout', () => {
  it.each<ScreenKind>(['desktop', 'tablet', 'phone'])('keeps the whole board in view on %s', (screen) => {
    const { rig, fov } = sceneLayout(screen);
    const cameraY = Number(rig.split(' ')[1]) + CAMERA_HEIGHT;
    const halfView = Math.tan((fov * Math.PI) / 360) * DISTANCE;
    expect(cameraY + halfView).toBeGreaterThan(BOARD_Y + WELL_HEIGHT / 2);
    expect(cameraY - halfView).toBeLessThan(BOARD_Y - WELL_HEIGHT / 2);
  });

  it('uses most of the height for the board on a phone', () => {
    const halfView = Math.tan((sceneLayout('phone').fov * Math.PI) / 360) * DISTANCE;
    expect(WELL_HEIGHT / (2 * halfView)).toBeGreaterThan(0.8);
  });

  it('puts the next piece and the rival beside the board on a phone', () => {
    const { next, rival } = sceneLayout('phone');
    expect(Number(next.position.split(' ')[0])).toBeGreaterThan(WELL_WIDTH / 2);
    expect(Number(rival.position.split(' ')[0])).toBeLessThan(-WELL_WIDTH / 2);
  });
});
