import type { AframeScene } from '../aframe/aframe.types';
import type { PortalHost } from './portals.types';

export interface PortalGateOptions {
  host: PortalHost;
  /** Line under the portals. */
  note(): string;
  /** Brings the code of the next game while this one is still on screen. */
  prepare(gameId: string): Promise<void>;
  travel(gameId: string, scene: AframeScene): void;
}
