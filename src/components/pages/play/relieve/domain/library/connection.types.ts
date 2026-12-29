/** What the test of a server found: `unreachable` may also be a certificate the browser doesn't trust. */
export type ConnectionResult = 'ok' | 'invalid' | 'unsafe' | 'denied' | 'unreachable' | 'blocked' | 'not-jellyfin';

export interface NearbyServer {
  name: string;
  address: string;
}

export interface NearbySearch {
  servers: NearbyServer[];
  /** The viewer, or the browser, doesn't let the page look at the home network. */
  isDenied: boolean;
}

/** What the app can check for the viewer. Null is not known yet. */
export interface ConnectionChecks {
  answers: boolean | null;
  isSafe: boolean | null;
  allowsUs: boolean | null;
}
