export interface VrCube {
  key: string;
  position: string;
  color: string;
  crystal: boolean;
}

/** Lit column from the falling piece down to the surface where it lands. `y` is that surface. */
export interface LandingMark {
  x: number;
  y: number;
  height: number;
  color: string;
}

/** The light column under a piece that was just hard dropped. */
export interface HardDropBeam {
  x: number;
  centerY: number;
  height: number;
  bottomY: number;
  color: string;
}

/** The thin column that shows where the falling piece will land. */
export interface GuideBeam {
  visible: boolean;
  x: number;
  centerY: number;
  height: number;
  color: string;
}

export interface LineClearShard {
  startPos: string;
  endPos: string;
  endRot: string;
  color: string;
}

export interface LineClearEffect {
  rowYs: number[];
  shards: LineClearShard[];
  banner: { y: number; label: string; color: string } | null;
}
