/**
 * Procedural rooftop arena for Cyber Volley: stands with a crowd around the deck and a city skyline
 * beyond them. Pure data (world space, meters; the player stands at the origin facing -z), so the
 * A-Frame component only turns it into instanced meshes.
 */

export interface ArenaTier {
  /** Inner radius of the step. */
  radius: number;
  /** Top height of the step. */
  height: number;
  depth: number;
}

export interface ArenaSeat {
  x: number;
  y: number;
  z: number;
  /** Rotation around y so the spectator faces the arena center. */
  rotY: number;
  /** Body color index into ARENA_BODY_COLORS. */
  body: number;
  /** Light stick color index into ARENA_STICK_COLORS, or -1 for none. */
  stick: number;
  /** Animation phase, radians. */
  phase: number;
  /** Body height scale. */
  scale: number;
}

export interface ArenaBuilding {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotY: number;
  /** Neon roof strip color index into ARENA_STICK_COLORS, or -1. */
  neon: number;
}

export interface ArenaLayout {
  center: { x: number; z: number };
  tiers: ArenaTier[];
  seats: ArenaSeat[];
  buildings: ArenaBuilding[];
  /** Arc covered by the stands, centered on -z (radians). */
  arc: number;
}

export interface ArenaOptions {
  /** Arena center (the table center), world x/z. */
  center?: { x: number; z: number };
  seed?: number;
  tierCount?: number;
  firstRadius?: number;
  tierDepth?: number;
  tierRise?: number;
  seatSpacing?: number;
  /** Stands cover this arc in front and to the sides; the gap is behind the player. */
  arcDeg?: number;
  buildingCount?: number;
  stickShare?: number;
}
