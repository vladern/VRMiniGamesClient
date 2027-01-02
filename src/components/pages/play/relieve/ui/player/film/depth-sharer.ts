import type { WebGLRenderer } from 'three';
import type { PartyHost } from '../../../application/together/party-host';
import { squeeze } from '../../../domain/together/squeeze';
import type { DepthStore } from '../../scene/depth-store';
import type { StoredDepth } from '../../scene/depth-store.types';

/** At once, so that a room opened halfway doesn't stop the picture. */
const MOST_BUSY = 2;

/** Gives every map of the film, in order, to the room or to who keeps them, also those made before. */
export class DepthSharer {
  private clears: number;
  private busy = 0;
  private inOrder = Promise.resolve();

  constructor(
    private readonly depths: DepthStore,
    private readonly renderer: WebGLRenderer,
    private readonly host: Pick<PartyHost, 'addDepth' | 'forgetDepth'>,
    /** The ones that don't have to be given. */
    private readonly shared = new WeakSet<StoredDepth>(),
  ) {
    this.clears = depths.clears;
  }

  /** Whether some map hasn't been handed over yet. */
  get isLate(): boolean {
    const last = this.depths.maps.at(-1);
    return this.busy > 0 || (last !== undefined && !this.shared.has(last));
  }

  update(): void {
    const { depths, host, shared } = this;
    if (this.clears !== depths.clears) {
      this.clears = depths.clears;
      host.forgetDepth();
    }
    if (!this.isLate || this.busy >= MOST_BUSY) return;
    const next = depths.maps.find((map) => !shared.has(map));
    if (!next) return;
    shared.add(next);
    this.busy++;
    const { clears } = this;
    // The copy is asked for now, because its place may be used again.
    const packed = this.pack(next);
    this.inOrder = this.inOrder.then(async () => {
      const squeezed = await packed.catch(() => null);
      this.busy--;
      if (!squeezed || clears !== this.depths.clears) return;
      const { time, shot, span, texture } = next;
      host.addDepth({ time, shot, span, width: texture.image.width as number, height: texture.image.height as number }, squeezed);
    });
  }

  private async pack({ texture, mark }: StoredDepth): Promise<Uint8Array<ArrayBuffer>> {
    const picture = await this.depths.readPicture(this.renderer, mark!);
    return squeeze(texture.image.data as Uint8Array<ArrayBuffer>, picture);
  }
}
