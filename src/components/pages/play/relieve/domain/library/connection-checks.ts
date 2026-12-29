import type { ConnectionChecks, ConnectionResult } from './connection.types';

const CHECKS: Record<ConnectionResult, ConnectionChecks> = {
  ok: { answers: true, isSafe: true, allowsUs: true },
  invalid: { answers: false, isSafe: null, allowsUs: null },
  unsafe: { answers: null, isSafe: false, allowsUs: null },
  denied: { answers: null, isSafe: false, allowsUs: null },
  unreachable: { answers: false, isSafe: null, allowsUs: null },
  blocked: { answers: true, isSafe: true, allowsUs: false },
  'not-jellyfin': { answers: false, isSafe: true, allowsUs: null },
};

const ADVICE: Record<ConnectionResult, string> = {
  ok: '',
  invalid: "That doesn't look like an address. It's something like https://films.example.com.",
  unsafe: 'The address starts with http, and browsers only allow that with servers at home. Outside it has to be https. Give your server a certificate, for example with a reverse proxy or Tailscale.',
  denied: "The browser isn't letting this page use your local network. Allow it in the site's permissions, next to the address of the page, and try again.",
  unreachable: "The server doesn't answer. Check that it's on and that you're on its network. If it is, open it in another tab: a warning there means that its certificate isn't valid.",
  blocked: 'The server answers, but it doesn’t let this page in. If there is a proxy in front of Jellyfin, it has to keep the CORS headers (Access-Control-Allow-Origin), for the videos too.',
  'not-jellyfin': "Something answers there, but it isn't Jellyfin. Check the address and its port.",
};

export const connectionChecks = (result: ConnectionResult): ConnectionChecks => CHECKS[result];

/** What to do about it, for somebody who didn't set the server up yesterday. */
export const connectionAdvice = (result: ConnectionResult): string => ADVICE[result];
