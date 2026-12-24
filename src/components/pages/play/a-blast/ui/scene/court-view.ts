import type { AblastState, Vec3 } from '../../domain/ablast.types';
import type { FlatView } from '../input/flat-view.types';
import { COURT_EYE, COURT_FOCAL, COURT_HEIGHT, COURT_HORIZON, COURT_WIDTH } from './ablast-canvas.constants';

export function courtEye({ playerX, playerZ }: Pick<AblastState, 'playerX' | 'playerZ'>): Vec3 {
  return { x: playerX, y: COURT_EYE.height, z: playerZ + COURT_EYE.behind };
}

/** The 2D view, to aim in it. */
export function courtView(player: Pick<AblastState, 'playerX' | 'playerZ'>): FlatView {
  return {
    eye: courtEye(player),
    halfWidth: COURT_WIDTH / 2 / COURT_FOCAL,
    halfHeight: COURT_HEIGHT / 2 / COURT_FOCAL,
    horizon: COURT_HORIZON * 100,
  };
}
