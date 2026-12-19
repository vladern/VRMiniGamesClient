import type { EnemyKind, Vec3 } from '../../domain/pocket-ace.types';

/** What has a model file. */
export type ModelKind = EnemyKind | 'ship' | 'charge';

/** How a model file is placed in the game. Files are one unit long on their biggest side, nose along +Z. */
export interface ModelSpec {
  readonly url: string;
  /** Biggest side in the game, in metres. */
  readonly sizeM: number;
  /** Point of the model, in its own units, that sits on the game position. */
  readonly pivot: Vec3;
}
