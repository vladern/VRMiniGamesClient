import type { PlayerMemory } from '../../../shared/domain/ports/player-memory.port';
import type { SoundPlayer } from '../../../shared/domain/ports/sound-player.port';
import type { PortalGate } from '../portals/portal-gate';
import type { MenuHost } from './vr-menu.types';

export interface MenuGateOptions {
  host: MenuHost;
  /** Name and color of the game. */
  title: string;
  color: string;
  portals: PortalGate;
  sound: SoundPlayer;
  memory: PlayerMemory;
  isRoom(): boolean;
  /** Name for the scores; null while the player has none. */
  playerName(): string | null;
  setPlayerName(name: string): void;
  /** Runs what may touch the page, with Angular looking. */
  run(work: () => void): void;
}

export type OpenCard = 'tutorial' | 'start' | 'pause' | 'end' | 'name';
