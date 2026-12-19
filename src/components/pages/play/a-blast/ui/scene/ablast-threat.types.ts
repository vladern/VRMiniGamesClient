/** "Spider sense": which enemy shots will pass close to the player's head, and how soon. */
export interface Threat {
  id: number;
  /** Seconds until the shot is closest to the head. */
  ttc: number;
  /** Distance (m) between the shot and the head at that moment. */
  miss: number;
  /** 0..1, higher when the shot is closer in time and on a tighter line. */
  urgency: number;
}

export interface ThreatOptions {
  horizonS?: number;
  missRadius?: number;
  max?: number;
}

/** A threat and where it is on the view. */
export type ThreatCue = Threat & EdgeCue;

export interface EdgeCue {
  /** True when the point is comfortably inside the view, so no edge arrow is needed. */
  inView: boolean;
  /** Direction on the screen plane (radians, 0 = right, PI/2 = up). */
  angle: number;
  /** -1 (left) .. 1 (right), for stereo panning and picking which controller rumbles. */
  side: number;
}
