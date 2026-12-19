import type { ThreeObject } from '../../../../../shared/aframe/three.types';

/** A part of a model that can move. Its own Y is the axis it turns around or slides along. */
export interface RigPart {
  readonly node: ThreeObject;
  /** Pose in the model file. */
  readonly restPosition: ThreeObject;
  readonly restQuaternion: ThreeObject;
  /** -1 or 1 for the parts that come in a left and right pair. */
  readonly side: number;
}

export type RigPartKind = 'petal' | 'gun' | 'rotor' | 'nacelle' | 'ring' | 'flame' | 'muzzle';

/** The moving parts of one model, by kind. A simple mesh has none. */
export type ModelRig = Readonly<Record<RigPartKind, readonly RigPart[]>>;
