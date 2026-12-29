import type { DepthAhead } from './depth-ahead';

export interface OpenAhead {
  ahead: DepthAhead;
  /** Lets go of the file. */
  close: () => void;
}
