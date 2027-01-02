import type { KeptMap } from '../../../domain/ports/kept-depth.port';
import type { DepthNote } from '../../../domain/together/together.types';
import { unsqueeze } from '../../../domain/together/squeeze';
import { MOST_GAP_SECONDS, unbrokenRun } from '../../../domain/watched/unbroken-run';
import type { StoredDepth } from '../../scene/depth-store.types';
import type { DepthMemoryParts } from './depth-memory.types';
import { DepthSharer } from './depth-sharer';

/** Each one is copied to the graphics chip, which is also drawing. */
const MOST_AT_ONCE = 8;

/** Keeps every map the AI makes on the device, and brings them back when the film is opened again. */
export class DepthMemory {
  private readonly sharer: DepthSharer;
  /** They are kept already. */
  private readonly known = new WeakSet<StoredDepth>();
  private run = Date.now();
  private last: number | null = null;
  private read: Promise<KeptMap[]>;

  /** It starts to read from `from` at once, so that it doesn't have to be waited for after the AI. */
  constructor(private readonly parts: DepthMemoryParts, from: number) {
    const { kept, depths, renderer, film, aheadSeconds } = parts;
    this.read = kept.read(film, from - MOST_GAP_SECONDS, from + aheadSeconds);
    this.sharer = new DepthSharer(depths, renderer, { addDepth: (note, squeezed) => this.keep(note, squeezed), forgetDepth: () => this.startAfresh() }, this.known);
  }

  /** Puts back the maps from `from` on, and tells up to where, or null if there are none or the film jumped meanwhile. */
  async bringBack(from: number): Promise<number | null> {
    try {
      return await this.putBack(from);
    } catch {
      // What can't be read is made again.
      this.parts.depths.clear();
      return null;
    }
  }

  private async putBack(from: number): Promise<number | null> {
    const { depths, renderer } = this.parts;
    const maps = unbrokenRun(await this.read, from).slice(0, depths.capacity);
    this.read = Promise.resolve([]);
    const { clears } = depths;
    for (let i = 0; i < maps.length; i += MOST_AT_ONCE) {
      const group = await Promise.all(maps.slice(i, i + MOST_AT_ONCE).map(async ({ note, squeezed }) => ({ note, bytes: await unsqueeze(squeezed, note.width * note.height) })));
      if (clears !== depths.clears) return null;
      for (const { note, bytes: [data, picture] } of group) {
        depths.addArrived(renderer, { ...note, data, picture });
        this.known.add(depths.maps[depths.maps.length - 1]);
      }
    }
    this.last = maps.at(-1)?.note.time ?? null;
    return this.last;
  }

  /** Keeps what is new. */
  update(): void {
    this.sharer.update();
  }

  private keep(note: DepthNote, squeezed: Uint8Array<ArrayBuffer>): void {
    const { kept, film } = this.parts;
    void kept.save(film, { note, run: this.run, squeezed }, this.last);
    this.last = note.time;
  }

  /** What comes next doesn't follow what was there. */
  private startAfresh(): void {
    this.run = Date.now();
    this.last = null;
  }
}
