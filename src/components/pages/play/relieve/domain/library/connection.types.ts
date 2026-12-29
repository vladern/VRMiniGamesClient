/** What the test of a server found: `unreachable` may also be a certificate the browser doesn't trust. */
export type ConnectionResult = 'ok' | 'invalid' | 'unsafe' | 'unreachable' | 'blocked' | 'not-jellyfin';

/** What the app can check for the viewer. Null is not known yet. */
export interface ConnectionChecks {
  answers: boolean | null;
  isSafe: boolean | null;
  allowsUs: boolean | null;
}
