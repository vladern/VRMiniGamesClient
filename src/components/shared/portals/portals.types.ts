/** What the portals need from the game on screen. */
export interface PortalHost {
  gameId: string;
  isPaused(): boolean;
  setPaused(isPaused: boolean): void;
}

export interface PortalSpot {
  gameId: string;
  title: string;
  color: string;
  cover: string;
  /** To the right of the player, in radians. */
  angle: number;
  /** The game the player is in: its portal goes back to it. */
  isHere: boolean;
}

export interface Ray {
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
}

/** The parts of a WebXR session that the relay touches. */
export interface RelaySession {
  inputSources?: Iterable<unknown>;
  addEventListener(type: string, listener: unknown, options?: unknown): void;
  removeEventListener(type: string, listener: unknown, options?: unknown): void;
  end(): Promise<void>;
}

export interface RelaySource {
  requestSession(mode: string, init?: SessionWishes): Promise<RelaySession>;
  offerSession?(mode: string, init?: SessionWishes): Promise<RelaySession>;
}

export interface SessionWishes {
  requiredFeatures?: string[];
  optionalFeatures?: string[];
}
