import type { ArrivedDepth } from '../../../domain/together/together.types';

export interface SentDepthParts {
  add(depth: ArrivedDepth): void;
  clear(): void;
  /** The ones in use, in order. */
  maps: readonly { time: number }[];
}
