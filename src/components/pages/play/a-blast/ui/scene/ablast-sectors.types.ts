import type { AblastTrack } from '../../domain/ports/music-player.port';

export interface AblastSector {
  name: string;
  /** Equirect panorama and the yaw that puts its best part ahead and its seam behind the player. */
  sky: string;
  skyYaw: number;
  /** Neon trim, visor and warp colour. */
  accent: string;
  /** Fill light coming from the scenery. */
  fill: string;
  /** Distant prop model, or null for open space. */
  prop: string | null;
  track: AblastTrack;
}
