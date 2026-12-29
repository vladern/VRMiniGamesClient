import type { Voice } from '../company/company.types';

export interface Microphone {
  /** Starts to listen. Rejects with words for the viewer. */
  open(): Promise<Voice>;
  /** Stops listening for real, and the browser shows it. */
  close(): void;
}
