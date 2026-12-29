import { JELLYFIN_PORT, isHomeHost } from './home-network';

/** Turns what somebody types, or copies from the browser, into the address of the server. Empty if it can't be one. */
export function serverAddress(typed: string): string {
  const text = typed.trim();
  if (!text) return '';
  try {
    const hasScheme = /^https?:\/\//i.test(text);
    let url = new URL(hasScheme ? text : `https://${text}`);
    // At home hardly anybody has a certificate, and people know the number of the computer but not the port.
    if (!hasScheme && isHomeHost(url.hostname)) {
      url = new URL(`http://${text}`);
      if (!url.port) url.port = String(JELLYFIN_PORT);
    }
    // Copied from an open Jellyfin, it comes with the page it was on.
    const path = url.pathname.replace(/\/web(\/.*)?$/i, '').replace(/\/+$/, '');
    return url.origin + path;
  } catch {
    return '';
  }
}

/** Browsers don't let a safe page talk to a server that isn't, except on the same device or at home. */
export function isSafeAddress(address: string): boolean {
  const { protocol, hostname } = new URL(address);
  return protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost') || isHomeHost(hostname);
}
