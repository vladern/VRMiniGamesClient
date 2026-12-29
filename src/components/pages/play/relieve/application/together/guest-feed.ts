import type { PartyLine } from '../../domain/ports/film-rooms.port';
import type { Parcel, Person } from '../../domain/together/together.types';
import type { FilmFile } from './party.types';

/** What is read from the file at once, and what goes in each parcel. */
const READ_BYTES = 1 << 20;
const PIECE_BYTES = 60_000;

/** Gives one guest the film and its depth, no faster than the connection takes them. Depth goes first. */
export class GuestFeed implements Person {
  name = '';
  isReady = false;
  share = 0;
  /** The host chose not to wait for them. */
  isSkipped = false;
  /** When something last came from them. */
  heardAt = performance.now();
  private news: readonly Parcel[] = [];
  private sent = 0;
  private file: FilmFile | null = null;
  private offset = 0;
  private buffer: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private isBusy = false;
  /** Something came up while it was finishing. */
  private isAsked = false;
  private isClosed = false;

  constructor(
    readonly line: PartyLine,
    readonly id: number,
  ) {}

  /** `news` may grow later: `wake` tells. `from` is where to start. */
  feed(news: readonly Parcel[], from = 0): void {
    this.news = news;
    this.sent = from;
    void this.wake();
  }

  sendFile(file: FilmFile | null): void {
    this.file = file;
    this.offset = 0;
    this.buffer = new Uint8Array(0);
    void this.wake();
  }

  async wake(): Promise<void> {
    this.isAsked = true;
    if (this.isBusy) return;
    this.isBusy = true;
    try {
      while (!this.isClosed) {
        this.isAsked = false;
        await this.line.drained();
        const parcel = this.news[this.sent] ?? (await this.nextPiece());
        if (!parcel) {
          if (this.isAsked) continue;
          break;
        }
        if (parcel === this.news[this.sent]) this.sent++;
        if (!this.isClosed) this.line.sendParcel(parcel);
      }
    } catch {
      // The connection closed, and whoever holds it knows.
    } finally {
      this.isBusy = false;
    }
  }

  stop(): void {
    this.isClosed = true;
  }

  private async nextPiece(): Promise<Parcel | null> {
    const { file } = this;
    if (!file) return null;
    if (this.buffer.length === 0) {
      const bytes = new Uint8Array(await file.data.slice(this.offset, this.offset + READ_BYTES).arrayBuffer());
      // Another film may have been put on meanwhile.
      if (file !== this.file) return this.news[this.sent] ?? this.nextPiece();
      this.buffer = bytes;
      this.offset += bytes.length;
    }
    if (this.buffer.length === 0) {
      this.file = null;
      return null;
    }
    const body = this.buffer.subarray(0, PIECE_BYTES);
    this.buffer = this.buffer.subarray(PIECE_BYTES);
    return { header: { kind: 'piece', film: file.film }, body };
  }
}
