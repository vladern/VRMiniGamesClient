import { Injectable, inject, signal } from '@angular/core';
import type { LibraryHome, LibraryItem } from '../../domain/library/library.types';
import { MEDIA_SERVER } from '../tokens';
import { RelieveSession } from './relieve-session';

/** The media server of the viewer, for the screens that show something of it. */
@Injectable()
export class LibrarySession {
  readonly server = inject(MEDIA_SERVER);
  private readonly session = inject(RelieveSession);

  readonly isSignedIn = signal(this.server.isSignedIn);
  readonly home = signal<LibraryHome | null>(null);
  /** The film that is on its way, or empty. */
  readonly opening = signal('');
  readonly problem = signal('');

  /** Does something with the server, and says what went wrong if it can't. */
  async ask<T>(action: () => Promise<T>): Promise<T | null> {
    this.problem.set('');
    try {
      return await action();
    } catch (error) {
      this.problem.set(this.explain(error));
      return null;
    } finally {
      // The server may have closed the session of this device.
      this.isSignedIn.set(this.server.isSignedIn);
    }
  }

  async refresh(): Promise<void> {
    if (!this.isSignedIn()) return;
    const home = await this.ask(() => this.server.home());
    if (home) this.home.set(home);
  }

  async signOut(): Promise<void> {
    await this.ask(() => this.server.signOut());
    this.home.set(null);
  }

  async open(item: LibraryItem): Promise<boolean> {
    this.opening.set(item.id);
    const film = await this.ask(() => this.server.play(item));
    this.opening.set('');
    if (film) void this.session.openLibraryFilm(item, film);
    return film !== null;
  }

  private explain(error: unknown): string {
    if (!this.server.isSignedIn && this.isSignedIn()) return 'Your server closed this session. Connect again to go on.';
    // Browsers only say "failed to fetch", each in its own words.
    if (error instanceof TypeError || (error instanceof DOMException && error.name === 'TimeoutError')) return "Your server doesn't answer. Check that it's on and try again.";
    return error instanceof Error ? error.message : String(error);
  }
}
