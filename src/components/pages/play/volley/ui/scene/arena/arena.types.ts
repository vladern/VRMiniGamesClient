import type { ArenaLayout } from '../volley-arena-layout.types';
import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { ArenaCrowd } from './arena-crowd';
import type { ScoreboardMesh } from './scoreboard-mesh';
import type { ThreeObject } from '../../../../../../shared/aframe/three.types';

export type Seat = ArenaLayout['seats'][number];

export interface AframeGlobal {
  components: Record<string, unknown>;
  registerComponent: (name: string, definition: Record<string, unknown>) => void;
}

export interface ArenaContext {
  el: { setObject3D: (name: string, object: unknown) => void; removeObject3D: (name: string) => void };
  data: { centerX: number; centerZ: number; reducedMotion: boolean };
  owned: Disposables;
  crowd: ArenaCrowd;
  skipFrame: boolean;
}

export interface ScoreboardContext {
  el: { setObject3D: (name: string, object: unknown) => void; removeObject3D: (name: string) => void };
  data: { left: number; right: number };
  owned: Disposables;
  board: ScoreboardMesh;
}

/** One seven-segment digit: the box of each segment by its name. */
export type Digit = Map<string, ThreeObject>;
