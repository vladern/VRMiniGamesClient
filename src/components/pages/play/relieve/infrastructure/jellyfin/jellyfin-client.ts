import type { JellyfinAccount } from './jellyfin.types';
import { ServerError } from './server-error';

const KEY = 'relieve-jellyfin';
const APP = { name: 'Volt Cinema', version: '1.0' };
const PATIENCE_MS = 12_000;

/** Talks to the server as one device, and keeps who it is. Nothing goes anywhere else. */
export class JellyfinClient {
  private account = this.stored();

  get address(): string {
    return this.account.address;
  }

  get userId(): string {
    return this.account.userId;
  }

  get deviceId(): string {
    return this.account.deviceId;
  }

  get isSignedIn(): boolean {
    return this.account.token !== '';
  }

  use(change: Partial<JellyfinAccount>): void {
    this.account = { ...this.account, ...change };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.account));
    } catch {
      // In a private window the viewer signs in every time.
    }
  }

  forget(): void {
    this.use({ token: '', userId: '' });
  }

  get<T>(path: string, query: Record<string, string | number | boolean> = {}): Promise<T> {
    return this.ask<T>('GET', this.url(path, query));
  }

  post<T>(path: string, body?: unknown, isLast = false): Promise<T> {
    return this.ask<T>('POST', this.url(path), body, isLast);
  }

  delete(path: string, query: Record<string, string>): Promise<unknown> {
    return this.ask('DELETE', this.url(path, query), undefined, true);
  }

  url(path: string, query: Record<string, string | number | boolean> = {}): string {
    const text = new URLSearchParams(Object.entries(query).map(([name, value]) => [name, String(value)])).toString();
    return this.account.address + path + (text ? `?${text}` : '');
  }

  /** For players and pictures, which can't send headers. */
  signedUrl(path: string, query: Record<string, string | number | boolean> = {}): string {
    return this.url(path, { ...query, ApiKey: this.account.token });
  }

  private async ask<T>(method: string, url: string, body?: unknown, isLast = false): Promise<T> {
    const response = await fetch(url, {
      method,
      headers: { Authorization: this.identity(), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      // The last message has to arrive although the page is closing.
      keepalive: isLast,
      signal: isLast ? undefined : AbortSignal.timeout(PATIENCE_MS),
    });
    if (response.status === 401 && this.isSignedIn) this.forget();
    if (!response.ok) throw new ServerError(response.status, `The server answered with an error (${response.status}).`);
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private identity(): string {
    const { deviceId, token } = this.account;
    const parts = { Client: APP.name, Device: this.deviceName(), DeviceId: deviceId, Version: APP.version, ...(token && { Token: token }) };
    return `MediaBrowser ${Object.entries(parts).map(([name, value]) => `${name}="${encodeURIComponent(value)}"`).join(', ')}`;
  }

  private deviceName(): string {
    const agent = navigator.userAgent;
    return ['Quest', 'iPhone', 'iPad', 'Android', 'Windows', 'Macintosh', 'Linux'].find((name) => agent.includes(name)) ?? 'Browser';
  }

  private stored(): JellyfinAccount {
    const empty = { address: '', deviceId: crypto.randomUUID(), token: '', userId: '' };
    try {
      return { ...empty, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<JellyfinAccount>) };
    } catch {
      return empty;
    }
  }
}
