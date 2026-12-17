import type { Pong3dShotTag } from './pong3d.engine';
import { OPPONENT_Z, TUNNEL_HALF_W } from './pong3d.engine';

export interface PongModelAsset {
  id: string;
  src: string;
}

export interface PongPylonPlacement {
  id: string;
  position: string;
  color: string;
}

export interface PongBallPalette {
  coreEmissive: string;
  haloColor: string;
  haloEmissive: string;
  lightColor: string;
  trailColor: string;
  trailEmissive: string;
  intensity: number;
}

export const PONG_GLB_ASSETS: readonly PongModelAsset[] = [
  { id: 'pong-model-racket', src: '/models/pong/cyber-racket.glb' },
  { id: 'pong-model-ball', src: '/models/pong/plasma-ball.glb' },
  { id: 'pong-model-pylon', src: '/models/pong/court-pylon.glb' },
  { id: 'shared-model-avatar', src: '/models/shared/cyber-avatar.glb' },
];

export function buildPongPylonLayout(): PongPylonPlacement[] {
  const xFront = TUNNEL_HALF_W + 0.34;
  const zFront = -4.2;
  const zFar = OPPONENT_Z - 0.1;

  return [
    { id: 'pylon-fl', position: `${(-xFront).toFixed(2)} 0 ${zFront.toFixed(2)}`, color: '#00f5d4' },
    { id: 'pylon-fr', position: `${xFront.toFixed(2)} 0 ${zFront.toFixed(2)}`, color: '#00f5d4' },
    { id: 'pylon-bl', position: `${(-xFront).toFixed(2)} 0 ${zFar.toFixed(2)}`, color: '#ff2e97' },
    { id: 'pylon-br', position: `${xFront.toFixed(2)} 0 ${zFar.toFixed(2)}`, color: '#ff2e97' },
  ];
}

export function resolvePongBallPalette(shotTag: Pong3dShotTag): PongBallPalette {
  if (shotTag === 'curve') {
    return {
      coreEmissive: '#00f5d4',
      haloColor: '#00f5d4',
      haloEmissive: '#00f5d4',
      lightColor: '#00f5d4',
      trailColor: '#00f5d4',
      trailEmissive: '#00f5d4',
      intensity: 1.35,
    };
  }

  if (shotTag === 'smash') {
    return {
      coreEmissive: '#ff2e97',
      haloColor: '#ffb703',
      haloEmissive: '#ff2e97',
      lightColor: '#ff2e97',
      trailColor: '#ff2e97',
      trailEmissive: '#ff2e97',
      intensity: 1.4,
    };
  }

  return {
    coreEmissive: '#ffb703',
    haloColor: '#ffb703',
    haloEmissive: '#ff2e97',
    lightColor: '#ffb703',
    trailColor: '#00f5d4',
    trailEmissive: '#ffb703',
    intensity: 1.0,
  };
}
